import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { buildStaticFiles, STATIC_FILE_PATHS } from './scripts/generate-feed.mjs';

function siteFiles() {
  const middleware = (req, res, next) => {
    const pathname = (req.url || '').split('?')[0];
    if (!STATIC_FILE_PATHS.includes(pathname) || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
    try {
      const file = buildStaticFiles()[pathname];
      res.statusCode = 200;
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Length', Buffer.byteLength(file.body));
      res.setHeader('Cache-Control', 'no-cache');
      res.end(req.method === 'HEAD' ? undefined : file.body);
    } catch (error) {
      next(error);
    }
  };
  return {
    name: 'site-files',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [preact(), siteFiles()],
  server: { port: 5173, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787' } } },
  preview: { port: 4173, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787' } } },
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
