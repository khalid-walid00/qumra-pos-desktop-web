import type { ReactNode } from "react";
import { I18nProvider } from "./components/i18n.provider";
import { ReactQueryProvider } from "./components/react-query.provider";
import { TooltipProvider } from "./components/tooltip.provider";
import { Toaster } from "@qumra/shared/components/ui/sonner";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <I18nProvider>
      <ReactQueryProvider>
        <TooltipProvider>
          {children}
          <Toaster position="top-center" richColors closeButton dir="rtl" />
        </TooltipProvider>
      </ReactQueryProvider>
    </I18nProvider>
  );
}
