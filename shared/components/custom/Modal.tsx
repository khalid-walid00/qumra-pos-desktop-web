import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@qumra/shared/components/ui/dialog";
import { cn } from "@qumra/shared/lib/utils/cn";

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  width?: number;
  className?: string;
}

/**
 * Legacy Modal — thin shim over shadcn `Dialog`. Prefer `@/components/ui/dialog`
 * directly in new code (gives you Header/Footer/Title/Description/Close primitives).
 */
export function Modal({ open, onClose, children, width = 520, className }: ModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <DialogContent
        className={cn(
          "max-h-[92vh] max-w-[95vw] gap-0 overflow-hidden p-0 sm:max-h-[90vh] sm:max-w-[92vw] [&>button:last-child]:hidden",
          className,
        )}
        style={{ width: `min(${width}px, 95vw)` }}
      >
        <div className="flex h-full max-h-[92vh] flex-col overflow-hidden sm:max-h-[90vh]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
