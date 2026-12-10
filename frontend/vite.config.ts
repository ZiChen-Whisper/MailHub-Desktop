import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import tailwind from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue(), tailwind()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: '127.0.0.1',
    strictPort: true,
    port: 5173,
  },
  test: { environment: 'node' },
});
