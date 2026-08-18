import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // keeps the browser on one origin, so no CORS and no token in any URL
    proxy: { '/api': { target: 'http://127.0.0.1:4100', changeOrigin: true } },
  },
  build: { chunkSizeWarningLimit: 1500 },
});
