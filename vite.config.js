import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { buildFeedXml } from './scripts/generate-feed.mjs';

function rssFeed() {
  const middleware = (req, res, next) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/feed.xml' || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
    try {
      const { xml } = buildFeedXml();
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(req.method === 'HEAD' ? undefined : xml);
    } catch (error) {
      next(error);
    }
  };
  return {
    name: 'rss-feed',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [preact(), rssFeed()],
  server: { port: 5173, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787' } } },
  preview: { port: 4173, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787' } } },
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
