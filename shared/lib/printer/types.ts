/**
 * أنواع طبقة الطباعة الحرارية (@qumra/pos).
 *
 * تطابق نفس بيانات فاتورة المشروع (ReceiptPaperData) لكنها مستقلة عن واجهة
 * React — فتُستهلك من أي مكان (متصفح أو Electron) لرسم الفاتورة وطباعتها.
 */

/** سطر صنف في الفاتورة. */
export interface PrintLine {
  name: string;
  qty: number;
  price: number;
  /** إجمالي السطر. اختياري — يُحتسب qty × price إن لم يُمرَّر. */
  total?: number;
}

/** نصوص الفاتورة (عناوين الأعمدة). تُمرَّر من i18n لتطابق لغة التطبيق. */
export interface PrinterLabels {
  invoice: string;
  date: string;
  cashier: string;
  customer: string;
  subtotal: string;
  discount: string;
  vat: string;
  total: string;
  payment: string;
  paid: string;
  change: string;
  thankYou: string;
  keepReceipt: string;
  /** رمز العملة الملحق بالمبالغ (مثل «ر.س»). */
  currency: string;
}

/** بيانات الفاتورة الكاملة المطلوبة لرسمها وطباعتها. */
export interface PrintReceiptData {
  lines: PrintLine[];
  subtotal: number;
  discountAmt?: number;
  vat: number;
  total: number;
  paymentMethod: string;
  tendered?: number;
  change?: number;
  /** رقم/مقبض الفاتورة (يظهر في الترويسة وأسفل الباركود). */
  posHandel: string;
  customerName?: string;
  cashierName?: string;
  date?: Date;
  storeName?: string;
  storeAddress?: string;
  taxNumber?: string;
  /** نص بديل لعنوان سطر الضريبة (مثل «ضريبة القيمة المضافة 15%»). */
  vatLabel?: string;
  /** شعار مُحمّل مسبقاً يُرسم أعلى الفاتورة (اختياري). */
  logo?: HTMLImageElement;
}
