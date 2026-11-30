import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The window's page: built from src/renderer into build/renderer, which main.js loads from disk.
export default defineConfig({
  root: fileURLToPath(new URL('src/renderer', import.meta.url)),
  base: './', // loaded over file://, so asset paths must be relative
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL('build/renderer', import.meta.url)),
    emptyOutDir: true,
  },
});
