import { readdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const host = '127.0.0.1';
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const postFiles = (await readdir(new URL('../src/posts/', import.meta.url)))
  .filter((name) => name.endsWith('.md'))
  .map((name) => `/articles/${name.slice(0, -3)}`);
const metadataRoutes = {
  '/feed.xml': {
    contentType: 'application/rss+xml',
    prefix: '<?xml',
    includes: ['<rss', '<channel>', '<atom:link href="https://flygeon.top/feed.xml"'],
  },
  '/sitemap.xml': {
    contentType: 'application/xml',
    prefix: '<?xml',
    includes: ['<urlset', '<loc>https://flygeon.top/</loc>', '<loc>https://flygeon.top/about</loc>'],
  },
  '/robots.txt': {
    contentType: 'text/plain',
    prefix: 'User-agent: *',
    includes: ['Sitemap: https://flygeon.top/sitemap.xml'],
  },
};
const routes = ['/', '/articles', '/archive', '/tags', '/projects', '/links', '/friends', '/about', '/search', '/ds', '/subscribe', '/subscribe/confirm', '/subscribe/unsubscribe', '/not-found', ...Object.keys(metadataRoutes), ...postFiles];
const server = await preview({ preview: { host, port: 0, strictPort: true, open: false } });
const address = server.httpServer.address();
if (!address || typeof address === 'string') throw new Error('Vite preview did not expose a TCP port');
const base = `http://${host}:${address.port}`;
let browser;
try {
  browser = await chromium.launch({ executablePath: edge, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  const context = await browser.newContext();
  const failures = [];
  for (const route of routes) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', async (intercepted) => {
      const url = new URL(intercepted.request().url());
      if (url.origin !== base) return intercepted.abort();
      return intercepted.continue();
    });
    const response = await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' });
    const expectedMeta = metadataRoutes[route];
    if (expectedMeta) {
      const body = response ? await response.text() : '';
      const contentType = response?.headers()['content-type'] ?? '';
      const invalid = !response || response.status() !== 200 || !contentType.includes(expectedMeta.contentType)
        || !body.startsWith(expectedMeta.prefix) || expectedMeta.includes.some((marker) => !body.includes(marker));
      if (invalid) {
        failures.push({ route, status: response?.status() ?? null, contentType, reason: `invalid or missing ${route.slice(1)}` });
      }
      await page.close();
      continue;
    }
    await page.evaluate(() => document.fonts.ready);
    const title = await page.title();
    const appMounted = await page.locator('app-root').count();
    const badIcons = await page.evaluate(async () => {
      await document.fonts.load('24px "Material Symbols Outlined"');
      const bad = [];
      for (const el of document.querySelectorAll('.material-symbols-outlined')) {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || !el.getClientRects().length) continue;
        if (el.closest('[inert]')) continue;
        const fontSize = parseFloat(style.fontSize);
        const width = el.getBoundingClientRect().width;
        if (!fontSize || width < fontSize * 0.85 || width > fontSize * 1.15) {
          bad.push({ name: el.textContent.trim(), width, fontSize });
        }
      }
      return bad;
    });
    if (!response || response.status() !== 200 || !title || appMounted !== 1 || errors.length || badIcons.length) {
      failures.push({ route, status: response?.status() ?? null, title, appMounted, errors, badIcons });
    }
    await page.close();
  }
  await context.close();
  if (failures.length) {
    console.error(JSON.stringify({ checked: routes.length, failures }, null, 2));
    process.exitCode = 1;
  } else {
    console.log(`Smoke passed: ${routes.length} routes, 0 pageerrors`);
  }
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
