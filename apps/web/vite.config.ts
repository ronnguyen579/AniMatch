import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Development frontend and backend share one browser origin.
 * /api requests are proxied to Fastify so browser CORS/localhost mismatches
 * cannot cause `Failed to fetch`.  strictPort prevents Vite silently using 5174
 * while an older AniMatch frontend stays open on 5173.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@animatch/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (error, _req, res) => {
            console.error('[AniMatch proxy] API on 127.0.0.1:3001 unreachable:', error.message);
            if (res && 'writeHead' in res && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Backend đang khởi động hoặc chưa chạy trên cổng 3001', code: 'API_STARTING' }));
            }
          });
        },
      },
    },
  },
});
