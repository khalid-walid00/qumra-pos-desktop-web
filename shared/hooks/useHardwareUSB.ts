import { useCallback, useEffect, useRef } from "react";
import { useHardware } from "@qumra/shared/lib/stores/hardware";

// ── WebUSB helpers (module-level refs, shared across hook instances) ──

let _usbDevice: USBDevice | null = null;
let _listenersAttached = false;

const PRINTER_VENDORS = [0x04b8, 0x0519, 0x0768, 0x160a, 0x0a5f];

interface EndpointInfo {
  iface: number;
  out: number;
  inp: number | null;
}

function findEndpoints(device: USBDevice): EndpointInfo | null {
  const conf = device.configuration;
  if (!conf) return null;
  for (const iface of conf.interfaces) {
    for (const alt of iface.alternates) {
      let out: number | null = null;
      let inp: number | null = null;
      for (const ep of alt.endpoints) {
        if (ep.direction === "out" && (ep.type === "bulk" || ep.type === "interrupt"))
          out = ep.endpointNumber;
        if (ep.direction === "in" && (ep.type === "bulk" || ep.type === "interrupt"))
          inp = ep.endpointNumber;
      }
      if (out) return { iface: iface.interfaceNumber, out, inp };
    }
  }
  return null;
}

async function claimPrinter(device: USBDevice): Promise<EndpointInfo> {
  await device.open();
  await device.selectConfiguration(1);
  const ep = findEndpoints(device);
  if (!ep) throw new Error("لم يتم العثور على منفذ USB مناسب");
  await device.claimInterface(ep.iface);
  return ep;
}

// ── Hook ─────────────────────────────────────────────────

export function useHardwareUSB() {
  const supported = useHardware((s) => s.webusbSupported);
  const connected = useHardware((s) => s.printerConnection) === "connected";
  const setPrinterConnection = useHardware((s) => s.setPrinterConnection);
  const setDrawerState = useHardware((s) => s.setDrawerState);
  const setScaleConnection = useHardware((s) => s.setScaleConnection);
  const setScaleWeight = useHardware((s) => s.setScaleWeight);
  const setScalePort = useHardware((s) => s.setScalePort);
  const setCardReaderConnection = useHardware((s) => s.setCardReaderConnection);

  const drawerTimer = useRef(0);

  // ── WebUSB: global listeners ──────────────────────────

  useEffect(() => {
    if (!supported || _listenersAttached) return;
    _listenersAttached = true;

    const onConnect = (e: USBConnectionEvent) => {
      _usbDevice = e.device;
      setPrinterConnection("connected");
    };
    const onDisconnect = () => {
      _usbDevice = null;
      setPrinterConnection("disconnected");
    };

    navigator.usb.addEventListener("connect", onConnect);
    navigator.usb.addEventListener("disconnect", onDisconnect);
    if (_usbDevice) setPrinterConnection("connected");

    return () => {
      navigator.usb.removeEventListener("connect", onConnect);
      navigator.usb.removeEventListener("disconnect", onDisconnect);
      _listenersAttached = false;
    };
  }, [supported, setPrinterConnection]);

  // ── Actions ───────────────────────────────────────────

  const connect = useCallback(async () => {
    if (!navigator.usb) throw new Error("WebUSB غير مدعوم");
    const device = await navigator.usb.requestDevice({
      filters: PRINTER_VENDORS.map((vid) => ({ vendorId: vid })),
    });
    await claimPrinter(device);
    _usbDevice = device;
    setPrinterConnection("connected");
  }, [setPrinterConnection]);

  const disconnect = useCallback(async () => {
    if (!_usbDevice) return;
    try {
      const ep = findEndpoints(_usbDevice);
      if (ep) await _usbDevice.releaseInterface(ep.iface);
      await _usbDevice.close();
    } catch {
      /* ignore */
    }
    _usbDevice = null;
    setPrinterConnection("disconnected");
    setDrawerState("closed");
  }, [setPrinterConnection, setDrawerState]);

  const openDrawer = useCallback(async () => {
    if (!_usbDevice) throw new Error("الطابعة غير متصلة");
    const ep = findEndpoints(_usbDevice);
    if (!ep) throw new Error("لم يتم العثور على منفذ USB");
    await _usbDevice.transferOut(ep.out, new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]));
    setDrawerState("open");
    clearTimeout(drawerTimer.current);
    drawerTimer.current = window.setTimeout(() => setDrawerState("closed"), 5000);
  }, [setDrawerState]);

  const printTest = useCallback(async () => {
    if (!_usbDevice) throw new Error("الطابعة غير متصلة");
    const ep = findEndpoints(_usbDevice);
    if (!ep) throw new Error("لم يتم العثور على منفذ USB");
    const enc = new TextEncoder();
    const lines = [
      0x1b,
      0x40,
      0x1b,
      0x61,
      0x01,
      0x1b,
      0x21,
      0x30,
      ...enc.encode("قمرة POS\n"),
      0x1b,
      0x21,
      0x00,
      ...enc.encode("═══════════════\n"),
      0x1b,
      0x61,
      0x00,
      ...enc.encode("طباعة اختبارية\n"),
      ...enc.encode(`التاريخ: ${new Date().toLocaleDateString("ar-SA")}\n`),
      ...enc.encode(`الوقت: ${new Date().toLocaleTimeString("ar-SA")}\n`),
      ...enc.encode("\nحالة الطابعة: جاهزة ✓\n"),
      ...enc.encode("شكراً لاستخدام قمرة\n"),
      ...enc.encode("\n\n"),
      0x1d,
      0x56,
      0x41,
      0x00,
    ];
    await _usbDevice.transferOut(ep.out, new Uint8Array(lines));
  }, []);

  // ── Scale actions ─────────────────────────────────────

  const connectScale = useCallback(async () => {
    throw new Error("الميزان الرقمي غير مدعوم عبر WebUSB حاليًا");
  }, []);

  const disconnectScale = useCallback(async () => {
    setScaleConnection("disconnected");
    setScaleWeight(0, false);
    setScalePort("");
  }, [setScaleConnection, setScaleWeight, setScalePort]);

  // ── Card reader actions ───────────────────────────────

  const connectCardReader = useCallback(async () => {
    setCardReaderConnection("connected");
  }, [setCardReaderConnection]);

  const disconnectCardReader = useCallback(async () => {
    setCardReaderConnection("disconnected");
  }, [setCardReaderConnection]);

  // ── Simulated card payment ────────────────────────────

  const processCardPayment = useCallback(
    async (_amount: number): Promise<{ success: boolean; authCode: string }> => {
      await new Promise((r) => setTimeout(r, 2000));
      const success = Math.random() > 0.1;
      const authCode = success
        ? Math.random().toString(36).substring(2, 8).toUpperCase()
        : "";
      if (!success) throw new Error("الدفع بالبطاقة مرفوض");
      return { success: true, authCode };
    },
    [],
  );

  return {
    connect,
    disconnect,
    openDrawer,
    printTest,
    connected,
    supported,
    connectScale,
    disconnectScale,
    connectCardReader,
    disconnectCardReader,
    processCardPayment,
  };
}
