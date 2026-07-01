import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { Discount, DiscountType } from "@qumra/shared/lib/types";

interface TaxModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (d: Discount | null) => void;
  current: Discount | null;
}

export function TaxModal({ open, onClose, onApply, current }: TaxModalProps) {
  const { t } = useTranslation();
  const [type, setType] = useState<DiscountType>(current?.type || "pct");
  const [value, setValue] = useState(current?.value ? String(current.value) : "");

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open) {
      setType(current?.type || "pct");
      setValue(current?.value ? String(current.value) : "");
    }
  }, [open, current]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <Modal open={open} onClose={onClose} width={420}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Icons.Receipt size={22} className="text-primary" />
          <div className="text-foreground text-base font-semibold">
            {t("pos.tax.title")}
          </div>
        </div>

        <div className="bg-muted mb-3.5 grid grid-cols-2 gap-1 rounded-xl p-1">
          {(["pct", "amount"] as DiscountType[]).map((tType) => (
            <button
              key={tType}
              onClick={() => setType(tType)}
              className={cn(
                "focus-ring rounded-lg py-2.5 text-[13px] font-medium transition-colors",
                type === tType
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground bg-transparent",
              )}
            >
              {tType === "pct" ? t("pos.tax.percentage") : t("pos.tax.fixedAmount")}
            </button>
          ))}
        </div>

        <input
          className="tabular focus-ring border-border bg-card text-foreground w-full rounded-xl border px-4 py-3.5 text-start text-2xl font-semibold outline-none"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder={
            type === "pct" ? t("pos.tax.placeholderPct") : t("pos.tax.placeholderAmount")
          }
          inputMode="decimal"
          dir="ltr"
        />

        <div className="mt-2.5 flex gap-1.5">
          {(type === "pct" ? [0, 5, 10, 15] : [0, 10, 25, 50]).map((v) => (
            <button
              key={v}
              onClick={() => setValue(String(v))}
              className="focus-ring tabular border-border bg-card text-foreground hover:bg-accent flex-1 rounded-lg border py-2 text-[13px] transition-colors"
            >
              {v}
              {type === "pct" ? "%" : ""}
            </button>
          ))}
        </div>

        <div className="mt-5 flex gap-2.5">
          <Btn
            variant="default"
            full
            onClick={() => {
              onApply(null);
              onClose();
            }}
          >
            {t("pos.tax.useDefault")}
          </Btn>
          <Btn
            variant="primary"
            full
            onClick={() => {
              onApply({ type, value: parseFloat(value || "0") });
              onClose();
            }}
          >
            {t("pos.tax.apply")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
