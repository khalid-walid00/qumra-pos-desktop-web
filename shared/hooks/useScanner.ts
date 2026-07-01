import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/library";

interface UseScannerOptions {
  onScan: (code: string) => void;
  onError?: (err: Error) => void;
}

export function useScanner({ onScan, onError }: UseScannerOptions) {
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const lastScanRef = useRef(0);

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    readerRef.current = reader;
    return () => {
      reader.reset();
      readerRef.current = null;
    };
  }, []);

  const startScanning = async (videoElem: HTMLVideoElement) => {
    if (!readerRef.current) return;
    setIsScanning(true);
    try {
      await readerRef.current.decodeFromVideoDevice(
        null,
        videoElem,
        (result, err) => {
          if (result) {
            const now = Date.now();
            if (now - lastScanRef.current < 3000) return;
            lastScanRef.current = now;
            const code = result.getText();
            if (code) {
              onScan(code);
              setIsScanning(false);
              readerRef.current?.reset();
            }
          }
          if (err && onError && err instanceof Error) {
            onError(err);
          }
        },
      );
    } catch (err) {
      if (onError && err instanceof Error) onError(err);
      setIsScanning(false);
    }
  };

  const stopScanning = () => {
    readerRef.current?.reset();
    setIsScanning(false);
  };

  return { startScanning, stopScanning, isScanning };
}
