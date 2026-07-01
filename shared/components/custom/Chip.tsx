import type { ReactNode } from "react";
import { cn } from "@qumra/shared/lib/utils/cn";

interface ChipProps {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  count?: number;
  hint?: string;
}

/** Category/filter chip. */
export function Chip({ active, children, onClick, count, hint }: ChipProps) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap",
        "transition-colors duration-150",
        "focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary/30 hover:bg-accent",
      )}
    >
      <span>{children}</span>
      {typeof count === "number" && (
        <span
          className={cn(
            "tabular inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
            active
              ? "bg-primary-foreground/20 text-primary-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      )}
      {hint && (
        <kbd
          className={cn(
            "mono text-[10px] font-normal tracking-wider",
            active ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {hint}
        </kbd>
      )}
    </button>
  );
}
