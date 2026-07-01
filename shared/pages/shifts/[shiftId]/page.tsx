import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { PageShell, SectionCard } from "@qumra/shared/components/layout/PageShell";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { fmtSAR, fmtDate, fmtTime, fmtDuration } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import { useShiftById } from "@qumra/shared/hooks/useShiftMutations";

interface MoveEntry {
  time: string;
  timeIso: string | undefined;
  kind: "sale" | "withdraw" | "deposit" | "return" | "opening" | "close";
  id: string;
  who: string;
  amount: number;
  note: string;
}

function kindClass(k: MoveEntry["kind"]) {
  if (k === "opening" || k === "close") return "bg-primary/10 text-primary";
  if (k === "withdraw" || k === "return") return "bg-destructive/10 text-destructive";
  if (k === "deposit") return "bg-success/10 text-success";
  return "bg-muted text-foreground/80";
}

export default function ShiftDetailPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const { shiftId } = useParams<{ shiftId: string }>();
  const { data: shift, isLoading, isError } = useShiftById(shiftId ?? null);

  const summary = shift?.summary;
  const drawer = summary?.drawer;
  const sales = summary?.sales;
  const cashMovements = useMemo(() => shift?.cashMovements ?? [], [shift]);
  const isClosed = shift?.status === "CLOSED";

  const diff = shift?.difference;
  const isSurplus = diff != null && diff > 0;
  const isShortage = diff != null && diff < 0;

  const totalSales =
    sales?.total ??
    cashMovements
      .filter((cm) => cm.type === "SALE")
      .reduce((s, cm) => s + (cm.amount ?? 0), 0);

  const allMoves: MoveEntry[] = useMemo(() => {
    const items: MoveEntry[] = [];
    const cashierName = shift?.cashier?.fullname ?? "—";

    if (shift) {
      items.push({
        time: fmtTime(shift.openedAt),
        timeIso: shift.openedAt,
        kind: "opening",
        id: "OPEN",
        who: shift.openedBy?.fullname ?? cashierName,
        amount: shift.openingBalance ?? 0,
        note: t("shift.noteOpening"),
      });
    }

    for (const cm of cashMovements) {
      if (cm.type === "OPEN" || cm.type === "CLOSE") continue;
      const kind =
        cm.type === "SALE"
          ? "sale"
          : cm.type === "REFUND"
            ? "return"
            : cm.type === "DEPOSIT"
              ? "deposit"
              : cm.type === "WITHDRAWAL"
                ? "withdraw"
                : "sale";
      items.push({
        time: cm.at ? fmtTime(cm.at) : "—",
        timeIso: cm.at ?? shift?.openedAt,
        kind: kind as MoveEntry["kind"],
        id: cm.reference ?? cm._id ?? "—",
        who: cm.by?.fullname ?? cashierName,
        amount:
          cm.type === "WITHDRAWAL" || cm.type === "REFUND"
            ? -(cm.amount ?? 0)
            : (cm.amount ?? 0),
        note: cm.note ?? "",
      });
    }

    if (isClosed && shift?.closedAt) {
      items.push({
        time: fmtTime(shift.closedAt),
        timeIso: shift.closedAt,
        kind: "close",
        id: "CLOSE",
        who: shift.closedBy?.fullname ?? cashierName,
        amount: shift.countedBalance ?? 0,
        note: shift.closingNote ?? "",
      });
    }

    items.sort((a, b) => {
      const tA = a.timeIso ? new Date(a.timeIso).getTime() : 0;
      const tB = b.timeIso ? new Date(b.timeIso).getTime() : 0;
      return tB - tA;
    });
    return items;
  }, [shift, cashMovements, isClosed, t, lang]);

  if (isLoading) {
    return (
      <PageShell title={t("shifts.detailTitle")}>
        <div className="text-muted-foreground py-20 text-center text-sm">
          {t("common.loading")}
        </div>
      </PageShell>
    );
  }

  if (isError || !shift) {
    return (
      <PageShell
        title={t("shifts.detailTitle")}
        actions={
          <Btn
            variant="ghost"
            size="sm"
            icon={<Icons.ArrowRight size={16} />}
            onClick={() => navigate("/shifts")}
          >
            {t("shifts.backToList")}
          </Btn>
        }
      >
        <div className="border-border bg-card flex flex-col items-center gap-3.5 rounded-2xl border px-10 py-16 text-center">
          <div className="bg-destructive/10 text-destructive grid size-16 place-items-center rounded-2xl">
            <Icons.WifiOff size={28} />
          </div>
          <div className="text-foreground text-lg font-semibold">
            {t("shifts.notFound")}
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title={t("shifts.detailTitle")}
      subtitle={`${fmtDate(shift.openedAt, lang)} · ${shift.cashier?.fullname ?? "—"}`}
      actions={
        <Btn
          variant="ghost"
          size="sm"
          icon={<Icons.ArrowRight size={16} />}
          onClick={() => navigate("/shifts")}
        >
          {t("shifts.backToList")}
        </Btn>
      }
    >
      {/* Hero */}
      <div
        className={cn(
          "relative mb-4 flex flex-wrap items-center gap-6 overflow-hidden rounded-2xl p-5",
          isClosed
            ? "bg-muted text-foreground"
            : "from-primary to-primary/70 text-primary-foreground bg-gradient-to-br",
        )}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 85% 20%, rgba(255,255,255,.08), transparent 50%)",
          }}
        />
        <div className="flex min-w-[240px] flex-1 items-center gap-3">
          <span
            className={cn(
              "size-3 shrink-0 rounded-full ring-4",
              isClosed
                ? "bg-muted-foreground ring-muted-foreground/20"
                : "bg-success ring-success/30",
            )}
          />
          <div>
            <div className="text-[13px] opacity-70">
              {isClosed ? t("shift.status_closed") : t("shift.status_open")}
            </div>
            <div className="mt-0.5 text-lg font-semibold">
              {fmtDuration(shift.openedAt, shift.closedAt, lang)}
            </div>
          </div>
        </div>
        <div className="flex gap-6">
          <Stat
            label={t("shifts.openedAt")}
            value={`${fmtDate(shift.openedAt, lang)} ${fmtTime(shift.openedAt, lang)}`}
            small
          />
          {isClosed && shift.closedAt && (
            <Stat
              label={t("shifts.closedAt")}
              value={`${fmtDate(shift.closedAt, lang)} ${fmtTime(shift.closedAt, lang)}`}
              small
            />
          )}
          <Stat label={t("shift.transactionCount")} value={sales?.ordersCount ?? 0} />
          <Stat
            label={t("shift.totalSales")}
            value={`${fmtSAR(totalSales)} ${t("common.currency")}`}
          />
        </div>
      </div>

      {/* Difference banner for closed shifts */}
      {isClosed && diff != null && (
        <div
          className={cn(
            "mb-4 flex items-center gap-3 rounded-2xl px-5 py-4 text-sm font-semibold",
            isSurplus
              ? "bg-success/10 text-success"
              : isShortage
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-muted-foreground",
          )}
        >
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl text-lg",
              isSurplus
                ? "bg-success/20"
                : isShortage
                  ? "bg-destructive/20"
                  : "bg-muted-foreground/10",
            )}
          >
            {isSurplus ? "+" : isShortage ? "−" : "="}
          </span>
          <div className="flex flex-1 items-baseline justify-between">
            <span>
              {isSurplus
                ? t("shift.surplus")
                : isShortage
                  ? t("shift.shortage")
                  : t("shift.matched")}
            </span>
            <span className="tabular text-lg">
              {isSurplus ? "+" : isShortage ? "−" : ""}
              {fmtSAR(Math.abs(diff))} {t("common.currency")}
            </span>
          </div>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Cash drawer */}
        <SectionCard title={t("shift.cashDrawer")}>
          <div className="flex flex-col gap-1">
            <CashRow
              label={t("shift.openingBalance")}
              value={drawer?.openingBalance ?? 0}
            />
            <CashRow
              label={t("shift.cashSales")}
              value={drawer?.cashSales ?? 0}
              positive
            />
            <CashRow
              label={t("shift.cashReturns")}
              value={drawer?.cashRefunds ? -Math.abs(drawer.cashRefunds) : 0}
            />
            <CashRow
              label={t("shift.withdrawals")}
              value={drawer?.withdrawals ? -Math.abs(drawer.withdrawals) : 0}
            />
            <CashRow label={t("shift.deposits")} value={drawer?.deposits ?? 0} />
            <div className="border-border mt-1.5 flex items-baseline justify-between border-t pt-3">
              <span className="text-foreground text-[13px] font-semibold">
                {t("shift.expectedCash")}
              </span>
              <span className="tabular text-primary text-[22px] font-semibold">
                {fmtSAR(drawer?.expectedInDrawer ?? 0)}{" "}
                <span className="text-muted-foreground text-xs">
                  {t("common.currency")}
                </span>
              </span>
            </div>
          </div>
        </SectionCard>

        {/* Sales by method */}
        <SectionCard title={t("shift.salesByMethod")}>
          <div className="flex flex-col gap-3">
            {(sales?.byPaymentMethod ?? []).map((pm) => (
              <PayBar
                key={pm.method}
                label={
                  pm.method === "CASH"
                    ? t("shift.cash")
                    : pm.method === "CARD"
                      ? t("shift.card")
                      : t("shift.bankTransfer")
                }
                value={pm.amount}
                total={totalSales}
                barClass={
                  pm.method === "CASH"
                    ? "bg-sky-500"
                    : pm.method === "CARD"
                      ? "bg-primary"
                      : "bg-amber-500"
                }
                fgClass={
                  pm.method === "CASH"
                    ? "text-sky-500"
                    : pm.method === "CARD"
                      ? "text-primary"
                      : "text-amber-500"
                }
                icon={
                  pm.method === "CASH" ? (
                    <Icons.Cash size={14} />
                  ) : pm.method === "CARD" ? (
                    <Icons.Card size={14} />
                  ) : (
                    <Icons.Bank size={14} />
                  )
                }
              />
            ))}
          </div>
          <div className="border-border mt-3.5 flex justify-between border-t border-dashed pt-3.5 text-[13px]">
            <span className="text-muted-foreground">{t("shift.totalSales")}</span>
            <span className="tabular font-semibold">
              {fmtSAR(totalSales)} {t("common.currency")}
            </span>
          </div>
        </SectionCard>
      </div>

      {/* Cash movements */}
      <SectionCard title={t("shift.cashMovements")} padded={false}>
        <div className="overflow-x-auto">
          <div
            className={cn(
              "grid border-b px-5 py-2.5 text-[11px] tracking-wider",
              "min-w-[820px] grid-cols-[80px_100px_minmax(180px,1fr)_minmax(120px,1fr)_minmax(0,1.4fr)_110px]",
              "border-border bg-muted/50 text-muted-foreground",
            )}
          >
            <span>{t("shift.time")}</span>
            <span>{t("shift.type")}</span>
            <span>{t("shift.reference")}</span>
            <span>{t("app.cashier")}</span>
            <span>{t("shift.note")}</span>
            <span className="text-start">{t("shift.amount")}</span>
          </div>
          {allMoves.map((m, i) => (
            <div
              key={i}
              className={cn(
                "grid items-center gap-2.5 border-b px-5 py-3 text-[13px] last:border-b-0",
                "min-w-[820px] grid-cols-[80px_100px_minmax(180px,1fr)_minmax(120px,1fr)_minmax(0,1.4fr)_110px]",
                "border-border",
              )}
            >
              <span className="mono text-muted-foreground">{m.time}</span>
              <span
                className={cn(
                  "w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  kindClass(m.kind),
                )}
              >
                {m.kind === "opening"
                  ? t("shift.opening")
                  : m.kind === "close"
                    ? t("shift.closeShift")
                    : m.kind === "sale"
                      ? t("shift.sale")
                      : m.kind === "return"
                        ? t("shift.return")
                        : m.kind === "deposit"
                          ? t("shift.deposit")
                          : t("shift.withdraw")}
              </span>
              <span className="mono text-primary text-xs font-semibold">{m.id}</span>
              <span className="text-foreground/80 truncate">{m.who}</span>
              <span className="text-muted-foreground text-xs">{m.note}</span>
              <span
                className={cn(
                  "tabular text-start font-semibold",
                  m.amount < 0 ? "text-destructive" : "text-foreground",
                )}
              >
                {m.amount < 0 ? "−" : ""}
                {fmtSAR(Math.abs(m.amount))}{" "}
                <span className="text-muted-foreground text-[10px] font-medium">
                  {t("common.currency")}
                </span>
              </span>
            </div>
          ))}
        </div>
      </SectionCard>
    </PageShell>
  );
}

/* ─── Small local components ─── */

interface CashRowProps {
  label: string;
  value: number;
  positive?: boolean;
}

function CashRow({ label, value, positive }: CashRowProps) {
  const { t } = useTranslation();
  const isNeg = value < 0;
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-muted-foreground text-[13px]">{label}</span>
      <span
        className={cn(
          "tabular text-sm font-semibold",
          isNeg ? "text-destructive" : positive ? "text-success" : "text-foreground",
        )}
      >
        {isNeg ? "−" : positive ? "+" : ""}
        {fmtSAR(Math.abs(value))}{" "}
        <span className="text-muted-foreground text-[10px]">{t("common.currency")}</span>
      </span>
    </div>
  );
}

interface StatProps {
  label: string;
  value: string | number;
  small?: boolean;
}

function Stat({ label, value, small }: StatProps) {
  return (
    <div className="text-start">
      <div className="text-[13px] opacity-70">{label}</div>
      <div className={cn("font-semibold", small ? "text-sm" : "text-lg")}>{value}</div>
    </div>
  );
}

interface PayBarProps {
  label: string;
  value: number;
  total: number;
  barClass: string;
  fgClass: string;
  icon: React.ReactNode;
}

function PayBar({ label, value, total, barClass, fgClass, icon }: PayBarProps) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2 text-[13px]">
        <span className={cn("flex", fgClass)}>{icon}</span>
        <span className="text-foreground/80 flex-1">{label}</span>
        <span className="tabular font-semibold">{fmtSAR(value)}</span>
        <span className="tabular text-muted-foreground min-w-[32px] text-start text-[11px]">
          {pct}%
        </span>
      </div>
      <div className="bg-muted h-1.5 rounded-full">
        <div
          className={cn("h-full rounded-full", barClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
