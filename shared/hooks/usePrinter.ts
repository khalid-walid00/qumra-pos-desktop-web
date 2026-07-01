/**
 * usePrinter — واجهة React مريحة لطبقة الطباعة الحرارية.
 *
 * يربط حالة الاتصال بـ useHardware، ويحقن نصوص الفاتورة من i18n تلقائياً،
 * ويكشف connect / print / openDrawer / disconnect. نفس السلوك في الويب وElectron.
 *
 * مثال:
 *   const printer = usePrinter();
 *   <button onClick={() => printer.connect()}>اتصال</button>      // داخل نقرة (WebUSB)
 *   <button onClick={() => printer.print(receiptData)}>طباعة</button>
 */

import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ConnectOptions, QumraPrinter } from "@qumra/pos";
import { useHardware } from "@qumra/shared/lib/stores/hardware";
import {
  connectPrinter,
  disconnectPrinter,
  getPrinterOrNull,
  openDrawer as openDrawerCmd,
} from "@qumra/shared/lib/printer/connection";
import { printInvoice } from "@qumra/shared/lib/printer/print-invoice";
import type { PrintInvoiceOptions } from "@qumra/shared/lib/printer/print-invoice";
import type { PrinterLabels, PrintReceiptData } from "@qumra/shared/lib/printer/types";

export function usePrinter() {
  const { t } = useTranslation();
  const connected = useHardware((s) => s.printerConnection === "connected");
  const [busy, setBusy] = useState(false);

  // نصوص الفاتورة من نفس مفاتيح الترجمة المستخدمة في ReceiptPaper.
  const labels: PrinterLabels = {
    invoice: t("receipt.invoice"),
    date: t("receipt.date"),
    cashier: t("receipt.cashier"),
    customer: t("receipt.customer"),
    subtotal: t("receipt.subtotal"),
    discount: t("receipt.discount"),
    vat: t("receipt.vat"),
    total: t("receipt.total"),
    payment: t("receipt.paymentMethod"),
    paid: t("receipt.paid"),
    change: t("receipt.change"),
    thankYou: t("receipt.thankYou"),
    keepReceipt: t("receipt.keepReceipt"),
    currency: t("receipt.currency"),
  };

  const connect = useCallback(async (options?: ConnectOptions): Promise<QumraPrinter> => {
    setBusy(true);
    try {
      return await connectPrinter(options);
    } finally {
      setBusy(false);
    }
  }, []);

  const print = useCallback(
    async (data: PrintReceiptData, options: PrintInvoiceOptions = {}) => {
      setBusy(true);
      try {
        await printInvoice(data, { labels, ...options });
      } finally {
        setBusy(false);
      }
    },
    // labels مشتقة من t؛ نعيد البناء عند تغيّر اللغة.
    [labels],
  );

  const disconnect = useCallback(async () => {
    setBusy(true);
    try {
      await disconnectPrinter();
    } finally {
      setBusy(false);
    }
  }, []);

  const drawer = useCallback(async () => {
    await openDrawerCmd();
  }, []);

  return {
    connected,
    busy,
    connect,
    print,
    disconnect,
    openDrawer: drawer,
    device: getPrinterOrNull()?.device ?? null,
  };
}
