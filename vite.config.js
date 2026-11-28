import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths let the built site run from any host or sub-folder.
  base: './',
  server: { port: 5175, strictPort: false },
  preview: { port: 4175, strictPort: false },
  build: {
    // Two pages: the site, and the owner's side it links to after a booking.
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        owner: resolve(import.meta.dirname, 'owner.html'),
      },
    },
  },
});
