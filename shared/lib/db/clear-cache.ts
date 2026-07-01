import { db } from "./qumra.db";
import {
  storeAllProducts,
  storeAllCollections,
  storeAllCustomers,
  storeAllStores,
  storeAllLocations,
  storeAllCountries,
  storeAllShifts,
  syncOrdersFromServer,
} from "./cache-utils";
import { getQueryClient } from "@qumra/shared/components/providers/components/react-query.provider";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import type { DbOrder, DbCustomer } from "./types";

const BUILD_VERSION_KEY = "appBuildVersion";

export async function getStoredBuildVersion(): Promise<string | null> {
  try {
    const row = await db.meta.get(BUILD_VERSION_KEY);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setStoredBuildVersion(v: string): Promise<void> {
  await db.meta.put({ key: BUILD_VERSION_KEY, value: v });
}

export async function getCurrentBuildVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`);
    if (!res.ok) return null;
    const data = await res.json();
    return (data.version as string) ?? null;
  } catch {
    return null;
  }
}

export async function isNewBuild(): Promise<boolean> {
  const current = await getCurrentBuildVersion();
  if (!current) return false;
  const stored = await getStoredBuildVersion();
  return stored !== current;
}

async function clearRuntimeCaches(): Promise<void> {
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => !k.startsWith("workbox-precache")).map((k) => caches.delete(k)),
    );
  }
}

interface UnsyncedSnapshot {
  pendingOrders: DbOrder[];
  localCustomers: DbCustomer[];
}

async function snapshotUnsyncedData(): Promise<UnsyncedSnapshot> {
  const [pendingOrders, localCustomers] = await Promise.all([
    db.orders.where("status").equals("pending").toArray(),
    db.customers.filter((c) => c._id.startsWith("local_cust_")).toArray(),
  ]);
  return { pendingOrders, localCustomers };
}

function clearRefetchableQueryCache(keepStoreData = false): void {
  const qc = getQueryClient();
  if (!qc) return;
  qc.removeQueries({ queryKey: [QUERY_KEYS.products] });
  qc.removeQueries({ queryKey: [QUERY_KEYS.collections] });
  qc.removeQueries({ queryKey: [QUERY_KEYS.customers] });
  qc.removeQueries({ queryKey: [QUERY_KEYS.orders] });
  qc.removeQueries({ queryKey: [QUERY_KEYS.countries] });
  qc.removeQueries({ queryKey: [QUERY_KEYS.currentShift] });
  if (!keepStoreData) {
    qc.removeQueries({ queryKey: [QUERY_KEYS.locations] });
  }
}

async function clearReferenceData(keepStoreData = false): Promise<void> {
  const ops: Promise<unknown>[] = [
    db.products.clear(),
    db.collections.clear(),
    db.customers.clear(),
    db.orders.where("status").equals("synced").delete(),
  ];
  /* Countries are always refetched — only stores/locations skip for non-owners. */
  if (!keepStoreData) {
    ops.push(db.stores.clear(), db.locations.clear());
  }
  ops.push(db.countries.clear(), db.serverShifts.clear(), db.cashMovements.clear());
  await Promise.all(ops);
}

async function restoreUnsyncedData(
  pendingOrders: DbOrder[],
  localCustomers: DbCustomer[],
): Promise<void> {
  const ops: Promise<unknown>[] = [];
  if (pendingOrders.length > 0) {
    ops.push(db.orders.bulkPut(pendingOrders));
  }
  if (localCustomers.length > 0) {
    const now = new Date().toISOString();
    ops.push(db.customers.bulkPut(localCustomers.map((c) => ({ ...c, syncedAt: now }))));
  }
  await Promise.all(ops);
}

async function refetchAllData(
  signal?: AbortSignal,
  skipStoreData = false,
): Promise<void> {
  await Promise.allSettled([
    storeAllProducts(signal),
    storeAllCollections(signal),
    storeAllCustomers(signal),
    storeAllShifts(signal),
    syncOrdersFromServer(signal),
  ]);
  /* Countries always refetch for all users. Stores/locations only refetch for
     owners, or if the Dexie cache is unexpectedly empty (safety net for non-owners). */
  const storesEmpty = (await db.stores.count()) === 0;
  const locsEmpty = (await db.locations.count()) === 0;
  if (!skipStoreData || storesEmpty || locsEmpty) {
    await Promise.allSettled([storeAllStores(signal), storeAllLocations(signal)]);
  }
  await Promise.allSettled([storeAllCountries(signal)]);
}

export async function clearCacheAndRefresh(
  signal?: AbortSignal,
  keepStoreData = false,
): Promise<void> {
  const { pendingOrders, localCustomers } = await snapshotUnsyncedData();
  await clearRuntimeCaches();
  await clearReferenceData(keepStoreData);
  clearRefetchableQueryCache(keepStoreData);
  await restoreUnsyncedData(pendingOrders, localCustomers);
  await refetchAllData(signal, keepStoreData);
  const v = await getCurrentBuildVersion();
  if (v) await setStoredBuildVersion(v);
}

export async function migrateOnBuildChange(
  signal?: AbortSignal,
  keepStoreData = false,
): Promise<boolean> {
  const changed = await isNewBuild();
  if (!changed) return false;
  await clearCacheAndRefresh(signal, keepStoreData);
  return true;
}
