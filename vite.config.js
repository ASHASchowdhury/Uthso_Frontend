import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The browser calls /api on the dev server; Vite forwards it to Spring Boot.
// Set VITE_BACKEND_URL in .env.local if the backend is not on :8080, VITE_CUP_URL if the model service is not on :8000.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_BACKEND_URL || 'http://localhost:8080';
  const cup = env.VITE_CUP_URL || 'http://localhost:8000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target, changeOrigin: true },
        // CUP origin model service (cup-service/, FastAPI)
        '/cup': { target: cup, changeOrigin: true, rewrite: (p) => p.replace(/^\/cup/, '') },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            motion: ['framer-motion'],
            data: ['@tanstack/react-query', 'axios', 'zod', 'react-hook-form'],
          },
        },
      },
    },
  };
});
