/**
 * طبقة الطباعة الموحّدة: فاتورة المشروع ⇒ صورة canvas ⇒ بايتات ESC/POS ⇒ طابعة.
 * نقطة واحدة يستدعيها باقي التطبيق (طبقة طباعة واحدة) في الويب وElectron معاً.
 */

import { QumraReceiptEncoder } from "@qumra/pos";
import { useSettings } from "@qumra/shared/lib/stores/settings";
import { getPrinter } from "./connection";
import { renderReceiptCanvas } from "./receipt-canvas";
import type { PrintReceiptData, PrinterLabels } from "./types";

export interface PrintInvoiceOptions {
  /** يفتح درج النقود لحظة بدء الطباعة (نبضة تُدمج في نفس الدفق). */
  openDrawer?: boolean;
  /** عدد النسخ (1–5). الافتراضي من الإعدادات. */
  copies?: number;
  /** عرض الورق. الافتراضي من الإعدادات (58/80mm). */
  widthMm?: 58 | 80;
  /** نصوص الفاتورة المترجمة (يحقنها usePrinter من i18n). */
  labels?: Partial<PrinterLabels>;
}

/** يرسم الفاتورة ويطبعها على الطابعة المتصلة. */
export async function printInvoice(
  data: PrintReceiptData,
  options: PrintInvoiceOptions = {},
): Promise<void> {
  const printer = getPrinter();
  const settings = useSettings.getState();

  const widthMm = options.widthMm ?? (settings.receiptSize === "58mm" ? 58 : 80);
  const copies = Math.max(1, Math.min(5, options.copies ?? settings.receiptCopies ?? 1));

  const canvas = renderReceiptCanvas(data, { widthMm, labels: options.labels });

  const encoder = new QumraReceiptEncoder().initialize();
  // الدرج أولاً ⇒ يُفتح مع بدء الطباعة في نفس الطلب.
  if (options.openDrawer) encoder.pulse(0);
  for (let i = 0; i < copies; i++) {
    encoder.image(canvas).cut();
  }

  await printer.print(encoder);
}

/** طباعة بايتات خام جاهزة (لحالات متقدّمة). */
export async function printRaw(bytes: Uint8Array): Promise<void> {
  await getPrinter().print(bytes);
}
