/**
 * إدارة اتصال الطابعة الحرارية عبر @qumra/pos — نسخة واحدة (singleton) مشتركة.
 *
 * Pos.connect() يكتشف الناقل تلقائياً: جسر node-usb في Electron (عبر
 * window.qumraNative)، وإلا WebUSB في المتصفح. نفس الكود في البيئتين.
 *
 * ⚠️ في المتصفح يجب استدعاء connectPrinter() داخل حدث نقر (شرط WebUSB).
 */

import { Pos } from "@qumra/pos";
import type { QumraPrinter, ConnectOptions } from "@qumra/pos";
import { useHardware } from "@qumra/shared/lib/stores/hardware";

const DEVICE_KEY = "qumra_printer_device";

let current: QumraPrinter | null = null;

/** يتصل بالطابعة (أو يعيد المتصلة حالياً) ويحدّث حالة العتاد. */
export async function connectPrinter(options?: ConnectOptions): Promise<QumraPrinter> {
  if (current) return current;
  const printer = await Pos.connect(options);
  current = printer;
  useHardware.getState().setPrinterConnection("connected");
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(printer.device));
  } catch {
    /* تخزين اختياري — نتجاهل فشله */
  }
  return printer;
}

/** الطابعة المتصلة أو خطأ واضح إن لم تُوصَّل بعد. */
export function getPrinter(): QumraPrinter {
  if (!current)
    throw new Error("الطابعة غير متصلة — استدعِ connectPrinter() أولاً (داخل حدث نقر في المتصفح).");
  return current;
}

export function getPrinterOrNull(): QumraPrinter | null {
  return current;
}

export function isPrinterConnected(): boolean {
  return current !== null;
}

/** يقطع الاتصال ويحرّر واجهة USB (مهم قبل الانتقال لبيئة أخرى). */
export async function disconnectPrinter(): Promise<void> {
  if (!current) return;
  try {
    await current.disconnect();
  } finally {
    current = null;
    useHardware.getState().setPrinterConnection("disconnected");
  }
}

/** يفتح درج النقود (يتطلب اتصالاً). */
export async function openDrawer(): Promise<void> {
  await getPrinter().openDrawer();
  useHardware.getState().setDrawerState("open");
}
