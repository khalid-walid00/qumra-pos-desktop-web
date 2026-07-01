import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { InvoiceItem } from "@qumra/shared/hooks/useOrders";

interface EditableItem extends InvoiceItem {
  _newQty: number;
  _newPrice: number;
}

interface RemoveItemsModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (
    items: {
      itemId: string;
      productId: string;
      variantId: string;
      quantity: number;
      unitPrice?: number;
    }[],
  ) => void;
  onReturnAll: () => void;
  items: InvoiceItem[];
  isPending?: boolean;
}

export function RemoveItemsModal({
  open,
  onClose,
  onConfirm,
  onReturnAll,
  items,
  isPending,
}: RemoveItemsModalProps) {
  const { t } = useTranslation();
  const [editable, setEditable] = useState<EditableItem[] | null>(null);
  const [localQtys, setLocalQtys] = useState<Record<number, string>>({});
  const [localPrices, setLocalPrices] = useState<Record<number, string>>({});
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (open) {
      setEditable(items.map((it) => ({ ...it, _newQty: it.qty, _newPrice: it.price })));
      setLocalQtys({});
      setLocalPrices({});
    } else {
      setEditable(null);
      setLocalQtys({});
      setLocalPrices({});
    }
  }, [open]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  const commitQty = (index: number, raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === "" || Number.isNaN(Number(trimmed))) {
      setEditable((prev) => {
        if (!prev) return prev;
        const copy = prev.slice();
        copy[index] = { ...copy[index], _newQty: 1 };
        return copy;
      });
      return;
    }
    setEditable((prev) => {
      if (!prev) return prev;
      const copy = prev.slice();
      copy[index] = { ...copy[index], _newQty: Math.abs(Number(trimmed)) };
      return copy;
    });
  };

  const removedCount = editable?.filter((e) => e._newQty === 0).length ?? 0;
  const allRemoved = removedCount === items.length;
  const hasChanges = editable?.some(
    (e) => e._newQty !== e.qty || e._newPrice !== e.price,
  );

  const handleConfirm = () => {
    if (!editable) return;
    if (allRemoved) {
      onReturnAll();
    } else if (hasChanges) {
      const updated = editable
        .filter((e) => e._newQty > 0)
        .map((e) => ({
          itemId: e.itemId,
          productId: e.productId,
          variantId: e.variantId,
          quantity: e._newQty,
          ...(e._newPrice !== e.price ? { unitPrice: e._newPrice } : {}),
        }));
      onConfirm(updated);
    }
  };

  const handleClose = () => {
    setEditable(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} width={480}>
      <div className="flex items-center gap-3 border-b px-5 py-4">
        <div className="bg-primary/10 text-primary grid size-9 place-items-center rounded-lg">
          <Icons.Settings size={18} />
        </div>
        <div className="flex-1">
          <div className="text-[15px] font-semibold">{t("pos.removeItems.title")}</div>
          <div className="text-muted-foreground text-[12px]">
            {t("pos.removeItems.subtitle")}
          </div>
        </div>
        <button
          onClick={handleClose}
          className="bg-muted text-muted-foreground hover:bg-accent grid size-[30px] place-items-center rounded-lg"
        >
          <Icons.Close size={14} />
        </button>
      </div>

      <div className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto px-5 py-3">
        {editable?.map((item, i) => {
          const isRemoved = item._newQty === 0;
          const priceChanged = item._newPrice !== item.price;
          return (
            <div
              key={`${item.productId}::${item.variantId}`}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                isRemoved
                  ? "bg-destructive/10 border-destructive/30 border opacity-60"
                  : "hover:bg-accent border border-transparent",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "truncate text-[13px] font-medium",
                      isRemoved && "line-through",
                    )}
                  >
                    {item.name}
                  </span>
                  {isRemoved && (
                    <span className="text-destructive shrink-0 text-[10px]">
                      {t("pos.removeItems.willBeDeleted")}
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground text-[11px]">
                  {item.sku !== "—" && <span className="me-1.5">{item.sku} · </span>}
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={localPrices[i] ?? item._newPrice}
                    onChange={(e) =>
                      setLocalPrices((q) => ({ ...q, [i]: e.target.value }))
                    }
                    onBlur={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v) && v >= 0) {
                        setEditable((prev) => {
                          if (!prev) return prev;
                          const copy = prev.slice();
                          copy[i] = { ...copy[i], _newPrice: v };
                          return copy;
                        });
                      }
                      setLocalPrices((q) => {
                        const copy = { ...q };
                        delete copy[i];
                        return copy;
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                    }}
                    className={cn(
                      "tabular inline w-[68px] border-none bg-transparent text-[11px] outline-none",
                      priceChanged
                        ? "text-primary font-semibold"
                        : "text-muted-foreground",
                      "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
                    )}
                  />
                </div>
              </div>

              <div className="bg-muted flex items-center rounded-lg p-0.5">
                <button
                  disabled={item._newQty <= 0}
                  onClick={() => {
                    const next = Math.max(0, item._newQty - 1);
                    setEditable((prev) => {
                      if (!prev) return prev;
                      const copy = prev.slice();
                      copy[i] = { ...copy[i], _newQty: next };
                      return copy;
                    });
                    setLocalQtys((q) => ({ ...q, [i]: String(next) }));
                  }}
                  className={cn(
                    "grid size-7 place-items-center rounded-md",
                    item._newQty <= 0
                      ? "text-muted-foreground/40 cursor-not-allowed"
                      : "text-foreground hover:bg-accent focus-ring",
                  )}
                >
                  <Icons.Minus size={14} />
                </button>
                <input
                  ref={(el) => {
                    inputRefs.current[i] = el;
                  }}
                  type="number"
                  min={0}
                  value={localQtys[i] ?? item._newQty}
                  onChange={(e) =>
                    setLocalQtys((q) => ({ ...q, [i]: e.target.value.replace(/^-/, "") }))
                  }
                  onBlur={(e) => {
                    commitQty(i, e.target.value);
                    setLocalQtys((q) => {
                      const copy = { ...q };
                      delete copy[i];
                      return copy;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  }}
                  className={cn(
                    "tabular mx-0.5 w-[42px] border-none bg-transparent text-center text-sm font-semibold outline-none",
                    "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
                  )}
                />
                <button
                  onClick={() => {
                    const next = item._newQty + 1;
                    setEditable((prev) => {
                      if (!prev) return prev;
                      const copy = prev.slice();
                      copy[i] = { ...copy[i], _newQty: next };
                      return copy;
                    });
                    setLocalQtys((q) => ({ ...q, [i]: String(next) }));
                  }}
                  className="bg-card text-primary hover:bg-accent focus-ring grid size-7 place-items-center rounded-md shadow-sm"
                >
                  <Icons.Plus size={14} />
                </button>
              </div>

              <div className="tabular min-w-[60px] text-end text-[13px] font-semibold">
                {fmtSAR(item._newQty * item._newPrice)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 border-t px-5 py-4">
        <div className="text-muted-foreground text-[12px]">
          {allRemoved
            ? t("pos.removeItems.allReturned")
            : removedCount > 0
              ? t("pos.removeItems.countDeleted", { count: removedCount })
              : t("pos.removeItems.noChanges")}
        </div>
        <div className="flex gap-2">
          <Btn variant="default" onClick={handleClose}>
            {t("common.cancel")}
          </Btn>
          {allRemoved ? (
            <Btn
              variant="danger"
              icon={<Icons.Undo size={14} />}
              disabled={isPending}
              onClick={handleConfirm}
            >
              {t("invoices.returnInvoice")}
            </Btn>
          ) : (
            <Btn
              variant="primary"
              icon={<Icons.Check size={14} />}
              disabled={!hasChanges || isPending}
              onClick={handleConfirm}
            >
              {t("pos.removeItems.saveChanges")}
            </Btn>
          )}
        </div>
      </div>
    </Modal>
  );
}
