import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { RequireScope } from "@qumra/shared/components/custom/RequireScope";
import POSPage from "@qumra/shared/pages/pos/page";
import InvoicesPage from "@qumra/shared/pages/invoices/page";
import ShiftPage from "@qumra/shared/pages/shift/page";
import ShiftsPage from "@qumra/shared/pages/shifts/page";
import ShiftDetailPage from "@qumra/shared/pages/shifts/[shiftId]/page";
import SettingsPage from "@qumra/shared/pages/settings/page";

const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};

const pageTransition = {
  duration: 0.18,
  ease: [0.4, 0, 0.2, 1] as const,
};

function Page({ children }: { children: ReactNode }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
      style={{ display: "flex", flex: 1, minWidth: 0 }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Navigate to="/pos" replace />} />
        <Route
          path="/pos"
          element={
            <Page>
              <RequireScope scope="orders.write">
                <POSPage />
              </RequireScope>
            </Page>
          }
        />
        <Route
          path="/invoices"
          element={
            <Page>
              <RequireScope scope="orders.read">
                <InvoicesPage />
              </RequireScope>
            </Page>
          }
        />
        <Route
          path="/shift"
          element={
            <Page>
              <RequireScope scope="shifts.write">
                <ShiftPage />
              </RequireScope>
            </Page>
          }
        />
        <Route
          path="/shifts"
          element={
            <Page>
              <RequireScope scope="shifts.read">
                <ShiftsPage />
              </RequireScope>
            </Page>
          }
        />
        <Route
          path="/shifts/:shiftId"
          element={
            <Page>
              <RequireScope scope="shifts.read">
                <ShiftDetailPage />
              </RequireScope>
            </Page>
          }
        />
        <Route
          path="/settings"
          element={
            <Page>
              <SettingsPage />
            </Page>
          }
        />
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </AnimatePresence>
  );
}
