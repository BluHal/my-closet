import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import closetPWA from './pwa-plugin.js';

export default defineConfig({
  plugins: [react(), closetPWA()],
  build: { rolldownOptions: { input: { landing: resolve(import.meta.dirname, 'index.html'), wardrobe: resolve(import.meta.dirname, 'app/index.html') } } },
});
