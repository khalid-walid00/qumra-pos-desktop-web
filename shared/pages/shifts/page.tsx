import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { PageShell, SectionCard } from "@qumra/shared/components/layout/PageShell";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { fmtSAR, fmtDateTime, fmtDuration } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import { useAllShifts } from "@qumra/shared/hooks/useShiftMutations";
import type { FindAllShiftsInput } from "@qumra/shared/lib/apis/shift.api";

export default function ShiftsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get("status") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);

  const input: FindAllShiftsInput = useMemo(
    () => ({
      page,
      limit: 20,
      status: status || null,
      noPaginate: false,
    }),
    [page, status],
  );

  const { data, isLoading, isError, refetch } = useAllShifts(input);
  const shifts = data?.data ?? [];
  const pagination = data?.pagination;

  const setStatus = (s: string) => {
    setSearchParams((p) => {
      if (s) p.set("status", s);
      else p.delete("status");
      p.delete("page");
      return p;
    });
  };

  const goPage = (p: number) => {
    setSearchParams((prev) => {
      prev.set("page", String(p));
      return prev;
    });
  };

  const currentPage = pagination?.currentPage ?? page;
  const totalPages = pagination?.totalPages ?? 1;
  const hasPrev = currentPage > 1;
  const hasNext = pagination?.hasNextPage ?? false;

  return (
    <PageShell
      title={t("shifts.title")}
      subtitle={t("shifts.subtitle")}
      tabs={[
        { id: "", label: t("common.all") },
        { id: "OPEN", label: t("shifts.open") },
        { id: "CLOSED", label: t("shifts.closed") },
      ]}
      activeTab={status}
      onTab={setStatus}
    >
      {isLoading && (
        <div className="text-muted-foreground py-20 text-center text-sm">
          {t("common.loading")}
        </div>
      )}

      {isError && !isLoading && (
        <div className="border-border bg-card flex flex-col items-center gap-3.5 rounded-2xl border px-10 py-16 text-center">
          <div className="bg-destructive/10 text-destructive grid size-16 place-items-center rounded-2xl">
            <Icons.WifiOff size={28} />
          </div>
          <div className="text-foreground text-lg font-semibold">
            {t("shift.loadError")}
          </div>
          <Btn
            variant="primary"
            size="lg"
            icon={<Icons.Refresh size={16} />}
            onClick={() => void refetch()}
          >
            {t("common.retry")}
          </Btn>
        </div>
      )}

      {!isLoading && !isError && shifts.length === 0 && (
        <div className="border-border bg-card flex flex-col items-center gap-3.5 rounded-2xl border px-10 py-16 text-center">
          <div className="bg-muted text-muted-foreground grid size-16 place-items-center rounded-2xl">
            <Icons.Drawer size={28} />
          </div>
          <div className="text-foreground text-lg font-semibold">{t("shifts.empty")}</div>
        </div>
      )}

      {shifts.length > 0 && (
        <SectionCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-border bg-muted/50 text-muted-foreground border-b text-[11px] tracking-wider">
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shifts.openedAt")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shift.status_open")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">{t("app.cashier")}</th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shift.openingBalance")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shift.totalSales")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shift.transactionCount")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shifts.durationLabel")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("shift.difference")}
                  </th>
                  <th className="w-24 px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {shifts.map((s) => {
                  const diff = s.difference;
                  const isSurplus = diff != null && diff > 0;
                  const isShortage = diff != null && diff < 0;
                  return (
                    <tr
                      key={s._id}
                      className="border-border hover:bg-muted/30 border-b transition-colors last:border-b-0"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="mono text-muted-foreground text-xs">
                          {fmtDateTime(s.openedAt, lang)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            s.status === "OPEN"
                              ? "bg-success/10 text-success"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {s.status === "OPEN" ? t("shifts.open") : t("shifts.closed")}
                        </span>
                      </td>
                      <td className="text-foreground/80 px-4 py-3">
                        {s.cashier?.fullname ?? "—"}
                      </td>
                      <td className="tabular px-4 py-3 whitespace-nowrap">
                        {fmtSAR(s.openingBalance ?? 0)}
                      </td>
                      <td className="tabular px-4 py-3 font-semibold whitespace-nowrap">
                        {fmtSAR(s.summary?.sales?.total ?? 0)}
                      </td>
                      <td className="tabular px-4 py-3">
                        {s.summary?.sales?.ordersCount ?? 0}
                      </td>
                      <td className="text-muted-foreground tabular px-4 py-3 text-xs">
                        {fmtDuration(s.openedAt, s.closedAt, lang)}
                      </td>
                      <td className="tabular px-4 py-3 whitespace-nowrap">
                        {diff != null ? (
                          <span
                            className={cn(
                              "font-semibold",
                              isSurplus
                                ? "text-success"
                                : isShortage
                                  ? "text-destructive"
                                  : "text-foreground",
                            )}
                          >
                            {isSurplus ? "+" : isShortage ? "−" : ""}
                            {fmtSAR(Math.abs(diff))}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Btn
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/shifts/${s._id}`)}
                        >
                          {t("common.view")}
                        </Btn>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Btn
            variant="ghost"
            size="sm"
            disabled={!hasPrev}
            onClick={() => goPage(currentPage - 1)}
          >
            <Icons.ArrowLeft size={16} />
          </Btn>
          <span className="text-muted-foreground tabular text-xs">
            {currentPage} / {totalPages}
          </span>
          <Btn
            variant="ghost"
            size="sm"
            disabled={!hasNext}
            onClick={() => goPage(currentPage + 1)}
          >
            <Icons.ArrowRight size={16} />
          </Btn>
        </div>
      )}
    </PageShell>
  );
}
