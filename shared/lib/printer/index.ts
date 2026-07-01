/**
 * @qumra/shared/lib/printer — طبقة الطباعة الحرارية للمشروع.
 *
 * الويب:     يكفي استدعاء connectPrinter() (داخل نقرة) ثم printInvoice(data).
 * Electron:  نفس الكود تماماً — الجسر (preload + main) يوجّه الطباعة لـ node-usb.
 *
 * للاستخدام داخل React استعمل hook: usePrinter() من @qumra/shared/hooks/usePrinter.
 */

export {
  connectPrinter,
  disconnectPrinter,
  getPrinter,
  getPrinterOrNull,
  isPrinterConnected,
  openDrawer,
} from "./connection";

export { printInvoice, printRaw } from "./print-invoice";
export type { PrintInvoiceOptions } from "./print-invoice";

export { renderReceiptCanvas } from "./receipt-canvas";
export type { RenderReceiptOptions } from "./receipt-canvas";

export type { PrintReceiptData, PrintLine, PrinterLabels } from "./types";
