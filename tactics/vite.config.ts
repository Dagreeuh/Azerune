/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // En développement, l'API du serveur multijoueur (npm run dev dans server/) est servie sous /api.
  server: { host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: { chunkSizeWarningLimit: 2000 },
  test: { exclude: ['server/**', 'node_modules/**'] },
});
