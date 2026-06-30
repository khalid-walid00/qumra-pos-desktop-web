import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// https://vitejs.dev/config
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@qumra/shared': fileURLToPath(new URL('../../shared', import.meta.url)),
    },
    // keep a single React instance across the renderer and the shared source
    dedupe: ['react', 'react-dom'],
  },
});
