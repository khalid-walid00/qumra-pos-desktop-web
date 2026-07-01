import { useQueryClient, useMutation } from "@tanstack/react-query";
import {
  buildCreatePosOrderInput,
  buildCalculatePriceInput,
  calculateOrderPrice,
  createPosOrder,
  createOrder,
  type CreateOrderItem,
  type CreateOrderPayload,
} from "@qumra/shared/lib/apis/order.api";
import { ENABLE_OFFLINE_VAT } from "@qumra/shared/lib/constants/cart.constant";
import { getTaxRate } from "@qumra/shared/lib/db/tax";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { getScope } from "@qumra/shared/lib/stores/auth";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";
import { useShift } from "@qumra/shared/lib/stores/shift";
import { notifyDataChanged } from "@qumra/shared/lib/broadcast";
import type { CartLine, Discount } from "@qumra/shared/lib/types";

export interface SubmitOrderInput {
  lines: CartLine[];
  discount: Discount;
  note?: string;
  applyTax?: boolean;
}

export interface SubmittedOrder {
  id: string;
  totalPrice: number;
  totalPriceWithTax: number;
  taxAmount: number;
  isPaid: boolean;
  createdAt: string;
  pos_handel?: string;
  status?: "pending" | "synced";
}

/* ─── Local persistence helpers ─── */

interface PendingOrderMeta {
  totalPrice: number;
  totalPriceWithTax: number;
  taxAmount: number;
}

function computeOrderTotals(lines: CartLine[], discount: Discount, applyTax: boolean) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let discountAmt = 0;
  if (discount.value > 0) {
    if (discount.type === "pct") discountAmt = subtotal * (discount.value / 100);
    else discountAmt = Math.min(subtotal, discount.value);
  }
  const taxable = Math.max(0, subtotal - discountAmt);
  const tax = applyTax ? taxable * getTaxRate() : 0;
  const total = taxable + tax;
  return { totalPrice: taxable, totalPriceWithTax: total, taxAmount: tax };
}

async function computeOrderTotalsOnline(
  lines: CartLine[],
  discount: Discount,
  customTax?: Discount | null,
): Promise<PendingOrderMeta | null> {
  try {
    const input = buildCalculatePriceInput({ lines, discount, customTax });
    const res = await calculateOrderPrice(input, AbortSignal.timeout(API_TIMEOUT));
    if (res.success && res.data) {
      return {
        totalPrice: res.data.totalPriceAfterDiscount ?? 0,
        totalPriceWithTax: res.data.totalPriceWithTax ?? 0,
        taxAmount: res.data.taxAmount ?? 0,
      };
    }
  } catch {
    /* server calc failed — caller will fall back to local */
  }
  return null;
}

async function decrementProductQuantities(lines: CartLine[]): Promise<void> {
  for (const line of lines) {
    const product = await db.products.get(line.productId);
    if (!product) continue;
    if (line.variantId && product.variants) {
      const updatedVariants = product.variants.map((v) =>
        v._id === line.variantId
          ? { ...v, quantity: Math.max(0, v.quantity - line.qty) }
          : v,
      );
      await db.products.put({ ...product, variants: updatedVariants });
    } else if (product.quantity != null) {
      await db.products.put({
        ...product,
        quantity: Math.max(0, product.quantity - line.qty),
      });
    }
  }
}

/* ─── Dashboard Order Mutation ─── */

export function useSubmitOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SubmitOrderInput): Promise<SubmittedOrder> => {
      const localId = `dashboard_${Date.now()}`;
      const now = new Date().toISOString();
      const items: CreateOrderItem[] = input.lines.map((l) => ({
        productId: l.id,
        quantity: l.qty,
      }));
      const payload: CreateOrderPayload = {
        items,
        applyTax: input.applyTax ?? true,
      };
      if (input.note) payload.note = input.note;
      if (input.discount.value > 0) {
        payload.discount = input.discount.value;
        payload.discountType = input.discount.type === "pct" ? "percentage" : "fixed";
      }

      const scope = getScope();
      /* Write locally first */
      await db.orders.put({
        posHandel: localId,
        status: "pending",
        payload: payload as unknown as Record<string, unknown>,
        createdAt: now,
        ...scope,
      });

      /* Try server if online */
      if (navigator.onLine) {
        try {
          const res = await createOrder(payload);
          if (!res.success || !res.data) {
            throw new Error(res.message ?? "فشل إنشاء الفاتورة");
          }
          const d = res.data;
          await db.orders.put({
            posHandel: localId,
            status: "synced",
            serverId: d._id,
            payload: payload as unknown as Record<string, unknown>,
            createdAt: now,
            ...scope,
            syncedAt: now,
          });
          return {
            id: d._id,
            totalPrice: d.totalPrice ?? 0,
            totalPriceWithTax: d.totalPriceWithTax ?? 0,
            taxAmount: d.taxAmount ?? 0,
            isPaid: d.isPaid ?? false,
            createdAt: d.createdAt ?? now,
          };
        } catch {
          /* fall through to enqueue */
        }
      }

      /* Enqueue for background sync */
      await enqueueMutation("createOrder", "order", localId, {
        ...(payload as unknown as Record<string, unknown>),
        _shiftIdAtCreation: useShift.getState().shiftId,
      });

      return {
        id: localId,
        totalPrice: 0,
        totalPriceWithTax: 0,
        taxAmount: 0,
        isPaid: false,
        createdAt: now,
        pos_handel: localId,
        status: "pending",
      };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
    },
  });
}

/* ─── POS Order Mutation ─── */

export interface SubmitPosOrderInput {
  lines: CartLine[];
  discount: Discount;
  customTax?: Discount | null;
  customerId?: string | null;
  note?: string | null;
  paymentMethodId?: string | null;
  paymentMethodType?: "cash" | "card" | "bank" | "split";
  applyTax?: boolean;
  currencyId?: string | null;
  financialStatus?: string | null;
  pos_handel?: string | null;
}

export async function savePosOrderLocally(
  input: SubmitPosOrderInput,
): Promise<SubmittedOrder> {
  const posHandel = input.pos_handel ?? `offline_${Date.now()}`;
  const now = new Date().toISOString();
  const applyTax = input.applyTax ?? (navigator.onLine ? true : ENABLE_OFFLINE_VAT);

  const pmtMap: Record<string, string> = {
    cash: "CASH",
    card: "CARD",
    bank: "TRANSFER",
    split: "CASH",
  };
  const pmt = input.paymentMethodType
    ? (pmtMap[input.paymentMethodType] ?? "CASH")
    : "CASH";

  const updateShiftState = (orderId: string, total: number) => {
    const shiftState = useShift.getState();
    if (!shiftState.shiftId) return;
    useShift.setState({
      orders: [...shiftState.orders, { orderId, total, at: now }],
      cashMovements: [
        ...shiftState.cashMovements,
        { type: "SALE", amount: total, paymentMethod: pmt, at: now },
      ],
    });
  };

  /* ── 1. Compute totals (server pricing if online, local fallback) ── */
  const meta = navigator.onLine
    ? ((await computeOrderTotalsOnline(input.lines, input.discount, input.customTax)) ??
      computeOrderTotals(input.lines, input.discount, applyTax))
    : computeOrderTotals(input.lines, input.discount, applyTax);

  /* ── 2. Build payload ── */
  const payload = buildCreatePosOrderInput({
    customerId: input.customerId ?? null,
    items: input.lines.map((l) => ({
      id: l.id,
      productId: l.productId || l.id,
      qty: l.qty,
      variantId: l.variantId,
    })),
    discount: input.discount,
    customTax: input.customTax,
    note: input.note,
    paymentMethodId: input.paymentMethodId,
    applyTax,
    currencyId: input.currencyId,
    financialStatus: input.financialStatus,
    pos_handel: posHandel,
  });

  const scope = getScope();

  /* ── 3. Online: try server FIRST before any local state change ── */
  if (navigator.onLine) {
    let serverResponse: Awaited<ReturnType<typeof createPosOrder>> | null = null;
    try {
      serverResponse = await createPosOrder(payload, AbortSignal.timeout(API_TIMEOUT));
    } catch {
      /* Network / timeout / GraphQL error — fall through to offline write below */
    }

    if (serverResponse) {
      if (serverResponse.success && serverResponse.data) {
        /* Server accepted — write locally as synced */
        const sd = serverResponse.data;
        await db.orders.put({
          posHandel,
          status: "synced",
          serverId: sd._id ?? posHandel,
          payload: {
            _localMeta: meta,
            _paymentMethodType: input.paymentMethodType ?? "cash",
            _localItems: input.lines,
          },
          createdAt: now,
          ...scope,
          syncedAt: now,
        });
        updateShiftState(posHandel, meta.totalPriceWithTax);
        await decrementProductQuantities(input.lines);
        notifyDataChanged();
        return {
          id: sd._id ?? posHandel,
          totalPrice: sd.totalPrice ?? meta.totalPrice,
          totalPriceWithTax: sd.totalPriceWithTax ?? meta.totalPriceWithTax,
          taxAmount: sd.taxAmount ?? meta.taxAmount,
          isPaid: sd.isPaid ?? true,
          createdAt: sd.createdAt ?? now,
          pos_handel: posHandel,
          status: "synced",
        };
      }
      /* Server explicitly rejected the order (e.g. insufficient stock).
         Do NOT write locally or enqueue — propagate the error to the caller. */
      throw new Error(serverResponse.message ?? "فشل إنشاء الفاتورة");
    }
  }

  /* ── 4. Offline / network failure: write locally, enqueue for sync ── */
  const orderPayload = {
    ...(payload as unknown as Record<string, unknown>),
    _localMeta: meta,
    _paymentMethodType: input.paymentMethodType ?? "cash",
    _localItems: input.lines,
  };
  await db.orders.put({
    posHandel,
    status: "pending",
    payload: orderPayload,
    createdAt: now,
    ...scope,
  });

  /* ── 5. Update Zustand immediately ── */
  updateShiftState(posHandel, meta.totalPriceWithTax);

  /* ── 6. Decrement local product stock ── */
  await decrementProductQuantities(input.lines);

  /* ── 7. Enqueue for background sync ── */
  await enqueueMutation("createOrder", "order", posHandel, {
    ...(payload as unknown as Record<string, unknown>),
    _shiftIdAtCreation: useShift.getState().shiftId,
  });

  return {
    id: posHandel,
    totalPrice: meta.totalPrice,
    totalPriceWithTax: meta.totalPriceWithTax,
    taxAmount: meta.taxAmount,
    isPaid: true,
    createdAt: now,
    pos_handel: posHandel,
    status: "pending",
  };
}
