/**
 * رسم فاتورة قمرة على canvas بنفس تصميم المشروع (ReceiptPaper):
 * ترويسة وسط، فواصل منقّطة، أصناف (qty × سعر)، مجموع/خصم/ضريبة/إجمالي،
 * طريقة الدفع، شكراً + شريط باركود. ثم تُطبع كصورة عبر encoder.image().
 *
 * نرسمها بأنفسنا لأن ReceiptBuilder/Template في @qumra/pos لا يحملان حقول
 * الخصم/الضريبة/الدفع — والصورة تعطينا تحكّماً كاملاً وعربية مشكَّلة تلقائياً.
 */

import { fmtSAR, fmtDateAr, fmtClock } from "@qumra/shared/lib/utils/format";
import type { PrintReceiptData, PrinterLabels } from "./types";

const DEFAULT_LABELS: PrinterLabels = {
  invoice: "فاتورة",
  date: "التاريخ",
  cashier: "الكاشير",
  customer: "العميل",
  subtotal: "المجموع الفرعي",
  discount: "الخصم",
  vat: "الضريبة",
  total: "الإجمالي",
  payment: "طريقة الدفع",
  paid: "المدفوع",
  change: "الباقي",
  thankYou: "شكراً لزيارتكم",
  keepReceipt: "يرجى الاحتفاظ بالفاتورة",
  currency: "ر.س",
};

export interface RenderReceiptOptions {
  /** عرض الطباعة: 58mm (384px) أو 80mm (576px). الافتراضي 80mm. */
  widthMm?: 58 | 80;
  labels?: Partial<PrinterLabels>;
}

/** ارتفاع مقرَّب لأعلى مضاعف 8 (متطلب صور ESC/POS). */
const ceil8 = (n: number) => Math.ceil(n / 8) * 8;

const FONT = (px: number, bold = false) =>
  `${bold ? "bold " : ""}${px}px Tahoma, "Segoe UI", Arial, sans-serif`;

/** عملية رسم مؤجَّلة — نخطّط أولاً لحساب الارتفاع ثم ننفّذ على الـ canvas النهائي. */
type Op = (ctx: CanvasRenderingContext2D) => void;

export function renderReceiptCanvas(
  data: PrintReceiptData,
  options: RenderReceiptOptions = {},
): HTMLCanvasElement {
  const width = options.widthMm === 58 ? 384 : 576;
  const L: PrinterLabels = { ...DEFAULT_LABELS, ...options.labels };

  const scale = width / 576;
  const pad = Math.round(24 * scale);
  const left = pad;
  const right = width - pad;
  const contentW = width - pad * 2;

  const fStore = Math.round(30 * scale);
  const fNormal = Math.round(22 * scale);
  const fSmall = Math.round(18 * scale);
  const fTotal = Math.round(28 * scale);
  const gap = Math.round(7 * scale);

  // سياق قياس فقط (للفّ النصوص) قبل معرفة الارتفاع النهائي.
  const measure = document.createElement("canvas").getContext("2d")!;

  const ops: Op[] = [];
  let y = pad;

  // نجدول كل عملية رسم مع إحداثيها العلوي، ونراكم الارتفاع — ثم ننفّذها كلها
  // على الـ canvas النهائي بعد معرفة الارتفاع الكلي.
  const at = (height: number, draw: (ctx: CanvasRenderingContext2D, top: number) => void) => {
    const top = y;
    ops.push((ctx) => draw(ctx, top));
    y += height;
  };

  const lineH = (f: number) => f + gap;

  const center = (text: string, f: number, bold = false) =>
    at(lineH(f), (ctx, top) => {
      ctx.font = FONT(f, bold);
      ctx.textAlign = "center";
      ctx.direction = "rtl";
      ctx.fillText(text, width / 2, top);
    });

  // سطر «عنوان (يمين) ⋯ قيمة (يسار)» مثل justify-between في RTL.
  const row = (label: string, value: string, f = fNormal, bold = false) =>
    at(lineH(f), (ctx, top) => {
      ctx.font = FONT(f, bold);
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillText(label, right, top);
      ctx.direction = "ltr";
      ctx.textAlign = "left";
      ctx.fillText(value, left, top);
    });

  const dashed = () =>
    at(Math.round(14 * scale), (ctx, top) => {
      ctx.save();
      ctx.strokeStyle = "#000";
      ctx.lineWidth = Math.max(1, Math.round(scale));
      ctx.setLineDash([4 * scale, 4 * scale]);
      const yy = top + Math.round(6 * scale);
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.restore();
    });

  const solid = () =>
    at(Math.round(10 * scale), (ctx, top) => {
      ctx.save();
      ctx.strokeStyle = "#000";
      ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
      const yy = top + Math.round(4 * scale);
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.restore();
    });

  const spacer = (h: number) => at(Math.round(h * scale), () => {});

  /** لفّ نصّ عربي طويل ضمن العرض. */
  const wrap = (text: string, f: number): string[] => {
    measure.font = FONT(f);
    if (measure.measureText(text).width <= contentW) return [text];
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (measure.measureText(next).width > contentW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  // ── الترويسة ───────────────────────────────────────────────
  if (data.logo) {
    const logo = data.logo;
    const h = Math.round(72 * scale);
    const w = logo.width ? (logo.width / logo.height) * h : h;
    at(h + gap, (ctx, top) => {
      ctx.drawImage(logo, (width - w) / 2, top, w, h);
    });
  }
  center(data.storeName ?? "متجر قمرة", fStore, true);
  if (data.storeAddress) center(data.storeAddress, fSmall);
  if (data.taxNumber) center(`${L.vat}: ${data.taxNumber}`, fSmall);

  dashed();

  // ── بيانات الفاتورة ────────────────────────────────────────
  const now = data.date ?? new Date();
  row(L.invoice, `#${data.posHandel}`);
  row(L.date, `${fmtDateAr(now)} ${fmtClock(now)}`);
  row(L.cashier, data.cashierName ?? "—");
  if (data.customerName) row(L.customer, data.customerName);

  dashed();

  // ── الأصناف ────────────────────────────────────────────────
  for (const it of data.lines) {
    const lineTotal = it.total ?? it.qty * it.price;
    for (const ln of wrap(it.name, fNormal)) {
      at(lineH(fNormal), (ctx, top) => {
        ctx.font = FONT(fNormal);
        ctx.direction = "rtl";
        ctx.textAlign = "right";
        ctx.fillText(ln, right, top);
      });
    }
    // سطر فرعي: (الكمية × سعر الوحدة) يمين ⋯ إجمالي السطر يسار
    at(lineH(fSmall), (ctx, top) => {
      ctx.font = FONT(fSmall);
      ctx.direction = "ltr";
      ctx.textAlign = "right";
      ctx.fillText(`${it.qty} × ${fmtSAR(it.price)}`, right, top);
      ctx.textAlign = "left";
      ctx.fillText(fmtSAR(lineTotal), left, top);
    });
    spacer(4);
  }

  dashed();

  // ── الإجماليات ─────────────────────────────────────────────
  row(L.subtotal, fmtSAR(data.subtotal));
  if (data.discountAmt && data.discountAmt > 0)
    row(L.discount, `-${fmtSAR(data.discountAmt)}`);
  row(data.vatLabel ?? L.vat, fmtSAR(data.vat));
  solid();
  row(L.total, `${fmtSAR(data.total)} ${L.currency}`, fTotal, true);
  spacer(6);
  row(L.payment, data.paymentMethod);
  if (data.tendered !== undefined) row(L.paid, fmtSAR(data.tendered));
  if (data.change !== undefined) row(L.change, fmtSAR(data.change));

  dashed();

  // ── التذييل ────────────────────────────────────────────────
  center(L.thankYou, fNormal);
  center(L.keepReceipt, fSmall);
  spacer(6);
  // شريط شبيه بالباركود (نمط حتمي من رقم الفاتورة).
  at(Math.round(36 * scale), (ctx, top) => {
    let x = left;
    let seed = 0;
    for (const ch of data.posHandel) seed = (seed * 31 + ch.charCodeAt(0)) & 0xffff;
    while (x < right) {
      const w = (1 + (seed % 3)) * Math.max(1, Math.round(scale));
      const barH = Math.round(28 * scale);
      ctx.fillRect(x, top, w, barH);
      x += w + (1 + ((seed >> 2) % 3)) * Math.max(1, Math.round(scale));
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    }
  });
  center(`#${data.posHandel}`, fSmall);

  // ── إنشاء الـ canvas النهائي ورسم العمليات ─────────────────
  const height = ceil8(y + pad);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "top";
  for (const op of ops) op(ctx);

  return canvas;
}
