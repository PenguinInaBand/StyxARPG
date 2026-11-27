import { defineConfig } from 'vite';

// Relative base so the build works on GitHub Pages under /StyxARPG/.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
