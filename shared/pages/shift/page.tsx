import { useEffect, useMemo, useRef, useState, startTransition } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { PageShell, SectionCard } from "@qumra/shared/components/layout/PageShell";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Keypad } from "@qumra/shared/components/custom/Keypad";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { printTable } from "@qumra/shared/lib/utils/print-table";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useShift, type ShiftMove } from "@qumra/shared/lib/stores/shift";
import { useOrders, type Invoice } from "@qumra/shared/hooks/useOrders";
import {
  openShiftLocally,
  closeShiftLocally,
  useCurrentShift,
} from "@qumra/shared/hooks/useShiftMutations";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";
import { addCashMovement as addCashMovementApi } from "@qumra/shared/lib/apis/shift.api";
import type { CashMovement } from "@qumra/shared/lib/apis/shift.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { cn } from "@qumra/shared/lib/utils/cn";

interface ShiftSummary {
  opened: string;
  duration: string;
  opening: number;
  cashSales: number;
  cardSales: number;
  bankSales: number;
  returns: number;
  drops: number;
  pickups: number;
  expectedCash: number;
  txns: number;
  cashier: string;
}

function pad(n: number) {
  return n < 10 ? "0" + n : String(n);
}
function fmtTime(iso: string) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fmtDuration(
  fromIso: string,
  t: (key: string, opts?: Record<string, unknown>) => string,
) {
  const ms = Date.now() - new Date(fromIso).getTime();
  if (ms < 0) return "—";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return t("shift.durationFormat", { hours: h, minutes: m });
}
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function ShiftPage() {
  const { t } = useTranslation();
  const [showDrop, setShowDrop] = useState(false);
  const [showPickup, setShowPickup] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  const initialSyncDone = useRef(false);

  const currentShiftQuery = useCurrentShift();
  const apiShift = currentShiftQuery.data;

  const authName = useAuth((s) => s.user?.name) ?? t("app.cashier");
  const openShift = useShift((s) => s.openShift);
  const openedAt = useShift((s) => s.openedAt);
  const openingFloat = useShift((s) => s.openingFloat);
  const moves = useShift((s) => s.moves);
  const localClosed = useShift((s) => s.localClosed);

  useEffect(() => {
    if (
      currentShiftQuery.isLoading ||
      currentShiftQuery.isStale ||
      initialSyncDone.current
    )
      return;
    /* If the user explicitly closed this shift locally, don't re-open
       from server data (e.g. when a close mutation is still pending sync
       or the React Query cache is stale). */
    if (localClosed) {
      initialSyncDone.current = true;
      return;
    }
    if (apiShift?.status === "OPEN" && !openedAt) {
      openShift(apiShift.openingBalance ?? 0, apiShift._id);
    } else if ((!apiShift || apiShift.status !== "OPEN") && openedAt) {
      useShift.getState().closeShift();
    }
    initialSyncDone.current = true;
  }, [
    apiShift,
    openedAt,
    openShift,
    currentShiftQuery.isLoading,
    currentShiftQuery.isStale,
    localClosed,
  ]);

  const userName = apiShift?.cashier?.fullname ?? authName;
  const effectiveOpenedAt = apiShift?.openedAt ?? openedAt;
  const effectiveOpeningFloat = apiShift?.openingBalance ?? openingFloat;

  const orders = useOrders();
  const today = todayStr();

  const todaysOrders = useMemo(() => {
    const list = orders.data ?? [];
    return list.filter((o) => {
      if (o.date !== today) return false;
      if (
        effectiveOpenedAt &&
        new Date(o.createdAt).getTime() < new Date(effectiveOpenedAt).getTime()
      )
        return false;
      return true;
    });
  }, [orders.data, today, effectiveOpenedAt]);

  const apiCashMovements = useMemo(() => {
    const movements = apiShift?.cashMovements;
    if (!movements) return [];
    return movements
      .filter((cm: CashMovement) => cm.type === "DEPOSIT" || cm.type === "WITHDRAWAL")
      .map((cm: CashMovement) => ({
        id: cm._id ?? crypto.randomUUID(),
        kind: (cm.type === "DEPOSIT" ? "pickup" : "drop") as "pickup" | "drop",
        amount: cm.amount ?? 0,
        reason: cm.note ?? "",
        time: cm.at ?? new Date().toISOString(),
      }));
  }, [apiShift?.cashMovements]);

  const allMoves = useMemo(
    () =>
      [...moves, ...apiCashMovements].filter(
        (m, i, arr) => arr.findIndex((x) => x.id === m.id) === i,
      ),
    [moves, apiCashMovements],
  );

  const stats = useMemo(() => {
    let cashSales = 0;
    let cardSales = 0;
    let bankSales = 0;
    let returns = 0;
    let txns = 0;
    const pmtMap: Record<string, number> = {};
    for (const o of todaysOrders) {
      if (o.status === "مرتجعة") {
        returns -= o.total;
        continue;
      }
      if (!o.isPaid) continue;
      txns++;
      const mName = o.method === "—" || o.method === "CASH" ? "نقدي" : o.method;
      pmtMap[mName] = (pmtMap[mName] ?? 0) + o.total;
      const k = o.methodKey || mName;
      if (k === "cash" || k.includes("cash") || k.includes("نقد") || k === "نقدي") {
        cashSales += o.total;
      } else if (k === "card" || k.includes("card") || k.includes("بطاق")) {
        cardSales += o.total;
      } else {
        bankSales += o.total;
      }
    }
    const drops = allMoves
      .filter((m) => m.kind === "drop")
      .reduce((s, m) => s + m.amount, 0);
    const pickups = allMoves
      .filter((m) => m.kind === "pickup")
      .reduce((s, m) => s + m.amount, 0);
    const expectedCash = effectiveOpeningFloat + cashSales + pickups - drops;
    return {
      cashSales,
      cardSales,
      bankSales,
      returns,
      drops,
      pickups,
      expectedCash,
      txns,
      byMethod: pmtMap,
    };
  }, [todaysOrders, allMoves, effectiveOpeningFloat]);

  const apiDrawer = apiShift?.summary?.drawer;

  const shift: ShiftSummary = {
    opened: effectiveOpenedAt ? fmtTime(effectiveOpenedAt) : "—",
    duration: effectiveOpenedAt ? fmtDuration(effectiveOpenedAt, t) : "—",
    opening: apiDrawer?.openingBalance ?? effectiveOpeningFloat,
    cashSales: stats.cashSales,
    cardSales: stats.cardSales,
    bankSales: stats.bankSales,
    returns: stats.returns,
    drops: -stats.drops,
    pickups: stats.pickups,
    expectedCash: stats.expectedCash,
    txns: stats.txns,
    cashier: userName,
  };

  const totalSales = shift.cashSales + shift.cardSales + shift.bankSales;

  const shiftOpen = !!openedAt;

  if (currentShiftQuery.isLoading) {
    return (
      <PageShell title={t("nav.shift")} subtitle={t("shift.subtitle")}>
        <div className="text-muted-foreground py-20 text-center text-sm">
          {t("shift.loading")}
        </div>
      </PageShell>
    );
  }

  if (currentShiftQuery.isError && !openedAt) {
    return (
      <PageShell title={t("nav.shift")} subtitle={t("shift.subtitle")}>
        <div className="border-border bg-card flex flex-col items-center gap-3.5 rounded-2xl border px-10 py-16 text-center">
          <div className="bg-destructive/10 text-destructive grid size-16 place-items-center rounded-2xl">
            <Icons.WifiOff size={28} />
          </div>
          <div>
            <div className="text-foreground text-lg font-semibold">
              {t("shift.loadError")}
            </div>
            <div className="text-muted-foreground mx-auto mt-1 max-w-[360px] text-[13px]">
              {currentShiftQuery.error?.message || t("shift.loadErrorMessage")}
            </div>
          </div>
          <Btn
            variant="primary"
            size="lg"
            icon={<Icons.Refresh size={16} />}
            onClick={() => void currentShiftQuery.refetch()}
          >
            {t("common.retry")}
          </Btn>
        </div>
      </PageShell>
    );
  }

  if (!shiftOpen) {
    return (
      <PageShell title={t("nav.shift")} subtitle={t("shift.subtitle")}>
        <ClosedShiftPanel onOpen={() => setShowOpen(true)} />
        <OpenShiftModal open={showOpen} onClose={() => setShowOpen(false)} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title={t("nav.shift")}
      subtitle={t("shift.subtitle")}
      actions={
        <>
          <Btn
            variant="default"
            icon={<Icons.Printer size={16} />}
            onClick={() => {
              const items: {
                time: string;
                timeIso: string;
                kind: string;
                ref: string;
                note: string;
                amt: string;
              }[] = [];
              if (effectiveOpenedAt) {
                items.push({
                  time: fmtTime(effectiveOpenedAt),
                  timeIso: effectiveOpenedAt,
                  kind: t("shift.opening"),
                  ref: "OPEN",
                  note: t("shift.noteOpening"),
                  amt: `${fmtSAR(effectiveOpeningFloat)} ${t("common.currency")}`,
                });
              }
              for (const o of todaysOrders) {
                const kind = o.status === "مرتجعة" ? t("shift.return") : t("shift.sale");
                const amt = o.status === "مرتجعة" ? -o.total : o.total;
                items.push({
                  time: o.time,
                  timeIso: o.createdAt,
                  kind,
                  ref: `#${o.posHandel}`,
                  note: o.method,
                  amt: `${amt < 0 ? "−" : ""}${fmtSAR(Math.abs(amt))} ${t("common.currency")}`,
                });
              }
              for (const m of allMoves) {
                const kind = m.kind === "drop" ? t("shift.withdraw") : t("shift.deposit");
                const amt = m.kind === "drop" ? -m.amount : m.amount;
                items.push({
                  time: fmtTime(m.time),
                  timeIso: m.time,
                  kind,
                  ref: m.id,
                  note: m.reason,
                  amt: `${amt < 0 ? "−" : ""}${fmtSAR(Math.abs(amt))} ${t("common.currency")}`,
                });
              }
              items.sort(
                (a, b) => new Date(b.timeIso).getTime() - new Date(a.timeIso).getTime(),
              );
              printTable(
                t("shift.cashMovementReport"),
                [
                  t("shift.time"),
                  t("shift.type"),
                  t("shift.reference"),
                  t("app.cashier"),
                  t("shift.note"),
                  t("shift.amount"),
                ],
                items.map((i) => [i.time, i.kind, i.ref, userName, i.note, i.amt]),
              );
            }}
          >
            {t("shift.report")}
          </Btn>
          <Btn
            variant="danger"
            icon={<Icons.Lock size={16} />}
            onClick={() => setShowClose(true)}
          >
            {t("shift.closeShift")}
          </Btn>
        </>
      }
    >
      {/* Hero banner */}
      <div className="from-primary to-primary/70 text-primary-foreground relative mb-4 flex flex-wrap items-center gap-6 overflow-hidden rounded-2xl bg-gradient-to-br p-5">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 85% 20%, rgba(255,255,255,.08), transparent 50%)",
          }}
        />
        <div className="flex min-w-[240px] flex-1 items-center gap-3">
          <span className="bg-success ring-success/30 size-3 shrink-0 rounded-full ring-4" />
          <div>
            <div className="text-[13px] opacity-70">{t("shift.status_open")}</div>
            <div className="mt-0.5 text-lg font-semibold">
              {t("shift.sinceOpened", { time: shift.opened, duration: shift.duration })}
            </div>
          </div>
        </div>
        <div className="flex gap-6">
          <Stat label={t("app.cashier")} value={shift.cashier} small />
          <Stat label={t("shift.transactionCount")} value={shift.txns} />
          <Stat
            label={t("shift.totalSales")}
            value={`${fmtSAR(totalSales)} ${t("common.currency")}`}
          />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title={t("shift.cashDrawer")}
          action={
            <div className="flex gap-1.5">
              <Btn
                size="sm"
                variant="default"
                icon={<Icons.ArrowDown size={14} />}
                onClick={() => setShowDrop(true)}
              >
                {t("shift.withdraw")}
              </Btn>
              <Btn
                size="sm"
                variant="default"
                icon={<Icons.ArrowUp size={14} />}
                onClick={() => setShowPickup(true)}
              >
                {t("shift.deposit")}
              </Btn>
            </div>
          }
        >
          <div className="flex flex-col gap-1">
            <CashRow label={t("shift.openingBalance")} value={shift.opening} />
            <CashRow label={t("shift.cashSales")} value={shift.cashSales} positive />
            <CashRow label={t("shift.cashReturns")} value={shift.returns} />
            <CashRow label={t("shift.withdrawals")} value={shift.drops} />
            <CashRow label={t("shift.deposits")} value={shift.pickups} />
            <div className="border-border mt-1.5 flex items-baseline justify-between border-t pt-3">
              <span className="text-foreground text-[13px] font-semibold">
                {t("shift.expectedCash")}
              </span>
              <span className="tabular text-primary text-[22px] font-semibold">
                {fmtSAR(shift.expectedCash)}{" "}
                <span className="text-muted-foreground text-xs">
                  {t("common.currency")}
                </span>
              </span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title={t("shift.salesByMethod")}>
          <div className="flex flex-col gap-3">
            <PayBar
              label={t("shift.card")}
              value={shift.cardSales}
              total={totalSales}
              barClass="bg-primary"
              fgClass="text-primary"
              icon={<Icons.Card size={14} />}
            />
            <PayBar
              label={t("shift.cash")}
              value={shift.cashSales}
              total={totalSales}
              barClass="bg-sky-500"
              fgClass="text-sky-500"
              icon={<Icons.Cash size={14} />}
            />
            <PayBar
              label={t("shift.bankTransfer")}
              value={shift.bankSales}
              total={totalSales}
              barClass="bg-amber-500"
              fgClass="text-amber-500"
              icon={<Icons.Bank size={14} />}
            />
          </div>
          <div className="border-border mt-3.5 flex justify-between border-t border-dashed pt-3.5 text-[13px]">
            <span className="text-muted-foreground">{t("shift.totalSales")}</span>
            <span className="tabular font-semibold">
              {fmtSAR(totalSales)} {t("common.currency")}
            </span>
          </div>
        </SectionCard>
      </div>

      <SectionCard title={t("shift.cashMovements")} padded={false}>
        <DrawerLog
          orders={todaysOrders}
          moves={allMoves}
          openedAt={effectiveOpenedAt}
          openingFloat={effectiveOpeningFloat}
          userName={userName}
        />
      </SectionCard>

      <CashMovementModal
        kind="drop"
        open={showDrop}
        onClose={() => setShowDrop(false)}
        expectedCash={shift.expectedCash}
      />
      <CashMovementModal
        kind="pickup"
        open={showPickup}
        onClose={() => setShowPickup(false)}
        expectedCash={shift.expectedCash}
      />
      <CloseShiftModal
        open={showClose}
        onClose={() => setShowClose(false)}
        shift={shift}
      />
    </PageShell>
  );
}

interface ClosedShiftPanelProps {
  onOpen: () => void;
}

function ClosedShiftPanel({ onOpen }: ClosedShiftPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="border-border bg-card flex flex-col items-center gap-3.5 rounded-2xl border px-10 py-16 text-center">
      <div className="bg-muted text-muted-foreground grid size-16 place-items-center rounded-2xl">
        <Icons.Lock size={28} />
      </div>
      <div>
        <div className="text-foreground text-lg font-semibold">
          {t("shift.status_closed")}
        </div>
        <div className="text-muted-foreground mx-auto mt-1 max-w-[360px] text-[13px]">
          {t("shift.closedMessage")}
        </div>
      </div>
      <Btn variant="primary" size="lg" icon={<Icons.Plus size={16} />} onClick={onOpen}>
        {t("shift.openNew")}
      </Btn>
    </div>
  );
}

interface OpenShiftModalProps {
  open: boolean;
  onClose: () => void;
}

function OpenShiftModal({ open, onClose }: OpenShiftModalProps) {
  const { t } = useTranslation();
  const [amt, setAmt] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const amtNum = parseFloat(amt || "0") || 0;

  const handleConfirm = async () => {
    setLoading(true);
    setErr(null);
    try {
      await openShiftLocally(amtNum);
      onClose();
    } catch {
      setErr(t("shift.openFailed"));
    } finally {
      setLoading(false);
    }
  };

  // Keyboard input for amount
  useEffect(() => {
    if (!open) return;
    const MAX_LEN = 8;
    const h = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setAmt((v) => {
          if (v.length >= MAX_LEN) return v;
          if (v === "0") return e.key;
          return v + e.key;
        });
        return;
      }
      if (e.key === "." || e.key === ",") {
        e.preventDefault();
        setAmt((v) => {
          if (v.includes(".")) return v;
          if (v.length >= MAX_LEN) return v;
          return (v || "0") + ".";
        });
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setAmt((v) => v.slice(0, -1));
        return;
      }
      if (e.key === "Enter" && amt && !loading) {
        e.preventDefault();
        void handleConfirm();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, amt, loading]);

  return (
    <Modal open={open} onClose={onClose} width={480}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Icons.Cash size={22} className="text-primary" />
          <div className="text-base font-semibold">{t("shift.openShift")}</div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="border-border bg-muted flex items-baseline justify-between rounded-xl border px-4 py-3.5">
            <span className="text-muted-foreground text-[11px]">
              {t("shift.openingBalance")}
            </span>
            <span className="tabular text-2xl font-semibold" dir="ltr">
              {amt || <span className="text-muted-foreground/60">0.00</span>}
            </span>
          </div>
          <Keypad value={amt} onChange={setAmt} />
          <div className="text-muted-foreground text-[11px] leading-relaxed">
            {t("shift.openingHint")}
          </div>

          {err && (
            <div className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
              {err}
            </div>
          )}

          <div className="mt-1 flex gap-2">
            <Btn variant="default" full onClick={onClose}>
              {t("common.cancel")}
            </Btn>
            <Btn
              variant="primary"
              full
              disabled={!amt || loading}
              onClick={handleConfirm}
            >
              {loading ? t("shift.openingShift") : t("shift.openShift")}
            </Btn>
          </div>
        </div>
      </div>
    </Modal>
  );
}

interface StatProps {
  label: string;
  value: ReactNode;
  small?: boolean;
}

function Stat({ label, value, small }: StatProps) {
  return (
    <div>
      <div className="text-[11px] opacity-70">{label}</div>
      <div
        className={cn("tabular mt-0.5 font-semibold", small ? "text-sm" : "text-[17px]")}
      >
        {value}
      </div>
    </div>
  );
}

interface CashRowProps {
  label: string;
  value: number;
  positive?: boolean;
}

function CashRow({ label, value, positive }: CashRowProps) {
  const { t } = useTranslation();
  const isNeg = value < 0;
  const isZero = value === 0;
  return (
    <div className="flex items-baseline justify-between py-1.5">
      <span className="text-foreground/80 text-[13px]">{label}</span>
      <span
        className={cn(
          "tabular text-sm font-medium",
          isZero
            ? "text-muted-foreground"
            : isNeg
              ? "text-destructive"
              : positive
                ? "text-success"
                : "text-foreground",
        )}
      >
        {isNeg ? "−" : positive ? "+" : ""}
        {fmtSAR(Math.abs(value))}{" "}
        <span className="text-muted-foreground text-[10px]">{t("common.currency")}</span>
      </span>
    </div>
  );
}

interface PayBarProps {
  label: string;
  value: number;
  total: number;
  barClass: string;
  fgClass: string;
  icon: ReactNode;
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

interface Move {
  time: string;
  timeIso: string;
  kind: "sale" | "withdraw" | "deposit" | "return" | "opening";
  id: string;
  who: string;
  amount: number;
  note: string;
}

function kindClass(k: Move["kind"]) {
  if (k === "opening") return "bg-primary/10 text-primary";
  if (k === "withdraw" || k === "return") return "bg-destructive/10 text-destructive";
  if (k === "deposit") return "bg-success/10 text-success";
  return "bg-muted text-foreground/80";
}

interface DrawerLogProps {
  orders: Invoice[];
  moves: ShiftMove[];
  openedAt: string | null;
  openingFloat: number;
  userName: string;
}

function DrawerLog({ orders, moves, openedAt, openingFloat, userName }: DrawerLogProps) {
  const { t } = useTranslation();
  const list: Move[] = useMemo(() => {
    const items: Move[] = [];
    if (openedAt) {
      items.push({
        time: fmtTime(openedAt),
        timeIso: openedAt,
        kind: "opening",
        id: "OPEN",
        who: userName,
        amount: openingFloat,
        note: t("shift.noteOpening"),
      });
    }
    for (const o of orders) {
      items.push({
        time: o.time,
        timeIso: o.createdAt,
        kind: o.status === "مرتجعة" ? "return" : "sale",
        id: "#" + o.posHandel,
        who: userName,
        amount: o.status === "مرتجعة" ? -o.total : o.total,
        note: o.method,
      });
    }
    for (const m of moves) {
      items.push({
        time: fmtTime(m.time),
        timeIso: m.time,
        kind: m.kind === "drop" ? "withdraw" : "deposit",
        id: m.id,
        who: userName,
        amount: m.kind === "drop" ? -m.amount : m.amount,
        note: m.reason,
      });
    }
    items.sort((a, b) => new Date(b.timeIso).getTime() - new Date(a.timeIso).getTime());
    return items;
  }, [orders, moves, openedAt, openingFloat, userName]);

  const grid =
    "grid-cols-[80px_100px_minmax(180px,1fr)_minmax(120px,1fr)_minmax(0,1.4fr)_110px] min-w-[820px]";
  return (
    <div className="overflow-x-auto">
      <div
        className={cn(
          "border-border bg-muted/50 text-muted-foreground grid gap-2.5 border-b px-5 py-2.5 text-[11px] tracking-wider",
          grid,
        )}
      >
        <span>{t("shift.time")}</span>
        <span>{t("shift.type")}</span>
        <span>{t("shift.reference")}</span>
        <span>{t("app.cashier")}</span>
        <span>{t("shift.note")}</span>
        <span className="text-start">{t("shift.amount")}</span>
      </div>
      {list.map((m, i) => (
        <div
          key={i}
          className={cn(
            "border-border grid items-center gap-2.5 border-b px-5 py-3 text-[13px] last:border-b-0",
            grid,
          )}
        >
          <span className="mono text-muted-foreground">{m.time}</span>
          <span
            className={cn(
              "w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
              kindClass(m.kind),
            )}
          >
            {t(`shift.${m.kind}`)}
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
  );
}

interface CashMovementModalProps {
  kind: "drop" | "pickup";
  open: boolean;
  onClose: () => void;
  expectedCash: number;
}

function CashMovementModal({
  kind,
  open,
  onClose,
  expectedCash,
}: CashMovementModalProps) {
  const { t } = useTranslation();
  const [amt, setAmt] = useState("");
  const [touched, setTouched] = useState(false);
  const [reason, setReason] = useState(
    kind === "drop" ? t("shift.reasonHandover") : t("shift.reasonDeposit"),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDrop = kind === "drop";
  const n = parseFloat(amt || "0") || 0;
  const validationError = touched
    ? isDrop
      ? n <= 0
        ? t("shift.amountGtZero")
        : n > expectedCash
          ? t("shift.exceedDrawerBalance", {
              amount: fmtSAR(expectedCash),
              currency: t("common.currency"),
            })
          : null
      : n <= 0
        ? t("shift.amountGtZero")
        : null
    : null;

  const canConfirm = amt && !validationError && !isSaving;

  const submit = async () => {
    if (!canConfirm) return;
    setIsSaving(true);
    setError(null);
    try {
      const shiftId = useShift.getState().shiftId;
      if (!shiftId) throw new Error(t("shift.noShiftOpen"));

      const note = reason;
      useShift.getState().addMove(kind, n, note);
      useShift.setState((s) => ({
        cashMovements: [
          ...s.cashMovements,
          {
            type: kind === "drop" ? "WITHDRAWAL" : "DEPOSIT",
            amount: n,
            at: new Date().toISOString(),
          },
        ],
      }));
      const st = useShift.getState();
      await db.shift.put({
        id: 1,
        shiftId: st.shiftId,
        openedAt: st.openedAt,
        openingFloat: st.openingFloat,
        moves: st.moves,
        orders: st.orders,
        cashMovements: st.cashMovements,
      });

      const isLocalId = shiftId.startsWith("local_");
      if (navigator.onLine && !isLocalId) {
        try {
          await addCashMovementApi(
            shiftId,
            {
              type: kind === "drop" ? "WITHDRAWAL" : "DEPOSIT",
              amount: n,
              note,
            },
            AbortSignal.timeout(API_TIMEOUT),
          );
        } catch {
          await enqueueMutation("addCashMovement", "shift", shiftId, {
            kind,
            amount: n,
            note,
          } as Record<string, unknown>);
        }
      } else {
        await enqueueMutation("addCashMovement", "shift", shiftId, {
          kind,
          amount: n,
          note,
        } as Record<string, unknown>);
      }

      setAmt("");
      setReason(kind === "drop" ? t("shift.reasonHandover") : t("shift.reasonDeposit"));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("shift.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setAmt("");
        setTouched(false);
        setReason(kind === "drop" ? t("shift.reasonHandover") : t("shift.reasonDeposit"));
        setError(null);
      });
      return;
    }
    const MAX_LEN = 8;
    const h = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setTouched(true);
        setAmt((v) => {
          if (v.length >= MAX_LEN) return v;
          if (v === "0") return e.key;
          return v + e.key;
        });
        return;
      }
      if (e.key === "." || e.key === ",") {
        e.preventDefault();
        setTouched(true);
        setAmt((v) => {
          if (v.includes(".")) return v;
          if (v.length >= MAX_LEN) return v;
          return (v || "0") + ".";
        });
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setTouched(true);
        setAmt((v) => v.slice(0, -1));
        return;
      }
      if (e.key === "Enter" && canConfirm) {
        e.preventDefault();
        void submit();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, canConfirm]);

  return (
    <Modal open={open} onClose={onClose} width={420}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          {isDrop ? (
            <Icons.ArrowDown size={22} className="text-destructive" />
          ) : (
            <Icons.ArrowUp size={22} className="text-success" />
          )}
          <div className="text-base font-semibold">
            {isDrop ? t("shift.withdrawFromDrawer") : t("shift.depositToDrawer")}
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="border-border bg-muted flex items-baseline justify-between rounded-xl border px-4 py-3.5">
            <span className="text-muted-foreground text-[11px]">{t("shift.amount")}</span>
            <span className="tabular text-2xl font-semibold" dir="ltr">
              {amt || <span className="text-muted-foreground/60">0.00</span>}
            </span>
          </div>
          {isDrop && amt && (
            <div className="flex items-baseline justify-between px-1 text-[11px]">
              <span className="text-muted-foreground">
                {t("shift.availableInDrawer")}
              </span>
              <span className="tabular font-medium">
                {fmtSAR(expectedCash)} {t("common.currency")}
              </span>
            </div>
          )}
          {validationError && (
            <div className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
              {validationError}
            </div>
          )}
          <Keypad
            value={amt}
            onChange={(v) => {
              setTouched(true);
              setAmt(v);
            }}
          />
          <label className="mt-1 flex flex-col gap-1.5">
            <span className="text-muted-foreground text-xs">{t("shift.reason")}</span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="border-border bg-card rounded-lg border px-3 py-2.5 text-[13px] outline-none"
            >
              {isDrop ? (
                <>
                  <option>{t("shift.reasonHandover")}</option>
                  <option>{t("shift.reasonPettyCash")}</option>
                  <option>{t("shift.reasonSupplier")}</option>
                  <option>{t("shift.reasonOther")}</option>
                </>
              ) : (
                <>
                  <option>{t("shift.reasonDeposit")}</option>
                  <option>{t("shift.reasonDepositMgmt")}</option>
                  <option>{t("shift.reasonOther")}</option>
                </>
              )}
            </select>
          </label>

          {error && (
            <div className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
              {error}
            </div>
          )}

          <div className="mt-1.5 flex gap-2">
            <Btn variant="default" full onClick={onClose} disabled={isSaving}>
              {t("common.cancel")}
            </Btn>
            <Btn variant="primary" full disabled={!canConfirm} onClick={submit}>
              {isSaving ? t("shift.saving") : t("common.confirm")}
            </Btn>
          </div>
        </div>
      </div>
    </Modal>
  );
}

interface CloseShiftModalProps {
  open: boolean;
  onClose: () => void;
  shift: ShiftSummary;
}

function CloseShiftModal({ open, onClose, shift }: CloseShiftModalProps) {
  const { t } = useTranslation();
  const [counted, setCounted] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const countedNum = parseFloat(counted || "0") || 0;
  const diff = countedNum - shift.expectedCash;
  const isMatched = Math.abs(diff) < 0.01;

  const handleConfirm = async () => {
    setLoading(true);
    setErr(null);
    try {
      await closeShiftLocally(countedNum);
      onClose();
    } catch {
      setErr(t("shift.closeFailed"));
    } finally {
      setLoading(false);
    }
  };

  // Keyboard input for counted amount
  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setCounted("");
        setErr(null);
      });
      return;
    }
    const MAX_LEN = 8;
    const h = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setCounted((v) => {
          if (v.length >= MAX_LEN) return v;
          if (v === "0") return e.key;
          return v + e.key;
        });
        return;
      }
      if (e.key === "." || e.key === ",") {
        e.preventDefault();
        setCounted((v) => {
          if (v.includes(".")) return v;
          if (v.length >= MAX_LEN) return v;
          return (v || "0") + ".";
        });
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setCounted((v) => v.slice(0, -1));
        return;
      }
      if (e.key === "Enter" && counted && !loading) {
        e.preventDefault();
        void handleConfirm();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, counted, loading]);

  return (
    <Modal open={open} onClose={onClose} width={620}>
      <div className="border-border flex items-center gap-3 border-b px-5 py-4">
        <div className="bg-destructive/10 text-destructive grid size-9 place-items-center rounded-lg">
          <Icons.Lock size={18} />
        </div>
        <div className="flex-1">
          <div className="text-base font-semibold">{t("shift.closeShift")}</div>
          <div className="text-muted-foreground text-xs">{t("shift.closeHint")}</div>
        </div>
        <button
          onClick={onClose}
          className="border-border bg-card text-muted-foreground hover:bg-accent grid size-8 place-items-center rounded-lg border"
        >
          <Icons.Close size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2">
        <div className="border-border border-b p-5 sm:border-s sm:border-b-0">
          <div className="text-muted-foreground mb-2.5 text-[11px]">
            {t("shift.summary")}
          </div>
          <CashRow label={t("shift.openingBalance")} value={shift.opening} />
          <CashRow label={t("shift.cashSales")} value={shift.cashSales} positive />
          <CashRow label={t("shift.returns")} value={shift.returns} />
          <CashRow label={t("shift.withdrawals")} value={shift.drops} />
          <CashRow label={t("shift.deposits")} value={shift.pickups} />
          <div className="bg-primary/10 mt-2.5 flex items-baseline justify-between rounded-lg px-3.5 py-2.5">
            <span className="text-primary text-[13px] font-semibold">
              {t("shift.expectedCash")}
            </span>
            <span className="tabular text-primary text-xl font-semibold">
              {fmtSAR(shift.expectedCash)} {t("common.currency")}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-muted-foreground mb-2.5 text-[11px]">
            {t("shift.countedAmount")}
          </div>
          <div
            className="tabular border-border bg-muted mb-2.5 min-h-[50px] rounded-xl border px-4 py-3.5 text-start text-2xl font-semibold"
            dir="ltr"
          >
            {counted || <span className="text-muted-foreground/60">0.00</span>}
          </div>

          {counted && (
            <div
              className={cn(
                "mb-2.5 flex justify-between rounded-lg px-3.5 py-2.5 text-[13px] font-medium",
                isMatched ? "bg-success/10 text-success" : "bg-warning/10 text-warning",
              )}
            >
              <span>
                {isMatched
                  ? t("shift.matched")
                  : diff > 0
                    ? t("shift.surplus")
                    : t("shift.shortage")}
              </span>
              <span className="tabular">
                {diff > 0 ? "+" : diff < 0 ? "−" : ""}
                {fmtSAR(Math.abs(diff))} {t("common.currency")}
              </span>
            </div>
          )}

          {err && (
            <div className="bg-destructive/10 text-destructive mb-2 rounded-lg px-3 py-2 text-xs">
              {err}
            </div>
          )}

          <Keypad value={counted} onChange={setCounted} />
          <Btn
            variant="primary"
            full
            style={{ marginTop: 10 }}
            disabled={!counted || loading}
            onClick={handleConfirm}
          >
            {loading ? t("shift.closing") : t("shift.confirmCloseAndPrint")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
