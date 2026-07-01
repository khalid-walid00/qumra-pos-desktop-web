import type { PaymentMethod } from "@qumra/shared/lib/types";

export interface PaymentMethodDef {
  id: PaymentMethod;
  label: string;
  sub: string;
  /** Lucide icon name on the Icons shim (e.g. 'Cash', 'Card', 'Bank', 'Split'). */
  icon: "Cash" | "Card" | "Bank" | "Split";
}

export const PAYMENT_METHODS: PaymentMethodDef[] = [
  { id: "cash", label: "نقداً", sub: "دفع كاش", icon: "Cash" },
  { id: "card", label: "بطاقة مدى/فيزا", sub: "قارئ البطاقة", icon: "Card" },
  { id: "bank", label: "تحويل بنكي", sub: "STC Pay · Apple Pay", icon: "Bank" },
  { id: "split", label: "دفع مقسّم", sub: "بطاقة + نقدي", icon: "Split" },
];

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = "cash";
