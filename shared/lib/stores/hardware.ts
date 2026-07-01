import { create } from "zustand";

export type PrinterConnection = "disconnected" | "connected";
export type DrawerState = "open" | "closed";
export type ScaleConnection = "disconnected" | "connected";
export type CardReaderConnection = "disconnected" | "connected";

interface HardwareState {
  printerConnection: PrinterConnection;
  drawerState: DrawerState;
  webusbSupported: boolean;

  scaleConnection: ScaleConnection;
  scaleWeight: number;
  scaleStable: boolean;
  scalePort: string;

  cardReaderConnection: CardReaderConnection;

  setPrinterConnection: (status: PrinterConnection) => void;
  setDrawerState: (state: DrawerState) => void;
  toggleDrawer: () => void;

  setScaleConnection: (status: ScaleConnection) => void;
  setScaleWeight: (weight: number, stable: boolean) => void;
  setScalePort: (port: string) => void;

  setCardReaderConnection: (status: CardReaderConnection) => void;

  reset: () => void;
}

export const useHardware = create<HardwareState>((set, get) => ({
  printerConnection: "disconnected",
  drawerState: "closed",
  webusbSupported: typeof navigator !== "undefined" && "usb" in navigator,

  scaleConnection: "disconnected",
  scaleWeight: 0,
  scaleStable: false,
  scalePort: "",

  cardReaderConnection: "disconnected",

  setPrinterConnection: (printerConnection) => set({ printerConnection }),
  setDrawerState: (drawerState) => set({ drawerState }),
  toggleDrawer: () =>
    set({ drawerState: get().drawerState === "open" ? "closed" : "open" }),

  setScaleConnection: (scaleConnection) => set({ scaleConnection }),
  setScaleWeight: (weight, stable) => set({ scaleWeight: weight, scaleStable: stable }),
  setScalePort: (scalePort) => set({ scalePort }),

  setCardReaderConnection: (cardReaderConnection) => set({ cardReaderConnection }),

  reset: () =>
    set({
      printerConnection: "disconnected",
      drawerState: "closed",
      scaleConnection: "disconnected",
      scaleWeight: 0,
      scaleStable: false,
      scalePort: "",
      cardReaderConnection: "disconnected",
    }),
}));
