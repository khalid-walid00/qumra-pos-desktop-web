import { useQuery } from "@tanstack/react-query";
import type { DailyStatsData } from "@qumra/shared/lib/apis/dailyStats.api";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";

export function useDailyStats(date?: string) {
  const locationId = useAuth((s) => s.locationId);

  return useQuery({
    queryKey: [QUERY_KEYS.orders, "dailyStats", { date: date ?? null, locationId }],
    queryFn: async (): Promise<DailyStatsData | null> => {
      const today = date ?? new Date().toISOString().slice(0, 10);
      const all = await db.orders.toArray();
      const currentLocationId = useAuth.getState().locationId;
      const todayOrders = all.filter(
        (o) =>
          o.createdAt?.startsWith(today) &&
          (!o.locationId || o.locationId === currentLocationId),
      );
      let totalSales = 0;
      let invoicesCount = 0;
      for (const o of todayOrders) {
        const p = o.payload as Record<string, unknown>;
        if (o.status === "synced") {
          const syncedTotal =
            (p?.totalPriceWithTax as number) ??
            (p?._localMeta as { totalPriceWithTax?: number } | undefined)
              ?.totalPriceWithTax;
          if (syncedTotal != null) totalSales += Number(syncedTotal);
        } else {
          const meta = p?._localMeta as { totalPriceWithTax: number } | undefined;
          if (meta?.totalPriceWithTax != null) totalSales += meta.totalPriceWithTax;
        }
        invoicesCount++;
      }
      return {
        date: today,
        nextOrderHandle: invoicesCount + 1,
        ordersCount: invoicesCount,
        invoicesCount,
        totalSales,
        totalProfit: 0,
        cogsTotal: 0,
        netSales: totalSales,
        returns: { count: 0, amount: 0 },
      };
    },
    staleTime: 0,
    gcTime: 5 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
