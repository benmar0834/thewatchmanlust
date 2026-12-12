import { defineConfig } from 'vite';

// base './' keeps asset URLs relative: works on itch.io (zip, subpath), Electron (file://) and Capacitor.
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
  server: { port: 5173 },
});
