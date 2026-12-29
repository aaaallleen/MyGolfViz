import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { apiProxy } from './devProxy';

export default defineConfig(({ mode }) => {
  return {
    plugins: [react()],
    base: process.env.PAGES_BASE ?? '/',
    build: { modulePreload: { polyfill: false } },
    server:
      mode === 'localapp'
        ? {
            proxy: { '/api': apiProxy(process.env.MYGOLFVIZ_TOKEN, process.env.MYGOLFVIZ_PORT ?? 8765) },
          }
        : undefined,
  };
});
