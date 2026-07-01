import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { cn } from "@qumra/shared/lib/utils/cn";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Chip } from "@qumra/shared/components/custom/Chip";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { ProductPatch } from "@qumra/shared/components/custom/ProductPatch";
import { DashboardHeader } from "@qumra/shared/components/layout/DashboardHeader";
import { fmtSAR } from "@qumra/shared/lib/utils/format";
import { useHasScope } from "@qumra/shared/lib/utils/pos-permission";
import { VariantsDrawer } from "@qumra/shared/pages/pos/_components/modals/VariantsDrawer";
import { db } from "@qumra/shared/lib/db/qumra.db";
import type {
  CartLine,
  Category,
  CategoryId,
  Product,
  TweakState,
  Variant,
} from "@qumra/shared/lib/types";

interface CategoryRailProps {
  cats: Category[];
  current: CategoryId;
  onChange: (id: CategoryId) => void;
  showShortcuts: boolean;
}

function CategoryRail({ cats, current, onChange, showShortcuts }: CategoryRailProps) {
  const { t } = useTranslation();
  return (
    <div
      role="tablist"
      aria-label={t("pos.products.categoryRailLabel")}
      className="border-border [&::-webkit-scrollbar-thumb]:bg-border flex [scrollbar-width:thin] items-center gap-2 overflow-x-auto border-b px-5 py-3 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent"
    >
      {cats.map((c) => (
        <Chip
          key={c.id}
          active={c.id === current}
          count={c.count}
          hint={showShortcuts ? c.hint : undefined}
          onClick={() => onChange(c.id)}
        >
          {c.label}
        </Chip>
      ))}
    </div>
  );
}

interface ProductTileProps {
  p: Product;
  onAdd: (p: Product) => void;
  onVariantSelect: (p: Product) => void;
  tileStyle: TweakState["tileStyle"];
  density: TweakState["density"];
}

function ProductTile({
  p,
  onAdd,
  onVariantSelect,
  tileStyle,
  density,
}: ProductTileProps) {
  const { t } = useTranslation();
  const stock = Math.max(0, p.quantity ?? 0);
  const title = p.title ?? t("pos.ticket.unnamed");
  const sku = p.identification?.sku ?? p.identification?.barcode ?? "—";
  const price = p.pricing?.price ?? 0;
  const images = p.images ?? [];
  const multi = images.length > 1;
  const [imgIndex, setImgIndex] = useState(0);
  const currentImg = images[imgIndex]?.fileUrl;
  const hasVariants = (p.variantsCount ?? 0) > 0;
  const allVariantsOos =
    hasVariants && (p.variants ?? []).length > 0
      ? (p.variants ?? []).every((v) => (v.quantity ?? 0) <= 0 && !v.allowBackorder)
      : false;
  const oos = hasVariants ? allVariantsOos : stock <= 0;
  const [pressed, setPressed] = useState(false);
  const compact = density === "compact";
  const maxDots = 5;
  const visibleDots = Math.min(images.length, maxDots);

  const handleImageClick = (e: React.MouseEvent) => {
    if (!multi) return;
    e.stopPropagation();
    e.preventDefault();
    setImgIndex((i) => (i + 1) % images.length);
  };

  return (
    <button
      onClick={() => {
        if (hasVariants && !allVariantsOos) {
          onVariantSelect(p);
        } else if (!oos) {
          setPressed(true);
          onAdd(p);
          setTimeout(() => setPressed(false), 200);
        }
      }}
      disabled={oos}
      title={allVariantsOos ? t("pos.products.allVariantsOutOfStock") : undefined}
      className={cn(
        "focus-ring border-border bg-card relative flex flex-col rounded-2xl border text-start transition-all",
        compact ? "gap-2 p-2.5" : "gap-2.5 p-3",
        oos ? "cursor-not-allowed opacity-55" : "cursor-pointer shadow-sm",
        pressed && "scale-[0.97] shadow-[0_0_0_3px_hsl(var(--primary)/0.2)]",
      )}
    >
      {oos && (
        <span className="bg-muted text-muted-foreground absolute end-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-semibold">
          {t("pos.products.outOfStock")}
        </span>
      )}
      {hasVariants && !oos && (
        <span className="bg-primary/10 text-primary absolute start-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-semibold">
          {t("pos.variant.variantsCount", { count: p.variantsCount ?? 0 })}
        </span>
      )}

      <div
        className={cn(
          "bg-muted relative flex items-center justify-center overflow-hidden rounded-lg",
          compact ? "h-[84px]" : "h-[110px]",
        )}
      >
        {tileStyle === "image" ? (
          currentImg ? (
            <div className="relative size-full" onClick={handleImageClick}>
              <img
                src={currentImg}
                alt=""
                loading="lazy"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
                className="absolute inset-0 block size-full object-cover"
              />
              {multi && (
                <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-[3px]">
                  {Array.from({ length: visibleDots }, (_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "rounded-full transition-all",
                        i === imgIndex
                          ? "h-1.5 w-[5px] bg-white"
                          : "h-1 w-[4px] bg-white/60",
                      )}
                    />
                  ))}
                  {images.length > maxDots && (
                    <span className="text-[8px] leading-none text-white/80">
                      +{images.length - maxDots}
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mono rounded-full bg-black/20 px-2 py-0.5 text-[11px] tracking-widest text-white/60">
              {sku}
            </div>
          )
        ) : (
          <ProductPatch name={title} img={currentImg} size="md" />
        )}
      </div>

      <div className="flex min-h-[50px] flex-col gap-1">
        <span
          className={cn(
            "text-foreground line-clamp-2 leading-tight font-medium",
            compact ? "text-xs" : "text-[13px]",
          )}
        >
          {title}
        </span>
        <span className="mono text-muted-foreground text-[10px]">{sku}</span>
      </div>

      <div className="border-border flex items-baseline justify-between border-t border-dashed pt-1.5">
        <span className="tabular text-primary text-base font-semibold">
          {fmtSAR(price)}
          <span className="text-muted-foreground ms-1 text-[10px] font-medium">
            {t("common.currency")}
          </span>
        </span>
        <span
          className={cn(
            "text-[10px]",
            oos ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {oos
            ? "—"
            : hasVariants
              ? t("pos.products.availableWithVariants")
              : t("pos.products.inStock", { count: stock })}
        </span>
      </div>
    </button>
  );
}

interface ProductsAreaProps {
  search: string;
  setSearch: (v: string) => void;
  currentCat: CategoryId;
  setCurrentCat: (id: CategoryId) => void;
  cats: Category[];
  products: Product[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  onAdd: (p: Product) => void;
  onVariantSelect: (p: Product) => void;
  variantProduct: Product | null;
  onVariantClose: () => void;
  onVariantAdd: (product: Product, variant: Variant, variantLabel: string) => void;
  cartLines: CartLine[];
  tileStyle: TweakState["tileStyle"];
  density: TweakState["density"];
  showShortcuts: boolean;
}

export function ProductsArea({
  search,
  setSearch,
  currentCat,
  setCurrentCat,
  cats,
  products,
  loading,
  error,
  onReload,
  onAdd,
  onVariantSelect,
  variantProduct,
  onVariantClose,
  onVariantAdd,
  cartLines,
  tileStyle,
  density,
  showShortcuts,
}: ProductsAreaProps) {
  const { t } = useTranslation();
  const canReadCollections = useHasScope("collections.read");
  const scanBuffer = useRef<string[]>([]);
  const scanLastTime = useRef(0);
  const scanTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handleBarcode = useCallback(
    async (code: string) => {
      const all = await db.products.toArray();
      const p = all.find(
        (x) => x.identification?.barcode === code || x.identification?.sku === code,
      );
      if (!p) {
        toast.error(t("pos.products.notFound"), {
          description: t("pos.products.barcodeScan", { code }),
        });
        return;
      }
      setSearch("");
      if ((p.variantsCount ?? 0) > 0 && (p.variants ?? []).length > 0) {
        onVariantSelect(p as unknown as Product);
      } else {
        onAdd(p as unknown as Product);
        toast.success(t("pos.products.added"), {
          description: p.title ?? t("pos.ticket.unnamed"),
        });
      }
    },
    [onAdd, onVariantSelect, setSearch, t],
  );

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const now = Date.now();
      const elapsed = now - scanLastTime.current;
      scanLastTime.current = now;

      if (e.key === "Enter" && scanBuffer.current.length > 0) {
        e.preventDefault();
        const code = scanBuffer.current.join("");
        scanBuffer.current = [];
        if (scanTimeout.current) clearTimeout(scanTimeout.current);
        void handleBarcode(code);
        return;
      }

      if (e.key === "Enter") return;

      if (elapsed < 50 && e.key.length === 1) {
        if (scanBuffer.current.length === 0) {
          scanBuffer.current = [];
        }
        e.preventDefault();
        scanBuffer.current.push(e.key);
        if (scanTimeout.current) clearTimeout(scanTimeout.current);
        scanTimeout.current = setTimeout(() => {
          scanBuffer.current = [];
        }, 200);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [handleBarcode]);

  return (
    <div className="bg-background flex min-w-0 flex-1 flex-col">
      <DashboardHeader
        search={search}
        setSearch={setSearch}
        onScan={(code) => handleBarcode(code)}
      />
      {canReadCollections && (
        <CategoryRail
          cats={cats}
          current={currentCat}
          onChange={setCurrentCat}
          showShortcuts={showShortcuts}
        />
      )}

      <div className="relative flex-1 overflow-hidden">
        <div className="size-full overflow-y-auto px-5 pt-4 pb-6">
          {loading && products.length === 0 ? (
            <div className="text-muted-foreground py-16 text-center">
              <div className="loader mx-auto mb-3" />
              <div className="text-[13px]">{t("pos.products.loading")}</div>
            </div>
          ) : error ? (
            <div className="py-10 text-center">
              <div className="text-destructive mb-1.5 text-[13px]">
                {t("pos.products.loadError")}
              </div>
              <div className="text-muted-foreground mb-4 text-[11px]">{error}</div>
              {onReload && (
                <Btn
                  variant="default"
                  size="sm"
                  icon={<Icons.Refresh size={14} />}
                  onClick={onReload}
                >
                  {t("common.retry")}
                </Btn>
              )}
            </div>
          ) : products.length === 0 ? (
            <div className="text-muted-foreground py-16 text-center text-sm">
              {search || currentCat !== "all"
                ? t("pos.products.noMatching")
                : t("pos.products.empty")}
            </div>
          ) : (
            <div
              className={
                density === "compact"
                  ? "grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]"
                  : "grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(178px,1fr))] sm:gap-3.5"
              }
            >
              {products.map((p) => (
                <ProductTile
                  key={p._id}
                  p={p}
                  onAdd={onAdd}
                  onVariantSelect={onVariantSelect}
                  tileStyle={tileStyle}
                  density={density}
                />
              ))}
            </div>
          )}
        </div>

        {/* Backdrop */}
        {variantProduct && (
          <div
            className="absolute inset-0 z-20 cursor-pointer bg-black/20 transition-opacity duration-300"
            onClick={onVariantClose}
          />
        )}

        {/* Bottom-sliding variants drawer */}
        <div
          className="absolute inset-x-0 bottom-0 z-30 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{
            transform: variantProduct ? "translateY(0)" : "translateY(100%)",
            height: variantProduct ? "85%" : "0",
          }}
        >
          {variantProduct && (
            <div className="bg-background border-border size-full rounded-t-2xl border shadow-xl">
              <VariantsDrawer
                product={variantProduct}
                onClose={onVariantClose}
                onAdd={onVariantAdd}
                cartLines={cartLines}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
