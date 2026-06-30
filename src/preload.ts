/**
 * The preload script runs before `renderer.tsx` is loaded inside the Electron
 * renderer process. It has access to Node.js / Electron APIs and is the place
 * to expose a safe, typed bridge to the renderer via `contextBridge`.
 *
 * https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
 *
 * Example:
 *
 * ```ts
 * import { contextBridge, ipcRenderer } from 'electron';
 *
 * contextBridge.exposeInMainWorld('api', {
 *   ping: () => ipcRenderer.invoke('ping'),
 * });
 * ```
 */
