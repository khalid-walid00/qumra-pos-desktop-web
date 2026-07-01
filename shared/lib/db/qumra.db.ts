import Dexie from "dexie";
import type {
  DbProduct,
  DbCollection,
  DbCustomer,
  DbOrder,
  DbParkedTicket,
  DbCart,
  DbShift,
  DbAuth,
  DbMutation,
  DbStore,
  DbLocation,
  DbCountry,
  DbServerShift,
  DbCashMovement,
  DbMeta,
} from "./types";

export class QumraDB extends Dexie {
  products!: Dexie.Table<DbProduct, string>;
  collections!: Dexie.Table<DbCollection, string>;
  customers!: Dexie.Table<DbCustomer, string>;
  orders!: Dexie.Table<DbOrder, string>;
  parkedTickets!: Dexie.Table<DbParkedTicket, string>;
  cart!: Dexie.Table<DbCart, number>;
  shift!: Dexie.Table<DbShift, number>;
  auth!: Dexie.Table<DbAuth, number>;
  mutationQueue!: Dexie.Table<DbMutation, number>;
  stores!: Dexie.Table<DbStore, string>;
  locations!: Dexie.Table<DbLocation, string>;
  countries!: Dexie.Table<DbCountry, string>;
  serverShifts!: Dexie.Table<DbServerShift, string>;
  cashMovements!: Dexie.Table<DbCashMovement, string>;
  meta!: Dexie.Table<DbMeta, string>;

  constructor() {
    super("qumra");
    this.version(7).stores({
      products: "_id, syncedAt",
      collections: "_id, syncedAt",
      customers: "_id, syncedAt",
      orders:
        "posHandel, serverId, status, syncedAt, [app+locationId], [status+app+locationId]",
      parkedTickets: "id, [app+locationId]",
      cart: "id",
      shift: "id",
      auth: "id",
      mutationQueue: "++id, createdAt, action, status, app, [app+locationId]",
      stores: "_id, syncedAt",
      locations: "_id, syncedAt",
      countries: "_id, syncedAt",
      serverShifts: "_id, syncedAt",
      cashMovements: "id, shiftId, type, amount, at, syncStatus, [app+locationId]",
      meta: "key",
    });
  }
}

export const db = new QumraDB();

export async function clearAppData() {
  await db.products.clear();
  await db.collections.clear();
  await db.customers.clear();
  await db.orders.clear();
  await db.parkedTickets.clear();
  await db.cart.clear();
  await db.shift.clear();
  await db.mutationQueue.clear();
  await db.stores.clear();
  await db.locations.clear();
  await db.countries.clear();
  await db.serverShifts.clear();
  await db.cashMovements.clear();
  await db.meta.clear();
}

/** Clears user auth, server-cached reference data, and synced orders.
 *  Preserves pending orders + the mutation queue so offline changes
 *  can still sync even across store switches.
 *  Pending orders for the old store survive and get reconciled when
 *  the user returns or the sync engine processes them.
 *  @param keepStoreData — if true, preserves stores, locations & countries
 *         (used for non-owner users who only need this data once). */
export async function clearUserData(appOverride?: string, keepStoreData = false) {
  const app = appOverride ?? (await db.auth.get(1))?.app;
  await db.auth.delete(1).catch(() => {});
  await db.products.clear();
  await db.collections.clear();
  /* Non-owners lack fetch permissions for stores / locations APIs.
     These are loaded once before PIN unlock and kept in Dexie across sessions.
     Owners get a fresh refetch every time.
     Countries are always refetched normally for all users. */
  if (!keepStoreData) {
    await db.stores.clear();
    await db.locations.clear();
  }
  await db.countries.clear();
  await db.shift.clear();
  await db.cart.clear();
  await db.parkedTickets.clear();
  await db.meta.clear();
  if (app) {
    await db.orders.where({ app, status: "synced" }).delete();
  } else {
    await db.orders.where("status").equals("synced").delete();
  }
}

/** Clears transient session state (cart, shift, parked tickets)
 *  while keeping unsynced mutations & pending orders intact.
 *  Only clears scoped to the current app/location. */
export async function clearSessionData() {
  const auth = await db.auth.get(1);
  const app = auth?.app;
  const locationId = auth?.locationId;
  await db.cart.clear();
  await db.shift.clear();
  if (app && locationId) {
    await db.parkedTickets.where({ app, locationId }).delete();
  } else {
    await db.parkedTickets.clear();
  }
}

/** Clears location-scoped data (products, orders, shifts, cash movements)
 *  but NEVER destroys the mutation queue, pending orders, or pending cash movements.
 *  Only clears synced data for the given location scope.
 *  @param prevLocationId — explicitly passed from the caller to avoid race conditions. */
export async function clearLocationData(prevLocationId?: string | null) {
  const auth = await db.auth.get(1);
  const locationId = prevLocationId ?? auth?.locationId;
  const app = auth?.app;

  /* Products are not location-scoped in Dexie — clear them so stale
     stock quantities from the departing location don't leak into the new one. */
  await db.products.clear();

  await db.transaction(
    "rw",
    ["orders", "parkedTickets", "cart", "shift", "serverShifts", "cashMovements"],
    async () => {
      /* Never delete pending orders — only synced ones for the departing location */
      await db.orders
        .where("status")
        .equals("synced")
        .and((o) => o.locationId === locationId)
        .delete();
      /* Only clear parked tickets & cash movements scoped to the departing location.
         Manual iteration avoids compound-index misses on legacy records without `app`. */
      if (locationId) {
        const allParked = await db.parkedTickets.toArray();
        for (const p of allParked) {
          if (p.locationId === locationId && (!app || !p.app || p.app === app)) {
            await db.parkedTickets.delete(p.id);
          }
        }
        await db.cashMovements
          .where("syncStatus")
          .equals("synced")
          .and((cm) => cm.locationId === locationId)
          .delete();
      }
      /* Server shifts are scoped by API — clear all; they'll be re-fetched */
      await db.serverShifts.clear();
      /* Cart & shift are session-level — always safe to clear */
      await db.cart.clear();
      await db.shift.clear();
    },
  );
}
