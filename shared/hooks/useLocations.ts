import { useQuery } from "@tanstack/react-query";
import { findAllStockLocations, type StockLocation } from "@qumra/shared/lib/apis/location.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { storeAllLocations } from "@qumra/shared/lib/db/cache-utils";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import type { Location } from "@qumra/shared/lib/types";

function toLocation(s: StockLocation): Location {
  return {
    _id: s._id,
    name: s.name ?? "",
    status: s.status ?? "",
    isPrimary: s.isPrimary ?? false,
    address1: s.address1,
    city: s.city ? { name: s.city.name } : null,
  };
}

export function useLocations(enabled = true) {
  const app = useAuth((s) => s.app);
  const token = useAuth((s) => s.token);
  return useQuery({
    queryKey: [QUERY_KEYS.locations, app, token],
    enabled,
    queryFn: async (): Promise<Location[]> => {
      const cached = await db.locations.toArray();
      if (cached.length > 0) {
        return (cached as unknown as StockLocation[]).map(toLocation);
      }

      if (!navigator.onLine) {
        return [];
      }

      const apiRes = await findAllStockLocations(
        { noPaginate: true },
        AbortSignal.timeout(API_TIMEOUT),
      );
      if (!apiRes.success) {
        throw new Error(apiRes.message ?? "فشل تحميل المواقع");
      }
      const raw = apiRes.data ?? [];
      const locations = raw.map(toLocation);
      if (locations.length > 0) {
        await storeAllLocations().catch(() => {});
      }
      return locations;
    },
  });
}
