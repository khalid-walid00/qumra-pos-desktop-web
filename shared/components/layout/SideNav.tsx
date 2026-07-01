import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "@qumra/shared/hooks/useMediaQuery";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Clock,
  ExternalLink,
  HandCoins,
  LogOut,
  MapPin,
  Maximize,
  Menu,
  Minimize,
  Receipt,
  Settings,
  ShoppingCart,
} from "lucide-react";
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  useSidebar,
} from "@qumra/shared/lib/stores/sidebar";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { useLocations } from "@qumra/shared/hooks/useLocations";
import { LocationModal } from "@qumra/shared/pages/location-picker/_components/LocationModal";
import { Tooltip, TooltipContent, TooltipTrigger } from "@qumra/shared/components/ui/tooltip";
import { Avatar, AvatarFallback } from "@qumra/shared/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@qumra/shared/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@qumra/shared/components/ui/sheet";
import { Separator } from "@qumra/shared/components/ui/separator";
import { DASHBOARD_URL } from "@qumra/shared/lib/constants/api.constant";
import { cn } from "@qumra/shared/lib/utils/cn";

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("") || "?";

function matchesPath(current: string, target: string) {
  if (current === target) return true;
  if (current.startsWith(target + "/")) return true;
  if (current.startsWith(target + "?")) return true;
  return false;
}

interface NavItemDef {
  path: string;
  icon: ReactNode;
  labelKey: string;
  scope?: string;
}

const ALL_ITEMS: NavItemDef[] = [
  {
    path: "/pos",
    icon: <ShoppingCart className="size-5" />,
    labelKey: "nav.pos",
    scope: "orders.write",
  },
  {
    path: "/invoices",
    icon: <Receipt className="size-5" />,
    labelKey: "nav.invoices",
    scope: "orders.read",
  },
  {
    path: "/shift",
    icon: <HandCoins className="size-5" />,
    labelKey: "nav.shift",
    scope: "shifts.write",
  },
  {
    path: "/shifts",
    icon: <Clock className="size-5" />,
    labelKey: "nav.shifts",
    scope: "shifts.read",
  },
  { path: "/settings", icon: <Settings className="size-5" />, labelKey: "nav.settings" },
];

/** Desktop fixed sidebar. Hidden below md (mobile uses MobileSidebar). */
export function SideNav() {
  const isTablet = useMediaQuery("(min-width: 768px) and (max-width: 1023px)");
  const storeCollapsed = useSidebar((s) => s.collapsed);
  const [locModalOpen, setLocModalOpen] = useState(false);
  const collapsed = storeCollapsed || isTablet;
  const width = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <>
      <motion.aside
        animate={{ width }}
        transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
        className="border-border bg-card relative hidden shrink-0 flex-col border-s md:flex"
        style={{ width }}
      >
        <SideNavBody collapsed={collapsed} onOpenLocation={() => setLocModalOpen(true)} />
      </motion.aside>

      <LocationModal open={locModalOpen} onClose={() => setLocModalOpen(false)} />
    </>
  );
}

/** Mobile off-canvas sidebar, opened by the hamburger in MobileHeader. */
export function MobileSidebar() {
  const { t } = useTranslation();
  const open = useSidebar((s) => s.mobileOpen);
  const setOpen = useSidebar((s) => s.setMobileOpen);
  const [locModalOpen, setLocModalOpen] = useState(false);

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          hideClose
          className="bg-card w-[78vw] max-w-xs border-s border-e-0 p-0 md:hidden"
        >
          <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
          <div className="flex h-full flex-col">
            <SideNavBody
              collapsed={false}
              onOpenLocation={() => {
                setOpen(false);
                setLocModalOpen(true);
              }}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
      <LocationModal open={locModalOpen} onClose={() => setLocModalOpen(false)} />
    </>
  );
}

interface SideNavBodyProps {
  collapsed: boolean;
  onOpenLocation: () => void;
  onNavigate?: () => void;
}

function SideNavBody({ collapsed, onOpenLocation, onNavigate }: SideNavBodyProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const operator = useAuth((s) => s.operator);
  const isOwner = operator?.isOwner ?? false;

  const items = ALL_ITEMS.filter((it) => {
    if (!it.scope) return true;
    if (isOwner) return true;
    return operator?.scopes.includes(it.scope) ?? false;
  });

  return (
    <>
      <BrandRow collapsed={collapsed} onClick={onOpenLocation} />

      <Separator />

      <nav className="flex-1 px-2 py-3">
        <ul className="flex flex-col gap-1">
          {items.map((it) => (
            <NavItem
              key={it.path}
              item={it}
              active={matchesPath(location.pathname, it.path)}
              collapsed={collapsed}
              onClick={() => {
                navigate(it.path);
                onNavigate?.();
              }}
            />
          ))}
        </ul>
      </nav>

      <Separator />

      <UserFooter collapsed={collapsed} />
    </>
  );
}

interface NavItemProps {
  item: NavItemDef;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}

function NavItem({ item, active, collapsed, onClick }: NavItemProps) {
  const { t } = useTranslation();
  const button = (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-medium transition-colors",
        "focus-visible:ring-ring focus-visible:ring-offset-card focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active-indicator"
          className="bg-primary absolute inset-y-1.5 -end-2 w-0.5 rounded-full"
          transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
        />
      )}
      <span className={cn("shrink-0", active && "text-primary")}>{item.icon}</span>
      {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
    </button>
  );

  if (!collapsed) return <li>{button}</li>;

  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="left" sideOffset={10}>
          {t(item.labelKey)}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

interface BrandRowProps {
  collapsed: boolean;
  onClick: () => void;
}

function BrandRow({ collapsed, onClick }: BrandRowProps) {
  const { t } = useTranslation();
  const isOnline = useNetworkStatus();
  const operator = useAuth((s) => s.operator);
  const app = useAuth((s) => s.app);
  const locationId = useAuth((s) => s.locationId);
  const { data } = useLocations();
  const toggle = useSidebar((s) => s.toggle);
  const [fs, setFs] = useState(false);

  useEffect(() => {
    const handler = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  const canChangeLocation = isOnline && (operator?.isOwner ?? false);
  const current = data?.find((l) => l._id === locationId);
  const locationName = current?.name ?? "…";
  const initials = (app ?? "?").slice(0, 2).toUpperCase();

  const brandButton = (
    <button
      onClick={canChangeLocation ? onClick : undefined}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-start transition-colors",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
        canChangeLocation && "hover:bg-accent cursor-pointer",
        !canChangeLocation && "cursor-default",
        collapsed && "justify-center px-0",
      )}
    >
      <div className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-md text-sm font-bold">
        {initials}
      </div>
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <div className="text-foreground truncate text-sm font-semibold">
            {app ?? "—"}
          </div>
          <div className="text-muted-foreground flex items-center gap-1 truncate text-[11px]">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{locationName}</span>
          </div>
        </div>
      )}
    </button>
  );

  if (collapsed) {
    return (
      <div className="px-2.5 py-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggle();
              }}
              className="text-muted-foreground hover:text-accent-foreground mx-auto mb-1 grid size-7 place-items-center rounded-md transition-colors"
              aria-label={t("nav.expandMenu")}
            >
              <Menu className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="left" sideOffset={6}>
            {t("nav.expand")}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>{brandButton}</TooltipTrigger>
          <TooltipContent side="left" sideOffset={10}>
            {app ?? "—"} · {locationName}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleFullscreen();
              }}
              className="text-muted-foreground hover:text-accent-foreground mx-auto mt-1 grid size-7 place-items-center rounded-md transition-colors"
              aria-label={fs ? t("nav.exitFullscreen") : t("nav.fullscreen")}
            >
              {fs ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
            </button>
          </TooltipTrigger>
          <TooltipContent side="left" sideOffset={6}>
            {fs ? t("nav.exitFullscreen") : t("nav.fullscreen")}
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 px-2.5 py-3">
      <div className="flex-1">{brandButton}</div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground grid size-7 shrink-0 place-items-center rounded-md transition-colors"
            aria-label={t("nav.fullscreen")}
          >
            {fs ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
          </button>
        </TooltipTrigger>
        <TooltipContent sideOffset={6}>
          {fs ? t("nav.exitFullscreen") : t("nav.fullscreen")}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggle();
            }}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground grid size-7 shrink-0 place-items-center rounded-md transition-colors"
            aria-label={t("nav.collapseMenu")}
          >
            <Menu className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent sideOffset={6}>{t("nav.collapse")}</TooltipContent>
      </Tooltip>
    </div>
  );
}

function UserFooter({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation();
  const isOnline = useNetworkStatus();
  const user = useAuth((s) => s.user);
  const operator = useAuth((s) => s.operator);
  const signOut = useAuth((s) => s.signOut);
  const name = operator
    ? `${operator.firstName} ${operator.lastName}`
    : (user?.name ?? t("app.cashier"));
  const role = operator
    ? (operator.role.title ?? t("app.cashier"))
    : (user?.role ?? t("app.cashier"));

  return (
    <div className="p-2.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "hover:bg-accent flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start transition-colors",
              "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
              collapsed && "justify-center px-0",
            )}
          >
            <Avatar className="size-8 bg-amber-600/10 text-amber-700">
              <AvatarFallback className="bg-amber-600/10 text-xs font-semibold text-amber-700">
                {initialsOf(name)}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-foreground truncate text-xs font-semibold">
                  {name}
                </div>
                <div className="text-muted-foreground truncate text-[10px]">{role}</div>
              </div>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="left" sideOffset={10} className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm leading-none font-medium">{name}</span>
              <span className="text-muted-foreground text-xs">{role}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <a
              href={DASHBOARD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-pointer"
            >
              <ExternalLink className="size-4" />
              <span>{t("nav.dashboard")}</span>
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              if (!isOnline) return;
              if (confirm(t("auth.confirmSignOut", { name }))) signOut();
            }}
            disabled={!isOnline}
            className="text-destructive focus:text-destructive cursor-pointer"
          >
            <LogOut className="size-4" />
            <span>{t("auth.signOut")}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
