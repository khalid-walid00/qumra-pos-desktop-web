import { returnPosOrder } from "@qumra/shared/lib/apis/order.api";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";

async function findOrderByServerId(serverId: string) {
  return db.orders.where("serverId").equals(serverId).first();
}

export async function returnOrderLocally(orderId: string) {
  /* ── 1. Write locally first ── */
  const existing = (await db.orders.get(orderId)) ?? (await findOrderByServerId(orderId));
  const serverId = existing?.serverId;
  if (existing) {
    const updatedPayload = {
      ...existing.payload,
      financialStatus: "refunded",
    } as Record<string, unknown>;
    await db.orders.put({
      ...existing,
      status: "pending",
      payload: updatedPayload,
    });
  }

  /* ── 2. If online, try direct mutation ── */
  if (navigator.onLine && serverId) {
    try {
      const res = await returnPosOrder(serverId);
      if (res.success) return;
    } catch {
      /* fall through to enqueue */
    }
  }

  /* ── 3. Enqueue for background sync ── */
  const entityId = serverId || orderId;
  if (existing) {
    await enqueueMutation("returnOrder", "order", entityId, {
      ...((existing.payload as Record<string, unknown>) ?? {}),
      financialStatus: "refunded",
      _localReturn: true,
    } as Record<string, unknown>);
  } else {
    await enqueueMutation("returnOrder", "order", entityId, {
      orderId,
      financialStatus: "refunded",
    } as Record<string, unknown>);
  }
}
