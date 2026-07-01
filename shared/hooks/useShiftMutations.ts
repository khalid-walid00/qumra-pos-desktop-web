import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addCashMovement as addCashMovementApi,
  closeShift as closeShiftApi,
  upsertShift,
  fetchCurrentShift,
  findShiftById,
  findAllShifts,
  type FindAllShiftsInput,
  type ShiftData,
} from "@qumra/shared/lib/apis/shift.api";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { enqueueMutation } from "@qumra/shared/lib/db/mutation-queue";
import { useShift } from "@qumra/shared/lib/stores/shift";
import { notifyDataChanged } from "@qumra/shared/lib/broadcast";
import type { DbServerShift } from "@qumra/shared/lib/db/types";

export async function openShiftLocally(openingBalance: number) {
  const openedAt = new Date().toISOString();

  /* ── 1. Online: check for existing open shift first ── */
  if (navigator.onLine) {
    try {
      const existing = await fetchCurrentShift();
      if (existing.success && existing.data) {
        useShift
          .getState()
          .openShift(existing.data.openingBalance ?? 0, existing.data._id);
        notifyDataChanged();
        return;
      }
    } catch {
      /* fetchCurrentShift failed — try upsert next */
    }

    try {
      const res = await upsertShift({ openingBalance }, AbortSignal.timeout(10_000));
      if (res.success && res.data?._id) {
        useShift.getState().openShift(openingBalance, res.data._id);
        notifyDataChanged();
        return;
      }
    } catch {
      /* upsert failed — fall through to local + enqueue */
    }
  }

  /* ── 2. Offline or server failed: use local ID, enqueue for later sync ── */
  const localId = `local_${Date.now()}`;
  useShift.getState().openShift(openingBalance, localId);
  await enqueueMutation("createShift", "shift", localId, {
    openingBalance,
    openedAt,
  } as Record<string, unknown>);
}

export async function closeShiftLocally(countedBalance: number) {
  const shiftId = useShift.getState().shiftId;
  if (!shiftId) throw new Error("لا توجد وردية مفتوحة");
  const closedAt = new Date().toISOString();
  const isLocalId = shiftId.startsWith("local_");

  /* ── 1. Update Zustand immediately ── */
  useShift.getState().closeShift();

  /* Invalidate React Query cache right away (before any await) so the
     stale cached OPEN shift doesn't cause the shift-page effect to
     re-open on the very next render. */
  window.dispatchEvent(new CustomEvent("qumra:sync-completed"));

  /* Persist to Dexie right away (the debounced subscriber leaves a window
     where a hard refresh could restore a stale open shift). */
  await db.shift.put({
    id: 1,
    shiftId: null,
    openedAt: null,
    openingFloat: 0,
    moves: [],
    orders: [],
    cashMovements: [],
    localClosed: true,
  });

  /* ── 2. Online with a real server ID: send directly. ── */
  if (navigator.onLine && !isLocalId) {
    try {
      const res = await closeShiftApi(
        shiftId,
        { countedBalance },
        AbortSignal.timeout(10_000),
      );
      if (res.success) {
        notifyDataChanged();
        return;
      }
      const msg = res.message ?? "";
      if (msg.includes("مغلقة") || msg.includes("already closed")) {
        await db.shift.delete(1);
        return;
      }
    } catch (err) {
      const msg = String(err);
      if (msg.includes("مغلقة") || msg.includes("already closed")) {
        await db.shift.delete(1);
        return;
      }
      /* fall through to enqueue */
    }
  }

  /* ── 3. Offline, local ID, or server call failed: enqueue for later sync ── */
  await enqueueMutation("closeShift", "shift", shiftId, {
    countedBalance,
    closedAt,
  } as Record<string, unknown>);
}

export function useAddCashMovement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      kind: "drop" | "pickup";
      amount: number;
      note: string;
    }) => {
      const shiftId = useShift.getState().shiftId;
      if (!shiftId) throw new Error("لا توجد وردية مفتوحة");

      /* ── 1. Optimistic local update ── */
      useShift.getState().addMove(input.kind, input.amount, input.note);
      useShift.setState((s) => ({
        cashMovements: [
          ...s.cashMovements,
          {
            type: input.kind === "drop" ? "WITHDRAWAL" : "DEPOSIT",
            amount: input.amount,
            at: new Date().toISOString(),
          },
        ],
      }));
      const state = useShift.getState();
      await db.shift.put({
        id: 1,
        shiftId: state.shiftId,
        openedAt: state.openedAt,
        openingFloat: state.openingFloat,
        moves: state.moves,
        orders: state.orders,
        cashMovements: state.cashMovements,
      });

      /* ── 2. Online with valid server ID: direct mutation; fallback to enqueue ── */
      const isLocalId = shiftId.startsWith("local_");
      if (navigator.onLine && !isLocalId) {
        try {
          const res = await addCashMovementApi(
            shiftId,
            {
              type: input.kind === "drop" ? "WITHDRAWAL" : "DEPOSIT",
              amount: input.amount,
              note: input.note,
            },
            AbortSignal.timeout(10_000),
          );
          if (res.success) {
            notifyDataChanged();
          } else {
            await enqueueMutation(
              "addCashMovement",
              "shift",
              shiftId,
              input as unknown as Record<string, unknown>,
            );
          }
        } catch {
          await enqueueMutation(
            "addCashMovement",
            "shift",
            shiftId,
            input as unknown as Record<string, unknown>,
          );
        }
      } else {
        await enqueueMutation(
          "addCashMovement",
          "shift",
          shiftId,
          input as unknown as Record<string, unknown>,
        );
      }

      return { _id: shiftId } as ShiftData;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.currentShift] });
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders, "dailyStats"] });
    },
  });
}

export function useCurrentShift() {
  return useQuery({
    queryKey: [QUERY_KEYS.currentShift],
    queryFn: async (): Promise<ShiftData | null> => {
      if (navigator.onLine) {
        try {
          const res = await fetchCurrentShift();
          if (res.success && res.data) {
            await db.shift.put({
              id: 1,
              shiftId: res.data._id,
              openedAt: res.data.openedAt ?? null,
              openingFloat: res.data.openingBalance ?? 0,
              moves: [],
              orders: [],
              cashMovements: [],
            });
            return res.data;
          }
          if (res.success && !res.data) {
            await db.shift.delete(1);
            return null;
          }
        } catch {}
      }

      const local = await db.shift.get(1);
      if (local?.shiftId && !local.localClosed) {
        return {
          _id: local.shiftId,
          status: "OPEN",
          openingBalance: local.openingFloat,
          openedAt: local.openedAt,
          cashMovements: (local.cashMovements ?? []).map((cm, i) => ({
            _id: `local_cm_${i}`,
            type: cm.type,
            amount: cm.amount,
            paymentMethod: (cm.paymentMethod as string | null) ?? null,
            at: cm.at,
            note: undefined,
          })),
        } as ShiftData;
      }
      return null;
    },
  });
}

export function useShiftById(shiftId: string | null) {
  return useQuery({
    queryKey: [QUERY_KEYS.currentShift, shiftId],
    queryFn: async () => {
      if (!shiftId) return null;
      const cached = await db.serverShifts.get(shiftId);
      if (cached) return cached as unknown as ShiftData;
      const res = await findShiftById(shiftId);
      if (!res.success) return null;
      return res.data ?? null;
    },
    enabled: !!shiftId,
  });
}

export function useAllShifts(input?: FindAllShiftsInput) {
  return useQuery({
    queryKey: [QUERY_KEYS.currentShift, "all", input],
    queryFn: async () => {
      const res = await findAllShifts(input);
      if (!res.success) return { data: [], pagination: null };
      const shifts = res.data ?? [];
      if (shifts.length > 0) {
        const stamped = shifts.map((s) => ({
          ...s,
          syncedAt: new Date().toISOString(),
        })) as unknown as DbServerShift[];
        await db.serverShifts.bulkPut(stamped);
      }
      return { data: shifts, pagination: res.pagination ?? null };
    },
  });
}
