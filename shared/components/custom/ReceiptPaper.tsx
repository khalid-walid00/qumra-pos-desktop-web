import { useRef, forwardRef, useImperativeHandle } from "react";
import { useTranslation } from "react-i18next";
import { fmtSAR, fmtClock, fmtDateAr, fmtDateEn } from "@qumra/shared/lib/utils/format";
import { useSettings } from "@qumra/shared/lib/stores/settings";

export interface ReceiptPaperData {
  lines: Array<{
    name: string;
    qty: number;
    price: number;
    total?: number;
  }>;
  subtotal: number;
  discountAmt?: number;
  vat: number;
  total: number;
  paymentMethod: string;
  tendered?: number;
  change?: number;
  posHandel: string;
  customerName?: string;
  date?: Date;
  storeName?: string;
  storeAddress?: string;
  taxNumber?: string;
  cashierName?: string;
  vatLabel?: string;
  logoUrl?: string;
}

export interface ReceiptPaperHandle {
  print: () => void;
}

function ReceiptContent(props: ReceiptPaperData) {
  const { t, i18n } = useTranslation();
  const settings = useSettings();

  const {
    lines,
    subtotal,
    discountAmt = 0,
    vat,
    total,
    paymentMethod,
    tendered,
    change,
    posHandel,
    customerName,
    date: dateProp,
    storeName,
    storeAddress,
    taxNumber,
    cashierName,
    vatLabel,
    logoUrl,
  } = props;

  const now = dateProp ?? new Date();
  const isAr = i18n.language?.startsWith("ar");
  const width = settings.receiptSize === "58mm" ? "max-w-[220px]" : "max-w-[280px]";

  return (
    <div
      className={`bg-card text-foreground relative w-full ${width} px-4 py-5 font-mono text-[11px] leading-relaxed`}
    >
      <div className="mb-3 text-center">
        {settings.printLogo && logoUrl ? (
          <img src={logoUrl} alt="" className="mx-auto mb-1.5 h-8" />
        ) : settings.printLogo ? (
          <img
            src="/assets/images/qumra-logo.png"
            alt=""
            className="mx-auto mb-1.5 h-8"
          />
        ) : null}
        <div className="font-sans text-xs font-semibold">
          {storeName ?? t("receipt.storeName")}
        </div>
        {settings.showStoreAddress && (
          <div className="text-muted-foreground text-[10px]">
            {storeAddress ?? t("receipt.address")}
          </div>
        )}
        {settings.showTaxNumber && taxNumber && (
          <div className="text-muted-foreground text-[10px]">
            {t("receipt.taxNumber")}: {taxNumber}
          </div>
        )}
      </div>

      <div className="border-foreground/30 mb-2 border-t border-dashed pt-2">
        <div className="flex justify-between">
          <span>{t("receipt.invoice")}</span>
          <span>#{posHandel}</span>
        </div>
        <div className="flex justify-between">
          <span>{t("receipt.date")}</span>
          <span>
            {(isAr ? fmtDateAr : fmtDateEn)(now)} {fmtClock(now)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>{t("receipt.cashier")}</span>
          <span>{cashierName ?? "—"}</span>
        </div>
        {customerName && (
          <div className="flex justify-between">
            <span>{t("receipt.customer")}</span>
            <span className="font-sans">{customerName}</span>
          </div>
        )}
      </div>

      <div className="border-foreground/30 mb-2 border-t border-dashed pt-2">
        {lines.map((l, i) => (
          <div key={i} className="mb-1.5">
            <div className="font-sans text-[11px]">{l.name}</div>
            <div className="text-muted-foreground flex justify-between">
              <span>
                {l.qty} × {fmtSAR(l.price)}
              </span>
              <span>{fmtSAR(l.total ?? l.qty * l.price)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="border-foreground/30 border-t border-dashed pt-2">
        <div className="flex justify-between">
          <span>{t("receipt.subtotal")}</span>
          <span>{fmtSAR(subtotal)}</span>
        </div>
        {discountAmt > 0 && (
          <div className="flex justify-between">
            <span>{t("receipt.discount")}</span>
            <span>-{fmtSAR(discountAmt)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>{vatLabel ?? t("receipt.vat")}</span>
          <span>{fmtSAR(vat)}</span>
        </div>
        <div className="border-foreground mt-1 flex justify-between border-t pt-1 text-[13px] font-semibold">
          <span>{t("receipt.total")}</span>
          <span>
            {fmtSAR(total)} {t("receipt.currency")}
          </span>
        </div>
        <div className="mt-2 flex justify-between">
          <span>{t("receipt.paymentMethod")}</span>
          <span className="font-sans">{paymentMethod}</span>
        </div>
        {tendered !== undefined && change !== undefined && (
          <>
            <div className="flex justify-between">
              <span>{t("receipt.paid")}</span>
              <span>{fmtSAR(tendered)}</span>
            </div>
            <div className="flex justify-between">
              <span>{t("receipt.change")}</span>
              <span>{fmtSAR(change)}</span>
            </div>
          </>
        )}
      </div>

      <div className="border-foreground/30 mt-3.5 border-t border-dashed pt-2.5 text-center font-sans">
        <div className="text-[11px]">{t("receipt.thankYou")}</div>
        <div className="text-muted-foreground text-[10px]">
          {t("receipt.keepReceipt")}
        </div>
        <div
          className="mt-2.5 h-8"
          style={{
            background: `repeating-linear-gradient(90deg,
              hsl(var(--foreground)) 0 2px, transparent 2px 4px,
              hsl(var(--foreground)) 4px 5px, transparent 5px 9px,
              hsl(var(--foreground)) 9px 12px, transparent 12px 14px)`,
          }}
        />
        <div className="mono text-muted-foreground text-[9px]">#{posHandel}</div>
      </div>
    </div>
  );
}

export const ReceiptPaper = forwardRef<ReceiptPaperHandle, ReceiptPaperData>(
  function ReceiptPaper(props, ref) {
    const contentRef = useRef<HTMLDivElement>(null);
    const settings = useSettings();

    useImperativeHandle(ref, () => ({
      print: async () => {
        const el = contentRef.current;
        if (!el) return;

        const styles = Array.from(document.styleSheets)
          .map((s) => {
            try {
              return Array.from(s.cssRules ?? [])
                .map((r) => r.cssText)
                .join("\n");
            } catch {
              return "";
            }
          })
          .join("\n");

        const origin = window.location.origin;

        const LIGHT_CSS_VARS = `
  --background: 180 11% 96%;
  --foreground: 184 41% 9%;
  --card: 180 13% 99%;
  --card-foreground: 184 41% 9%;
  --popover: 0 0% 100%;
  --popover-foreground: 184 41% 9%;
  --primary: 181 61% 37%;
  --primary-foreground: 0 0% 100%;
  --secondary: 180 12% 92%;
  --secondary-foreground: 184 30% 18%;
  --muted: 180 12% 92%;
  --muted-foreground: 187 7% 39%;
  --accent: 181 50% 95%;
  --accent-foreground: 181 80% 25%;
  --destructive: 7 56% 46%;
  --destructive-foreground: 0 0% 100%;
  --success: 152 56% 32%;
  --success-foreground: 0 0% 100%;
  --warning: 31 79% 43%;
  --warning-foreground: 0 0% 100%;
  --border: 180 11% 85%;
  --input: 180 11% 88%;
  --ring: 181 60% 42%;
`.trim();

        let html = el.outerHTML;

        const imgSrcs = Array.from(html.matchAll(/src="(\/[^"]+)"/g), (m) => m[1]);

        for (const src of imgSrcs) {
          try {
            const res = await fetch(src);
            const blob = await res.blob();
            const dataUri = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            html = html.replaceAll(`src="${src}"`, `src="${dataUri}"`);
          } catch {
            html = html.replaceAll(`src="${src}"`, `src="${origin}${src}"`);
          }
        }

        const copies = Math.max(1, Math.min(5, settings.receiptCopies));
        const copiesHtml = Array.from({ length: copies }, () => html).join(
          '<div style="page-break-after:always"></div>',
        );

        const dir = document.documentElement.dir || "rtl";
        const win = window.open("", "_blank");
        if (!win) return;

        win.document.write(`<!DOCTYPE html>
<html dir="${dir}">
<head><meta charset="utf-8"><title>${document.title}</title>
<style>${styles}</style>
<style>
  :root { ${LIGHT_CSS_VARS} }
  @page { margin: 0; size: auto; }
  body { display: flex; flex-direction: column; align-items: center; padding: 16px; background: #fff; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style>
</head>
<body>${copiesHtml}
<script>
window.onload = function () {
  setTimeout(function () { window.print(); window.close(); }, 200);
};
</script>
</body></html>`);
        win.document.close();
      },
    }));

    return (
      <div ref={contentRef}>
        <ReceiptContent {...props} />
      </div>
    );
  },
);
