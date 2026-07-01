import { useQuery } from "@tanstack/react-query";
import { findAllStores, type Store } from "@qumra/shared/lib/apis/shift.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";

export function useStores() {
  return useQuery({
    queryKey: [QUERY_KEYS.locations, "stores"],
    queryFn: async (): Promise<Store[]> => {
      if (!navigator.onLine) {
        throw new Error("الجهاز غير متصل بالإنترنت");
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);
      try {
        const res = await findAllStores({ noPaginate: true }, controller.signal);
        clearTimeout(timeoutId);
        if (!res.success) {
          throw new Error(res.message ?? "فشل تحميل المتاجر");
        }
        const data = res.data ?? [];
        if (data.length > 0) {
          return data;
        }
        // API succeeded but no stores — trigger auto-retry
        throw new Error("لا توجد متاجر متاحة");
      } catch (err) {
        clearTimeout(timeoutId);
        throw err;
      }
    },
    staleTime: 0,
    retry: 4,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10000),
  });
}
