import { useShift } from "@qumra/shared/lib/stores/shift";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { db } from "./qumra.db";
import {
  getAllPending,
  removeMutationsByIds,
  updateMutationStatus,
} from "./mutation-queue";
import { notifyDataChanged } from "@qumra/shared/lib/broadcast";
import { callSyncMutation } from "@qumra/shared/lib/apis/sync.api";
import { GraphQLRequestError } from "@qumra/shared/lib/utils/graphql";
import type {
  PosSyncInput,
  PosSyncResponse,
  SyncCustomerInput,
  SyncShiftInput,
  SyncCustomOrderItemInput,
  SyncOrderInput,
  SyncOrderItemInput,
} from "@qumra/shared/lib/apis/sync.api";
import type { DbMutation, DbCustomer } from "./types";

/* ─── Constants ─── */

const MAX_RETRY_ATTEMPTS = 3;
const RETRY_BASE_MS = 2_000;
const RETRY_MAX_MS = 30_000;

function backoffMs(attempt: number): number {
  const delay = RETRY_BASE_MS * Math.pow(2, attempt - 1);
  return Math.min(delay, RETRY_MAX_MS);
}

/** Errors that should kill a mutation permanently.
 *  UNAUTHORIZED / FORBIDDEN are deliberately excluded — they may be
 *  transient (user switched apps), and the mutation should retry when
 *  the user returns to the correct store. */
function isPermanentErrorCode(code: string): boolean {
  const upper = code.toUpperCase();
  return (
    upper.startsWith("VALIDATION") ||
    upper === "NOT_FOUND" ||
    upper === "CONFLICT" ||
    upper === "BAD_REQUEST"
  );
}

/* ─── Global listener: auto-sync on reconnect ─── */

let _listenersInitialized = false;
let _retryTimer: ReturnType<typeof setTimeout> | null = null;
let _syncing = false;

export function setupSyncListeners(): void {
  if (_listenersInitialized) return;
  _listenersInitialized = true;

  window.addEventListener("online", async () => {
    /* Only sync after PIN unlock — pre-PIN user isn't authorized for POS sync */
    if (!useAuth.getState().posToken) return;
    try {
      await syncNow();
    } catch {
      /* sync failed — still invalidate queries so UI re-fetches from server directly */
    } finally {
      window.dispatchEvent(new CustomEvent("qumra:sync-completed"));
    }
  });
}

/* ─── Device ID ─── */

const DEVICE_ID_KEY = "deviceId";

async function getDeviceId(): Promise<string> {
  try {
    const row = await db.meta.get(DEVICE_ID_KEY);
    if (row?.value) return row.value;
  } catch {
    /* fall through */
  }
  const id = crypto.randomUUID();
  try {
    await db.meta.put({ key: DEVICE_ID_KEY, value: id });
  } catch {
    /* ignore */
  }
  return id;
}

/* ─── Public sync entry point ─── */

export async function syncNow(): Promise<PosSyncResponse> {
  if (_syncing) {
    return {
      batchId: "",
      success: true,
      processedCount: 0,
      failedCount: 0,
      durationMs: 0,
      results: [],
    };
  }
  _syncing = true;
  /* Capture current app at cycle start so a mid-cycle store switch
     doesn't cause this cycle to process mutations for the wrong store. */
  const scopeApp = useAuth.getState().app;
  const mutations = await getAllPending();
  const pending = mutations.filter(
    (m) =>
      (m.status === "pending" || m.status === "retrying" || m.status == null) &&
      (!scopeApp || !m.app || m.app === scopeApp),
  );
  if (pending.length === 0) {
    _syncing = false;
    window.dispatchEvent(new CustomEvent("qumra:sync-completed"));
    return {
      batchId: "",
      success: true,
      processedCount: 0,
      failedCount: 0,
      durationMs: 0,
      results: [],
    };
  }

  try {
    const payload = await buildSyncPayload(pending);

    let response: PosSyncResponse;
    try {
      response = await callSyncMutation(payload);
    } catch (err) {
      const isPermanent = err instanceof GraphQLRequestError && err.errors.length > 0;
      const message = err instanceof Error ? err.message : "Network error";
      let attempt = 1;
      for (const m of pending) {
        if (m.id != null) {
          const rc = (m.retryCount ?? 0) + 1;
          attempt = Math.max(attempt, rc);
          await updateMutationStatus(m.id, isPermanent ? "dead" : "retrying", {
            retryCount: rc,
            lastError: message,
          });
        }
      }
      if (!isPermanent) {
        scheduleRetry(attempt);
      }
      window.dispatchEvent(new CustomEvent("qumra:sync-completed"));
      throw err;
    }

    await processSyncResponse(response, pending);
    window.dispatchEvent(new CustomEvent("qumra:sync-completed"));
    return response;
  } finally {
    _syncing = false;
  }
}

/* ─── Build the grouped GraphQL payload ─── */

async function buildSyncPayload(mutations: DbMutation[]): Promise<PosSyncInput> {
  const customers: SyncCustomerInput[] = [];
  const shiftMap = new Map<string, SyncShiftInput>();
  const cashMovementOps: DbMutation[] = [];
  const closeShiftOps: DbMutation[] = [];
  const orders: SyncOrderInput[] = [];

  for (const m of mutations) {
    switch (m.action) {
      case "createCustomer": {
        const p = m.payload as Record<string, unknown>;
        customers.push({
          clientOpId: m.clientOpId,
          tempId: m.entityId,
          occurredAt: m.createdAt,
          fullname: (p.fullname as string) ?? "",
          phone: (p.phone as string) ?? null,
          email: (p.email as string) ?? null,
          country: (p.country as string) ?? null,
        });
        break;
      }

      case "createShift": {
        const p = m.payload as {
          openingBalance?: number;
          openedAt?: string;
          openingNote?: string;
        };
        shiftMap.set(m.entityId, {
          clientOpId: m.clientOpId,
          tempId: m.entityId,
          openedAt: p.openedAt ?? m.createdAt,
          openingBalance: p.openingBalance ?? null,
          openingNote: p.openingNote ?? null,
          cashMovements: [],
        });
        break;
      }

      case "closeShift":
        closeShiftOps.push(m);
        break;

      case "addCashMovement":
        cashMovementOps.push(m);
        break;

      case "createOrder":
      case "updateOrder":
      case "returnOrder": {
        const p = m.payload as Record<string, unknown>;
        const isUpdate = m.action === "updateOrder" || m.action === "returnOrder";

        const shiftIdAtCreation =
          (p._shiftIdAtCreation as string) ?? useShift.getState().shiftId;

        let orderShiftTempId: string | null = null;
        let orderShiftId: string | null = null;

        if (shiftIdAtCreation) {
          if (shiftMap.has(shiftIdAtCreation)) {
            /* The createShift mutation is in this same batch — refer by tempId */
            orderShiftTempId = shiftIdAtCreation;
          } else if (shiftIdAtCreation.startsWith("local_")) {
            /* The shift was created and synced in a prior batch.
               Use the current resolved server shiftId from zustand. */
            orderShiftId = useShift.getState().shiftId ?? null;
          } else {
            /* Already a server ID — use directly */
            orderShiftId = shiftIdAtCreation;
          }
        }

        const items: SyncOrderItemInput[] = ((p.items as unknown[]) ?? []).map(
          (i: unknown) => {
            const row = i as Record<string, unknown>;
            return {
              productId: (row.productId as string) ?? "",
              variantId: (row.variantId as string) ?? null,
              options: null,
              quantity: Math.max(0, (row.quantity as number) ?? 1),
              note: (row.note as string) ?? null,
            };
          },
        );
        const customItems: SyncCustomOrderItemInput[] = (
          (p.customItems as unknown[]) ?? []
        ).map((c: unknown) => {
          const row = c as Record<string, unknown>;
          return {
            name: (row.name as string) ?? "",
            quantity: Math.max(0, (row.quantity as number) ?? 1),
            price: (row.price as number) ?? 0,
            weight: (row.weight as number) ?? null,
            note: (row.note as string) ?? null,
          };
        });

        /* For update/return of an already-synced order the entityId is the
           server ObjectId.  Use pos_handel from the payload instead. */
        const posHandel = (p.pos_handel as string) ?? m.entityId;

        orders.push({
          clientOpId: m.clientOpId,
          tempId: isUpdate ? posHandel : m.entityId,
          occurredAt: m.createdAt,
          shiftTempId: orderShiftTempId,
          shiftId: orderShiftId,
          customerTempId: (p.customerId as string)?.startsWith("local_cust_")
            ? (p.customerId as string)
            : ((p.customerTempId as string) ?? null),
          customerId:
            (p.customerId as string) != null &&
            !(p.customerId as string).startsWith("local_cust_")
              ? (p.customerId as string)
              : null,
          pos_handel: posHandel,
          shippingAddressId: (p.shippingAddressId as string) ?? null,
          note: (p.note as string) ?? null,
          items,
          customItems: customItems.length > 0 ? customItems : [],
          paymentMethodId: (p.paymentMethodId as string) ?? null,
          COD: (p.COD as boolean) ?? null,
          financialStatus:
            m.action === "returnOrder"
              ? "refunded"
              : ((p.financialStatus as string) ?? null),
          applyTax: (p.applyTax as boolean) ?? null,
          marketId: (p.marketId as string) ?? null,
          currencyId: (p.currencyId as string) ?? null,
          shippingPrice: (p.shippingPrice as number) ?? null,
          discount: (p.discount as number) ?? null,
          discountType: (p.discountType as string) ?? null,
          tax: (p.tax as number) ?? null,
          taxType: (p.taxType as string) ?? null,
          couponCode: (p.couponCode as string) ?? null,
        });
        break;
      }
    }
  }

  /* Attach cash movements and close info to their shifts */
  for (const cm of cashMovementOps) {
    const p = cm.payload as {
      kind?: string;
      amount?: number;
      note?: string;
      type?: string;
    };
    let shift = shiftMap.get(cm.entityId);
    if (!shift) {
      /* Orphan cash movement — create a minimal shift entry with server ID */
      shift = {
        clientOpId: crypto.randomUUID(),
        tempId: cm.entityId,
        openedAt: cm.createdAt,
        cashMovements: [],
      };
      shiftMap.set(cm.entityId, shift);
    }
    const kind = p.kind === "pickup" ? "deposit" : "withdrawal";
    shift.cashMovements = shift.cashMovements ?? [];
    shift.cashMovements.push({
      clientOpId: cm.clientOpId,
      tempId: `${cm.entityId}_cm_${cm.id}`,
      at: cm.createdAt,
      type: kind,
      amount: p.amount ?? 0,
      paymentMethod: null,
      reference: null,
      note: p.note ?? null,
    });
  }

  for (const cs of closeShiftOps) {
    const p = cs.payload as {
      countedBalance?: number;
      closedAt?: string;
      closingNote?: string;
    };
    let shift = shiftMap.get(cs.entityId);
    if (!shift) {
      /* Orphan close — shift was created in a prior batch; still send close data */
      shift = {
        clientOpId: crypto.randomUUID(),
        tempId: cs.entityId,
        openedAt: p.closedAt ?? cs.createdAt,
        cashMovements: [],
        closeClientOpId: cs.clientOpId,
        closedAt: p.closedAt ?? cs.createdAt,
        countedBalance: p.countedBalance ?? null,
        closingNote: p.closingNote ?? null,
      };
      shiftMap.set(cs.entityId, shift);
    } else {
      shift.closeClientOpId = cs.clientOpId;
      shift.closedAt = p.closedAt ?? cs.createdAt;
      shift.countedBalance = p.countedBalance ?? null;
      shift.closingNote = p.closingNote ?? null;
    }
  }

  return {
    batchId: crypto.randomUUID(),
    deviceId: await getDeviceId(),
    customers: customers.length > 0 ? customers : null,
    shifts: shiftMap.size > 0 ? Array.from(shiftMap.values()) : null,
    orders: orders.length > 0 ? orders : null,
  };
}

/* ─── Process sync response with error classification ─── */

async function processSyncResponse(
  response: PosSyncResponse,
  mutations: DbMutation[],
): Promise<void> {
  const syncedClientOpIds = new Set<string>();
  const failedClientOpIds: Array<{ clientOpId: string; error?: string; code?: string }> =
    [];
  const transientFailures: Array<{ clientOpId: string; error?: string }> = [];

  /* Collect entityIds that were closed in this batch so we don't reopen them */
  const closedShiftEntityIds = new Set(
    mutations.filter((m) => m.action === "closeShift").map((m) => m.entityId),
  );

  for (const result of response.results) {
    if (result.status === "success" || result.status === "duplicate") {
      syncedClientOpIds.add(result.clientOpId);
      if (result.tempId && result.serverId) {
        await updateLocalRecordWithServerId(
          result.kind,
          result.tempId,
          result.serverId,
          closedShiftEntityIds,
        );
      }
    } else if (result.status === "failed") {
      const errorCode = result.error?.code ?? "";
      if (isPermanentErrorCode(errorCode)) {
        failedClientOpIds.push({
          clientOpId: result.clientOpId,
          error: result.error?.message ?? "Sync failed",
          code: errorCode,
        });
      } else {
        transientFailures.push({
          clientOpId: result.clientOpId,
          error: result.error?.message ?? "Sync failed",
        });
      }
    }
  }

  /* Remove successfully synced mutations from queue */
  const idsToRemove = mutations
    .filter((m) => syncedClientOpIds.has(m.clientOpId))
    .map((m) => m.id!)
    .filter(Boolean);

  if (idsToRemove.length > 0) {
    await removeMutationsByIds(idsToRemove);
  }

  /* Mark permanent failures as dead — keep in queue for visibility */
  for (const failed of failedClientOpIds) {
    const mutation = mutations.find((m) => m.clientOpId === failed.clientOpId);
    if (mutation?.id != null) {
      await updateMutationStatus(mutation.id, "dead", {
        lastError: failed.error ?? "Permanent failure",
      });
    }
  }

  /* Mark transient failures as retrying with backoff */
  let maxAttempt = 1;
  const hasTransient = transientFailures.length > 0;
  for (const tf of transientFailures) {
    const mutation = mutations.find((m) => m.clientOpId === tf.clientOpId);
    if (mutation?.id != null) {
      const rc = (mutation.retryCount ?? 0) + 1;
      maxAttempt = Math.max(maxAttempt, rc);
      await updateMutationStatus(mutation.id, "retrying", {
        retryCount: rc,
        lastError: tf.error ?? "Transient failure",
      });
    }
  }

  if (hasTransient) {
    scheduleRetry(maxAttempt);
  }

  notifyDataChanged();

  const permanentMessages = failedClientOpIds.map((f) => f.error).filter(Boolean);
  if (permanentMessages.length > 0) {
    throw new Error(permanentMessages.join("; "));
  }
}

/* ─── Retry on failure (up to MAX_RETRY_ATTEMPTS) ─── */

function scheduleRetry(attempt: number): void {
  if (attempt > MAX_RETRY_ATTEMPTS) return;
  if (_retryTimer) return;
  if (!navigator.onLine) return;

  _retryTimer = setTimeout(async () => {
    _retryTimer = null;
    try {
      await syncNow();
    } catch {
      /* retry failed — scheduleRetry is called again inside syncNow */
    }
  }, backoffMs(attempt));
}

export function cancelRetry(): void {
  if (_retryTimer) {
    clearTimeout(_retryTimer);
    _retryTimer = null;
  }
}

export async function retryDeadMutation(mutationId: number): Promise<void> {
  await updateMutationStatus(mutationId, "pending", {
    retryCount: 0,
    lastError: undefined,
  });
  scheduleRetry(1);
}

export async function discardDeadMutation(mutationId: number): Promise<void> {
  await removeMutationsByIds([mutationId]);
}

async function updateLocalRecordWithServerId(
  kind: string,
  tempId: string,
  serverId: string,
  closedShiftEntityIds?: Set<string>,
): Promise<void> {
  if (kind === "order" || kind === "") {
    const order = await db.orders.get(tempId);
    if (order) {
      await db.orders.put({
        ...order,
        serverId,
        status: "synced",
        syncedAt: new Date().toISOString(),
      });
    }
  } else if (kind === "customer") {
    const customer = await db.customers.get(tempId);
    if (customer) {
      await db.customers.put({
        ...customer,
        _id: serverId,
        syncedAt: new Date().toISOString(),
      });
    }
  } else if (kind === "shift") {
    /* If this shift was closed in the same batch, don't reopen it locally */
    if (closedShiftEntityIds?.has(tempId)) return;
    const shift = await db.shift.get(1);
    if (shift && shift.shiftId === tempId) {
      await db.shift.put({
        ...shift,
        shiftId: serverId,
      });
      if (useShift.getState().shiftId === tempId) {
        useShift.setState({ shiftId: serverId });
      }
    }
  }
}

/* ─── Reconcile fresh data after sync ─── */

export async function reconcileFreshData(freshData: {
  orders?: Array<{ posHandel: string; _id: string }>;
  products?: Record<string, unknown>[];
  collections?: Record<string, unknown>[];
  customers?: Record<string, unknown>[];
}): Promise<void> {
  const scope = {
    app: useAuth.getState().app ?? undefined,
    locationId: useAuth.getState().locationId ?? undefined,
  };
  if (freshData.orders) {
    for (const order of freshData.orders) {
      await db.orders.put({
        posHandel: order.posHandel,
        status: "synced",
        serverId: order._id,
        payload: {},
        createdAt: new Date().toISOString(),
        ...scope,
        syncedAt: new Date().toISOString(),
      });
    }
  }
  if (freshData.customers && freshData.customers.length > 0) {
    await db.customers.clear();
    await db.customers.bulkPut(
      freshData.customers.map((c) => ({
        ...c,
        syncedAt: new Date().toISOString(),
      })) as unknown as DbCustomer[],
    );
  }
}
