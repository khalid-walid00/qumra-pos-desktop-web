import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      // `usb` وحدة أصلية (libusb) لا يمكن تجميعها — تُحمَّل من node_modules وقت
      // التشغيل. و@qumra/node-usb يعتمد عليها فنُبقيه خارجياً أيضاً.
      external: ['usb', '@qumra/node-usb'],
    },
  },
});
