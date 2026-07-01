import { create } from "zustand";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { debounce } from "@qumra/shared/lib/utils/debounce";

export type ShiftMoveKind = "drop" | "pickup";

export interface ShiftMove {
  id: string;
  kind: ShiftMoveKind;
  amount: number;
  reason: string;
  time: string; // ISO
}

interface ShiftState {
  shiftId: string | null;
  openedAt: string | null;
  openingFloat: number;
  moves: ShiftMove[];
  orders: Array<{ orderId: string; total: number; at: string }>;
  cashMovements: Array<{
    type: string;
    amount: number;
    paymentMethod?: string;
    at: string;
  }>;
  /** Set to true when the user explicitly closes a shift; cleared on openShift.
   *  Prevents the shift-page effect from re-auto-opening from stale server data
   *  while a close mutation is pending sync. */
  localClosed: boolean;

  openShift: (openingFloat: number, shiftId?: string) => void;
  closeShift: () => void;
  addMove: (kind: ShiftMoveKind, amount: number, reason: string) => void;
}

const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export const useShift = create<ShiftState>()((set) => ({
  shiftId: null,
  openedAt: null,
  openingFloat: 0,
  moves: [],
  orders: [],
  cashMovements: [],
  localClosed: false,

  openShift: (openingFloat, shiftId) =>
    set({
      shiftId: shiftId ?? null,
      openedAt: new Date().toISOString(),
      openingFloat,
      moves: [],
      orders: [],
      cashMovements: [],
      localClosed: false,
    }),

  closeShift: () =>
    set({
      shiftId: null,
      openedAt: null,
      openingFloat: 0,
      moves: [],
      orders: [],
      cashMovements: [],
      localClosed: true,
    }),

  addMove: (kind, amount, reason) =>
    set((s) => ({
      moves: [
        ...s.moves,
        {
          id: kind.toUpperCase() + "-" + uid(),
          kind,
          amount,
          reason,
          time: new Date().toISOString(),
        },
      ],
    })),
}));

/* ─── Dexie persistence ─── */

const persistShiftToDexie = debounce(async (s: ShiftState) => {
  await db.shift.put({
    id: 1,
    shiftId: s.shiftId,
    openedAt: s.openedAt,
    openingFloat: s.openingFloat,
    moves: s.moves,
    orders: s.orders,
    cashMovements: s.cashMovements,
    localClosed: s.localClosed,
  });
}, 300);

useShift.subscribe((s) => {
  persistShiftToDexie(s);
});

/* ─── Hydration on init ─── */

export const shiftHydration = db.shift.get(1).then((saved) => {
  if (!saved) return;
  useShift.setState({
    shiftId: saved.shiftId,
    openedAt: saved.openedAt,
    openingFloat: saved.openingFloat,
    moves: saved.moves,
    orders: saved.orders ?? [],
    cashMovements: saved.cashMovements ?? [],
    localClosed: saved.localClosed ?? false,
  });
});
