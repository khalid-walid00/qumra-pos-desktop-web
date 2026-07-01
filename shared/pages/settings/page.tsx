import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Info } from "lucide-react";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { PageShell, SectionCard } from "@qumra/shared/components/layout/PageShell";
import { toast } from "sonner";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { cn } from "@qumra/shared/lib/utils/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@qumra/shared/components/ui/tooltip";
import { useHardware } from "@qumra/shared/lib/stores/hardware";
import { useSettings } from "@qumra/shared/lib/stores/settings";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useHardwareUSB } from "@qumra/shared/hooks/useHardwareUSB";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { useSync } from "@qumra/shared/hooks/useSync";
import { clearCacheAndRefresh } from "@qumra/shared/lib/db/clear-cache";
import { SHORTCUT_GROUPS } from "@qumra/shared/lib/constants/shortcuts.constant";

type SectionId = "devices" | "receipt" | "display" | "shortcuts" | "about";

interface SectionDef {
  id: SectionId;
  labelKey: string;
  icon: ReactNode;
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = (searchParams.get("tab") as SectionId) || "devices";
  const setSection = (id: SectionId) => setSearchParams({ tab: id }, { replace: true });

  const SECTIONS: SectionDef[] = [
    {
      id: "devices",
      labelKey: "settings.nav.devices",
      icon: <Icons.Printer size={16} />,
    },
    {
      id: "receipt",
      labelKey: "settings.nav.receipt",
      icon: <Icons.Receipt size={16} />,
    },
    { id: "display", labelKey: "settings.nav.display", icon: <Icons.Grid size={16} /> },
    {
      id: "shortcuts",
      labelKey: "settings.nav.shortcuts",
      icon: <Icons.Keyboard size={16} />,
    },
    { id: "about", labelKey: "settings.nav.about", icon: <Icons.Settings size={16} /> },
  ];

  return (
    <PageShell title={t("settings.title")} subtitle={t("settings.subtitle")}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="border-border bg-card flex h-fit flex-col gap-0.5 rounded-2xl border p-2">
          {SECTIONS.map((s) => {
            const active = s.id === section;
            return (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                className={cn(
                  "focus-ring flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-start text-[13px] transition-colors",
                  active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground/80 hover:bg-accent font-medium",
                )}
              >
                <span
                  className={cn(
                    "flex",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {s.icon}
                </span>
                {t(s.labelKey)}
              </button>
            );
          })}

          <div className="border-border my-2 border-t" />

          <a
            href="https://app.qumra.cloud/settings"
            target="_blank"
            rel="noopener"
            className="text-muted-foreground hover:bg-accent flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium"
          >
            <Icons.External size={16} />
            {t("settings.manageStore")}
          </a>
        </nav>

        <div className="flex flex-col gap-4">
          {section === "devices" && <DevicesSection />}
          {section === "receipt" && <ReceiptSection />}
          {section === "display" && <DisplaySection />}
          {section === "shortcuts" && <ShortcutsSection />}
          {section === "about" && <AboutSection />}
        </div>
      </div>
    </PageShell>
  );
}

interface SwitchProps {
  value: boolean;
  onChange: (v: boolean) => void;
}

function Switch({ value, onChange }: SwitchProps) {
  return (
    <button
      onClick={() => onChange(!value)}
      role="switch"
      aria-checked={value}
      className={cn(
        "focus-ring relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors",
        value ? "bg-primary" : "bg-muted-foreground/30",
      )}
    >
      <span
        className={cn(
          "bg-card absolute top-0.5 size-[18px] rounded-full shadow transition-all",
          value ? "start-0.5" : "end-0.5",
        )}
      />
    </button>
  );
}

interface RowProps {
  icon: ReactNode;
  title: string;
  desc?: string;
  right?: ReactNode;
}

function Row({ icon, title, desc, right }: RowProps) {
  return (
    <div className="border-border flex items-center gap-3 border-b px-4 py-3.5 last:border-b-0">
      <div className="bg-muted text-muted-foreground grid size-[38px] shrink-0 place-items-center rounded-lg">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-foreground text-sm font-medium">{title}</div>
        {desc && <div className="text-muted-foreground mt-0.5 text-xs">{desc}</div>}
      </div>
      {right}
    </div>
  );
}

function DevicesSection() {
  const { t } = useTranslation();
  const {
    drawerState,
    webusbSupported,
    scaleConnection,
    scaleWeight,
    scaleStable,
    scalePort,
    cardReaderConnection,
  } = useHardware();
  const { barcodeEnabled, setBarcodeEnabled } = useSettings();
  const {
    connect,
    disconnect,
    openDrawer,
    printTest,
    connected,
    connectScale,
    disconnectScale,
    connectCardReader,
    disconnectCardReader,
  } = useHardwareUSB();
  const [busy, setBusy] = useState<"print" | "drawer" | null>(null);
  const [scaleBusy, setScaleBusy] = useState(false);

  const supported = webusbSupported;

  const printerDesc = connected
    ? `WebUSB · ${t("settings.devices.connected")}`
    : `WebUSB · ${t("settings.devices.disconnected")}`;

  return (
    <>
      <SectionCard title={t("settings.devices.connectedDevices")} padded={false}>
        <Row
          icon={<Icons.Printer size={18} />}
          title={t("settings.devices.receiptPrinter")}
          desc={printerDesc}
          right={
            !supported ? (
              <span className="text-muted-foreground text-[11px]">
                {t("settings.devices.webusbNotAvailable")}
              </span>
            ) : connected ? (
              <Btn size="sm" variant="danger" onClick={disconnect}>
                {t("common.disconnect")}
              </Btn>
            ) : (
              <Btn size="sm" variant="primary" onClick={connect}>
                {t("common.connect")}
              </Btn>
            )
          }
        />
        <Row
          icon={<Icons.Card size={18} />}
          title={t("settings.devices.cardReader")}
          desc={
            cardReaderConnection === "connected"
              ? `${t("settings.devices.connected")} · ${t("settings.devices.simulated")}`
              : `${t("settings.devices.disconnected")} · ${t("settings.devices.simulated")}`
          }
          right={
            <Switch
              value={cardReaderConnection === "connected"}
              onChange={(v) => {
                if (v) connectCardReader();
                else disconnectCardReader();
              }}
            />
          }
        />
        <Row
          icon={<Icons.Drawer size={18} />}
          title={t("settings.devices.cashDrawer")}
          desc={
            drawerState === "open"
              ? t("settings.devices.drawerOpen")
              : connected
                ? t("settings.devices.drawerConnected")
                : t("settings.devices.drawerNeedsPrinter")
          }
          right={
            <Btn
              size="sm"
              variant="default"
              disabled={!connected}
              onClick={() => {
                if (drawerState === "open")
                  useHardware.getState().setDrawerState("closed");
                else openDrawer().catch(() => {});
              }}
            >
              {drawerState === "open" ? t("common.close") : t("common.open")}
            </Btn>
          }
        />
        <Row
          icon={<Icons.Barcode size={18} />}
          title={t("settings.devices.barcodeScanner")}
          desc={
            barcodeEnabled
              ? `${t("settings.devices.enabled")} · HID`
              : t("settings.devices.disabled")
          }
          right={<Switch value={barcodeEnabled} onChange={setBarcodeEnabled} />}
        />
        <Row
          icon={<Icons.Wifi size={18} />}
          title={t("settings.devices.digitalScale")}
          desc={
            scaleConnection === "connected"
              ? `${scalePort} · ${scaleStable ? t("settings.devices.stable") : t("settings.devices.unstable")} · ${scaleWeight.toFixed(3)} kg`
              : t("settings.devices.disconnected")
          }
          right={
            scaleConnection === "connected" ? (
              <Btn size="sm" variant="danger" onClick={disconnectScale}>
                {t("common.disconnect")}
              </Btn>
            ) : (
              <Btn
                size="sm"
                variant="primary"
                disabled={scaleBusy}
                onClick={async () => {
                  setScaleBusy(true);
                  try {
                    await connectScale();
                  } catch {
                    toast.error(t("settings.devices.webusbScaleNotAvailable"));
                  }
                  setScaleBusy(false);
                }}
              >
                {scaleBusy ? t("common.loading") : t("common.connect")}
              </Btn>
            )
          }
        />
      </SectionCard>

      <SectionCard title={t("settings.devices.testHardware")}>
        <div className="flex flex-wrap gap-2.5">
          <Btn
            variant="default"
            icon={<Icons.Printer size={14} />}
            disabled={!connected || busy === "print"}
            onClick={async () => {
              setBusy("print");
              try {
                await printTest();
              } catch {
                setBusy(null);
              }
              setBusy(null);
            }}
          >
            {busy === "print" ? t("common.loading") : t("settings.devices.testPrint")}
          </Btn>
          <Btn
            variant="default"
            icon={<Icons.Drawer size={14} />}
            disabled={!connected || busy === "drawer"}
            onClick={async () => {
              setBusy("drawer");
              try {
                await openDrawer();
              } catch {
                /* ignore */
              }
              setBusy(null);
            }}
          >
            {busy === "drawer"
              ? t("common.loading")
              : t("settings.devices.openDrawerBtn")}
          </Btn>
          <Btn variant="default" icon={<Icons.Card size={14} />} disabled>
            {t("settings.devices.inDevelopment")}
          </Btn>
        </div>
        {!supported && (
          <div className="text-muted-foreground mt-3 text-[12px] leading-relaxed">
            {t("settings.devices.webusbNotSupported")}
          </div>
        )}
      </SectionCard>
    </>
  );
}

interface FieldProps {
  label: ReactNode;
  hint?: string;
  children: ReactNode;
  full?: boolean;
}

function Field({ label, hint, children, full }: FieldProps) {
  return (
    <label className={cn("flex flex-col gap-1.5", full && "col-span-2")}>
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      {children}
      {hint && <span className="text-muted-foreground/70 text-[11px]">{hint}</span>}
    </label>
  );
}

const inputClass =
  "rounded-lg border border-border bg-card px-3 py-2.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring";

function ReceiptSection() {
  const { t } = useTranslation();
  const {
    receiptSize,
    receiptCopies,
    printLogo,
    printAuto,
    showStoreAddress,
    showTaxNumber,
    setReceiptSize,
    setReceiptCopies,
    setPrintLogo,
    setPrintAuto,
    setShowStoreAddress,
    setShowTaxNumber,
  } = useSettings();

  return (
    <SectionCard title={t("settings.receipt.title")}>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label={t("settings.receipt.paperSize")}>
          <select
            className={inputClass}
            value={receiptSize}
            onChange={(e) => setReceiptSize(e.target.value as "58mm" | "80mm")}
          >
            <option value="58mm">58 {t("common.mm")}</option>
            <option value="80mm">80 {t("common.mm")}</option>
          </select>
        </Field>
        <Field label={t("settings.receipt.copies")}>
          <input
            className={cn("tabular", inputClass)}
            type="number"
            min="1"
            max="5"
            value={receiptCopies}
            onChange={(e) =>
              setReceiptCopies(Math.max(1, Math.min(5, parseInt(e.target.value) || 1)))
            }
            dir="ltr"
          />
        </Field>
      </div>
      <div className="mt-3.5 flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <Switch value={printLogo} onChange={setPrintLogo} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.receipt.printLogo")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Switch value={printAuto} onChange={setPrintAuto} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.receipt.printAuto")}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <Switch value={showStoreAddress} onChange={setShowStoreAddress} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.receipt.showStoreAddress")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Switch value={showTaxNumber} onChange={setShowTaxNumber} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.receipt.showTaxNumber")}
          </span>
        </div>
      </div>
    </SectionCard>
  );
}

function DisplaySection() {
  const { t } = useTranslation();
  const isOnline = useNetworkStatus();
  const {
    lang,
    theme,
    showShortcuts,
    soundAdd,
    soundPay,
    singleCashierMode,
    setLang,
    setTheme,
    setShowShortcuts,
    setSoundAdd,
    setSoundPay,
    setSingleCashierMode,
  } = useSettings();

  return (
    <SectionCard title={t("settings.display.title")}>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field
          label={
            <span className="inline-flex items-center gap-1.5">
              {t("settings.display.language")}
              {!isOnline && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="text-muted-foreground hover:text-foreground cursor-help">
                      <Info size={14} />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {t("settings.display.languageOffline")}
                  </TooltipContent>
                </Tooltip>
              )}
            </span>
          }
        >
          <select
            className={inputClass}
            value={lang}
            disabled={!isOnline}
            onChange={(e) => setLang(e.target.value as "ar" | "en")}
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </Field>
        <Field label={t("settings.display.theme")}>
          <select
            className={inputClass}
            value={theme}
            onChange={(e) => setTheme(e.target.value as "light" | "dark" | "auto")}
          >
            <option value="light">{t("settings.display.light")}</option>
            <option value="auto">{t("settings.display.auto")}</option>
            <option value="dark">{t("settings.display.dark")}</option>
          </select>
        </Field>
      </div>
      <div className="mt-3.5 flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <Switch value={showShortcuts} onChange={setShowShortcuts} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.display.showShortcuts")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Switch value={soundAdd} onChange={setSoundAdd} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.display.soundAdd")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Switch value={soundPay} onChange={setSoundPay} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.display.soundPay")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Switch value={singleCashierMode} onChange={setSingleCashierMode} />
          <span className="text-foreground/80 text-[13px]">
            {t("settings.display.singleCashierMode")}
          </span>
        </div>
      </div>
    </SectionCard>
  );
}

function ShortcutsSection() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      {SHORTCUT_GROUPS.map((group) => (
        <SectionCard key={group.titleKey} title={t(group.titleKey)} padded={false}>
          {group.shortcuts.map((s) => (
            <div
              key={s.keys}
              className="border-border flex items-center gap-4 border-b px-5 py-3 last:border-b-0"
            >
              <span className="mono border-border bg-muted text-foreground/80 inline-block min-w-[70px] rounded-lg border px-2.5 py-1 text-center text-xs font-semibold">
                {s.keys}
              </span>
              <span className="text-foreground/80 text-[13px]">{t(s.descKey)}</span>
            </div>
          ))}
        </SectionCard>
      ))}
    </div>
  );
}

function fmtLastSync(
  t: (key: string, options?: Record<string, unknown>) => string,
  iso: string | null,
): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return t("common.now");
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return t("common.justNow");
  const min = Math.floor(sec / 60);
  if (min < 60) return t("common.minutesAgo", { count: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t("common.hoursAgo", { count: h });
  return new Date(iso).toLocaleDateString();
}

function AboutSection() {
  const { t } = useTranslation();
  const { lastSyncedAt, triggerSync, status, isOnline, pendingCount, deadCount } =
    useSync();
  const { signOut, operator } = useAuth();
  const [clearing, setClearing] = useState(false);

  const unsyncedCount = Math.max(0, pendingCount - deadCount);

  const fmt = (iso: string | null) => fmtLastSync(t, iso);

  const handleClearCache = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      const isOwner = operator?.isOwner ?? false;
      await clearCacheAndRefresh(undefined, !isOwner);
      await triggerSync();
      toast.success(t("settings.about.cacheCleared"));
    } catch {
      toast.error(t("settings.about.cacheClearFailed"));
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <SectionCard title={t("settings.about.title")}>
        <div className="mb-4 flex items-center gap-4">
          <img src="/assets/images/qumra-mark.png" alt="" className="size-14" />
          <div>
            <div className="text-primary text-lg font-bold">{t("app.shortName")}</div>
            <div className="text-muted-foreground text-xs">{t("app.version")}</div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3.5 text-[13px] sm:grid-cols-2">
          <InfoLine label={t("settings.about.deviceId")} value="POS-RYD-014" mono />
          <InfoLine label={t("settings.about.branch")} value="Mini Kids · Olaya" />
          <InfoLine
            label={t("settings.about.lastSync")}
            value={fmt(lastSyncedAt)}
            tone={lastSyncedAt ? "good" : undefined}
          />
          <InfoLine
            label={t("settings.about.einvoiceStatus")}
            value={t("settings.about.einvoiceActive")}
            tone="good"
          />
        </div>
      </SectionCard>
      <div className="flex flex-wrap gap-2.5">
        <Btn
          variant="default"
          icon={status === "syncing" ? undefined : <Icons.ArrowUp size={14} />}
          disabled={!isOnline || status === "syncing" || unsyncedCount === 0}
          onClick={() => void triggerSync()}
        >
          {status === "syncing"
            ? t("common.syncing")
            : t("settings.about.syncPending", { count: unsyncedCount })}
        </Btn>
        <Btn
          variant="default"
          icon={clearing ? undefined : <Icons.Trash size={14} />}
          disabled={!isOnline || clearing}
          onClick={handleClearCache}
        >
          {clearing ? t("common.loading") : t("settings.about.clearCache")}
        </Btn>
        <Btn
          variant="default"
          icon={<Icons.External size={14} />}
          onClick={() => window.open("https://app.qumra.cloud", "_blank", "noopener")}
        >
          {t("settings.about.openDashboard")}
        </Btn>
        <Btn
          variant="danger"
          icon={<Icons.Lock size={14} />}
          disabled={!isOnline}
          onClick={() => signOut()}
        >
          {t("settings.about.signOut")}
        </Btn>
      </div>
    </>
  );
}

interface InfoLineProps {
  label: string;
  value: string;
  mono?: boolean;
  tone?: "good";
}

function InfoLine({ label, value, mono, tone }: InfoLineProps) {
  return (
    <div className="bg-muted/60 flex justify-between rounded-lg px-3.5 py-2.5">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(
          "font-semibold",
          mono && "mono",
          tone === "good" ? "text-success" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}
