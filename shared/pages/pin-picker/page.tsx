import { useState, useCallback, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Keypad } from "@qumra/shared/components/custom/Keypad";
import { useAuth, type PosOperator } from "@qumra/shared/lib/stores/auth";
import { useLocations } from "@qumra/shared/hooks/useLocations";
import { posUnlock } from "@qumra/shared/lib/apis/pos.api";
import { cn } from "@qumra/shared/lib/utils/cn";

export default function PinPickerPage() {
  const { t } = useTranslation();
  const locationId = useAuth((s) => s.locationId);
  const app = useAuth((s) => s.app);
  const user = useAuth((s) => s.user);
  const setPosSession = useAuth((s) => s.setPosSession);
  const signOut = useAuth((s) => s.signOut);
  const { data: locations } = useLocations();

  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const selectedLocation = locations?.find((l) => l._id === locationId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (isDesktop) inputRef.current?.focus();
  }, [isDesktop]);

  const handleUnlock = useCallback(async () => {
    if (pin.length !== 6 || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await posUnlock(pin);
      if (res.success && res.data) {
        const operator: PosOperator = {
          ...res.data.operator,
          scopes: res.data.scopes,
        };
        setPosSession(res.data.token, operator);
      } else {
        setError(res.message ?? "PIN incorrect");
      }
    } catch {
      setError("PIN incorrect");
    } finally {
      setLoading(false);
      setPin("");
    }
  }, [pin, loading, setPosSession]);

  return (
    <div
      dir="rtl"
      className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center overflow-y-auto bg-gradient-to-br p-6"
    >
      <div className="anim-fade bg-card flex w-full max-w-[400px] flex-col rounded-[22px] shadow-2xl">
        <div className="shrink-0 px-7 pt-8 pb-4">
          <div className="mb-5 text-center">
            <div className="bg-primary/10 text-primary mb-3 inline-flex size-14 items-center justify-center rounded-2xl">
              <Icons.Lock size={26} />
            </div>
            <h1 className="text-foreground m-0 mb-1.5 text-xl font-bold">
              {t("pinPicker.title")}
            </h1>
            <p className="text-muted-foreground m-0 text-xs leading-relaxed">
              {selectedLocation
                ? t("pinPicker.subtitleWithLocation", {
                    location: selectedLocation.name,
                  })
                : t("pinPicker.subtitle")}
            </p>
          </div>

          {error && (
            <div className="bg-destructive/10 text-destructive mb-4 rounded-lg px-4 py-2.5 text-center text-[13px] font-medium">
              {error}
            </div>
          )}

          <div className="relative">
            <div
              className={cn(
                "tabular border-border bg-muted/40 text-foreground flex min-h-[52px] items-center justify-center gap-3 rounded-lg border px-3.5 py-2.5 text-2xl font-semibold",
                isDesktop && "pointer-events-none",
              )}
              dir="ltr"
            >
              {Array.from({ length: 6 }).map((_, i) => {
                const filled = i < pin.length;
                return (
                  <span
                    key={i}
                    className={cn(
                      "inline-block rounded-full transition-all",
                      filled ? "bg-primary size-3.5" : "bg-muted-foreground/30 size-3",
                    )}
                  />
                );
              })}
            </div>
            {isDesktop && (
              <input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={pin}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 6);
                  setPin(digits);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && pin.length === 6) handleUnlock();
                }}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  const digits = text.replace(/[^\d]/g, "").slice(0, 6);
                  if (digits) setPin(digits);
                  e.preventDefault();
                }}
                className="absolute inset-0 w-full rounded-lg caret-transparent opacity-0"
                aria-label={t("pinPicker.title")}
              />
            )}
          </div>
        </div>

        <div className="px-6 pb-4">
          <Keypad
            value={pin}
            onChange={(v) => setPin(v.replace(/[^\d]/g, ""))}
            maxLen={6}
          />

          <div className="mt-4 text-center">
            <button
              onClick={handleUnlock}
              disabled={pin.length !== 6 || loading}
              className={cn(
                "focus-ring inline-flex h-11 w-full max-w-[260px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all",
                pin.length === 6 && !loading
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.97]"
                  : "bg-muted text-muted-foreground cursor-not-allowed",
              )}
            >
              {loading ? (
                <span className="loader size-4" />
              ) : (
                <>
                  {t("pinPicker.enter")}
                  <Icons.ArrowRight size={18} className="rtl:rotate-180" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="border-border text-muted-foreground flex shrink-0 items-center justify-between border-t px-7 py-3.5 text-[11px]">
          <span>
            {user?.name ?? "الكاشير"} · {app}
          </span>
          <button
            onClick={() => {
              if (confirm(t("pinPicker.confirmSignOut"))) signOut();
            }}
            className="focus-ring hover:bg-accent hover:text-foreground rounded-md p-1 text-[11px]"
          >
            {t("pinPicker.signOut")}
          </button>
        </div>
      </div>
    </div>
  );
}
