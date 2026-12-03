import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Read VITE_DEV_API_TARGET from shell env or frontend/.env[.local]
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const devApiTarget = (env.VITE_DEV_API_TARGET || 'http://127.0.0.1:8000').trim();

  return {
    plugins: [react()],
    // The app is served by NGINX at /app/ on the demo VM, so the build must
    // emit /app/... asset URLs and the router must use the same base.
    base: '/app/',
    server: {
      proxy: {
        '/api': {
          target: devApiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
