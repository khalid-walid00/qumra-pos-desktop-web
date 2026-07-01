import Dexie from "dexie";
import { db } from "./qumra.db";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { findAllOrders } from "@qumra/shared/lib/apis/order.api";
import { findAllProducts } from "@qumra/shared/lib/apis/product.api";
import { findAllCollections } from "@qumra/shared/lib/apis/collection.api";
import { findAllCustomers } from "@qumra/shared/lib/apis/customer.api";
import { findAllStores, findAllShifts } from "@qumra/shared/lib/apis/shift.api";
import { findAllStockLocations } from "@qumra/shared/lib/apis/location.api";
import { findAllCountries } from "@qumra/shared/lib/apis/country.api";
import { fetchAndCacheTax } from "@qumra/shared/lib/db/tax";
import { fetchAndCacheAppData } from "@qumra/shared/lib/db/app";
import type {
  DbProduct,
  DbCollection,
  DbCustomer,
  DbStore,
  DbLocation,
  DbCountry,
  DbServerShift,
  DbCashMovement,
  DbOrder,
} from "./types";

const CHUNK_SIZE = 200;

function now() {
  return new Date().toISOString();
}

function getScope(): { app?: string; locationId?: string } {
  const s = useAuth.getState();
  return { app: s.app ?? undefined, locationId: s.locationId ?? undefined };
}

function yieldToUI(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

async function chunkedBulkPut<T>(
  table: Dexie.Table<T, string>,
  items: T[],
): Promise<void> {
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    await table.bulkPut(chunk);
    if (i + CHUNK_SIZE < items.length) {
      await yieldToUI();
    }
  }
}

/* ─── Reference Data: noPaginate Full Load ─── */

export async function storeAllProducts(signal?: AbortSignal): Promise<void> {
  const res = await findAllProducts({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbProduct[];
  if (raw.length > 0) {
    const stamped = raw.map((p) => ({ ...p, syncedAt: now() }));
    await db.products.clear();
    await chunkedBulkPut(db.products, stamped);
  }
}

export async function storeAllCollections(signal?: AbortSignal): Promise<void> {
  const res = await findAllCollections({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbCollection[];
  if (raw.length > 0) {
    const stamped = raw.map((c) => ({ ...c, syncedAt: now() }));
    await db.collections.clear();
    await chunkedBulkPut(db.collections, stamped);
  }
}

export async function storeAllCustomers(signal?: AbortSignal): Promise<void> {
  /* Preserve local-only customers (created offline, not yet synced)
     so they don't get wiped when we replace Dexie with server data. */
  const local = await db.customers
    .filter((c) => (c._id as string)?.startsWith("local_"))
    .toArray();
  const res = await findAllCustomers({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbCustomer[];
  if (raw.length > 0 || local.length > 0) {
    const stamped = raw.map((c) => ({ ...c, syncedAt: now() }));
    await db.customers.clear();
    await chunkedBulkPut(db.customers, stamped);
    /* Re-add local-only customers that aren't on the server yet */
    if (local.length > 0) {
      await chunkedBulkPut(db.customers, local as unknown as DbCustomer[]);
    }
  }
}

export async function storeAllStores(signal?: AbortSignal): Promise<void> {
  const res = await findAllStores({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbStore[];
  if (raw.length > 0) {
    const stamped = raw.map((s) => ({ ...s, syncedAt: now() }));
    await db.stores.clear();
    await chunkedBulkPut(db.stores, stamped);
  }
}

export async function storeAllLocations(signal?: AbortSignal): Promise<void> {
  const res = await findAllStockLocations({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbLocation[];
  if (raw.length > 0) {
    const stamped = raw.map((l) => ({ ...l, syncedAt: now() }));
    await db.locations.clear();
    await chunkedBulkPut(db.locations, stamped);
  }
}

export async function storeAllCountries(signal?: AbortSignal): Promise<void> {
  const res = await findAllCountries({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbCountry[];
  if (raw.length > 0) {
    const stamped = raw.map((c) => ({ ...c, syncedAt: now() }));
    await db.countries.clear();
    await chunkedBulkPut(db.countries, stamped);
  }
}

export async function storeAllShifts(signal?: AbortSignal): Promise<void> {
  const res = await findAllShifts({ noPaginate: true }, signal);
  const raw = (res.data ?? []) as unknown as DbServerShift[];
  if (raw.length === 0) return;

  const t = now();
  const scope = getScope();
  const stampedShifts = raw.map((s) => ({ ...s, syncedAt: t }));

  const allMovements: DbCashMovement[] = [];
  for (const shift of raw) {
    const movements = shift.cashMovements as Array<Record<string, unknown>> | undefined;
    if (!movements) continue;
    for (const m of movements) {
      allMovements.push({
        id: (m._id as string) ?? crypto.randomUUID(),
        shiftId: shift._id,
        type: (m.type as string) ?? "unknown",
        amount: (m.amount as number) ?? 0,
        at: ((m.at ?? m.timestamp ?? m.createdAt) as string) ?? t,
        paymentMethod: (m.paymentMethod as string | null | undefined) ?? null,
        reference: (m.reference as string | null | undefined) ?? null,
        note: (m.note as string | null | undefined) ?? null,
        syncStatus: "synced" as const,
        ...scope,
        syncedAt: t,
      });
    }
  }

  await db.transaction("rw", db.serverShifts, db.cashMovements, async () => {
    await chunkedBulkPut(db.serverShifts, stampedShifts);
    if (allMovements.length > 0) {
      await chunkedBulkPut(db.cashMovements, allMovements);
    }
  });
}

/* ─── Orders: Merge-based Upsert (never overwrite pending) ─── */

export async function upsertOrders(orders: Record<string, unknown>[]): Promise<void> {
  if (orders.length === 0) return;
  const t = now();
  const scope = getScope();
  const entries: DbOrder[] = [];

  for (const serverOrder of orders) {
    const serverId = serverOrder._id as string;
    const posHandel = (serverOrder.pos_handel as string) ?? serverId;

    const existing = await db.orders.get(posHandel);
    const existingById =
      !existing && serverId
        ? await db.orders.where("serverId").equals(serverId).first()
        : null;

    const record = existing ?? existingById;

    if (record) {
      if (record.status !== "pending") {
        entries.push({
          ...record,
          payload: serverOrder,
          serverId,
          status: "synced",
          ...scope,
          syncedAt: t,
        } satisfies DbOrder);
      }
    } else {
      entries.push({
        posHandel,
        status: "synced" as const,
        payload: serverOrder,
        serverId,
        ...scope,
        createdAt: (serverOrder.createdAt as string) ?? t,
        syncedAt: t,
      } satisfies DbOrder);
    }
  }

  if (entries.length > 0) {
    await db.orders.bulkPut(entries);
  }
}

export async function syncOrdersFromServer(signal?: AbortSignal): Promise<void> {
  const res = await findAllOrders(
    { noPaginate: true, input: { sort: "-createdAt" } },
    signal,
  );
  const raw = (res.data ?? []) as unknown as Record<string, unknown>[];
  if (!Array.isArray(raw)) return;
  if (raw.length === 0) return;
  await upsertOrders(raw);
}

/* ─── Backward-compatible aliases (used by existing hooks) ─── */

export const fetchAndCacheAllOrders = syncOrdersFromServer;

export async function clearAndCacheProducts(products: DbProduct[]) {
  if (products.length === 0) return;
  await db.products.clear();
  await chunkedBulkPut(
    db.products,
    products.map((p) => ({ ...p, syncedAt: now() })),
  );
}

export async function clearAndCacheCollections(collections: DbCollection[]) {
  if (collections.length === 0) return;
  await db.collections.clear();
  await chunkedBulkPut(
    db.collections,
    collections.map((c) => ({ ...c, syncedAt: now() })),
  );
}

export async function clearAndCacheCustomers(customers: DbCustomer[]) {
  if (customers.length === 0) return;
  await db.customers.clear();
  await chunkedBulkPut(
    db.customers,
    customers.map((c) => ({ ...c, syncedAt: now() })),
  );
}

export async function clearAndCacheStores(stores: DbStore[]) {
  if (stores.length === 0) return;
  await db.stores.clear();
  await chunkedBulkPut(
    db.stores,
    stores.map((s) => ({ ...s, syncedAt: now() })),
  );
}

export async function clearAndCacheLocations(locations: DbLocation[]) {
  if (locations.length === 0) return;
  await db.locations.clear();
  await chunkedBulkPut(
    db.locations,
    locations.map((l) => ({ ...l, syncedAt: now() })),
  );
}

export async function clearAndCacheCountries(countries: DbCountry[]) {
  if (countries.length === 0) return;
  await db.countries.clear();
  await chunkedBulkPut(
    db.countries,
    countries.map((c) => ({ ...c, syncedAt: now() })),
  );
}

export const storeTax = fetchAndCacheTax;
export const storeAppData = fetchAndCacheAppData;
