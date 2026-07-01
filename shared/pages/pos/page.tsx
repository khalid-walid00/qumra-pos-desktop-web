import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ShoppingCart } from "lucide-react";
import { ProductsArea } from "./_components/ProductsArea";
import { TicketPanel } from "./_components/TicketPanel";
import { PaymentModal } from "./_components/modals/PaymentModal";
import { DiscountModal } from "./_components/modals/DiscountModal";
import { CustomerModal } from "./_components/modals/CustomerModal";
import { NoteModal } from "./_components/modals/NoteModal";
import { TaxModal } from "./_components/modals/TaxModal";
import { ReceiptModal } from "./_components/modals/ReceiptModal";

import { useProducts } from "@qumra/shared/hooks/useProducts";
import { useCollections } from "@qumra/shared/hooks/useCollections";
import { usePriceCalculation, EMPTY_TOTALS } from "@qumra/shared/hooks/usePriceCalculation";
import { useCart } from "@qumra/shared/lib/stores/cart";
import { useSettings } from "@qumra/shared/lib/stores/settings";
import { useShift, shiftHydration } from "@qumra/shared/lib/stores/shift";
import { openShiftLocally } from "@qumra/shared/hooks/useShiftMutations";
import { Sheet, SheetContent, SheetTitle } from "@qumra/shared/components/ui/sheet";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { Keypad } from "@qumra/shared/components/custom/Keypad";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { playAddSound, playPaySound } from "@qumra/shared/lib/utils/sound";
import { cn } from "@qumra/shared/lib/utils/cn";
import { RequireScope } from "@qumra/shared/components/custom/RequireScope";
import type { CategoryId, Product, Variant, TweakState } from "@qumra/shared/lib/types";

const DEFAULT_TWEAKS: TweakState = {
  layout: "ticket-right",
  density: "compact",
  tileStyle: "image",
  showShortcuts: true,
  showDrawerStatus: true,
};

export default function POSPage() {
  return (
    <RequireScope scope="products.read">
      <POSInner />
    </RequireScope>
  );
}

function POSInner() {
  const { t: tr } = useTranslation();
  const t = DEFAULT_TWEAKS;
  const cart = useCart();
  const { showShortcuts, soundAdd, soundPay, singleCashierMode } = useSettings();
  const shiftId = useShift((s) => s.shiftId);
  const [shiftLoaded, setShiftLoaded] = useState(false);

  useEffect(() => {
    shiftHydration.then(() => setShiftLoaded(true));
  }, []);

  const [search, setSearch] = useState("");
  const [currentCat, setCurrentCat] = useState<CategoryId>("all");

  const [showPay, setShowPay] = useState(false);
  const [showDiscount, setShowDiscount] = useState(false);
  const [showCustomer, setShowCustomer] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showTax, setShowTax] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showOpenShift, setShowOpenShift] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [openShiftAmt, setOpenShiftAmt] = useState("");
  const [openShiftLoading, setOpenShiftLoading] = useState(false);
  const [openShiftErr, setOpenShiftErr] = useState<string | null>(null);

  useEffect(() => {
    if (!showOpenShift) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowOpenShift(false);
        return;
      }
      if (e.key === "Enter") {
        document.getElementById("open-shift-confirm")?.click();
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        setOpenShiftAmt((v) => {
          if (v.length >= 8) return v;
          if (v === "0") return e.key;
          return v + e.key;
        });
        return;
      }
      if (e.key === ".") {
        setOpenShiftAmt((v) => (v.includes(".") || v.length >= 8 ? v : v + "."));
        return;
      }
      if (e.key === "Backspace" || e.key === "Delete") {
        setOpenShiftAmt((v) => v.slice(0, -1));
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showOpenShift]);

  const products = useProducts({
    search,
    collection: currentCat === "all" ? undefined : currentCat,
  });
  const collections = useCollections();

  const { data: totals = EMPTY_TOTALS, isFetching: priceLoading } = usePriceCalculation({
    lines: cart.lines,
    discount: cart.discount,
    customTax: cart.customTax,
    customerId: cart.customer?._id,
  });

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      // F1 → 'all', F2..F8 → categories[1..7]
      if (showShortcuts && /^F[1-8]$/.test(e.key)) {
        const cats = collections.data;
        if (cats && cats.length > 0) {
          const idx = parseInt(e.key.slice(1), 10) - 1;
          const cat = cats[idx];
          if (cat) {
            e.preventDefault();
            setCurrentCat(cat.id);
            return;
          }
        }
      }

      if (e.key === "F9" && cart.lines.length > 0) {
        e.preventDefault();
        setShowPay(true);
      }
      if (e.key === "Escape") {
        setShowPay(false);
        setShowDiscount(false);
        setShowCustomer(false);
        setShowNote(false);
        setShowTax(false);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [cart.lines.length, collections.data, showShortcuts]);

  const handleAdd = useCallback(
    (product: Product, variant?: Variant, variantLabel?: string) => {
      if (soundAdd) playAddSound();
      useCart.getState().add(product, variant, variantLabel);
    },
    [soundAdd],
  );

  const isTicketLeft = (t.layout || "ticket-left") === "ticket-left";

  const ticketProps = {
    posHandel: cart.posHandel,
    lines: cart.lines,
    customer: cart.customer,
    onQty: cart.setQty,
    onRemove: cart.removeLine,
    onPark: cart.park,
    onClear: cart.clear,
    onPickCustomer: () => setShowCustomer(true),
    onClearCustomer: () => cart.setCustomer(null),
    onOpenDiscount: () => setShowDiscount(true),
    onOpenNote: () => setShowNote(true),
    onOpenTax: () => setShowTax(true),
    discount: cart.discount,
    customTax: cart.customTax,
    note: cart.note,
    parkedCarts: cart.parkedCarts,
    onUnpark: cart.unpark,
    onDeleteParked: cart.deleteParked,
    totals,
    priceLoading,
    showDrawerStatus: t.showDrawerStatus,
    isTicketLeft,
    shiftOpen: shiftLoaded && !!shiftId,
    onOpenShift: () => setShowOpenShift(true),
  };

  return (
    <>
      <div
        className={cn("flex min-w-0 flex-1", singleCashierMode && "enlarged")}
        style={{
          flexDirection: isTicketLeft ? "row" : "row-reverse",
        }}
      >
        <ProductsArea
          search={search}
          setSearch={setSearch}
          currentCat={currentCat}
          setCurrentCat={setCurrentCat}
          cats={collections.data ?? []}
          products={products.data ?? []}
          loading={products.isLoading}
          onAdd={handleAdd}
          onVariantSelect={setVariantProduct}
          variantProduct={variantProduct}
          onVariantClose={() => setVariantProduct(null)}
          onVariantAdd={handleAdd}
          cartLines={cart.lines}
          tileStyle={t.tileStyle}
          density={t.density}
          showShortcuts={showShortcuts}
        />
        <div className="hidden md:flex">
          <TicketPanel {...ticketProps} onCheckout={() => setShowPay(true)} />
        </div>
      </div>

      {/* Mobile: floating cart FAB */}
      {cart.lines.length > 0 && (
        <button
          onClick={() => setMobileCartOpen(true)}
          className="bg-primary text-primary-foreground shadow-primary/30 fixed start-4 end-4 bottom-4 z-20 flex h-14 items-center justify-between gap-3 rounded-2xl px-4 shadow-xl transition-transform active:scale-[0.98] md:hidden"
          aria-label="عرض السلة"
        >
          <span className="flex items-center gap-2">
            <span className="bg-primary-foreground/15 relative grid size-9 place-items-center rounded-full">
              <ShoppingCart className="size-4" />
              <span className="bg-primary-foreground text-primary absolute -end-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full px-1 text-[10px] font-bold">
                {totals.itemCount}
              </span>
            </span>
            <span className="text-sm font-medium">عرض السلة</span>
          </span>
          <span className="tabular text-base font-semibold">
            {fmtSAR(totals.total)}{" "}
            <span className="text-xs opacity-80">{tr("common.currency")}</span>
          </span>
        </button>
      )}

      {/* Mobile: cart bottom sheet */}
      <Sheet open={mobileCartOpen} onOpenChange={setMobileCartOpen}>
        <SheetContent
          side="bottom"
          hideClose
          className="flex h-[90vh] flex-col gap-0 overflow-hidden rounded-t-2xl p-0 md:hidden"
        >
          <SheetTitle className="sr-only">السلة</SheetTitle>
          <button
            onClick={() => setMobileCartOpen(false)}
            aria-label="إغلاق السلة"
            className="flex w-full justify-center py-2"
          >
            <span className="bg-border h-1.5 w-10 rounded-full" />
          </button>
          <div className="flex flex-1 flex-col overflow-hidden">
            <TicketPanel
              {...ticketProps}
              embedded
              onCheckout={() => {
                setMobileCartOpen(false);
                setShowPay(true);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Open Shift Modal */}
      <Modal open={showOpenShift} onClose={() => setShowOpenShift(false)} width={480}>
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Icons.Cash size={22} className="text-primary" />
            <div className="text-base font-semibold">{tr("shift.openShift")}</div>
          </div>
          <div className="flex flex-col gap-3">
            <div className="border-border bg-muted flex items-baseline justify-between rounded-xl border px-4 py-3.5">
              <span className="text-muted-foreground text-[11px]">
                {tr("shift.openingBalance")}
              </span>
              <span className="tabular text-2xl font-semibold" dir="ltr">
                {openShiftAmt || <span className="text-muted-foreground/60">0.00</span>}
              </span>
            </div>
            <Keypad value={openShiftAmt} onChange={setOpenShiftAmt} />
            <div className="text-muted-foreground text-[11px] leading-relaxed">
              {tr("shift.openingHint")}
            </div>
            {openShiftErr && (
              <div className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
                {openShiftErr}
              </div>
            )}
            <div className="mt-1 flex gap-2">
              <Btn variant="default" full onClick={() => setShowOpenShift(false)}>
                {tr("common.cancel")}
              </Btn>
              <Btn
                id="open-shift-confirm"
                variant="primary"
                full
                disabled={!openShiftAmt || openShiftLoading}
                onClick={async () => {
                  setOpenShiftLoading(true);
                  setOpenShiftErr(null);
                  try {
                    await openShiftLocally(parseFloat(openShiftAmt || "0"));
                    setShowOpenShift(false);
                    setOpenShiftAmt("");
                  } catch {
                    setOpenShiftErr(tr("shift.openFailed"));
                  } finally {
                    setOpenShiftLoading(false);
                  }
                }}
              >
                {openShiftLoading ? tr("shift.openingShift") : tr("shift.openShift")}
              </Btn>
            </div>
          </div>
        </div>
      </Modal>

      <PaymentModal
        open={showPay}
        onClose={() => setShowPay(false)}
        total={totals.total}
        lines={cart.lines}
        discount={cart.discount}
        customTax={cart.customTax}
        note={cart.note}
        customerId={cart.customer?._id || null}
        posHandel={cart.posHandel}
        onConfirm={(payment) => {
          if (soundPay) playPaySound();
          cart.finalizeSale(payment, totals);
          setShowPay(false);
          setShowReceipt(true);
        }}
      />
      <DiscountModal
        open={showDiscount}
        onClose={() => setShowDiscount(false)}
        onApply={cart.setDiscount}
        current={cart.discount}
      />
      <CustomerModal
        open={showCustomer}
        onClose={() => setShowCustomer(false)}
        onPick={cart.setCustomer}
      />
      <NoteModal
        open={showNote}
        onClose={() => setShowNote(false)}
        onSave={cart.setNote}
        current={cart.note}
      />
      <TaxModal
        open={showTax}
        onClose={() => setShowTax(false)}
        onApply={cart.setCustomTax}
        current={cart.customTax}
      />
      <ReceiptModal
        open={showReceipt}
        onClose={() => {
          setShowReceipt(false);
          cart.startNewSale();
        }}
        payment={cart.lastPayment}
        lines={cart.lastSale?.lines ?? []}
        totals={cart.lastSale?.totals ?? totals}
        customer={cart.lastSale?.customer ?? null}
        posHandel={cart.lastSale?.posHandel ?? cart.posHandel}
        onNewSale={() => {
          setShowReceipt(false);
          cart.startNewSale();
        }}
      />
    </>
  );
}
