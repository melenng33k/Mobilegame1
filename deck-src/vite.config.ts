// deck-src/vite.config.ts — deck public : pages slides (HTML 1280×720) + maquettes de gameplay Three.js.
// Source dans deck-src/, sortie statique dans ../deck/ (commitée : sert sur GitHub Pages et l'Aperçu).
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig(() => ({
  root: resolve(import.meta.dirname),
  base: './',
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: resolve(import.meta.dirname, '..', 'deck'),
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        mockup: resolve(import.meta.dirname, 'mockup.html'),
      },
      output: {
        entryFileNames: 'js/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
  server: { port: 5174, strictPort: true, host: '127.0.0.1', hmr: false },
}));
