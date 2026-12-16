// Export settings for spiced.gg: base './' keeps every asset path relative,
// so the build works wherever spiced.gg serves it. The create-pixi.js template
// already sets it; Vite's default base '/' would write /assets/... instead.
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 8080,
  },
});
