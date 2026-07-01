import { useCallback, useEffect, useState } from "react";
import { useTranslation, Trans } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Keypad } from "@qumra/shared/components/custom/Keypad";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { savePosOrderLocally } from "@qumra/shared/hooks/useCheckout";
import { useHardware } from "@qumra/shared/lib/stores/hardware";
import { useHardwareUSB } from "@qumra/shared/hooks/useHardwareUSB";
import {
  PAYMENT_METHODS,
  DEFAULT_PAYMENT_METHOD,
} from "@qumra/shared/lib/constants/payment.constant";
import { QUERY_KEYS } from "@qumra/shared/lib/constants/query-keys.constant";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { CartLine, Discount, PaymentMethod, PaymentResult } from "@qumra/shared/lib/types";

type Stage = "input" | "processing" | "done";

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  total: number;
  lines: CartLine[];
  discount: Discount;
  customTax?: Discount | null;
  note: string;
  customerId?: string | null;
  posHandel: string;
  onConfirm: (p: PaymentResult & { orderId?: string }) => void;
}

export function PaymentModal({
  open,
  onClose,
  total,
  lines,
  discount,
  customTax,
  note,
  customerId,
  posHandel,
  onConfirm,
}: PaymentModalProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const cardReaderConnection = useHardware((s) => s.cardReaderConnection);
  const { processCardPayment } = useHardwareUSB();
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_PAYMENT_METHOD);
  const [tendered, setTendered] = useState("");
  const [splitCard, setSplitCard] = useState("");
  const [stage, setStage] = useState<Stage>("input");
  const [err, setErr] = useState<string | null>(null);
  const [authCode, setAuthCode] = useState("");

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setMethod(DEFAULT_PAYMENT_METHOD);
    setTendered("");
    setSplitCard("");
    setStage("input");
    setErr(null);
  }, [open]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const tenderedNum = parseFloat(tendered || "0") || 0;
  const splitCardNum = parseFloat(splitCard || "0") || 0;
  const change = Math.max(0, tenderedNum - total);
  const splitRemaining = Math.max(0, total - splitCardNum);

  const canConfirm =
    method === "card" ||
    method === "bank" ||
    (method === "cash" && tenderedNum >= total) ||
    (method === "split" && splitCardNum > 0 && splitCardNum < total);

  const handlePay = useCallback(async () => {
    setStage("processing");
    setErr(null);
    try {
      if (method === "card") {
        const result = await processCardPayment(total);
        setAuthCode(result.authCode);
      }

      const order = await savePosOrderLocally({
        lines,
        discount,
        customTax,
        customerId: customerId ?? null,
        note: note || undefined,
        financialStatus: "paid",
        pos_handel: posHandel,
        paymentMethodType: method,
      });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.currentShift] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.orders, "dailyStats"] });
      setStage("done");
      setTimeout(() => {
        onConfirm({
          method,
          tendered: tenderedNum,
          change,
          total,
          orderId: order.id,
        });
      }, 700);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("errors.createOrder"));
      setStage("input");
    }
  }, [
    queryClient,
    lines,
    discount,
    customerId,
    note,
    posHandel,
    onConfirm,
    method,
    tenderedNum,
    change,
    total,
    processCardPayment,
  ]);

  // Keyboard input for tendered amount (cash mode only).
  useEffect(() => {
    if (!open || stage !== "input" || method !== "cash") return;
    const MAX_LEN = 8;

    const h = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setTendered((v) => {
          if (v.length >= MAX_LEN) return v;
          if (v === "0") return e.key;
          return v + e.key;
        });
        return;
      }
      if (e.key === "." || e.key === ",") {
        e.preventDefault();
        setTendered((v) => {
          if (v.includes(".")) return v;
          if (v.length >= MAX_LEN) return v;
          return (v || "0") + ".";
        });
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setTendered((v) => v.slice(0, -1));
        return;
      }
      if (e.key === "Enter" && canConfirm) {
        e.preventDefault();
        void handlePay();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, stage, method, canConfirm, handlePay]);

  const quickAmounts = [
    total,
    Math.ceil(total / 10) * 10,
    Math.ceil(total / 50) * 50,
    Math.ceil(total / 100) * 100,
  ]
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 4);

  return (
    <Modal open={open} onClose={stage === "processing" ? () => {} : onClose} width={720}>
      {/* Header — fixed */}
      <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-5 sm:py-4">
        <div className="bg-primary/10 text-primary grid size-9 place-items-center rounded-lg">
          <Icons.Cash size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-foreground text-sm font-semibold sm:text-base">
            {t("pos.payment.completePayment")}
          </div>
          <div className="text-muted-foreground text-[11px] sm:text-xs">
            {t("pos.payment.selectMethod")}
          </div>
        </div>
        <button
          onClick={onClose}
          disabled={stage === "processing"}
          className="border-border bg-card text-muted-foreground hover:bg-accent grid size-8 shrink-0 place-items-center rounded-lg border transition-colors disabled:opacity-50"
        >
          <Icons.Close size={16} />
        </button>
      </div>

      {stage === "input" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:grid sm:min-h-[420px] sm:grid-cols-2 sm:overflow-hidden">
          {/* Method picker */}
          <div className="border-border flex flex-col gap-2 border-b p-4 sm:gap-2.5 sm:overflow-y-auto sm:border-s sm:border-b-0 sm:p-5">
            <div className="text-muted-foreground text-[11px] tracking-wider uppercase">
              {t("pos.payment.paymentMethod")}
            </div>
            {PAYMENT_METHODS.map((m) => {
              const disabled =
                m.id === "card" ? cardReaderConnection !== "connected" : m.id !== "cash";
              const active = m.id === method;
              const IconComp = Icons[m.icon];
              return (
                <button
                  key={m.id}
                  disabled={disabled}
                  onClick={() => setMethod(m.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border-2 p-3.5 text-start transition-colors",
                    "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                    disabled && "pointer-events-none opacity-40 grayscale",
                    active ? "border-primary bg-primary/5" : "border-border bg-card",
                  )}
                >
                  <div
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-xl",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <IconComp size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "text-sm font-medium",
                        disabled ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {m.label}
                    </div>
                    <div className="text-muted-foreground text-[11px]">{m.sub}</div>
                  </div>
                  {active && <Icons.Check size={18} className="text-primary" />}
                </button>
              );
            })}
          </div>

          {/* Method-specific input */}
          <div className="bg-muted/40 flex flex-col p-4 sm:overflow-y-auto sm:p-5">
            <div className="border-border bg-card mb-3 rounded-2xl border p-4">
              <div className="text-muted-foreground text-[11px]">
                {t("pos.payment.totalDue")}
              </div>
              <div className="tabular text-primary text-3xl font-semibold" dir="ltr">
                {fmtSAR(total)}{" "}
                <span className="text-muted-foreground text-sm font-normal">
                  {t("common.currency")}
                </span>
              </div>
            </div>

            {method === "cash" && (
              <div className="flex flex-col gap-2.5">
                <div className="flex gap-1.5">
                  {quickAmounts.map((v) => (
                    <button
                      key={v}
                      onClick={() => setTendered(String(v))}
                      className="tabular border-border bg-card text-foreground hover:bg-accent flex-1 rounded-lg border px-1 py-2 text-[13px] font-semibold transition-colors"
                    >
                      {fmtSAR(v)}
                    </button>
                  ))}
                </div>

                <div
                  className="tabular border-border bg-card text-foreground min-h-[44px] rounded-lg border px-3.5 py-2.5 text-start text-2xl font-semibold"
                  dir="ltr"
                >
                  {tendered || <span className="text-muted-foreground/60">0.00</span>}
                </div>

                <div
                  className={cn(
                    "flex justify-between px-1 text-xs",
                    tenderedNum >= total ? "text-success" : "text-muted-foreground",
                  )}
                >
                  <span>
                    {tenderedNum >= total
                      ? t("pos.payment.changeDue")
                      : t("pos.payment.remaining")}
                  </span>
                  <span className="tabular">
                    {tenderedNum >= total
                      ? `${fmtSAR(change)} ${t("common.currency")}`
                      : `${fmtSAR(total - tenderedNum)} ${t("common.currency")}`}
                  </span>
                </div>

                <Keypad value={tendered} onChange={setTendered} />
              </div>
            )}

            {method === "card" && (
              <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <div className="bg-primary/10 text-primary grid size-24 place-items-center rounded-full">
                  <Icons.Card size={42} />
                </div>
                <div>
                  <div className="text-foreground text-base font-medium">
                    {cardReaderConnection === "connected"
                      ? t("pos.payment.insertCard")
                      : t("pos.payment.cardReaderDisconnectedMsg")}
                  </div>
                  <div className="mt-1 text-xs">
                    {cardReaderConnection === "connected" ? (
                      <Trans
                        i18nKey="pos.payment.cardSendAmount"
                        values={{ amount: fmtSAR(total), currency: t("common.currency") }}
                      >
                        <span className="tabular" dir="ltr">
                          {fmtSAR(total)}
                        </span>
                      </Trans>
                    ) : (
                      t("pos.payment.enableCardReader")
                    )}
                  </div>
                </div>
              </div>
            )}

            {method === "bank" && (
              <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <div className="border-border bg-card rounded-2xl border p-3.5">
                  <div
                    className="border-border size-32 rounded-md border"
                    style={{
                      backgroundImage:
                        "radial-gradient(circle at 18% 18%, hsl(var(--foreground)) 6%, transparent 6%)",
                      backgroundSize: "18px 18px",
                    }}
                  />
                </div>
                <div className="text-xs">{t("pos.payment.scanQR")}</div>
              </div>
            )}

            {method === "split" && (
              <div className="flex flex-col gap-2.5">
                <div>
                  <div className="text-muted-foreground mb-1.5 text-[11px]">
                    {t("pos.payment.cardAmount")}
                  </div>
                  <input
                    className="tabular border-border bg-card text-foreground focus-visible:ring-ring w-full rounded-lg border px-3.5 py-3 text-lg font-semibold outline-none focus-visible:ring-2"
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="0.00"
                    inputMode="decimal"
                    dir="ltr"
                  />
                </div>
                <div className="border-border bg-card flex items-center justify-between rounded-lg border border-dashed px-3.5 py-2.5 text-[13px]">
                  <span className="text-muted-foreground">
                    {t("pos.payment.cashRemaining")}
                  </span>
                  <span className="tabular text-primary font-semibold" dir="ltr">
                    {fmtSAR(splitRemaining)} {t("common.currency")}
                  </span>
                </div>
                <div className="text-muted-foreground text-[11px] leading-relaxed">
                  {t("pos.payment.splitInstructions")}
                </div>
              </div>
            )}

            <div className="flex-1" />

            {err && (
              <div className="border-destructive/40 bg-destructive/10 text-destructive mt-2 rounded-lg border px-3 py-2 text-xs">
                {err}
              </div>
            )}

            <Btn
              variant="primary"
              size="lg"
              full
              disabled={!canConfirm}
              onClick={handlePay}
              icon={<Icons.Check size={18} />}
              style={{ marginTop: 12, flexShrink: 0 }}
            >
              {t("pos.payment.confirm")}
            </Btn>
          </div>
        </div>
      )}

      {stage === "processing" && (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 p-16">
          <div className="loader" style={{ width: 64, height: 64, borderWidth: 4 }} />
          <div className="text-center">
            <div className="text-foreground text-base font-medium">
              {method === "card"
                ? t("pos.payment.processingCard")
                : t("pos.payment.processingPayment")}
            </div>
            <div className="text-muted-foreground mt-1 text-xs">
              {method === "card"
                ? t("pos.payment.doNotRemoveCard")
                : t("pos.payment.confirmTransaction")}
            </div>
          </div>
        </div>
      )}

      {stage === "done" && (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 p-16">
          <div className="anim-pop bg-success text-success-foreground grid size-20 place-items-center rounded-full">
            <Icons.Check size={42} />
          </div>
          <div className="text-center">
            <div className="text-foreground text-lg font-semibold">
              {t("pos.payment.success")}
            </div>
            {authCode && (
              <div className="text-muted-foreground mt-1 text-xs">
                {t("pos.payment.authCode")}:{" "}
                <span className="mono font-semibold" dir="ltr">
                  {authCode}
                </span>
              </div>
            )}
            <div className="text-muted-foreground mt-1 text-xs">
              {t("pos.payment.openingReceipt")}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
