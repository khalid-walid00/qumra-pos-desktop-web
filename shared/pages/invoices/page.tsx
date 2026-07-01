import { useEffect, useState, useRef } from "react";
import type { ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { getTaxRate } from "@qumra/shared/lib/db/tax";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { PageShell } from "@qumra/shared/components/layout/PageShell";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { printTable } from "@qumra/shared/lib/utils/print-table";
import { ReceiptPaper, type ReceiptPaperHandle } from "@qumra/shared/components/custom/ReceiptPaper";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import {
  useOrders,
  type Invoice,
  type InvoiceStatus,
  type UseOrdersOptions,
} from "@qumra/shared/hooks/useOrders";
import { returnOrderLocally } from "@qumra/shared/hooks/useReturnOrder";
import { updateOrderLocally } from "@qumra/shared/hooks/useUpdateOrder";
import { useCart } from "@qumra/shared/lib/stores/cart";
import { cn } from "@qumra/shared/lib/utils/cn";
import { RemoveItemsModal } from "@qumra/shared/components/custom/RemoveItemsModal";
import type { ParkedCart } from "@qumra/shared/lib/types";

type TabId = "today" | "completed" | "returns" | "voided" | "parked";

const TAB_FILTER: Record<Exclude<TabId, "today">, Partial<UseOrdersOptions>> = {
  completed: { orderStatus: "confirmed" },
  returns: { financialStatus: "refunded" },
  voided: { orderStatus: "cancelled" },
  parked: { orderStatus: "parked" },
};

const STATUS_BADGE: Record<InvoiceStatus, string> = {
  مكتملة: "bg-success/10 text-success",
  مرتجعة: "bg-warning/10 text-warning",
  ملغاة: "bg-destructive/10 text-destructive",
  "قيد الانتظار": "bg-muted text-muted-foreground",
};

const STATUS_I18N: Record<InvoiceStatus, string> = {
  مكتملة: "invoices.statusCompleted",
  مرتجعة: "invoices.statusReturned",
  ملغاة: "invoices.statusCancelled",
  "قيد الانتظار": "invoices.statusPending",
};

const METHOD_I18N: Record<string, string> = {
  cash: "payment.method.cash",
  card: "payment.method.card",
  bank: "payment.method.bank",
  split: "payment.method.split",
};

const AR_VISITOR = "زائر";

function toParkedInvoice(pc: ParkedCart, visitorLabel: string): Invoice {
  const itemCount = pc.lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = pc.lines.reduce((s, l) => s + l.price * l.qty, 0);
  const time = new Date(pc.parkedAt).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const date = new Date(pc.parkedAt).toLocaleDateString("ar-SA");
  return {
    id: pc.id,
    shortId: String(pc.ticketId),
    posHandel: pc.posHandel ?? String(pc.ticketId),
    time,
    date,
    createdAt: pc.parkedAt,
    customer: pc.customer?.account?.fullname ?? visitorLabel,
    itemCount,
    items: pc.lines.map((l) => ({
      itemId: "",
      name: l.name,
      sku: l.sku,
      qty: l.qty,
      price: l.price,
      total: l.price * l.qty,
      productId: l.productId,
      variantId: l.variantId ?? "",
    })),
    total: subtotal,
    taxAmount: 0,
    method: "—",
    methodKey: "",
    cashier: "—",
    status: "قيد الانتظار",
    isPaid: false,
    note: pc.note || undefined,
  };
}

export default function InvoicesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const cart = useCart();
  const tab = (searchParams.get("tab") as TabId) || "today";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const tabFilter =
    tab === "today"
      ? {
          filters: [
            { key: "dateFrom", value: todayStr },
            { key: "dateTo", value: todayStr },
          ],
        }
      : TAB_FILTER[tab];
  const orders = useOrders({
    page,
    ...tabFilter,
    ...(debouncedQ ? { handel: debouncedQ } : {}),
  });

  const invoices = orders.data ?? [];
  const pagination = orders.pagination;

  const parkedInvoices: Invoice[] = cart.parkedCarts.map((pc) =>
    toParkedInvoice(pc, t("invoices.visitor")),
  );

  const displayList = tab === "parked" ? [...parkedInvoices, ...invoices] : invoices;
  const visibleCount = displayList.length;
  const selected = selectedId
    ? (displayList.find((o) => o.id === selectedId) ?? null)
    : null;

  return (
    <PageShell
      title={t("invoices.title")}
      subtitle={t("invoices.todaySubtitle")}
      tabs={[
        { id: "today", label: t("invoices.filterToday") },
        { id: "completed", label: t("invoices.filterCompleted") },
        { id: "returns", label: t("invoices.filterReturns") },
        { id: "voided", label: t("invoices.filterVoided") },
        { id: "parked", label: t("invoices.filterParked") },
      ]}
      activeTab={tab}
      onTab={(id) => {
        setSearchParams({ tab: id }, { replace: true });
        setPage(1);
        setSelectedId(null);
        setQ("");
        setDebouncedQ("");
      }}
      actions={
        <>
          <Btn
            variant="default"
            icon={<Icons.Printer size={16} />}
            onClick={() => {
              printTable(
                t("invoices.reportTitle"),
                [
                  t("invoices.ref"),
                  t("invoices.time"),
                  t("invoices.customer"),
                  t("invoices.cashier"),
                  t("invoices.pieces"),
                  t("invoices.payment"),
                  t("invoices.total"),
                  t("invoices.status"),
                ],
                displayList.map((inv) => [
                  `#${inv.posHandel}`,
                  inv.time,
                  inv.customer === AR_VISITOR ? t("invoices.visitor") : inv.customer,
                  inv.cashier,
                  String(inv.itemCount),
                  inv.methodKey && METHOD_I18N[inv.methodKey]
                    ? t(METHOD_I18N[inv.methodKey])
                    : inv.method,
                  `${fmtSAR(inv.total)} ${t("common.currency")}`,
                  t(STATUS_I18N[inv.status]),
                ]),
              );
            }}
          >
            {t("invoices.printReport")}
          </Btn>
          <Btn
            variant="primary"
            icon={<Icons.Plus size={16} />}
            onClick={() => {
              if (cart.lines.length > 0) cart.park();
              navigate("/pos");
            }}
          >
            {t("invoices.newSale")}
          </Btn>
        </>
      }
    >
      <div
        className={cn(
          "grid items-start gap-4",
          selected ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "grid-cols-1",
        )}
      >
        <div>
          <div className="mb-3 flex items-center gap-2.5">
            <div className="border-border bg-card flex h-[42px] max-w-[380px] flex-1 items-center rounded-xl border px-3.5">
              <Icons.Search size={16} className="text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={t("invoices.searchPlaceholder")}
                className="placeholder:text-muted-foreground flex-1 bg-transparent px-3 text-[13px] outline-none"
              />
            </div>
            <div className="flex-1" />
            <span className="text-muted-foreground text-xs">
              {pagination?.totalItems != null
                ? t("invoices.invoiceCount", { count: pagination.totalItems })
                : "—"}
              {pagination && pagination.totalPages > 1 && (
                <span className="text-muted-foreground/60">
                  {" · "}
                  {t("invoices.pageInfo", {
                    current: pagination.currentPage,
                    total: pagination.totalPages,
                  })}
                </span>
              )}
            </span>
          </div>

          <div className="border-border bg-card overflow-hidden rounded-2xl border">
            {orders.isLoading && invoices.length === 0 ? (
              <div className="text-muted-foreground py-16 text-center">
                <div className="loader mx-auto mb-3" />
                <div className="text-[13px]">{t("invoices.loading")}</div>
              </div>
            ) : visibleCount === 0 ? (
              <div className="text-muted-foreground py-16 text-center text-sm">
                {t("invoices.noInvoicesInTab")}
              </div>
            ) : (
              <InvoicesList
                list={displayList}
                onPick={(inv) => setSelectedId(inv.id)}
                selectedId={selected?.id}
              />
            )}

            {pagination && pagination.totalPages > 1 && invoices.length > 0 && (
              <div className="border-border flex items-center justify-between border-t px-5 py-3">
                <div className="flex gap-1.5">
                  <Btn
                    variant="ghost"
                    size="sm"
                    disabled={page <= 1 || orders.isLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    icon={<Icons.ArrowRight size={14} />}
                  >
                    {t("invoices.previous")}
                  </Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    disabled={!pagination.hasNextPage || orders.isLoading}
                    onClick={() => setPage((p) => p + 1)}
                    iconRight={<Icons.ArrowLeft size={14} />}
                  >
                    {t("invoices.next")}
                  </Btn>
                </div>
              </div>
            )}
          </div>
        </div>

        {selected && (
          <InvoiceDetail invoice={selected} onClose={() => setSelectedId(null)} />
        )}
      </div>
    </PageShell>
  );
}

interface InvoicesListProps {
  list: Invoice[];
  onPick: (i: Invoice) => void;
  selectedId?: string;
}

function InvoicesList({ list, onPick, selectedId }: InvoicesListProps) {
  const { t } = useTranslation();
  const grid =
    "grid-cols-[110px_70px_minmax(140px,1.6fr)_110px_70px_100px_110px_90px] min-w-[820px]";
  return (
    <div className="overflow-x-auto">
      <div
        className={cn(
          "border-border bg-muted/50 text-muted-foreground grid gap-2.5 border-b px-5 py-2.5 text-[11px] tracking-wider",
          grid,
        )}
      >
        <span>{t("invoices.ref")}</span>
        <span>{t("invoices.time")}</span>
        <span>{t("invoices.customer")}</span>
        <span>{t("invoices.cashier")}</span>
        <span className="text-center">{t("invoices.pieces")}</span>
        <span>{t("invoices.payment")}</span>
        <span className="text-start">{t("invoices.total")}</span>
        <span>{t("invoices.status")}</span>
      </div>
      {list.map((inv) => {
        const isSelected = inv.id === selectedId;
        return (
          <button
            key={inv.id}
            onClick={() => onPick(inv)}
            className={cn(
              "focus-ring border-border grid w-full items-center gap-2.5 border-b px-5 py-3 text-start text-[13px] transition-colors last:border-b-0",
              grid,
              isSelected
                ? "bg-primary/10 border-e-primary border-e-[3px]"
                : "bg-card hover:bg-accent border-e-[3px] border-e-transparent",
            )}
          >
            <span className="mono text-primary font-semibold">#{inv.posHandel}</span>
            <span className="mono text-muted-foreground text-xs">{inv.time}</span>
            <span className="text-foreground/80 truncate">
              {inv.customer === AR_VISITOR ? t("invoices.visitor") : inv.customer}
            </span>
            <span className="text-muted-foreground text-xs">{inv.cashier}</span>
            <span className="tabular text-foreground/80 text-center">
              {inv.itemCount}
            </span>
            <span className="text-muted-foreground text-xs">
              {inv.methodKey && METHOD_I18N[inv.methodKey]
                ? t(METHOD_I18N[inv.methodKey])
                : inv.method}
            </span>
            <span className="tabular text-start font-semibold">
              {fmtSAR(inv.total)}{" "}
              <span className="text-muted-foreground text-[10px] font-medium">
                {t("common.currency")}
              </span>
            </span>
            <span
              className={cn(
                "w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                STATUS_BADGE[inv.status],
              )}
            >
              {t(STATUS_I18N[inv.status])}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface InvoiceDetailProps {
  invoice: Invoice;
  onClose: () => void;
}

function InvoiceDetail({ invoice, onClose }: InvoiceDetailProps) {
  const { t } = useTranslation();
  const receiptRef = useRef<ReceiptPaperHandle>(null);
  const queryClient = useQueryClient();
  const [returnLoading, setReturnLoading] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const navigate = useNavigate();
  const cart = useCart();
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const isParked = invoice.id.startsWith("parked_");
  const subtotal = invoice.items.reduce((s, l) => s + l.total, 0);
  const vat = invoice.taxAmount;

  const { app: storeApp, locationId, operator } = useAuth();
  const appRow = useLiveQuery(() => db.meta.get("app_data"));
  const currentStore = useLiveQuery(
    () => (storeApp ? db.stores.get(storeApp) : undefined),
    [storeApp],
  );
  const location = useLiveQuery(
    () => (locationId ? db.locations.get(locationId) : undefined),
    [locationId],
  );

  const parsedApp = appRow?.value
    ? (JSON.parse(appRow.value) as { name?: string; logoUrl?: string })
    : undefined;
  const invStoreName = parsedApp?.name ?? currentStore?.name;
  const invLogoUrl = parsedApp?.logoUrl;
  const invStoreAddr = [location?.address1, location?.city?.name]
    .filter(Boolean)
    .join(" — ");
  const invCashierName = operator
    ? `${operator.firstName} ${operator.lastName}`
    : undefined;
  const invVatLabel = `ض. القيمة المضافة ${Math.round(getTaxRate() * 100)}%`;

  return (
    <aside className="anim-fade border-border bg-card sticky top-0 flex h-fit max-h-[calc(100vh-10rem)] flex-col self-start rounded-2xl border">
      <div className="border-border flex items-center gap-2.5 border-b px-4 py-3.5">
        {/* same header */}
        <div className="bg-primary/10 text-primary grid size-9 place-items-center rounded-lg">
          <Icons.Receipt size={18} />
        </div>
        <div className="flex-1">
          <div className="mono text-primary text-[13px] font-semibold">
            #{invoice.posHandel}
          </div>
          <div className="text-muted-foreground text-[11px]">
            {invoice.time}
            {invoice.cashier !== "—" ? <> · {invoice.cashier}</> : ""}
          </div>
        </div>
        <button
          onClick={onClose}
          className="bg-muted text-muted-foreground hover:bg-accent grid size-[30px] place-items-center rounded-lg"
        >
          <Icons.Close size={14} />
        </button>
      </div>

      <div className="border-border shrink-0 border-b px-4 py-3.5">
        <Row
          label={t("invoices.customer")}
          value={
            invoice.customer === AR_VISITOR ? t("invoices.visitor") : invoice.customer
          }
        />
        <Row
          label={t("invoices.paymentMethod")}
          value={
            invoice.methodKey && METHOD_I18N[invoice.methodKey]
              ? t(METHOD_I18N[invoice.methodKey])
              : invoice.method
          }
        />
        <Row
          label={t("invoices.status")}
          value={
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                STATUS_BADGE[invoice.status],
              )}
            >
              {t(STATUS_I18N[invoice.status])}
            </span>
          }
        />
        {invoice.note && <Row label={t("invoices.note")} value={invoice.note} />}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5">
        <div className="text-muted-foreground mb-2 text-[11px]">
          {t("invoices.items")}
        </div>
        {invoice.items.map((l, i) => (
          <div key={i} className="flex justify-between py-1.5 text-[13px]">
            <div>
              <div className="text-foreground">{l.name}</div>
              <div className="mono text-muted-foreground text-[11px]">
                {l.qty} × {fmtSAR(l.price)}
                {l.sku !== "—" && <span className="me-1.5"> · {l.sku}</span>}
              </div>
            </div>
            <div className="tabular font-semibold">{fmtSAR(l.total)}</div>
          </div>
        ))}
      </div>

      <div className="border-border shrink-0 border-t px-4 py-3.5">
        <Row
          label={t("invoices.subtotal")}
          value={`${fmtSAR(subtotal)} ${t("common.currency")}`}
        />
        <Row
          label={t("invoices.vatLabel")}
          value={`${fmtSAR(vat)} ${t("common.currency")}`}
          mute
        />
        <div className="border-border mt-1.5 flex justify-between border-t pt-2 text-base font-semibold">
          <span>{t("invoices.total")}</span>
          <span className="tabular text-primary">
            {fmtSAR(invoice.total)}{" "}
            <span className="text-muted-foreground text-[11px]">
              {t("common.currency")}
            </span>
          </span>
        </div>
      </div>

      <div className="hidden">
        <ReceiptPaper
          ref={receiptRef}
          lines={invoice.items}
          subtotal={subtotal}
          discountAmt={0}
          vat={vat}
          total={invoice.total}
          paymentMethod={invoice.method}
          posHandel={invoice.posHandel}
          customerName={
            invoice.customer !== t("invoices.visitor") ? invoice.customer : undefined
          }
          storeName={invStoreName}
          storeAddress={invStoreAddr}
          cashierName={invCashierName}
          vatLabel={invVatLabel}
          logoUrl={invLogoUrl}
        />
      </div>

      <div className="flex shrink-0 flex-col gap-2 p-3 pt-0">
        {isParked ? (
          <Btn
            variant="primary"
            full
            icon={<Icons.Plus size={14} />}
            onClick={() => {
              cart.unpark(invoice.id);
              navigate("/pos");
            }}
          >
            {t("invoices.resume")}
          </Btn>
        ) : (
          <>
            <Btn
              variant="default"
              full
              icon={<Icons.Printer size={14} />}
              onClick={() => receiptRef.current?.print()}
            >
              {t("invoices.printReceipt")}
            </Btn>
            {(invoice.status === "مكتملة" || invoice.status === "قيد الانتظار") && (
              <div className="flex gap-2">
                <Btn
                  variant="default"
                  full
                  icon={<Icons.Settings size={14} />}
                  onClick={() => setShowRemoveModal(true)}
                >
                  {t("common.edit")}
                </Btn>
                {invoice.status === "مكتملة" && (
                  <Btn
                    variant="danger"
                    full
                    icon={<Icons.Undo size={14} />}
                    disabled={returnLoading}
                    onClick={async () => {
                      if (!confirm(t("invoices.confirmReturn"))) return;
                      setReturnLoading(true);
                      try {
                        await returnOrderLocally(invoice.id);
                        queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
                        queryClient.invalidateQueries({
                          queryKey: [QUERY_KEYS.orders, "dailyStats"],
                        });
                      } finally {
                        setReturnLoading(false);
                      }
                    }}
                  >
                    {returnLoading
                      ? t("invoices.returning")
                      : t("invoices.returnInvoice")}
                  </Btn>
                )}
              </div>
            )}
          </>
        )}
        <RemoveItemsModal
          open={showRemoveModal}
          onClose={() => setShowRemoveModal(false)}
          isPending={updateLoading}
          items={invoice.items}
          onConfirm={async (updatedItems) => {
            const items = updatedItems.map((item) => ({
              productId: item.productId,
              variantId: item.variantId || null,
              quantity: item.quantity,
              ...("unitPrice" in item ? { unitPrice: item.unitPrice } : {}),
            }));
            setUpdateLoading(true);
            try {
              await updateOrderLocally(invoice.id, { items });
              queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
              queryClient.invalidateQueries({
                queryKey: [QUERY_KEYS.orders, "dailyStats"],
              });
              setShowRemoveModal(false);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : t("invoices.updateFailed"));
            } finally {
              setUpdateLoading(false);
            }
          }}
          onReturnAll={async () => {
            if (!confirm(t("invoices.confirmReturn"))) return;
            setReturnLoading(true);
            try {
              await returnOrderLocally(invoice.id);
              queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
              queryClient.invalidateQueries({
                queryKey: [QUERY_KEYS.orders, "dailyStats"],
              });
              setShowRemoveModal(false);
            } finally {
              setReturnLoading(false);
            }
          }}
        />
      </div>
    </aside>
  );
}

interface RowProps {
  label: string;
  value: ReactNode;
  mute?: boolean;
}

function Row({ label, value, mute }: RowProps) {
  return (
    <div className="flex justify-between py-1 text-[13px]">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(mute ? "text-muted-foreground" : "text-foreground font-medium")}
      >
        {value}
      </span>
    </div>
  );
}
