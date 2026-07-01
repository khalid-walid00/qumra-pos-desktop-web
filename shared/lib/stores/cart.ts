import { create } from "zustand";
import { liveQuery } from "dexie";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { debounce } from "@qumra/shared/lib/utils/debounce";
import type {
  CartLine,
  CompletedSale,
  Customer,
  Discount,
  ParkedCart,
  PaymentResult,
  Product,
  Totals,
  Variant,
} from "@qumra/shared/lib/types";
import { getTaxRate } from "@qumra/shared/lib/db/tax";

let _handleCounter = 0n;

function generateHandle(length: number = 9): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  _handleCounter++;
  let num = (BigInt(Date.now()) << 32n) + _handleCounter;
  let h = "";
  while (num > 0n && h.length < length) {
    h = chars[Number(num % BigInt(chars.length))] + h;
    num /= BigInt(chars.length);
  }
  return h.padStart(length, chars[0]);
}

interface CartState {
  ticketId: number;
  posHandel: string;
  lines: CartLine[];
  customer: Customer | null;
  discount: Discount;
  customTax: Discount | null;
  note: string;
  totalToday: number;
  txnsToday: number;

  lastSale: CompletedSale | null;
  lastPayment: PaymentResult | null;
  parkedCarts: ParkedCart[];

  add: (p: Product, variant?: Variant, variantLabel?: string) => void;
  setQty: (id: string, qty: number) => void;
  removeLine: (id: string) => void;
  clear: () => void;
  park: () => void;
  unpark: (id: string) => void;
  deleteParked: (id: string) => void;
  setCustomer: (c: Customer | null) => void;
  setDiscount: (d: Discount) => void;
  setCustomTax: (d: Discount | null) => void;
  setNote: (n: string) => void;
  finalizeSale: (payment: PaymentResult, totals: Totals) => void;
  startNewSale: () => void;
}

export const useCart = create<CartState>()((set) => ({
  ticketId: 0,
  posHandel: generateHandle(),
  lines: [],
  customer: null,
  discount: { type: "pct", value: 0 },
  customTax: null,
  note: "",
  totalToday: 0,
  txnsToday: 0,
  lastSale: null,
  lastPayment: null,
  parkedCarts: [],

  add: (p, variant, variantLabel) =>
    set((s) => {
      const variantId = variant?._id;
      const stock = variant
        ? variant.allowBackorder
          ? 999999
          : Math.max(0, variant.quantity ?? 0)
        : Math.max(0, p.quantity ?? 0);
      const lineId = variantId ? `${p._id}_${variantId}` : p._id;
      const idx = s.lines.findIndex((l) => l.id === lineId);
      if (idx >= 0) {
        const copy = s.lines.slice();
        copy[idx] = {
          ...copy[idx],
          qty: Math.min(copy[idx].qty + 1, stock),
        };
        return { lines: copy };
      }
      const name = p.title ?? "بدون اسم";

      const variantImg = (() => {
        if (variant?.images?.[0]?.fileUrl) return variant.images[0].fileUrl;
        if (p.options && variant) {
          for (const vo of variant.options) {
            const opt = p.options.find((o) => o._id === vo.option._id);
            if (!opt) continue;
            const val = opt.values.find((v) => v._id === vo._id);
            if (val?.image?.fileUrl) return val.image.fileUrl;
          }
        }
        return p.images?.[0]?.fileUrl;
      })();

      const variantPrice = variant?.pricing?.price ?? p.pricing?.price ?? 0;

      return {
        lines: [
          ...s.lines,
          {
            id: lineId,
            productId: p._id,
            name: variantLabel ? `${name} — ${variantLabel}` : name,
            sku:
              variant?.identification?.sku ??
              p.identification?.sku ??
              p.identification?.barcode ??
              "—",
            price: variantPrice,
            qty: 1,
            img: variantImg,
            stock,
            variantId,
            variantLabel,
            variantStock: Math.max(0, variant?.quantity ?? 0),
            unlimitedStock: variant ? variant.allowBackorder : false,
          },
        ],
      };
    }),

  setQty: (id, qty) =>
    set((s) => {
      if (qty <= 0) return { lines: s.lines.filter((l) => l.id !== id) };
      return {
        lines: s.lines.map((l) =>
          l.id === id
            ? { ...l, qty: l.unlimitedStock ? qty : Math.min(qty, l.stock) }
            : l,
        ),
      };
    }),

  removeLine: (id) => set((s) => ({ lines: s.lines.filter((l) => l.id !== id) })),

  clear: () =>
    set({
      lines: [],
      customer: null,
      discount: { type: "pct", value: 0 },
      customTax: null,
      note: "",
      posHandel: generateHandle(),
    }),

  park: () =>
    set((s) => {
      if (s.lines.length === 0) return s;
      const parked: ParkedCart = {
        id: `parked_${Date.now()}`,
        ticketId: s.ticketId,
        posHandel: s.posHandel,
        lines: s.lines.slice(),
        customer: s.customer,
        discount: s.discount,
        customTax: s.customTax,
        note: s.note,
        parkedAt: new Date().toISOString(),
      };
      return {
        lines: [],
        customer: null,
        discount: { type: "pct", value: 0 },
        customTax: null,
        note: "",
        ticketId: s.ticketId + 1,
        posHandel: generateHandle(),
        parkedCarts: [parked, ...s.parkedCarts],
      };
    }),

  unpark: (id) =>
    set((s) => {
      const idx = s.parkedCarts.findIndex((p) => p.id === id);
      if (idx < 0) return s;
      const parked = s.parkedCarts[idx];
      const autoParked =
        s.lines.length > 0
          ? {
              id: `parked_${Date.now()}`,
              ticketId: s.ticketId,
              posHandel: s.posHandel,
              lines: s.lines.slice(),
              customer: s.customer,
              discount: s.discount,
              customTax: s.customTax,
              note: s.note,
              parkedAt: new Date().toISOString(),
            }
          : null;
      return {
        lines: parked.lines,
        customer: parked.customer,
        discount: parked.discount,
        customTax: parked.customTax,
        note: parked.note,
        ticketId: parked.ticketId,
        posHandel: parked.posHandel,
        parkedCarts: [
          ...(autoParked ? [autoParked] : []),
          ...s.parkedCarts.filter((p) => p.id !== id),
        ],
      };
    }),

  deleteParked: (id) =>
    set((s) => ({
      parkedCarts: s.parkedCarts.filter((p) => p.id !== id),
    })),

  setCustomer: (customer) => set({ customer }),
  setDiscount: (discount) => set({ discount }),
  setCustomTax: (customTax) => set({ customTax }),
  setNote: (note) => set({ note }),

  finalizeSale: (payment, totals) =>
    set((s) => ({
      totalToday: s.totalToday + totals.total,
      txnsToday: s.txnsToday + 1,
      lastPayment: payment,
      lastSale: {
        lines: s.lines.slice(),
        totals,
        customer: s.customer,
        ticketId: s.ticketId,
        posHandel: s.posHandel,
      },
    })),

  startNewSale: () =>
    set((s) => ({
      ticketId: s.ticketId + 1,
      posHandel: generateHandle(),
      lines: [],
      customer: null,
      discount: { type: "pct", value: 0 },
      customTax: null,
      note: "",
      lastPayment: null,
      lastSale: null,
    })),
}));

/* ─── Dexie persistence ─── */

const persistCartToDexie = debounce(async (s: CartState) => {
  await db.cart.put({
    id: 1,
    ticketId: s.ticketId,
    posHandel: s.posHandel,
    lines: s.lines,
    customer: s.customer,
    discount: s.discount,
    customTax: s.customTax,
    note: s.note,
    totalToday: s.totalToday,
    txnsToday: s.txnsToday,
  });
  const scope = {
    app: useAuth.getState().app ?? undefined,
    locationId: useAuth.getState().locationId ?? undefined,
  };
  await db.parkedTickets.clear();
  if (s.parkedCarts.length > 0) {
    await db.parkedTickets.bulkPut(
      s.parkedCarts.map((pc) => ({
        id: pc.id,
        ticketId: pc.ticketId,
        posHandel: pc.posHandel,
        lines: pc.lines,
        customer: pc.customer,
        discount: pc.discount,
        customTax: pc.customTax,
        note: pc.note,
        parkedAt: pc.parkedAt,
        ...scope,
      })),
    );
  }
}, 300);

useCart.subscribe((s) => {
  persistCartToDexie(s);
});

/* ─── Hydration helpers ─── */

async function refreshCartLines(lines: CartLine[]): Promise<CartLine[]> {
  const products = await db.products
    .where("_id")
    .anyOf(lines.map((l) => l.productId))
    .toArray();
  const productMap = new Map(products.map((p) => [p._id, p]));

  return lines.map((line) => {
    const raw = productMap.get(line.productId);
    if (!raw) return line;
    const product = raw as unknown as Product;

    const variant = line.variantId
      ? product.variants?.find((v) => v._id === line.variantId)
      : undefined;

    const name = product.title ?? line.name;

    const img = (() => {
      if (variant?.images?.[0]?.fileUrl) return variant.images[0].fileUrl;
      if (product.options && variant) {
        for (const vo of variant.options) {
          const opt = (product.options ?? []).find((o) => o._id === vo.option._id);
          if (!opt) continue;
          const val = opt.values.find((v) => v._id === vo._id);
          if (val?.image?.fileUrl) return val.image.fileUrl;
        }
      }
      return product.images?.[0]?.fileUrl;
    })();

    const price = variant?.pricing?.price ?? product.pricing?.price ?? line.price;
    const sku =
      variant?.identification?.sku ??
      product.identification?.sku ??
      product.identification?.barcode ??
      line.sku;
    const stock = variant
      ? variant.allowBackorder
        ? 999999
        : Math.max(0, variant.quantity ?? 0)
      : Math.max(0, product.quantity ?? 0);

    return {
      ...line,
      name: line.variantLabel ? `${name} — ${line.variantLabel}` : name,
      sku,
      price,
      img,
      stock,
      variantStock: variant ? Math.max(0, variant.quantity ?? 0) : line.variantStock,
      unlimitedStock: variant ? variant.allowBackorder : line.unlimitedStock,
    };
  });
}

/* ─── Hydration on init ─── */

export const cartHydration = db.cart
  .get(1)
  .then(async (saved) => {
    if (!saved) return;
    const lines = await refreshCartLines(saved.lines);
    useCart.setState({
      ticketId: saved.ticketId,
      posHandel: saved.posHandel,
      lines,
      customer: saved.customer,
      discount: saved.discount,
      customTax: saved.customTax ?? null,
      note: saved.note,
      totalToday: saved.totalToday,
      txnsToday: saved.txnsToday,
    });
  })
  .then(() =>
    db.parkedTickets.toArray().then((parked) => {
      if (parked.length > 0) {
        useCart.setState({ parkedCarts: parked });
      }
    }),
  )
  .then(() => {
    const debouncedRefresh = debounce(async () => {
      const { lines } = useCart.getState();
      if (lines.length === 0) return;
      const updated = await refreshCartLines(lines);
      useCart.setState({ lines: updated });
    }, 500);
    liveQuery(() => db.products.count()).subscribe({
      next: () => debouncedRefresh(),
    });
  });

export function computeTotals(
  lines: CartLine[],
  discount: Discount,
  calculateVat = true,
  customTax: Discount | null = null,
): Totals {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let discountAmt = 0;
  if (discount.value > 0) {
    if (discount.type === "pct") discountAmt = subtotal * (discount.value / 100);
    else discountAmt = Math.min(subtotal, discount.value);
  }
  const taxable = Math.max(0, subtotal - discountAmt);
  let vat: number;
  if (customTax) {
    if (customTax.type === "pct") vat = taxable * (customTax.value / 100);
    else vat = customTax.value;
  } else {
    vat = calculateVat ? taxable * getTaxRate() : 0;
  }
  const total = taxable + vat;
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  return { subtotal, discountAmt, vat, total, itemCount, offers: null };
}
