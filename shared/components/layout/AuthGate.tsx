import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import AuthRequiredPage from "@qumra/shared/pages/auth-required/page";
import StorePickerPage from "@qumra/shared/pages/store-picker/page";
import LocationPickerPage from "@qumra/shared/pages/location-picker/page";
import PinPickerPage from "@qumra/shared/pages/pin-picker/page";
import { useAuth } from "@qumra/shared/lib/stores/auth";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { db } from "@qumra/shared/lib/db/qumra.db";
import { fetchAndCacheTax } from "@qumra/shared/lib/db/tax";
import { fetchAndCacheAppData } from "@qumra/shared/lib/db/app";

interface AuthGateProps {
  children: ReactNode;
}

function Splash() {
  const { t } = useTranslation();
  return (
    <div
      dir="rtl"
      className="from-primary/10 to-muted flex min-h-screen w-full items-center justify-center bg-gradient-to-br p-6"
    >
      <div className="anim-fade text-center">
        <img
          src="/assets/images/qumra-mark.png"
          alt=""
          className="mx-auto mb-4 size-14"
        />
        <div className="loader mx-auto mb-3" />
        <div className="text-muted-foreground text-sm">{t("auth.loadingApp")}</div>
      </div>
    </div>
  );
}

export function AuthGate({ children }: AuthGateProps) {
  const token = useAuth((s) => s.token);
  const app = useAuth((s) => s.app);
  const locationId = useAuth((s) => s.locationId);
  const posToken = useAuth((s) => s.posToken);
  const isOnline = useNetworkStatus();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || !token || !app || !locationId || !isOnline) return;
    /* Pre-PIN: only fetch tax config and app metadata (allowed before PIN unlock).
       Orders, countries, and other reference data are fetched after PIN
       via useSync.triggerSync() in the authenticated layout. */
    db.meta.get("tax_config").then((row) => {
      if (!row?.value) fetchAndCacheTax().catch(() => {});
    });
    db.meta.get("app_data").then((row) => {
      if (!row?.value) fetchAndCacheAppData().catch(() => {});
    });
  }, [ready, token, app, locationId, isOnline]);

  if (!token) {
    return <AuthRequiredPage />;
  }

  if (!ready) {
    return <Splash />;
  }

  if (!app) {
    return <StorePickerPage />;
  }

  if (!locationId) {
    return <LocationPickerPage />;
  }

  if (!posToken) {
    return <PinPickerPage />;
  }

  return <>{children}</>;
}
