import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { useScanner } from "@qumra/shared/hooks/useScanner";

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
}

export function BarcodeScannerModal({ open, onClose, onScan }: BarcodeScannerModalProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);

  const { startScanning, stopScanning } = useScanner({
    onScan: (code) => {
      onScan(code);
      onClose();
    },
  });

  useEffect(() => {
    if (!open || !videoRef.current) {
      if (!open) stopScanning();
      return;
    }
    startScanning(videoRef.current);
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} width={480}>
      <div className="flex flex-col gap-4 p-5">
        <div className="text-center">
          <div className="text-foreground text-base font-semibold">
            {t("pos.barcodeScan.title")}
          </div>
          <div className="text-muted-foreground mt-1 text-xs">
            {t("pos.barcodeScan.prompt")}
          </div>
        </div>

        <div className="bg-muted relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-2xl">
          <video ref={videoRef} className="size-full object-cover" playsInline muted />
          <div className="ring-primary/50 pointer-events-none absolute inset-0 rounded-2xl ring-2" />
          <div className="bg-primary shadow-primary/50 pointer-events-none absolute start-1/2 top-1/2 h-1 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-lg" />
        </div>

        <div className="text-muted-foreground text-center text-[11px]">
          {t("pos.barcodeScan.alternateMethod")}
        </div>
      </div>
    </Modal>
  );
}
