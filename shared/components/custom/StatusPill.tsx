import type { ReactNode } from "react";
import { cn } from "@qumra/shared/lib/utils/cn";

type Tone = "good" | "warn" | "danger" | "ink";

interface StatusPillProps {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<Tone, string> = {
  good: "bg-success/10 text-success",
  warn: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  ink: "bg-muted text-foreground",
};

export function StatusPill({
  tone = "good",
  icon,
  children,
  className,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        toneClasses[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
