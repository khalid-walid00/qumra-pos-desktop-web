import { BrowserRouter } from "react-router-dom";
import { AuthGate } from "@qumra/shared/components/layout/AuthGate";
import { SettingsApplier } from "@qumra/shared/components/layout/SettingsApplier";
import { SideNav, MobileSidebar } from "@qumra/shared/components/layout/SideNav";
import { MobileHeader } from "@qumra/shared/components/layout/MobileHeader";
import { AnimatedRoutes } from "@qumra/shared/components/layout/AnimatedRoutes";
import { Analytics } from "@qumra/shared/components/layout/Analytics";

/**
 * The full POS application shell: router, auth gate, layout and routes.
 * Both the web and desktop apps render this so the UI lives in one place
 * and all routing/common dependencies stay inside @qumra/shared.
 */
export function AppShell() {
  return (
    <BrowserRouter>
      <Analytics />
      <AuthGate>
        <SettingsApplier />
        <div className="bg-background flex h-full flex-row">
          <SideNav />
          <MobileSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileHeader />
            <div className="flex min-h-0 flex-1 flex-row">
              <AnimatedRoutes />
            </div>
          </div>
        </div>
      </AuthGate>
    </BrowserRouter>
  );
}

export default AppShell;
