import type { CartLine, Totals } from "./cart";
import type { Customer } from "./customer";

export type PaymentMethod = "card" | "cash" | "bank" | "split";

export interface PaymentResult {
  method: PaymentMethod;
  tendered: number;
  change: number;
  total: number;
}

export interface CompletedSale {
  lines: CartLine[];
  totals: Totals;
  customer: Customer | null;
  ticketId: number;
  posHandel: string;
}
