import { defineConfig } from 'vite';

export default defineConfig({
  // Local `npm run dev` stays at `/`; GitHub Actions sets GITHUB_PAGES for project Pages
  base: process.env.GITHUB_PAGES === 'true' ? '/starry-night-3d/' : '/',
  build: {
    rollupOptions: {
      output: {
        // three.js changes far less often than the app, so separate chunks also cache better
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/')) return 'three-addons';
          if (id.includes('node_modules/three/')) return 'three';
        },
      },
    },
  },
});
