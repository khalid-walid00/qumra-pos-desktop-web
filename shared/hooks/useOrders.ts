import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import type { BackendOrder } from "@qumra/shared/lib/apis/order.api";
import { db } from "@qumra/shared/lib/db/qumra.db";

export type InvoiceStatus = "مكتملة" | "مرتجعة" | "ملغاة" | "قيد الانتظار";

export interface InvoiceItem {
  itemId: string;
  name: string;
  sku: string;
  qty: number;
  price: number;
  total: number;
  productId: string;
  variantId: string;
}

export interface Invoice {
  id: string;
  serverId?: string;
  shortId: string;
  posHandel: string;
  time: string;
  date: string;
  createdAt: string;
  customer: string;
  itemCount: number;
  items: InvoiceItem[];
  total: number;
  taxAmount: number;
  taxType?: string;
  taxValue?: number;
  method: string;
  methodKey: string;
  cashier: string;
  status: InvoiceStatus;
  isPaid: boolean;
  note?: string;
}

export interface OrdersPagination {
  totalItems: number;
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
}

function pad(n: number) {
  return n < 10 ? "0" + n : String(n);
}

function adapt(o: BackendOrder): Invoice {
  const d = o.createdAt ? new Date(o.createdAt) : new Date();
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const code = (o.orderStatus ?? o.status?.code ?? "").toLowerCase();
  const fin = (o.financialStatus ?? "").toLowerCase();

  let status: InvoiceStatus;
  if (code === "cancelled" || code === "voided" || code === "canceled") {
    status = "ملغاة";
  } else if (code === "refunded" || code === "returned" || fin === "refunded") {
    status = "مرتجعة";
  } else if (o.isPaid) {
    status = "مكتملة";
  } else {
    status = "قيد الانتظار";
  }

  const itemsCount = (o.items ?? []).reduce(
    (s, it) => s + Math.max(0, it.quantity ?? 1),
    0,
  );

  const orderItems: InvoiceItem[] = (o.items ?? []).map((it) => ({
    itemId: it._id ?? "",
    name: it.productData?.title ?? "—",
    sku: it.variantData?.options?.map((o) => o.label).join(" / ") ?? "—",
    qty: Math.max(0, it.quantity ?? 1),
    price: it.price ?? 0,
    total: it.totalPrice ?? (it.price ?? 0) * Math.max(0, it.quantity ?? 1),
    productId: it.productId ?? "",
    variantId: it.variantId ?? "",
  }));

  const methodPm = o.paymentMethod?.payment;
  const methodName = methodPm?.name ?? o.manualPayment?.name ?? o.paymentType ?? "—";
  const methodKey = (
    methodPm?.key ??
    o.manualPayment?.key ??
    o.paymentType ??
    ""
  ).toLowerCase();

  return {
    id: o.pos_handel ?? o._id,
    serverId: o._id,
    shortId: o.handel ?? o._id.slice(-6).toUpperCase(),
    posHandel: o.pos_handel ?? o.handel ?? o._id.slice(-6).toUpperCase(),
    time,
    date,
    createdAt: o.createdAt ?? d.toISOString(),
    customer: o.account?.account?.fullname ?? o.salesLead?.firstName ?? "زائر",
    itemCount: itemsCount,
    items: orderItems,
    total: o.totalPriceWithTax ?? o.totalPrice ?? 0,
    taxAmount: o.taxAmount ?? 0,
    taxType: o.taxType,
    taxValue: o.taxValue,
    method: methodName,
    methodKey,
    cashier: o.createdBy?.fullname ?? "—",
    status,
    isPaid: !!o.isPaid,
    note: o.note,
  };
}

export interface UseOrdersOptions {
  limit?: number;
  page?: number;
  orderStatus?: string;
  financialStatus?: string;
  isPaid?: boolean;
  handel?: string;
  filters?: { key: string; value: string }[];
}

export interface UseOrdersResult {
  data: Invoice[];
  pagination: OrdersPagination | null;
}

function dateFromIso(iso: string): string {
  return iso ? iso.slice(0, 10) : "";
}

function timeFromIso(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function extractLocalItems(p: Record<string, unknown> | undefined): InvoiceItem[] {
  const raw = p?._localItems as unknown;
  if (!Array.isArray(raw)) return [];
  return raw.map((it: Record<string, unknown>) => ({
    itemId: (it.id as string) ?? "",
    name: (it.name as string) ?? "—",
    sku: (it.variantLabel as string) ?? "—",
    qty: Math.max(0, (it.qty as number) ?? 1),
    price: (it.price as number) ?? 0,
    total: ((it.price as number) ?? 0) * Math.max(0, (it.qty as number) ?? 1),
    productId: (it.productId as string) ?? "",
    variantId: (it.variantId as string) ?? "",
  }));
}

function adaptFromDbOrder(o: import("@qumra/shared/lib/db/types").DbOrder): Invoice | null {
  const p = o.payload as Record<string, unknown> | undefined;
  const localMeta = p?._localMeta as
    | { totalPrice: number; totalPriceWithTax: number; taxAmount: number }
    | undefined;
  const pmtType = (p?._paymentMethodType as string) ?? "";
  const pmtInfo: Record<string, { name: string; key: string }> = {
    cash: { name: "نقدي", key: "cash" },
    card: { name: "بطاقة مدى/فيزا", key: "card" },
    bank: { name: "تحويل", key: "bank" },
    split: { name: "نقدي", key: "cash" },
  };
  const methodInfo = pmtInfo[pmtType] ?? { name: "—", key: "" };
  const localItems = extractLocalItems(p);

  if (o.status === "synced") {
    if (p && typeof p === "object" && !("_localMeta" in p)) {
      return adapt(p as unknown as BackendOrder);
    }
    const finStatusLocal = (p?.financialStatus as string) ?? "";
    const isReturnedLocal = finStatusLocal.toLowerCase() === "refunded";
    return {
      id: o.posHandel,
      serverId: o.serverId,
      shortId: o.posHandel.slice(-6).toUpperCase(),
      posHandel: o.posHandel,
      time: timeFromIso(o.createdAt),
      date: dateFromIso(o.createdAt),
      createdAt: o.createdAt,
      customer: "—",
      itemCount: localItems.length,
      items: localItems,
      total: localMeta?.totalPriceWithTax ?? 0,
      taxAmount: localMeta?.taxAmount ?? 0,
      taxType: (p?.taxType as string) ?? undefined,
      taxValue: (p?.taxValue as number) ?? (p?.tax as number) ?? undefined,
      method: methodInfo.name,
      methodKey: methodInfo.key,
      cashier: "—",
      status: isReturnedLocal ? "مرتجعة" : "مكتملة",
      isPaid: !isReturnedLocal,
    };
  }
  if (o.status === "pending") {
    const p = o.payload as Record<string, unknown> | undefined;
    const fin = ((p?.financialStatus as string) ?? "").toLowerCase();
    const isPaid = fin === "paid" || p?.isPaid === true;
    const code = (
      (p?.orderStatus as string) ??
      ((p?.status as Record<string, unknown> | undefined)?.code as string) ??
      ""
    ).toLowerCase();
    let status: InvoiceStatus;
    if (code === "cancelled" || code === "voided" || code === "canceled") {
      status = "ملغاة";
    } else if (code === "refunded" || code === "returned" || fin === "refunded") {
      status = "مرتجعة";
    } else if (isPaid) {
      status = "مكتملة";
    } else {
      status = "قيد الانتظار";
    }
    return {
      id: o.posHandel,
      serverId: o.serverId,
      shortId: o.posHandel.slice(-6).toUpperCase(),
      posHandel: o.posHandel,
      time: timeFromIso(o.createdAt),
      date: dateFromIso(o.createdAt),
      createdAt: o.createdAt,
      customer: "—",
      itemCount: localItems.length,
      items: localItems,
      total: localMeta?.totalPriceWithTax ?? 0,
      taxAmount: localMeta?.taxAmount ?? 0,
      taxType: (p?.taxType as string) ?? undefined,
      taxValue: (p?.taxValue as number) ?? (p?.tax as number) ?? undefined,
      method: methodInfo.name,
      methodKey: methodInfo.key,
      cashier: "—",
      status,
      isPaid,
    };
  }
  return null;
}

function matchStatus(payload: Record<string, unknown>, target: string): boolean {
  const orderStatus = (payload.orderStatus as string) ?? "";
  const statusCode =
    ((payload.status as Record<string, unknown> | undefined)?.code as string) ?? "";
  return (
    orderStatus.toLowerCase() === target.toLowerCase() ||
    statusCode.toLowerCase() === target.toLowerCase()
  );
}

function matchFinancialStatus(payload: Record<string, unknown>, target: string): boolean {
  const fs = (payload.financialStatus as string) ?? "";
  return fs.toLowerCase() === target.toLowerCase();
}

function matchHandel(posHandel: string, query: string): boolean {
  return posHandel.toLowerCase().includes(query.toLowerCase());
}

const DEFAULT_PAGE_SIZE = 50;

async function queryOffline(opts: UseOrdersOptions): Promise<UseOrdersResult> {
  const {
    limit = DEFAULT_PAGE_SIZE,
    page = 1,
    handel,
    orderStatus,
    financialStatus,
    filters,
  } = opts;

  const all = await db.orders.toArray();

  let filtered = all;

  if (handel) {
    filtered = filtered.filter((o) => matchHandel(o.posHandel, handel));
  }

  if (orderStatus) {
    filtered = filtered.filter((o) => {
      if (o.status !== "synced") return false;
      return matchStatus(o.payload as Record<string, unknown>, orderStatus);
    });
  }

  if (financialStatus) {
    filtered = filtered.filter((o) => {
      if (o.status !== "synced") return false;
      return matchFinancialStatus(o.payload as Record<string, unknown>, financialStatus);
    });
  }

  const dateFrom = filters?.find((f) => f.key === "dateFrom")?.value;
  const dateTo = filters?.find((f) => f.key === "dateTo")?.value;

  if (dateFrom) {
    const fromMs = new Date(dateFrom + "T00:00:00.000Z").getTime();
    if (!isNaN(fromMs)) {
      filtered = filtered.filter((o) => new Date(o.createdAt).getTime() >= fromMs);
    }
  }
  if (dateTo) {
    const toMs = new Date(dateTo + "T23:59:59.999Z").getTime();
    if (!isNaN(toMs)) {
      filtered = filtered.filter((o) => new Date(o.createdAt).getTime() <= toMs);
    }
  }

  filtered.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const totalItems = filtered.length;
  const totalPages = limit > 0 ? Math.ceil(totalItems / limit) : 1;
  const start = (page - 1) * limit;
  const paged = filtered.slice(start, start + limit);

  const invoices = paged.map(adaptFromDbOrder).filter(Boolean) as Invoice[];

  return {
    data: invoices,
    pagination: {
      totalItems,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
    },
  };
}

export function useOrders(opts: UseOrdersOptions = {}) {
  const { limit = DEFAULT_PAGE_SIZE, page = 1 } = opts;
  const [data, setData] = useState<Invoice[]>([]);
  const [pagination, setPagination] = useState<OrdersPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const { handel, orderStatus, financialStatus, isPaid, filters } = opts;

  useEffect(() => {
    const sub = liveQuery(() =>
      queryOffline({
        handel,
        orderStatus,
        financialStatus,
        isPaid,
        filters,
        limit,
        page,
      }),
    ).subscribe({
      next: (res) => {
        setData(res.data);
        setPagination(res.pagination);
        setIsLoading(false);
      },
      error: () => setIsLoading(false),
    });
    return () => sub.unsubscribe();
  }, [handel, orderStatus, financialStatus, isPaid, filters, limit, page]);

  return { data, pagination, isLoading };
}
