import { db } from "./qumra.db";
import { getScope } from "@qumra/shared/lib/stores/auth";
import type { DbMutation, MutationAction, MutationStatus } from "./types";
import { notifyDataChanged } from "@qumra/shared/lib/broadcast";

export async function enqueueMutation(
  action: MutationAction,
  entityType: "order" | "shift" | "customer",
  entityId: string,
  payload: Record<string, unknown>,
): Promise<{ id: number; clientOpId: string }> {
  const clientOpId = crypto.randomUUID();
  const scope = getScope();
  const id = await db.mutationQueue.add({
    clientOpId,
    action,
    entityType,
    entityId,
    payload,
    createdAt: new Date().toISOString(),
    ...scope,
    status: "pending",
    retryCount: 0,
  });
  window.dispatchEvent(new CustomEvent("qumra:mutation-enqueued"));
  notifyDataChanged();
  return { id, clientOpId };
}

/** Returns ALL pending mutations regardless of app scope.
 *  App-level filtering happens inside syncNow() using the app captured
 *  at the start of each sync cycle, to avoid filtering by a stale app
 *  if the user switches stores mid-cycle. */
export async function getAllPending(): Promise<DbMutation[]> {
  return db.mutationQueue.orderBy("createdAt").toArray();
}

export async function getPendingCount(): Promise<number> {
  return db.mutationQueue.count();
}

export async function clearAllMutations(): Promise<void> {
  await db.mutationQueue.clear();
}

export async function removeMutationsByIds(ids: number[]): Promise<void> {
  await db.mutationQueue.bulkDelete(ids);
}

export async function updateMutationStatus(
  id: number,
  status: MutationStatus,
  extra?: { retryCount?: number; lastError?: string },
): Promise<void> {
  await db.mutationQueue.update(id, { status, ...extra });
}

export async function getDeadCount(): Promise<number> {
  return db.mutationQueue.where("status").equals("dead").count();
}

export async function getRetryingCount(): Promise<number> {
  return db.mutationQueue.where("status").equals("retrying").count();
}

export async function getDeadMutations(): Promise<DbMutation[]> {
  return db.mutationQueue.where("status").equals("dead").toArray();
}
