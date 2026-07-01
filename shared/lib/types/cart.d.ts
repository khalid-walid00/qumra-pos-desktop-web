import type { Customer } from "./customer";

export interface CartLine {
  id: string;
  productId: string;
  name: string;
  sku: string;
  price: number;
  qty: number;
  img?: string;
  stock: number;
  variantId?: string;
  variantLabel?: string;
  variantStock?: number;
  unlimitedStock?: boolean;
}

export type DiscountType = "pct" | "amount";

export interface Discount {
  type: DiscountType;
  value: number;
}

export interface ParkedTicket {
  id: string;
  customer: string;
  items: number;
  total: number;
  time: string;
}

export interface ParkedCart {
  id: string;
  ticketId: number;
  lines: CartLine[];
  customer: Customer | null;
  discount: Discount;
  customTax: Discount | null;
  note: string;
  parkedAt: string;
  posHandel: string;
}

export interface Totals {
  subtotal: number;
  discountAmt: number;
  vat: number;
  total: number;
  itemCount: number;
  offers: CalculatedOfferGroup | null;
}

export interface CalculatedOfferGroup {
  applied?: CalculatedOffer[];
  hasOffers?: boolean;
  totalDiscount?: number;
}

export interface CalculatedOffer {
  offerId?: string;
  title?: string;
  type?: string;
  method?: string;
  discountsTotal?: number;
  freeItemsTotalQty?: number;
}
