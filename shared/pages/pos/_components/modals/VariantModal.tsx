import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { CartLine, Product, Variant } from "@qumra/shared/lib/types";

interface VariantModalProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onAdd: (product: Product, variant: Variant, variantLabel: string) => void;
  cartLines: CartLine[];
}

export function VariantModal({
  open,
  product,
  onClose,
  onAdd,
  cartLines,
}: VariantModalProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Record<string, string>>({});

  const options = useMemo(() => product?.options ?? [], [product?.options]);
  const variants = useMemo(() => product?.variants ?? [], [product?.variants]);

  const hasVariants = variants.length > 0 && options.length > 0;

  const matchingVariant = useMemo<Variant | null>(() => {
    if (!hasVariants) return null;
    const selectedIds = Object.values(selected).filter(Boolean);
    if (selectedIds.length !== options.length) return null;
    return (
      variants.find((v) =>
        selectedIds.every((id) => v.options.some((o) => o._id === id)),
      ) ?? null
    );
  }, [selected, variants, options.length, hasVariants]);

  const allSelected =
    Object.keys(selected).length === options.length && options.length > 0;

  const validValues = useMemo(() => {
    const result: Record<string, Set<string>> = {};
    for (const opt of options) {
      const valid = new Set<string>();
      for (const val of opt.values) {
        const testSelected = { ...selected, [opt._id]: val._id };
        const testIds = Object.values(testSelected).filter(Boolean);
        const matching = variants.filter((v) =>
          testIds.every((id) => v.options.some((o) => o._id === id)),
        );
        const validStock = matching.some(
          (v) => (v.quantity ?? 0) > 0 || v.allowBackorder,
        );
        if (validStock) valid.add(val._id);
      }
      result[opt._id] = valid;
    }
    return result;
  }, [selected, variants, options]);

  const variantLabel = useMemo(() => {
    if (!matchingVariant) return "";
    return matchingVariant.options.map((o) => o.label).join(" / ");
  }, [matchingVariant]);

  const cartQty = useMemo(() => {
    if (!product || !matchingVariant) return 0;
    const lineId = `${product._id}_${matchingVariant._id}`;
    return cartLines.find((l) => l.id === lineId)?.qty ?? 0;
  }, [product, matchingVariant, cartLines]);

  const availableStock = matchingVariant
    ? matchingVariant.allowBackorder
      ? 999999
      : Math.max(0, (matchingVariant.quantity ?? 0) - cartQty)
    : 0;

  const stockExhausted = !matchingVariant?.allowBackorder && availableStock <= 0;

  const reset = () => {
    setSelected({});
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleAdd = () => {
    if (matchingVariant && product) {
      onAdd(product, matchingVariant, variantLabel);
      handleClose();
    }
  };

  if (!product) return null;

  return (
    <Modal open={open} onClose={handleClose} width={420}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          {product.images?.[0]?.fileUrl && (
            <img
              src={product.images[0].fileUrl}
              alt=""
              className="size-10 rounded-lg object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-foreground truncate text-sm font-semibold">
              {product.title}
            </div>
            {product.pricing?.price != null && (
              <div className="mono text-primary text-xs">
                {fmtSAR(product.pricing.price)}
                <span className="text-muted-foreground ms-1">{t("common.currency")}</span>
              </div>
            )}
          </div>
          <button
            onClick={handleClose}
            className="focus-ring text-muted-foreground hover:bg-accent rounded-md p-1"
          >
            <Icons.Close size={18} />
          </button>
        </div>

        {options.length === 0 ? (
          <div className="text-muted-foreground py-8 text-center text-sm">
            {t("pos.variant.noOptions")}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {options.map((opt) => (
              <div key={opt._id}>
                <div className="text-foreground mb-2 text-xs font-medium">{opt.name}</div>
                <div className="flex flex-wrap gap-2">
                  {opt.values.map((val) => {
                    const isSelected = selected[opt._id] === val._id;
                    const isColor = opt.type === "color" || val.type === "color";
                    const isDisabled =
                      Object.keys(selected).length > 0 &&
                      !validValues[opt._id]?.has(val._id);
                    return (
                      <button
                        key={val._id}
                        onClick={() => {
                          if (isDisabled) return;
                          setSelected((prev) => ({
                            ...prev,
                            [opt._id]: prev[opt._id] === val._id ? "" : val._id,
                          }));
                        }}
                        className={cn(
                          "focus-ring rounded-lg border px-3 py-2 text-sm transition-all",
                          isSelected
                            ? "border-primary bg-primary/10 text-primary"
                            : isDisabled
                              ? "border-border bg-muted text-muted-foreground/50 cursor-not-allowed"
                              : "border-border bg-card text-foreground hover:bg-accent",
                          isColor && "flex items-center gap-2",
                        )}
                        disabled={isDisabled}
                      >
                        {isColor && val.value && (
                          <span
                            className="border-border inline-block size-4 rounded-full border"
                            style={{ backgroundColor: val.value }}
                          />
                        )}
                        {val.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {matchingVariant && (
          <div className="border-border bg-muted mt-4 rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-muted-foreground text-xs">{variantLabel}</div>
                <div className="mono text-primary text-sm font-semibold">
                  {fmtSAR(product.pricing?.price ?? 0)}
                  <span className="text-muted-foreground ms-1 text-xs">
                    {t("common.currency")}
                  </span>
                </div>
              </div>
              {matchingVariant.quantity != null && (
                <div
                  className={cn(
                    "text-xs",
                    stockExhausted ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {stockExhausted
                    ? t("pos.variant.outOfStock")
                    : t("pos.variant.remaining", { count: availableStock })}
                </div>
              )}
            </div>
            {cartQty > 0 && (
              <div className="text-muted-foreground mt-1 text-[11px]">
                {t("pos.variant.inCart", { count: cartQty })}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex gap-2">
          <Btn variant="default" size="md" onClick={handleClose}>
            {t("common.cancel")}
          </Btn>
          <Btn
            variant="primary"
            size="md"
            full
            disabled={!allSelected || !matchingVariant || stockExhausted}
            onClick={handleAdd}
          >
            {t("pos.variant.addToInvoice")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
