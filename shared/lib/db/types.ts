import type { CartLine, Customer, Discount } from "@qumra/shared/lib/types";

export interface DbProduct {
  _id: string;
  title?: string;
  status?: string;
  pricing?: {
    price?: number;
    compareAtPrice?: number;
  };
  identification?: {
    sku?: string;
    barcode?: string;
  };
  images?: Array<{ _id?: string; fileUrl?: string }>;
  collections?: Array<{ _id: string; title?: string }>;
  quantity?: number;
  variants?: Array<{
    _id: string;
    pricing?: { price?: number; compareAtPrice?: number };
    identification?: { sku?: string; barcode?: string };
    images?: Array<{ _id?: string; fileUrl?: string }>;
    quantity: number;
    allowBackorder: boolean;
    trackQuantity: boolean;
  }>;
  options?: Array<{
    _id: string;
    name: string;
    values: Array<{ _id: string; label: string; value?: string | null }>;
  }>;
  variantsCount?: number;
  syncedAt: string;
}

export interface DbCollection {
  _id: string;
  title?: string;
  slug?: string;
  productCount?: number;
  image?: { fileUrl?: string } | null;
  status?: string;
  syncedAt: string;
}

export interface DbCustomer {
  _id: string;
  qid?: string;
  store?: string;
  verified?: boolean;
  blocked?: boolean;
  orderCount?: number;
  lastSeen?: string;
  createdAt?: string;
  updatedAt?: string;
  account?: {
    _id: string;
    fullname?: string;
    phone?: string;
    email?: string;
  } | null;
  syncedAt: string;
}

export interface DbOrder {
  posHandel: string;
  status: "pending" | "synced";
  payload: Record<string, unknown>;
  serverId?: string;
  app?: string;
  locationId?: string;
  createdAt: string;
  syncedAt?: string;
}

export interface DbParkedTicket {
  id: string;
  ticketId: number;
  posHandel: string;
  lines: CartLine[];
  customer: Customer | null;
  discount: Discount;
  customTax: Discount | null;
  note: string;
  parkedAt: string;
  app?: string;
  locationId?: string;
}

export interface DbCart {
  id: number;
  ticketId: number;
  posHandel: string;
  lines: CartLine[];
  customer: Customer | null;
  discount: Discount;
  customTax: Discount | null;
  note: string;
  totalToday: number;
  txnsToday: number;
}

export interface DbShift {
  id: number;
  shiftId: string | null;
  openedAt: string | null;
  openingFloat: number;
  moves: Array<{
    id: string;
    kind: "drop" | "pickup";
    amount: number;
    reason: string;
    time: string;
  }>;
  orders?: Array<{
    orderId: string;
    total: number;
    at: string;
  }>;
  cashMovements?: Array<{
    type: string;
    amount: number;
    paymentMethod?: string;
    reference?: string;
    note?: string;
    at: string;
  }>;
  localClosed?: boolean;
}

export interface DbServerShift {
  _id: string;
  store?: string;
  location?: string;
  cashier?: Record<string, unknown> | null;
  status?: string;
  openingBalance?: number;
  openedAt?: string;
  openedBy?: Record<string, unknown> | null;
  closedAt?: string | null;
  closedBy?: Record<string, unknown> | null;
  countedBalance?: number | null;
  expectedBalance?: number | null;
  difference?: number | null;
  openingNote?: string | null;
  closingNote?: string | null;
  cashMovements?: Array<Record<string, unknown>>;
  summary?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
  syncedAt: string;
}

export interface DbAuth {
  id: number;
  token: string | null;
  app: string | null;
  locationId: string | null;
  user: {
    id: string;
    name: string;
    role?: string;
    email?: string;
  } | null;
  posToken: string | null;
  operator: {
    id: string;
    firstName: string;
    lastName: string;
    isOwner: boolean;
    role: { id: string; title: string; key: string | null };
    scopes: string[];
  } | null;
}

export interface DbStore {
  _id: string;
  name?: string;
  subdomain?: string;
  logo?: { _id?: string; fileUrl?: string } | null;
  active?: boolean;
  syncedAt: string;
}

export interface DbLocation {
  _id: string;
  name: string;
  status: string;
  isPrimary: boolean;
  address1?: string | null;
  city?: { name?: string | null } | null;
  syncedAt: string;
}

export interface DbCountry {
  _id: string;
  name?: string;
  code?: string;
  phonekey?: string;
  image?: { imageUrl?: string; image?: string } | null;
  active?: boolean;
  syncedAt: string;
}

export interface DbCashMovement {
  id: string;
  shiftId: string;
  type: string;
  amount: number;
  at: string;
  paymentMethod?: string | null;
  reference?: string | null;
  note?: string | null;
  app?: string;
  locationId?: string;
  syncStatus: "pending" | "synced";
  syncedAt: string;
}

export interface DbMeta {
  key: string;
  value: string;
}

export type MutationAction =
  | "createOrder"
  | "updateOrder"
  | "returnOrder"
  | "parkOrder"
  | "unparkOrder"
  | "createShift"
  | "closeShift"
  | "addCashMovement"
  | "createCustomer";

export type MutationStatus = "pending" | "retrying" | "dead";

export interface DbMutation {
  id?: number;
  clientOpId: string;
  action: MutationAction;
  entityType: "order" | "shift" | "customer";
  entityId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  app?: string;
  locationId?: string;
  status?: MutationStatus;
  retryCount?: number;
  lastError?: string;
}
