import type { ReactNode } from "react";
import { cn } from "@qumra/shared/lib/utils/cn";
import { Tabs, TabsList, TabsTrigger } from "@qumra/shared/components/ui/tabs";

export interface TabDef {
  id: string;
  label: string;
  count?: number;
}

interface PageShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  tabs?: TabDef[];
  activeTab?: string;
  onTab?: (id: string) => void;
  children: ReactNode;
  dense?: boolean;
}

export function PageShell({
  title,
  subtitle,
  actions,
  tabs,
  activeTab,
  onTab,
  children,
  dense,
}: PageShellProps) {
  return (
    <div className="bg-background flex min-w-0 flex-1 flex-col overflow-hidden">
      <header
        className={cn(
          "border-border bg-card/85 sticky top-0 z-10 border-b backdrop-blur",
          dense ? "px-5 py-3" : "px-7 py-4",
        )}
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-foreground m-0 text-lg font-semibold tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-muted-foreground mt-0.5 text-xs">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>

        {tabs && tabs.length > 0 && (
          <Tabs value={activeTab} onValueChange={onTab} className="mt-3">
            <TabsList>
              {tabs.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  {t.label}
                  {typeof t.count === "number" && (
                    <span
                      className={cn(
                        "ms-1 rounded-full px-1.5 py-px text-[10px] font-semibold",
                        activeTab === t.id
                          ? "bg-primary/15 text-primary"
                          : "bg-muted-foreground/15 text-muted-foreground",
                      )}
                    >
                      {t.count}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
      </header>

      <div className={cn("flex-1 overflow-y-auto", dense ? "p-5" : "p-7")}>
        {children}
      </div>
    </div>
  );
}

type StatTone = "default" | "teal" | "warm" | "good" | "danger";

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  trend?: number;
  icon?: ReactNode;
  tone?: StatTone;
}

const STAT_TONE: Record<StatTone, string> = {
  default: "bg-muted text-muted-foreground",
  teal: "bg-primary/10 text-primary",
  warm: "bg-warning/10 text-warning",
  good: "bg-success/10 text-success",
  danger: "bg-destructive/10 text-destructive",
};

export function StatCard({
  label,
  value,
  hint,
  trend,
  icon,
  tone = "default",
}: StatCardProps) {
  const up = typeof trend === "number" && trend > 0;
  return (
    <div className="border-border bg-card flex flex-col gap-2.5 rounded-2xl border p-4">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">{label}</span>
        {icon && (
          <div
            className={cn("grid size-8 place-items-center rounded-lg", STAT_TONE[tone])}
          >
            {icon}
          </div>
        )}
      </div>
      <div className="tabular text-foreground text-2xl leading-tight font-semibold">
        {value}
      </div>
      <div className="flex items-center gap-2 text-[11px]">
        {typeof trend === "number" && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
              up ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            <span className="text-[9px]">{up ? "▲" : "▼"}</span>
            {Math.abs(trend)}%
          </span>
        )}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </div>
  );
}

interface SectionCardProps {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  padded?: boolean;
}

export function SectionCard({
  title,
  action,
  children,
  padded = true,
}: SectionCardProps) {
  return (
    <div className="border-border bg-card overflow-hidden rounded-2xl border">
      {(title || action) && (
        <div className="border-border flex items-center gap-2.5 border-b px-4 py-3">
          <div className="text-foreground flex-1 text-sm font-semibold">{title}</div>
          {action}
        </div>
      )}
      <div className={cn(padded && "p-4")}>{children}</div>
    </div>
  );
}
