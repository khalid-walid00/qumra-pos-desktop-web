/**
 * preload — يعمل في سياق معزول قبل تحميل الـrenderer، ويكشف «جسراً» آمناً.
 *
 * مجرد وجود window.qumraNative هو ما يجعل @qumra/pos يختار جسر node-usb
 * تلقائياً بدل WebUSB. البايتات تُمرَّر كـ number[] لتعبر حدود IPC بأمان.
 *
 * https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
 */

import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("qumraNative", {
  print: (bytes: number[] | Uint8Array) =>
    ipcRenderer.invoke("printer:print", Array.from(bytes)),
  connect: () => ipcRenderer.invoke("printer:connect"),
  disconnect: () => ipcRenderer.invoke("printer:disconnect"),
  list: () => ipcRenderer.invoke("printer:list"),
});
