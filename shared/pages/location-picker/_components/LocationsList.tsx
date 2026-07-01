import { useState } from "react";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { useLocations } from "@qumra/shared/hooks/useLocations";
import { cn } from "@qumra/shared/lib/utils/cn";
import type { Location } from "@qumra/shared/lib/types";

interface LocationsListProps {
  selectedId: string | null;
  onSelect: (loc: Location) => void;
}

export function LocationsList({ selectedId, onSelect }: LocationsListProps) {
  const [search, setSearch] = useState("");
  const { data, isPending, error, refetch } = useLocations();

  if (isPending && !data) {
    return (
      <div className="text-muted-foreground px-5 py-10 text-center">
        <div className="loader mx-auto mb-3" />
        <div className="text-[13px]">جارٍ تحميل المواقع…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 py-8 text-center">
        <div className="text-destructive mb-3 text-[13px]">تعذّر تحميل المواقع</div>
        <div className="text-muted-foreground mb-4 text-[11px]">{error.message}</div>
        <Btn
          variant="default"
          size="sm"
          icon={<Icons.Refresh size={14} />}
          onClick={() => void refetch()}
        >
          إعادة المحاولة
        </Btn>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="text-muted-foreground px-5 py-8 text-center text-[13px]">
        لا توجد مواقع متاحة لهذا الحساب.
      </div>
    );
  }

  const filtered = data.filter(
    (l) =>
      !search ||
      l.name?.toLowerCase().includes(search.toLowerCase()) ||
      l.address1?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex flex-col">
      <div className="shrink-0 px-4 pt-1 pb-2">
        <div className="border-border focus-within:border-primary flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors">
          <Icons.Search size={16} className="text-muted-foreground shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن موقع…"
            className="placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="text-muted-foreground hover:text-foreground"
            >
              <Icons.Close size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="flex flex-col gap-1.5">
          {filtered.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center text-[13px]">
              لا توجد مواقع تطابق البحث
            </div>
          ) : (
            filtered.map((loc) => {
              const active = loc._id === selectedId;
              const subtitle = [loc.address1, loc.city?.name].filter(Boolean).join(" · ");
              return (
                <button
                  key={loc._id}
                  onClick={() => onSelect(loc)}
                  className={cn(
                    "focus-ring flex items-center gap-3 rounded-xl border p-3 text-start transition-colors",
                    active
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card hover:bg-accent",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-lg",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icons.MapPin size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-[13px] font-semibold">
                      {loc.name}
                      {loc.isPrimary && (
                        <span className="border-primary/30 bg-primary/10 text-primary ms-1.5 rounded-full border px-1.5 py-px text-[10px] font-semibold">
                          أساسي
                        </span>
                      )}
                    </span>
                    {subtitle && (
                      <span className="text-muted-foreground mt-0.5 block truncate text-[11px]">
                        {subtitle}
                      </span>
                    )}
                  </span>
                  {active && (
                    <span className="text-primary">
                      <Icons.Check size={18} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
