import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api est renvoye vers le backend Express
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  preview: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  build: { chunkSizeWarningLimit: 800 },
});
