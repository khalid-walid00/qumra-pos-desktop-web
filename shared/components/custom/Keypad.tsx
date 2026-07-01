import { cn } from "@qumra/shared/lib/utils/cn";

interface KeypadProps {
  value: string;
  onChange: (v: string) => void;
  maxLen?: number;
}

// Row order reversed for RTL reading: 3-2-1, 6-5-4, 9-8-7.
const KEYS = ["3", "2", "1", "6", "5", "4", "9", "8", "7", "⌫", "0", "."] as const;

export function Keypad({ value, onChange, maxLen = 8 }: KeypadProps) {
  const press = (k: string) => {
    if (k === "⌫") return onChange(value.slice(0, -1));
    if (k === "." && value.includes(".")) return;
    if (value.length >= maxLen) return;
    if (value === "0" && k !== ".") return onChange(k);
    onChange(value + k);
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k) => (
        <button
          key={k}
          onClick={() => press(k)}
          className={cn(
            "focus-ring tabular mono shrink-0 rounded-xl border py-4 text-2xl font-medium transition-colors",
            k === "⌫"
              ? "bg-muted text-muted-foreground border-border hover:bg-muted/80"
              : "bg-card text-foreground border-border hover:bg-accent",
          )}
        >
          {k}
        </button>
      ))}
    </div>
  );
}
