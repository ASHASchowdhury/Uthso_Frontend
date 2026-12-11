import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app calls the Spring Boot backend directly (VITE_API_URL, default http://localhost:8080/api).
// The backend's CORS config allows http://localhost:5173, so no dev proxy is needed.
export default defineConfig(() => {
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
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
