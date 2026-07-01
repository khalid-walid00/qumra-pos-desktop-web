import { useQuery } from "@tanstack/react-query";
import { findAllCollections } from "@qumra/shared/lib/apis/collection.api";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { storeAllCollections } from "@qumra/shared/lib/db/cache-utils";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import type { Category, Collection } from "@qumra/shared/lib/types";

const ALL_CATEGORY: Category = { id: "all", label: "الكل", hint: "F1" };
const SHORTCUTS = ["F2", "F3", "F4", "F5", "F6", "F7", "F8"];

function toCategories(raw: Collection[]): Category[] {
  return [
    ALL_CATEGORY,
    ...raw.map((c, i) => ({
      id: c._id,
      label: c.title ?? "",
      count: c.productCount,
      hint: SHORTCUTS[i],
    })),
  ];
}

export function useCollections() {
  const authKey = useAuth((s) => `${s.token ?? ""}::${s.app ?? ""}`);
  return useQuery({
    queryKey: [QUERY_KEYS.collections, authKey],
    queryFn: async (): Promise<Category[]> => {
      const cached = await db.collections.toArray();
      if (cached.length > 0) {
        return toCategories(cached as unknown as Collection[]);
      }
      if (navigator.onLine) {
        const res = await findAllCollections({}, AbortSignal.timeout(API_TIMEOUT));
        const raw = res.data ?? [];
        await storeAllCollections();
        return toCategories(raw);
      }
      return [ALL_CATEGORY];
    },
  });
}
