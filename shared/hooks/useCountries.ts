import { useQuery } from "@tanstack/react-query";
import { findAllCountries, type Country } from "@qumra/shared/lib/apis/country.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { clearAndCacheCountries } from "@qumra/shared/lib/db/cache-utils";
import { db } from "@qumra/shared/lib/db/qumra.db";
import type { DbCountry } from "@qumra/shared/lib/db/types";

const EGYPT_FALLBACK: DbCountry = {
  _id: "66eae8160a87ff85cc2a3e78",
  code: "EG",
  name: "مصر",
  phonekey: "20",
  active: true,
  syncedAt: new Date().toISOString(),
};

export function useCountries() {
  return useQuery({
    queryKey: [QUERY_KEYS.countries],
    queryFn: async (): Promise<Country[]> => {
      const cached = await db.countries.toArray();
      if (cached.length > 0) {
        return cached as unknown as Country[];
      }

      if (navigator.onLine) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);
          const res = await findAllCountries({}, controller.signal);
          clearTimeout(timeoutId);
          if (!res.success) throw new Error(res.message ?? "فشل تحميل الدول");
          const data = res.data ?? [];
          await clearAndCacheCountries(data as unknown as DbCountry[]);
          return data as unknown as Country[];
        } catch {
          // fall through
        }
      }

      await db.countries.put(EGYPT_FALLBACK);
      return [EGYPT_FALLBACK] as unknown as Country[];
    },
  });
}
