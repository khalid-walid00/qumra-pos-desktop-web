import { create } from "zustand";
import { persist } from "zustand/middleware";
import i18n from "@qumra/shared/i18n/config";

export type ThemeMode = "light" | "dark" | "auto";
export type ReceiptSize = "58mm" | "80mm";

interface SettingsState {
  /* ── Display ── */
  lang: "ar" | "en";
  theme: ThemeMode;
  showShortcuts: boolean;
  soundAdd: boolean;
  soundPay: boolean;
  singleCashierMode: boolean;

  /* ── Receipt ── */
  receiptSize: ReceiptSize;
  receiptCopies: number;
  printLogo: boolean;
  printAuto: boolean;
  showStoreAddress: boolean;
  showTaxNumber: boolean;

  /* ── Hardware ── */
  barcodeEnabled: boolean;

  /* ── Actions ── */
  setLang: (v: "ar" | "en") => void;
  setTheme: (v: ThemeMode) => void;
  setShowShortcuts: (v: boolean) => void;
  setSoundAdd: (v: boolean) => void;
  setSoundPay: (v: boolean) => void;
  setSingleCashierMode: (v: boolean) => void;

  setReceiptSize: (v: ReceiptSize) => void;
  setReceiptCopies: (v: number) => void;
  setPrintLogo: (v: boolean) => void;
  setPrintAuto: (v: boolean) => void;
  setShowStoreAddress: (v: boolean) => void;
  setShowTaxNumber: (v: boolean) => void;

  setBarcodeEnabled: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      lang: "ar",
      theme: "light",
      showShortcuts: true,
      soundAdd: true,
      soundPay: true,
      singleCashierMode: false,

      receiptSize: "80mm",
      receiptCopies: 1,
      printLogo: true,
      printAuto: true,
      showStoreAddress: true,
      showTaxNumber: true,

      barcodeEnabled: true,

      setLang: (lang) => {
        set({ lang });
        void i18n.changeLanguage(lang).then(() => {
          if ("serviceWorker" in navigator) {
            navigator.serviceWorker.getRegistrations().then((regs) => {
              regs.forEach((r) => r.update());
            });
          }
          setTimeout(() => location.reload(), 100);
        });
      },
      setTheme: (theme) => set({ theme }),
      setShowShortcuts: (showShortcuts) => set({ showShortcuts }),
      setSoundAdd: (soundAdd) => set({ soundAdd }),
      setSoundPay: (soundPay) => set({ soundPay }),
      setSingleCashierMode: (singleCashierMode) => set({ singleCashierMode }),

      setReceiptSize: (receiptSize) => set({ receiptSize }),
      setReceiptCopies: (receiptCopies) => set({ receiptCopies }),
      setPrintLogo: (printLogo) => set({ printLogo }),
      setPrintAuto: (printAuto) => set({ printAuto }),
      setShowStoreAddress: (showStoreAddress) => set({ showStoreAddress }),
      setShowTaxNumber: (showTaxNumber) => set({ showTaxNumber }),

      setBarcodeEnabled: (barcodeEnabled) => set({ barcodeEnabled }),
    }),
    { name: "qumra-settings-v1" },
  ),
);
