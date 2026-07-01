import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { useSidebar } from "@qumra/shared/lib/stores/sidebar";
import { useAuth } from "@qumra/shared/lib/stores/auth";

const PAGE_TITLE_KEYS: Record<string, string> = {
  "/pos": "nav.pos",
  "/invoices": "nav.invoices",
  "/shift": "nav.shift",
  "/shifts": "nav.shifts",
  "/settings": "nav.settings",
};

function getTitleKey(pathname: string): string {
  const match = Object.keys(PAGE_TITLE_KEYS).find((p) => pathname.startsWith(p));
  return match ? PAGE_TITLE_KEYS[match] : "nav.defaultTitle";
}

export function MobileHeader() {
  const { t } = useTranslation();
  const setMobileOpen = useSidebar((s) => s.setMobileOpen);
  const location = useLocation();
  const app = useAuth((s) => s.app);
  const title = t(getTitleKey(location.pathname));

  return (
    <header className="border-border bg-card/85 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b px-4 backdrop-blur md:hidden">
      <button
        onClick={() => setMobileOpen(true)}
        aria-label={t("nav.openMenu")}
        className="text-foreground hover:bg-accent focus-visible:ring-ring grid size-9 place-items-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <Menu className="size-5" />
      </button>

      <div className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-md text-xs font-bold">
        {(app ?? "?").slice(0, 2).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <h1 className="text-foreground truncate text-sm font-semibold">{title}</h1>
        {app && <p className="text-muted-foreground truncate text-[11px]">{app}</p>}
      </div>
    </header>
  );
}
