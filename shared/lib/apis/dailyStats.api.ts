import { gqlRequest } from "@qumra/shared/lib/utils/graphql";

export interface DailyStatsData {
  date: string;
  nextOrderHandle: number;
  ordersCount: number;
  invoicesCount: number;
  totalSales: number;
  totalProfit: number;
  cogsTotal: number;
  netSales: number;
  returns: {
    count: number;
    amount: number;
  };
}

interface PosDailyStatsResponse {
  pos_dailyStats: {
    success: boolean;
    message?: string;
    data?: DailyStatsData;
  };
}

const POS_DAILY_STATS_QUERY = `
  query Pos_dailyStats($date: String) {
    pos_dailyStats(date: $date) {
      success
      message
      data {
        date
        nextOrderHandle
        ordersCount
        invoicesCount
        totalSales
        totalProfit
        cogsTotal
        netSales
        returns {
          count
          amount
        }
      }
    }
  }
`;

export async function fetchDailyStats(date?: string, signal?: AbortSignal) {
  const res = await gqlRequest<PosDailyStatsResponse>(POS_DAILY_STATS_QUERY, {
    date: date ?? null,
  }, signal);
  return res.pos_dailyStats;
}
