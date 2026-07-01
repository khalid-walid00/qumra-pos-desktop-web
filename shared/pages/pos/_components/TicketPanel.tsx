import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { ProductPatch } from "@qumra/shared/components/custom/ProductPatch";
import { Popover, PopoverContent, PopoverTrigger } from "@qumra/shared/components/ui/popover";
import { useLayout } from "@qumra/shared/lib/stores/layout";
import { useHardware } from "@qumra/shared/lib/stores/hardware";
import { useHasScope } from "@qumra/shared/lib/utils/pos-permission";
import { cn } from "@qumra/shared/lib/utils/cn";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import type { CartLine, Customer, Discount, ParkedCart, Totals } from "@qumra/shared/lib/types";

interface TicketHeaderProps {
  posHandel: string;
  linesEmpty: boolean;
  onPark: () => void;
  onClear: () => void;
  customer: Customer | null;
  onPickCustomer: () => void;
  onClearCustomer?: () => void;
}

function TicketHeader({
  posHandel,
  linesEmpty,
  onPark,
  onClear,
  customer,
  onPickCustomer,
  onClearCustomer,
}: TicketHeaderProps) {
  const { t } = useTranslation();
  const canReadCustomers = useHasScope("customers.read");
  return (
    <div className="border-border border-b px-4 pt-3.5 pb-3">
      <div className="flex items-center gap-2.5">
        <div className="bg-primary/10 text-primary grid size-9 place-items-center rounded-lg">
          <Icons.Receipt size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mono text-muted-foreground text-[10px] tracking-wider">
            {t("pos.ticket.currentInvoice")}
          </div>
          <div className="tabular mono text-foreground text-sm font-semibold">
            #{posHandel}
          </div>
        </div>
        <button
          onClick={onPark}
          disabled={linesEmpty}
          title={t("pos.ticket.saveInvoice")}
          className="focus-ring border-border bg-card text-muted-foreground hover:bg-accent flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs disabled:pointer-events-none disabled:opacity-40"
        >
          <Icons.Pause size={14} /> {t("pos.ticket.park")}
        </button>
        <button
          onClick={onClear}
          disabled={linesEmpty}
          title={t("common.cancel")}
          className="focus-ring border-border bg-card text-destructive hover:bg-accent rounded-lg border px-2.5 py-2 disabled:pointer-events-none disabled:opacity-40"
        >
          <Icons.Trash size={14} />
        </button>
      </div>

      {canReadCustomers && (
        <button
          onClick={onPickCustomer}
          className={cn(
            "focus-ring mt-2.5 flex w-full items-center gap-2.5 rounded-xl border border-dashed p-2.5 text-start transition-colors",
            customer
              ? "bg-primary/10 border-transparent"
              : "border-border bg-card hover:bg-accent",
          )}
        >
          <div
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full",
              customer
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Icons.User size={16} />
          </div>
          <div className="min-w-0 flex-1 text-start">
            {customer ? (
              <>
                <div className="text-foreground text-[13px] font-medium">
                  {customer.account?.fullname ?? t("pos.ticket.unnamed")}
                </div>
                <div className="text-muted-foreground text-[11px]">
                  {customer.account?.phone || "—"}
                  {(customer.orderCount ?? 0) > 0 && (
                    <span>
                      {" "}
                      • {customer.orderCount} {t("pos.ticket.visits")}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-foreground text-[13px]">
                  {t("pos.ticket.addCustomer")}
                </div>
                <div className="text-muted-foreground text-[11px]">
                  {t("pos.ticket.linkCustomer")}
                </div>
              </>
            )}
          </div>
          {customer ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClearCustomer?.();
              }}
              className="focus-ring text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md p-1"
              title={t("pos.ticket.removeCustomer")}
            >
              <Icons.Close size={16} />
            </button>
          ) : (
            <Icons.Plus size={16} className="text-muted-foreground" />
          )}
        </button>
      )}
    </div>
  );
}

interface LineItemProps {
  line: CartLine;
  onQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
}

function LineItem({ line, onQty, onRemove }: LineItemProps) {
  const { t } = useTranslation();
  const [localQty, setLocalQty] = useState(String(line.qty));
  const inputRef = useRef<HTMLInputElement>(null);
  const prevQty = useRef(line.qty);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setLocalQty(String(line.qty));
    }
    if (line.qty > prevQty.current) prevQty.current = line.qty;
    prevQty.current = line.qty;
  }, [line.qty]);

  const maxQty = line.unlimitedStock ? 999999 : line.stock;

  const commitQty = (raw: string) => {
    const trimmed = raw.trim();
    const num = Number(trimmed);
    if (trimmed === "" || Number.isNaN(num)) {
      setLocalQty("1");
      onQty(line.id, 1);
      return;
    }
    if (num <= 0) {
      onRemove(line.id);
      return;
    }
    const clamped = Math.min(num, maxQty);
    setLocalQty(String(clamped));
    onQty(line.id, clamped);
  };

  const handleDec = () => {
    if (line.qty <= 1) onRemove(line.id);
    else onQty(line.id, line.qty - 1);
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 24, height: 0 }}
      animate={{ opacity: 1, x: 0, height: "auto" }}
      exit={{ opacity: 0, x: 24, height: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      className="border-border flex shrink-0 gap-2.5 border-b px-4 py-3"
    >
      <ProductPatch name={line.name} img={line.img} size="sm" />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-1.5">
          <span className="text-foreground flex-1 text-[13px] leading-tight font-medium">
            {line.name}
          </span>
          <button
            onClick={() => onRemove(line.id)}
            className="focus-ring text-muted-foreground hover:text-destructive p-0.5"
            title={t("common.delete")}
          >
            <Icons.Close size={14} />
          </button>
        </div>

        <div className="mono text-muted-foreground text-[10px]">{line.sku}</div>

        <div className="mt-1 flex items-center justify-between">
          <div className="bg-muted flex items-center rounded-lg p-0.5">
            <button
              onClick={handleDec}
              className="focus-ring text-foreground hover:bg-accent grid size-7 place-items-center rounded-md"
            >
              <Icons.Minus size={14} />
            </button>
            <input
              ref={inputRef}
              type="number"
              min={0}
              max={maxQty}
              value={localQty}
              onChange={(e) => setLocalQty(e.target.value.replace(/[^\d]/g, ""))}
              onBlur={(e) => commitQty(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className={cn(
                "tabular mx-0.5 w-[42px] border-none bg-transparent text-center text-sm font-semibold outline-none",
                "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
              )}
            />
            <button
              onClick={() => onQty(line.id, Math.min(line.qty + 1, maxQty))}
              className="focus-ring bg-card text-primary hover:bg-accent grid size-7 place-items-center rounded-md shadow-sm"
            >
              <Icons.Plus size={14} />
            </button>
          </div>

          <div className="text-end">
            <div className="tabular text-foreground text-sm font-semibold">
              {fmtSAR(line.qty * line.price)}
              <span className="text-muted-foreground ms-0.5 text-[10px] font-medium">
                {t("common.currency")}
              </span>
            </div>
            <div className="tabular text-muted-foreground text-[10px]">
              {fmtSAR(line.price)} × {line.qty}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface TotalsRowProps {
  label: string;
  value: number | string;
  strong?: boolean;
  mute?: boolean;
  hint?: string;
  tone?: "danger";
}

function TotalsRow({ label, value, strong, mute, hint, tone }: TotalsRowProps) {
  const { t } = useTranslation();
  return (
    <div className={cn("flex items-baseline justify-between", strong ? "py-2" : "py-1")}>
      <span
        className={cn(
          strong ? "text-sm font-semibold" : "text-xs font-normal",
          mute
            ? "text-muted-foreground"
            : strong
              ? "text-foreground"
              : "text-foreground/80",
        )}
      >
        {label}
        {hint && <span className="text-muted-foreground mx-1.5 text-[10px]">{hint}</span>}
      </span>
      <span
        className={cn(
          "tabular",
          strong ? "text-[22px] font-semibold" : "text-[13px] font-medium",
          tone === "danger"
            ? "text-destructive"
            : strong
              ? "text-primary"
              : "text-foreground",
        )}
      >
        {typeof value === "number" ? fmtSAR(value) : value}
        {typeof value === "number" && (
          <span
            className={cn(
              "text-muted-foreground ms-1 font-medium",
              strong ? "text-[11px]" : "text-[10px]",
            )}
          >
            {t("common.currency")}
          </span>
        )}
      </span>
    </div>
  );
}

interface TicketPanelProps {
  posHandel: string;
  lines: CartLine[];
  customer: Customer | null;
  onQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onPark: () => void;
  onClear: () => void;
  onPickCustomer: () => void;
  onClearCustomer?: () => void;
  onOpenDiscount: () => void;
  onOpenNote: () => void;
  onOpenTax: () => void;
  discount: Discount;
  customTax: Discount | null;
  note: string;
  parkedCarts: ParkedCart[];
  onUnpark: (id: string) => void;
  onDeleteParked: (id: string) => void;
  totals: Totals;
  priceLoading?: boolean;
  onCheckout: () => void;
  showDrawerStatus: boolean;
  /** When true the panel sits on the LEFT of the products grid (drag-right → wider).
   *  When false (default) the panel sits on the RIGHT (drag-left → wider). */
  isTicketLeft?: boolean;
  /** When true the panel fills its parent (mobile sheet). Disables fixed width and drag handle. */
  embedded?: boolean;
  /** Whether a shift is currently open. Disables checkout when false. */
  shiftOpen?: boolean;
  /** Called when the user wants to open a new shift. */
  onOpenShift?: () => void;
}

export function TicketPanel({
  posHandel,
  lines,
  customer,
  onQty,
  onRemove,
  onPark,
  onClear,
  onPickCustomer,
  onClearCustomer,
  onOpenDiscount,
  onOpenNote,
  onOpenTax,
  discount,
  customTax,
  note,
  parkedCarts,
  onUnpark,
  onDeleteParked,
  totals,
  priceLoading,
  onCheckout,
  showDrawerStatus,
  isTicketLeft = false,
  embedded = false,
  shiftOpen = true,
  onOpenShift,
}: TicketPanelProps) {
  const { t } = useTranslation();
  const [parkedOpen, setParkedOpen] = useState(false);
  const empty = lines.length === 0;
  const hwPrinter = useHardware((s) => s.printerConnection);
  const hwDrawer = useHardware((s) => s.drawerState);
  const width = useLayout((s) => s.ticketWidth);
  const setTicketWidth = useLayout((s) => s.setTicketWidth);

  const dragState = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverHandle, setHoverHandle] = useState(false);
  const railVisible = dragging || hoverHandle;

  const onDragMove = useCallback(
    (e: PointerEvent) => {
      const s = dragState.current;
      if (!s) return;
      const delta = e.clientX - s.startX;
      const rtl = document.documentElement.dir === "rtl";
      const next = s.startWidth + delta * (rtl === isTicketLeft ? 1 : -1);
      setTicketWidth(next);
    },
    [isTicketLeft, setTicketWidth],
  );

  /* eslint-disable react-hooks/immutability */
  const onDragEnd = useCallback(() => {
    dragState.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", onDragEnd);
  }, [onDragMove]);
  /* eslint-enable react-hooks/immutability */

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragState.current = { startX: e.clientX, startWidth: width };
    setDragging(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onDragMove);
    window.addEventListener("pointerup", onDragEnd);
  };

  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
    },
    [onDragEnd, onDragMove],
  );

  return (
    <aside
      className={cn(
        "bg-card relative flex min-h-0 flex-col",
        embedded
          ? "w-full flex-1"
          : "border-border min-w-[320px] shrink-0 border-s md:shrink lg:shrink-0",
        !embedded && !dragging && "transition-[width] duration-150 ease-out",
      )}
      style={embedded ? undefined : { width }}
    >
      {/* Drag handle (desktop only) */}
      {!embedded && (
        <div
          onPointerDown={onDragStart}
          onMouseEnter={() => setHoverHandle(true)}
          onMouseLeave={() => setHoverHandle(false)}
          title={t("pos.ticket.dragHandle")}
          className={cn(
            "absolute inset-y-0 z-[5] flex w-1.5 cursor-col-resize items-center justify-center",
            isTicketLeft ? "-start-0.5" : "-end-0.5",
          )}
        >
          <span
            className={cn(
              "h-14 w-[3px] rounded-full transition-opacity duration-150",
              dragging ? "bg-primary" : "bg-border",
              railVisible ? "opacity-100" : "opacity-0",
            )}
          />
        </div>
      )}

      {dragging && (
        <div className="mono tabular bg-foreground text-background pointer-events-none absolute start-2 top-2 z-[6] rounded-md px-2 py-0.5 text-[11px]">
          {width}px
        </div>
      )}

      <TicketHeader
        posHandel={posHandel}
        linesEmpty={empty}
        onPark={onPark}
        onClear={onClear}
        customer={customer}
        onPickCustomer={onPickCustomer}
        onClearCustomer={onClearCustomer}
      />

      <div className="[&::-webkit-scrollbar-thumb]:bg-border flex min-h-0 flex-1 [scrollbar-width:thin] flex-col overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
        {empty ? (
          <div className="text-muted-foreground flex flex-col items-center gap-2.5 px-6 py-16 text-center">
            <div className="bg-muted text-muted-foreground/60 grid size-14 place-items-center rounded-full">
              <Icons.Cart size={26} />
            </div>
            <div className="text-foreground text-sm font-medium">
              {t("pos.ticket.emptyInvoice")}
            </div>
            <div className="max-w-[220px] text-xs leading-relaxed">
              {t("pos.ticket.emptyDesc")}
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <LineItem key={l.id} line={l} onQty={onQty} onRemove={onRemove} />
            ))}
          </AnimatePresence>
        )}
      </div>

      <div className="border-border bg-muted/40 flex flex-wrap gap-1.5 border-t px-3 py-2.5">
        <Btn
          variant={discount.value > 0 ? "soft" : "default"}
          size="sm"
          icon={<Icons.Discount size={14} />}
          onClick={onOpenDiscount}
          disabled={empty}
        >
          {t("pos.ticket.discount")}
          {discount.value > 0 && (
            <span className="text-primary ms-1 font-semibold">·</span>
          )}
        </Btn>
        <Btn
          variant={note ? "soft" : "default"}
          size="sm"
          icon={<Icons.Note size={14} />}
          onClick={onOpenNote}
          disabled={empty}
        >
          {t("pos.ticket.note")}
          {note && <span className="text-primary ms-1 font-semibold">·</span>}
        </Btn>
        <Btn
          variant={customTax ? "soft" : "default"}
          size="sm"
          icon={<Icons.Receipt size={14} />}
          onClick={onOpenTax}
          disabled={empty}
        >
          {t("pos.ticket.tax")}
          {customTax && <span className="text-primary ms-1 font-semibold">·</span>}
        </Btn>
        <Popover open={parkedOpen && parkedCarts.length > 0} onOpenChange={setParkedOpen}>
          <PopoverTrigger asChild>
            <Btn
              variant="default"
              size="sm"
              icon={<Icons.Layers size={14} />}
              disabled={parkedCarts.length === 0}
            >
              {t("pos.ticket.suspended")}
              <span className="bg-muted text-muted-foreground ms-1 inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold">
                {parkedCarts.length}
              </span>
            </Btn>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" className="w-70 p-3">
            <div className="mb-2 flex items-center gap-2">
              <Icons.Layers size={16} className="text-primary" />
              <span className="text-foreground text-sm font-semibold">
                {t("pos.ticket.parked")}
              </span>
              <span className="bg-muted text-muted-foreground me-auto inline-flex h-5 min-w-[24px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold">
                {parkedCarts.length}
              </span>
            </div>
            {parkedCarts.length === 0 ? (
              <div className="text-muted-foreground py-6 text-center text-xs">
                {t("pos.ticket.noParked")}
              </div>
            ) : (
              <div className="flex max-h-[260px] flex-col gap-1.5 overflow-y-auto">
                {parkedCarts.map((pc) => {
                  const itemCount = pc.lines.reduce((s, l) => s + l.qty, 0);
                  const subtotal = pc.lines.reduce((s, l) => s + l.price * l.qty, 0);
                  const time = new Date(pc.parkedAt).toLocaleTimeString("ar-SA", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={pc.id}
                      className="border-border hover:bg-accent flex items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-foreground text-xs font-medium">
                          #{pc.ticketId}
                          {pc.customer && (
                            <span className="text-muted-foreground me-1 text-[10px] font-normal">
                              · {pc.customer.account?.fullname ?? t("pos.ticket.unnamed")}
                            </span>
                          )}
                        </div>
                        <div className="text-muted-foreground text-[10px]">
                          {itemCount} {t("pos.ticket.pieces")} · {fmtSAR(subtotal)}{" "}
                          {t("common.currency")} · {time}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          onUnpark(pc.id);
                          setParkedOpen(false);
                        }}
                        className="focus-ring text-primary hover:bg-primary/10 rounded-md p-1.5"
                        title={t("pos.ticket.restore")}
                      >
                        <Icons.Undo size={14} />
                      </button>
                      <button
                        onClick={() => onDeleteParked(pc.id)}
                        className="focus-ring text-destructive hover:bg-destructive/10 rounded-md p-1.5"
                        title={t("common.delete")}
                      >
                        <Icons.Trash size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <div className="relative">
        <div
          className={cn(
            "border-border border-t px-4 py-3.5 transition-opacity",
            priceLoading && "opacity-30",
          )}
        >
          <TotalsRow label={t("pos.ticket.subtotal")} value={totals.subtotal} />
          {totals.discountAmt > 0 && (
            <TotalsRow
              label={t("pos.ticket.discount")}
              value={-totals.discountAmt}
              tone="danger"
              hint={
                discount.type === "pct" ? `${discount.value}%` : t("pos.ticket.fixed")
              }
            />
          )}
          <TotalsRow
            label={t("pos.ticket.vatLabel")}
            value={totals.vat}
            hint={
              customTax
                ? customTax.type === "pct"
                  ? `${customTax.value}%`
                  : `${t("pos.ticket.fixed")}`
                : "15%"
            }
            mute={!customTax}
          />
          <div className="bg-border my-2 h-px" />
          <TotalsRow label={t("pos.ticket.grandTotal")} value={totals.total} strong />
          <div className="text-muted-foreground mt-1 text-[11px]">
            {totals.itemCount} {t("pos.ticket.pieces")} · {lines.length}{" "}
            {t("pos.ticket.items")}
          </div>
        </div>

        <div
          className={cn(
            "flex flex-col gap-2 px-3.5 pb-3.5",
            priceLoading && "pointer-events-none",
          )}
        >
          <Btn
            variant="primary"
            size="xl"
            full
            disabled={empty || !shiftOpen}
            onClick={onCheckout}
            iconRight={<Icons.ArrowLeft size={20} />}
          >
            {t("pos.payment.title")}
            <span className="tabular ms-1.5 font-bold">
              · {fmtSAR(totals.total)} {t("common.currency")}
            </span>
          </Btn>
          {showDrawerStatus && (
            <div className="text-muted-foreground flex items-center gap-2 px-1 text-[11px]">
              <Icons.Drawer
                size={14}
                className={cn(hwDrawer === "open" && "text-warning")}
              />
              <span className={cn(hwDrawer === "open" && "text-warning")}>
                {hwDrawer === "open"
                  ? t("pos.ticket.drawerOpen")
                  : t("pos.ticket.drawerClosed")}
              </span>
              <span className="mx-1">·</span>
              <Icons.Printer
                size={14}
                className={cn(hwPrinter === "disconnected" && "text-destructive")}
              />
              <span className={cn(hwPrinter === "disconnected" && "text-destructive")}>
                {hwPrinter === "connected"
                  ? t("pos.ticket.printerReady")
                  : t("pos.ticket.printerDisconnected")}
              </span>
              <span className="flex-1" />
              <span className="mono">{t("pos.ticket.shortcutPay")}</span>
            </div>
          )}
        </div>

        {priceLoading && (
          <div className="bg-card/60 absolute inset-0 z-10 flex items-center justify-center rounded-b-xl">
            <span className="border-border border-t-primary inline-block size-5 animate-spin rounded-full border-[3px]" />
          </div>
        )}

        {!shiftOpen ? (
          <div className="bg-card/95 absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-b-xl backdrop-blur-sm">
            <div className="bg-warning/10 text-warning border-warning/20 mx-4 rounded-xl border px-6 py-3 text-center text-sm leading-relaxed">
              {t("pos.ticket.noShift")}
            </div>
            <Btn onClick={onOpenShift} variant="primary" className="min-w-[160px]">
              <Icons.Plus size={14} />
              {t("shift.openNew")}
            </Btn>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
