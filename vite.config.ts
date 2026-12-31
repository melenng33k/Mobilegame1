// vite.config.ts — le jeu vit dans game/ ; la racine du repo reste libre pour l'hébergement (Pages).
// - dev  : servi par scripts/serve.mjs sous /dev/ (middleware Vite, sans build)
// - build : `npm run build` → Builds/Build vN/ avec chemins relatifs (« ./ ») pour marcher sous n'importe quel chemin
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  root: 'game',
  base: command === 'serve' ? '/dev/' : './',
  publicDir: 'public',
  server: { port: 5173, strictPort: true, host: '127.0.0.1', hmr: false },
  logLevel: 'warn',
  build: {
    outDir: process.env.BUILD_OUT || '../Builds/Build v1',
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        entryFileNames: 'js/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
}));
