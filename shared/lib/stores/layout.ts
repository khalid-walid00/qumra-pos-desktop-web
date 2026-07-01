import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  TICKET_DEFAULT_WIDTH,
  TICKET_MAX_WIDTH,
  TICKET_MIN_WIDTH,
} from "@qumra/shared/lib/constants/layout.constant";

interface LayoutState {
  ticketWidth: number;
  setTicketWidth: (px: number) => void;
}

const clamp = (px: number) => Math.max(TICKET_MIN_WIDTH, Math.min(TICKET_MAX_WIDTH, px));

export const useLayout = create<LayoutState>()(
  persist(
    (set) => ({
      ticketWidth: TICKET_DEFAULT_WIDTH,
      setTicketWidth: (px) => set({ ticketWidth: clamp(px) }),
    }),
    { name: "qumra-layout-v1" },
  ),
);
