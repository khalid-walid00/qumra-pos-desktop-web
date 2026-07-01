import type { ReactNode } from "react";
import { TooltipProvider as TooltipPrimitiveProvider } from "@qumra/shared/components/ui/tooltip";

interface TooltipProviderProps {
  children: ReactNode;
}

export function TooltipProvider({ children }: TooltipProviderProps) {
  return (
    <TooltipPrimitiveProvider delayDuration={150}>{children}</TooltipPrimitiveProvider>
  );
}
