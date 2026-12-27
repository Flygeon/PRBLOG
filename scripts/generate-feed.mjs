import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../src/lib/frontmatter.js';
import { projects, site } from '../src/content.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const postsDir = path.join(root, 'src/posts');
const distDir = path.join(root, 'dist');

export const STATIC_FILE_PATHS = ['/feed.xml', '/sitemap.xml', '/robots.txt'];

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFDD0-\uFDEF\uFFFE\uFFFF]/g, '');
}

function absoluteUrl(pathname = '/') {
  const base = site.url.replace(/\/+$/, '');
  const suffix = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${base}${suffix}`;
}

function postPath(post) {
  return `/articles/${encodeURIComponent(post.slug)}`;
}

export function loadPosts(dir = postsDir) {
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const raw = fs.readFileSync(path.join(dir, name), 'utf8');
      const { data } = parseFrontmatter(raw);
      return { slug: name.slice(0, -3), ...data };
    })
    .filter((post) => post.date)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.slug).localeCompare(String(b.slug)));
}

export function buildFeedXml({ posts = loadPosts(), now = new Date() } = {}) {
  const items = posts.map((post) => {
    const link = absoluteUrl(postPath(post));
    const summary = post.summary || post.excerpt || '';
    const pubDate = new Date(`${post.date}T00:00:00+08:00`).toUTCString();
    return `    <item>
      <title>${escapeXml(post.title || post.slug)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>${summary ? `\n      <description>${escapeXml(summary)}</description>` : ''}
    </item>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.title)}</title>
    <link>${escapeXml(absoluteUrl('/'))}</link>
    <description>${escapeXml(site.description)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(absoluteUrl('/feed.xml'))}" rel="self" type="application/rss+xml" />
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return { xml, count: posts.length };
}

export function buildSitemapXml({ posts = loadPosts() } = {}) {
  const latestPostDate = posts.reduce((latest, post) => (String(post.date) > latest ? String(post.date) : latest), '');
  const pages = [
    { path: '/', lastmod: latestPostDate },
    { path: '/articles', lastmod: latestPostDate },
    { path: '/archive', lastmod: latestPostDate },
    { path: '/tags', lastmod: latestPostDate },
    ...(projects.length ? [{ path: '/projects' }] : []),
    { path: '/links' },
    { path: '/about' },
  ];
  const entries = [
    ...pages.map((page) => ({ path: page.path, lastmod: page.lastmod })),
    ...posts.map((post) => ({ path: postPath(post), lastmod: String(post.date) })),
  ];
  const urls = entries.map((entry) => `  <url>
    <loc>${escapeXml(absoluteUrl(entry.path))}</loc>${entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''}
  </url>`).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return { xml, count: entries.length };
}

export function buildRobotsTxt() {
  return `User-agent: *
Allow: /

Sitemap: ${absoluteUrl('/sitemap.xml')}
`;
}

export function buildStaticFiles({ posts = loadPosts(), now = new Date() } = {}) {
  const feed = buildFeedXml({ posts, now });
  const sitemap = buildSitemapXml({ posts });
  return {
    '/feed.xml': { body: feed.xml, contentType: 'application/rss+xml; charset=utf-8', count: feed.count, unit: 'posts' },
    '/sitemap.xml': { body: sitemap.xml, contentType: 'application/xml; charset=utf-8', count: sitemap.count, unit: 'URLs' },
    '/robots.txt': { body: buildRobotsTxt(), contentType: 'text/plain; charset=utf-8' },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = buildStaticFiles();
  fs.mkdirSync(distDir, { recursive: true });
  for (const [pathname, file] of Object.entries(files)) {
    const name = pathname.slice(1);
    fs.writeFileSync(path.join(distDir, name), file.body, 'utf8');
    const detail = Number.isInteger(file.count) ? ` (${file.count} ${file.unit})` : '';
    console.log(`Generated ${name}${detail}`);
  }
}
