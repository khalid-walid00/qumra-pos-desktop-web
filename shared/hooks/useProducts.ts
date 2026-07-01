import { liveQuery } from "dexie";
import { useEffect, useRef, useState } from "react";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import type { Product } from "@qumra/shared/lib/types";

interface UseProductsOptions {
  search?: string;
  collection?: string;
  limit?: number;
}

const DEFAULT_SEARCH_LIMIT = 50;
const INITIAL_LOAD_TIMEOUT = 10_000;

export function useProducts({
  search,
  collection,
  limit = DEFAULT_SEARCH_LIMIT,
}: UseProductsOptions = {}) {
  const [data, setData] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const isFirstResult = useRef(true);
  const authKey = useAuth((s) => `${s.token ?? ""}::${s.app ?? ""}`);
  const [prevAuthKey, setPrevAuthKey] = useState(authKey);

  if (authKey !== prevAuthKey) {
    setData([]);
    setIsLoading(true);
    setPrevAuthKey(authKey);
  }

  useEffect(() => {
    isFirstResult.current = true;

    const fallbackTimer = setTimeout(() => {
      if (isFirstResult.current) {
        isFirstResult.current = false;
        setIsLoading(false);
      }
    }, INITIAL_LOAD_TIMEOUT);

    const sub = liveQuery(async () => {
      let products = await db.products.toArray();
      products = products.filter((p) => p.status === "active");
      if (search) {
        const q = search.toLowerCase();
        products = products.filter((p) => p.title?.toLowerCase().includes(q));
      }
      if (collection) {
        products = products.filter((p) =>
          p.collections?.some((c) => c._id === collection),
        );
      }
      return products.slice(0, limit) as unknown as Product[];
    }).subscribe({
      next: (res) => {
        setData(res);
        if (isFirstResult.current) {
          isFirstResult.current = false;
          clearTimeout(fallbackTimer);
          setIsLoading(false);
        }
      },
      error: () => {
        isFirstResult.current = false;
        clearTimeout(fallbackTimer);
        setIsLoading(false);
      },
    });
    return () => {
      sub.unsubscribe();
      clearTimeout(fallbackTimer);
    };
  }, [search, collection, limit, authKey]);

  return { data, isLoading };
}
