import { updatePosOrder, type UpdatePosOrderInput } from "@qumra/shared/lib/apis/order.api";
import { ENABLE_OFFLINE_VAT } from "@qumra/shared/lib/constants/cart.constant";
import { getTaxRate } from "@qumra/shared/lib/db/tax";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";
import type { DbProduct } from "@qumra/shared/lib/db/types";

async function findOrderByServerId(serverId: string) {
  return db.orders.where("serverId").equals(serverId).first();
}

/* Look up the current unit price from locally-cached products when an order
   item stored by the sync engine doesn't carry price info. */
async function lookupItemPrice(productId: string, variantId?: string): Promise<number> {
  try {
    const product = (await db.products.get(productId)) as DbProduct | undefined;
    if (!product) return 0;
    if (variantId && product.variants) {
      const variant = product.variants.find((v) => v._id === variantId);
      if (variant?.pricing?.price != null) return variant.pricing.price;
    }
    return product.pricing?.price ?? 0;
  } catch {
    return 0;
  }
}

export async function updateOrderLocally(orderId: string, input: UpdatePosOrderInput) {
  /* ── 1. Write locally first ── */
  const existing = (await db.orders.get(orderId)) ?? (await findOrderByServerId(orderId));
  const serverId = existing?.serverId;
  let newTax = 0;
  if (existing) {
    const payload = existing.payload as Record<string, unknown>;
    const existingItems = (payload.items as Array<Record<string, unknown>>) ?? [];

    // Build input lookup by productId::variantId
    const inputMap = new Map<string, { quantity: number; unitPrice?: number | null }>();
    for (const item of input.items ?? []) {
      inputMap.set(`${item.productId}::${item.variantId ?? ""}`, {
        quantity: Math.max(0, item.quantity),
        unitPrice: item.unitPrice,
      });
    }

    // Update quantities on existing backend items, remove zeroed items
    const updatedItems: Record<string, unknown>[] = [];
    for (const item of existingItems) {
      const key = `${(item.productId as string) ?? ""}::${(item.variantId as string) ?? ""}`;
      const match = inputMap.get(key);
      if (!match) {
        updatedItems.push(item);
        continue;
      }
      if (match.quantity <= 0) continue;
      const price =
        match.unitPrice ??
        (item.price as number) ??
        (await lookupItemPrice(item.productId as string, item.variantId as string));
      updatedItems.push({
        ...item,
        quantity: match.quantity,
        price,
        totalPrice: price * match.quantity,
      });
    }

    // Recalculate totals — use custom tax if present, else standard VAT
    const newSubtotal = updatedItems.reduce(
      (s, item) => s + ((item.totalPrice as number) ?? 0),
      0,
    );
    const origTax = (payload.tax as number) ?? (payload.taxValue as number) ?? null;
    const origTaxType = (payload.taxType as string) ?? null;
    if (origTax !== null && origTaxType === "percentage") {
      newTax = Math.round(newSubtotal * ((origTax as number) / 100) * 100) / 100;
    } else if (origTax !== null && origTaxType === "fixed") {
      newTax = origTax as number;
    } else {
      const calculateVat = navigator.onLine || ENABLE_OFFLINE_VAT;
      newTax = calculateVat ? Math.round(newSubtotal * getTaxRate() * 100) / 100 : 0;
    }
    const newTotal = newSubtotal + newTax;

    const updatedPayload = {
      ...payload,
      items: updatedItems,
      _localMeta: {
        totalPrice: newSubtotal,
        totalPriceWithTax: newTotal,
        taxAmount: newTax,
      },
      _localItems: updatedItems.map((item) => ({
        id: (item._id as string) ?? "",
        name:
          ((item.productData as Record<string, unknown> | undefined)?.title as string) ??
          "—",
        variantLabel:
          (
            (item.variantData as Record<string, unknown> | undefined)?.options as
              | Array<Record<string, unknown>>
              | undefined
          )
            ?.map((o) => o.label as string)
            .join(" / ") ?? "—",
        qty: item.quantity as number,
        price: item.price as number,
        productId: item.productId as string,
        variantId: (item.variantId as string) ?? "",
      })),
    };

    await db.orders.put({
      ...existing,
      status: "pending",
      payload: updatedPayload,
    });
  }

  /* ── Preserve custom tax from the original order ── */
  const origPayload = existing?.payload as Record<string, unknown> | undefined;
  const originalTax =
    (origPayload?.tax as number) ?? (origPayload?.taxValue as number) ?? null;
  const originalTaxType = (origPayload?.taxType as string) ?? null;
  const apiInput: UpdatePosOrderInput = {
    ...input,
    ...(originalTax !== null && originalTaxType
      ? { tax: originalTax, taxType: originalTaxType }
      : {}),
  };

  /* ── 2. If online, try direct mutation ── */
  let serverRejected = false;
  let serverMessage = "";
  if (navigator.onLine && serverId) {
    try {
      const res = await updatePosOrder(serverId, apiInput);
      if (res.success) {
        /* Merge server response into existing payload so the invoice
           sidebar gets authoritative data immediately (no stale _localMeta)
           while preserving fields the server might not return. */
        if (res.data && existing) {
          const serverPayload = res.data as unknown as Record<string, unknown>;
          const merged = {
            ...(existing.payload as Record<string, unknown>),
            ...serverPayload,
          };
          /* Ensure items from the server response are used (they reflect
             the updated quantities) */
          if (serverPayload.items) {
            merged.items = serverPayload.items;
          }
          /* If the server returns taxAmount: 0 but we had custom tax,
             keep the locally computed value so the sidebar doesn't flash 0 */
          if (serverPayload.taxAmount === 0 && originalTax !== null && originalTaxType) {
            merged.taxAmount = newTax;
          }
          /* Preserve tax metadata if server omits it */
          if (merged.taxType === undefined && originalTaxType) {
            merged.taxType = originalTaxType;
          }
          if (merged.taxValue === undefined && originalTax !== null) {
            merged.taxValue = originalTax;
          }
          delete (merged as Record<string, unknown>)._localMeta;
          delete (merged as Record<string, unknown>)._localItems;
          await db.orders.put({
            ...existing,
            payload: merged,
          });
        }
        return;
      }
      /* Server rejected — do NOT save or enqueue */
      serverRejected = true;
      serverMessage = res.message ?? "فشل تحديث الفاتورة";
    } catch {
      /* Network / timeout — fall through to enqueue below */
    }

    if (serverRejected) {
      throw new Error(serverMessage);
    }
  }

  /* ── 3. Enqueue for background sync ── */
  const entityId = serverId || orderId;
  if (existing) {
    await enqueueMutation("updateOrder", "order", entityId, {
      ...(existing.payload as Record<string, unknown>),
      items: apiInput.items,
      tax: apiInput.tax,
      taxType: apiInput.taxType,
      _localUpdate: true,
    } as Record<string, unknown>);
  } else {
    await enqueueMutation("updateOrder", "order", entityId, {
      orderId,
      ...apiInput,
    } as unknown as Record<string, unknown>);
  }
}
