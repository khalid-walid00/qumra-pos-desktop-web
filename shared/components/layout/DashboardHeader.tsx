import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { StatusPill } from "@qumra/shared/components/custom/StatusPill";
import { Skeleton } from "@qumra/shared/components/ui/skeleton";
import { BarcodeScannerModal } from "@qumra/shared/components/custom/BarcodeScannerModal";
import { useDailyStats } from "@qumra/shared/hooks/useDailyStats";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { useSync } from "@qumra/shared/hooks/useSync";
import { useClock } from "@qumra/shared/hooks/useClock";
import { fmtSAR, fmtClock, fmtDateAr } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@qumra/shared/components/ui/tooltip";

interface DashboardHeaderProps {
  search: string;
  setSearch: (v: string) => void;
  onScan: (code: string) => void;
}

export function DashboardHeader({ search, setSearch, onScan }: DashboardHeaderProps) {
  const { t } = useTranslation();
  const now = useClock();
  const inpRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [salesHidden, setSalesHidden] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const isOnline = useNetworkStatus();
  const sync = useSync();
  const unsyncedCount = Math.max(0, sync.pendingCount - sync.deadCount);
  const { data: stats, isPending, isFetching } = useDailyStats();
  const loading = isPending || (isFetching && !stats);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement !== inpRef.current) {
        e.preventDefault();
        inpRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="border-border bg-card flex flex-wrap items-center gap-2 border-b px-3 py-2.5 max-[797px]:px-[4px]! sm:gap-3 sm:px-5 sm:py-3 md:gap-3">
      {/* Search row */}
      <div className="flex flex-[1_1_100%] items-center gap-2 max-[833px]:min-w-0 min-[1260px]:flex-initial sm:gap-3">
        <div
          className={cn(
            "relative flex h-11 min-w-0 flex-1 items-center rounded-xl border px-3.5 transition-all",
            focused
              ? "border-primary bg-card ring-primary/15 ring-2"
              : "border-border bg-muted",
          )}
        >
          <Icons.Search size={18} className="text-muted-foreground shrink-0" />
          <input
            ref={inpRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t("pos.searchPlaceholder")}
            className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
          />
          {search ? (
            <button
              onClick={() => {
                setSearch("");
                inpRef.current?.focus();
              }}
              className="focus-ring bg-border text-muted-foreground hover:bg-muted-foreground/20 grid size-[22px] shrink-0 place-items-center rounded-full"
              title={t("common.clear")}
            >
              <Icons.Close size={12} />
            </button>
          ) : (
            <span className="mono border-border bg-card text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold">
              /
            </span>
          )}
        </div>

        <button
          onClick={() => setScannerOpen(true)}
          className="focus-ring bg-primary/10 text-primary hover:bg-primary/15 grid size-11 shrink-0 place-items-center rounded-xl transition-colors"
          title={t("pos.scanBarcode")}
        >
          <Icons.Barcode size={20} />
        </button>
      </div>

      <div className="hidden flex-1 min-[1260px]:block" />

      {/* Stats — desktop only */}
      <div className="bg-muted flex h-11 items-center gap-3.5 rounded-2xl py-1.5 ps-4 pe-2">
        {/* Today's sales */}
        <div className="flex min-w-[96px] flex-col items-start">
          <span className="text-muted-foreground text-[10px] tracking-wider">
            {t("pos.todaySales")}
          </span>

          {loading ? (
            <Skeleton className="bg-muted-foreground/20 mt-1 h-3 w-15" />
          ) : (
            <span
              className={cn(
                "tabular text-foreground text-base font-semibold",
                salesHidden && "tracking-widest",
              )}
            >
              {salesHidden ? (
                <span className="text-muted-foreground/60">•••••</span>
              ) : (
                <>
                  {fmtSAR(stats?.totalSales ?? 0)}{" "}
                  <span className="text-muted-foreground text-[10px] font-medium">
                    {t("common.currency")}
                  </span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="bg-border h-7 w-px" />

        {/* Invoices count */}
        <div className="flex flex-col items-start">
          <span className="text-muted-foreground text-[10px] tracking-wider">
            {t("nav.invoices")}
          </span>
          {loading ? (
            <Skeleton className="bg-muted-foreground/20 mt-1 h-3 w-8" />
          ) : (
            <span className="tabular text-foreground text-base font-semibold">
              {stats?.invoicesCount ?? 0}
            </span>
          )}
        </div>

        <button
          onClick={() => setSalesHidden((v) => !v)}
          className={cn(
            "focus-ring grid size-8 shrink-0 place-items-center rounded-lg transition-colors",
            salesHidden
              ? "border-border bg-card text-primary border"
              : "text-muted-foreground hover:bg-accent border border-transparent",
          )}
          title={salesHidden ? t("pos.showSales") : t("pos.hideSales")}
        >
          {salesHidden ? <Icons.EyeOff size={16} /> : <Icons.Eye size={16} />}
        </button>
      </div>

      {/* Online / offline indicator */}
      <div className="hidden items-center gap-2 md:flex">
        <div className="relative">
          <Tooltip>
            <TooltipTrigger asChild>
              <StatusPill
                tone={sync.status === "syncing" ? "warn" : isOnline ? "good" : "danger"}
                icon={
                  sync.status === "syncing" ? (
                    <Icons.Refresh size={14} className="animate-spin" />
                  ) : isOnline ? (
                    <Icons.Wifi size={14} />
                  ) : (
                    <Icons.WifiOff size={14} />
                  )
                }
              >
                <span className="max-[834px]:hidden">
                  {sync.status === "syncing"
                    ? t("common.syncing")
                    : isOnline
                      ? t("common.connected")
                      : t("common.disconnected")}
                </span>
              </StatusPill>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {sync.status === "syncing"
                ? t("common.syncing")
                : isOnline
                  ? t("common.connected")
                  : t("common.disconnected")}
            </TooltipContent>
          </Tooltip>
          {unsyncedCount > 0 && (
            <span className="bg-warning text-warning-foreground absolute -end-2 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full px-1 py-px text-[10px] leading-tight font-bold shadow-xs">
              {unsyncedCount > 99 ? "+99" : unsyncedCount}
            </span>
          )}
        </div>
      </div>

      <div className="bg-border hidden h-8 w-px md:block" />

      {/* Date / time */}
      <div className="hidden text-start md:block">
        <div className="text-muted-foreground text-[11px]">{fmtDateAr(now)}</div>
        <div className="tabular text-foreground text-[15px] font-semibold">
          {fmtClock(now)}{" "}
          <span className="text-muted-foreground text-[10px]">
            {now.getHours() < 12 ? t("common.am") : t("common.pm")}
          </span>
        </div>
      </div>
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => {
          onScan(code);
          setSearch(code);
        }}
      />
    </div>
  );
}
