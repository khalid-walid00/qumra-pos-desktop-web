import { liveQuery } from "dexie";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { useEffect, useState } from "react";
import type { Customer } from "@qumra/shared/lib/types";

const isAllDigits = (s: string) => /^\+?\d+$/.test(s.trim());

export function useCustomers(search: string) {
  const phone = isAllDigits(search) ? search.trim() : undefined;
  const q = search.trim();
  const [data, setData] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const sub = liveQuery(async (): Promise<Customer[]> => {
      let cached = await db.customers.toArray();
      if (phone) {
        cached = cached.filter((c) => c.account?.phone === phone);
      }
      const list = cached as unknown as Customer[];
      if (!q || phone) return list;
      return list.filter(
        (c) =>
          (c.account?.fullname ?? "").includes(q) || (c.account?.phone ?? "").includes(q),
      );
    }).subscribe({
      next: (res) => {
        setData(res);
        setIsLoading(false);
      },
      error: () => setIsLoading(false),
    });
    return () => sub.unsubscribe();
  }, [phone, q]);

  return { data, isLoading };
}
