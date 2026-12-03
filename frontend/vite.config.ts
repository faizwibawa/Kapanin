import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  // KAPANIN_BASE_PATH sets the build-time base (e.g. /app/ behind a reverse proxy);
  // VITE_DEV_API_TARGET is the backend host used by the dev-server /api proxy.
  base: process.env.KAPANIN_BASE_PATH || '/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API_TARGET || 'http://20.235.107.143',
        changeOrigin: true,
      },
    },
  },
});
