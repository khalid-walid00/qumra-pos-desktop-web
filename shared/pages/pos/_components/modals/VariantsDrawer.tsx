import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { CartLine, Product, Variant } from "@qumra/shared/lib/types";

interface VariantsDrawerProps {
  product: Product | null;
  onClose: () => void;
  onAdd: (product: Product, variant: Variant, variantLabel: string) => void;
  cartLines: CartLine[];
}

export function VariantsDrawer({
  product,
  onClose,
  onAdd,
  cartLines,
}: VariantsDrawerProps) {
  const { t } = useTranslation();
  const [pressedId, setPressedId] = useState<string | null>(null);
  const freshProduct = useLiveQuery(
    () => db.products.get(product?._id ?? ""),
    [product?._id],
  );
  const resolvedProduct = (freshProduct as Product | undefined) ?? product;
  const variants = useMemo(() => resolvedProduct?.variants ?? [], [resolvedProduct]);
  const options = useMemo(() => resolvedProduct?.options ?? [], [resolvedProduct]);

  const getVariantImage = (variant: Variant): string | undefined => {
    if (variant.images?.[0]?.fileUrl) return variant.images[0].fileUrl;
    if (product) {
      for (const vo of variant.options) {
        const opt = options.find((o) => o._id === vo.option._id);
        if (!opt) continue;
        const val = opt.values.find((v) => v._id === vo._id);
        if (val?.image?.fileUrl) return val.image.fileUrl;
      }
    }
    return product?.images?.[0]?.fileUrl;
  };

  const getLabel = (variant: Variant) => variant.options.map((o) => o.label).join(" / ");

  const getCartQty = (variant: Variant) => {
    if (!product) return 0;
    return cartLines.find((l) => l.id === `${product._id}_${variant._id}`)?.qty ?? 0;
  };

  const getPrice = (variant: Variant) =>
    variant.pricing?.price ?? product?.pricing?.price ?? 0;

  const getSku = (variant: Variant) =>
    variant.identification?.sku ??
    product?.identification?.sku ??
    product?.identification?.barcode ??
    "—";

  if (!product) return null;

  return (
    <div className="flex h-full flex-col">
      {/* Swipe indicator */}
      <div className="flex justify-center pt-2">
        <div className="bg-muted-foreground/30 h-1.5 w-10 rounded-full" />
      </div>
      <div className="flex items-center justify-between px-5 pt-3 pb-4">
        <div className="flex items-center gap-2.5">
          {product.images?.[0]?.fileUrl && (
            <img
              src={product.images[0].fileUrl}
              alt=""
              className="size-9 rounded-lg object-cover"
            />
          )}
          <div>
            <div className="text-foreground text-sm font-semibold">{product.title}</div>
            <div className="text-muted-foreground text-xs">
              {t("pos.variant.variantsCount", { count: variants.length })}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="focus-ring text-muted-foreground hover:bg-accent rounded-md p-1.5"
        >
          <Icons.Close size={20} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        {variants.length === 0 ? (
          <div className="text-muted-foreground py-12 text-center text-sm">
            {t("pos.variant.noVariants")}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
            {variants.map((variant) => {
              const img = getVariantImage(variant);
              const label = getLabel(variant);
              const qty = getCartQty(variant);
              const price = getPrice(variant);
              const sku = getSku(variant);
              const remaining = variant.allowBackorder
                ? 999999
                : Math.max(0, (variant.quantity ?? 0) - qty);
              const exhausted = !variant.allowBackorder && remaining <= 0;
              const pressed = pressedId === variant._id;

              return (
                <button
                  key={variant._id}
                  onClick={() => {
                    if (!exhausted) {
                      setPressedId(variant._id);
                      onAdd(product, variant, label);
                      setTimeout(() => setPressedId(null), 200);
                    }
                  }}
                  disabled={exhausted}
                  className={cn(
                    "focus-ring border-border bg-card relative flex flex-col rounded-2xl border text-start transition-all",
                    exhausted
                      ? "cursor-not-allowed opacity-55"
                      : "cursor-pointer shadow-sm",
                    "gap-1.5 p-2",
                    pressed && "scale-[0.97] shadow-[0_0_0_3px_hsl(var(--primary)/0.2)]",
                  )}
                >
                  <div className="bg-muted relative flex h-[64px] items-center justify-center overflow-hidden rounded-lg">
                    {img ? (
                      <img
                        src={img}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                        className={cn(
                          "absolute inset-0 block size-full object-cover",
                          exhausted && "opacity-30",
                        )}
                      />
                    ) : (
                      <div className="mono rounded-full bg-black/20 px-2 py-0.5 text-[11px] tracking-widest text-white/60">
                        {sku}
                      </div>
                    )}
                    {exhausted && (
                      <span className="text-muted-foreground absolute inset-0 flex items-center justify-center text-[11px] font-semibold">
                        {t("pos.variant.exhausted")}
                      </span>
                    )}
                  </div>

                  <div className="flex min-h-[36px] flex-col gap-0.5">
                    <span className="text-foreground line-clamp-1 text-[11px] leading-tight font-medium">
                      {label}
                    </span>
                    <span className="mono text-muted-foreground text-[10px]">{sku}</span>
                  </div>

                  <div className="border-border flex items-baseline justify-between border-t border-dashed pt-1">
                    <span className="tabular text-primary text-base font-semibold">
                      {fmtSAR(price)}
                      <span className="text-muted-foreground ms-1 text-[10px] font-medium">
                        {t("common.currency")}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "text-[10px]",
                        exhausted
                          ? "text-destructive"
                          : qty > 0
                            ? "text-primary font-medium"
                            : "text-muted-foreground",
                      )}
                    >
                      {exhausted ? "—" : t("pos.variant.remaining", { count: remaining })}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
