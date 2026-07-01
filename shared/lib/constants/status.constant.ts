export const INVOICE_STATUS = {
  COMPLETED: "مكتملة",
  RETURNED: "مرتجعة",
  CANCELLED: "ملغاة",
  PENDING: "قيد الانتظار",
} as const;

export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

export const SHIFT_STATUS = {
  OPEN: "OPEN",
} as const;

export const ORDER_STATUS = {
  CONFIRMED: "confirmed",
  CANCELLED: "cancelled",
  PARKED: "parked",
} as const;

export const FINANCIAL_STATUS = {
  PAID: "paid",
  REFUNDED: "refunded",
} as const;

export const CASH_MOVEMENT_KIND = {
  DROP: "drop",
  PICKUP: "pickup",
} as const;

export const CASH_MOVEMENT_TYPE = {
  WITHDRAWAL: "WITHDRAWAL",
  DEPOSIT: "DEPOSIT",
  SALE: "SALE",
} as const;

export const API_PAYMENT_METHOD = {
  CASH: "CASH",
  CARD: "CARD",
  TRANSFER: "TRANSFER",
} as const;

export const DISCOUNT_TYPE = {
  PERCENTAGE: "pct",
  AMOUNT: "amount",
} as const;

export const DB_ORDER_STATUS = {
  PENDING: "pending",
  SYNCED: "synced",
} as const;
