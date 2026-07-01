import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLiveQuery } from "dexie-react-hooks";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useSettings } from "@qumra/shared/lib/stores/settings";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { getTaxRate } from "@qumra/shared/lib/db/tax";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { ReceiptPaper, type ReceiptPaperHandle } from "@qumra/shared/components/custom/ReceiptPaper";
import type { CartLine, Customer, PaymentResult, Totals } from "@qumra/shared/lib/types";

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  payment: PaymentResult | null;
  lines: CartLine[];
  totals: Totals;
  customer: Customer | null;
  posHandel: string;
  onNewSale: () => void;
}

export function ReceiptModal({
  open,
  onClose,
  payment,
  lines,
  totals,
  customer,
  posHandel,
  onNewSale,
}: ReceiptModalProps) {
  const { t } = useTranslation();
  const receiptRef = useRef<ReceiptPaperHandle>(null);
  const { app, locationId, operator } = useAuth();
  const { printAuto } = useSettings();

  const appRow = useLiveQuery(() => db.meta.get("app_data"));
  const currentStore = useLiveQuery(() => (app ? db.stores.get(app) : undefined), [app]);
  const location = useLiveQuery(
    () => (locationId ? db.locations.get(locationId) : undefined),
    [locationId],
  );

  useEffect(() => {
    if (open && printAuto && receiptRef.current) {
      const timer = setTimeout(() => receiptRef.current?.print(), 300);
      return () => clearTimeout(timer);
    }
  }, [open, printAuto]);

  if (!open || !payment) return null;

  const methodLabel = {
    cash: t("pos.payment.cash"),
    card: t("pos.payment.card"),
    bank: t("pos.payment.bankTransfer"),
    split: t("pos.payment.splitPayment"),
  }[payment.method];

  const parsedApp = appRow?.value
    ? (JSON.parse(appRow.value) as { name?: string; logoUrl?: string })
    : undefined;
  const storeName = parsedApp?.name ?? currentStore?.name;
  const logoUrl = parsedApp?.logoUrl;
  const storeAddr = [location?.address1, location?.city?.name]
    .filter(Boolean)
    .join(" — ");
  const cashierName = operator ? `${operator.firstName} ${operator.lastName}` : undefined;
  const vatLabel = `ض. القيمة المضافة ${Math.round(getTaxRate() * 100)}%`;

  return (
    <Modal open={open} onClose={onClose} width={680}>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
        <div className="bg-muted/50 flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-5 sm:p-7">
          <ReceiptPaper
            ref={receiptRef}
            lines={lines}
            subtotal={totals.subtotal}
            discountAmt={totals.discountAmt}
            vat={totals.vat}
            total={totals.total}
            paymentMethod={methodLabel}
            tendered={payment.method === "cash" ? payment.tendered : undefined}
            change={payment.method === "cash" ? payment.change : undefined}
            posHandel={posHandel}
            customerName={customer?.account?.fullname}
            storeName={storeName}
            storeAddress={storeAddr}
            cashierName={cashierName}
            vatLabel={vatLabel}
            logoUrl={logoUrl}
          />
        </div>

        <div className="flex flex-col gap-3 p-5 sm:w-[320px] sm:shrink-0 sm:p-6">
          <div className="anim-pop bg-success/10 text-success flex items-center gap-2.5 rounded-xl px-3.5 py-3">
            <Icons.Check size={20} />
            <div>
              <div className="text-[13px] font-semibold">
                {t("pos.receipt.saleCompleted")}
              </div>
              <div className="text-[11px] opacity-80">#{posHandel}</div>
            </div>
          </div>

          <div className="text-muted-foreground mt-1 text-[11px]">
            {t("pos.receipt.title")}
          </div>
          <Btn
            icon={<Icons.Printer size={16} />}
            onClick={() => receiptRef.current?.print()}
          >
            {t("pos.receipt.print")}
          </Btn>
          {/*
          <Btn icon={<Icons.Phone size={16} />}>إرسال SMS</Btn>
          <Btn icon={<Icons.Note size={16} />}>إرسال بالبريد</Btn>
          */}

          <div className="flex-1" />

          <Btn
            variant="primary"
            size="lg"
            full
            icon={<Icons.Plus size={18} />}
            onClick={onNewSale}
          >
            {t("pos.receipt.newSale")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
