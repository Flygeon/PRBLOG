import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import test from 'node:test';
import {
  buildFeedXml,
  buildRobotsTxt,
  buildSitemapXml,
  escapeXml,
  loadPosts,
} from '../scripts/generate-feed.mjs';
import { projects } from '../src/content.js';

const siteUrl = 'https://flygeon.top';
const now = new Date('2026-12-27T12:34:56Z');
const posts = [
  { slug: 'newer & notes', title: 'A & B <draft>', date: '2026-08-28', summary: 'Summary & <b>bold</b>' },
  { slug: 'older', title: '旧文章', date: '2026-08-01', short: true, excerpt: '短文章摘要' },
];

test('RSS includes escaped metadata, absolute links and China-local publication dates', () => {
  const { xml, count } = buildFeedXml({ posts, now });

  assert.equal(count, 2);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">'));
  assert.ok(xml.includes('<link>https://flygeon.top/</link>'));
  assert.ok(xml.includes('<atom:link href="https://flygeon.top/feed.xml" rel="self" type="application/rss+xml" />'));
  assert.ok(xml.includes(`<lastBuildDate>${now.toUTCString()}</lastBuildDate>`));
  assert.ok(xml.includes('<title>A &amp; B &lt;draft&gt;</title>'));
  assert.ok(xml.includes('<link>https://flygeon.top/articles/newer%20%26%20notes</link>'));
  assert.ok(xml.includes('<guid isPermaLink="true">https://flygeon.top/articles/newer%20%26%20notes</guid>'));
  assert.ok(xml.includes('<pubDate>Thu, 27 Aug 2026 16:00:00 GMT</pubDate>'));
  assert.ok(xml.includes('<description>Summary &amp; &lt;b&gt;bold&lt;/b&gt;</description>'));
  assert.ok(xml.includes('<description>短文章摘要</description>'));
  assert.ok(!xml.includes('<description>true</description>'));
  assert.ok(xml.indexOf('<title>A &amp; B') < xml.indexOf('<title>旧文章</title>'));
});

test('sitemap lists canonical pages and every post without utility routes', () => {
  const { xml, count } = buildSitemapXml({ posts });
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expectedPages = ['/', '/articles', '/archive', '/tags', ...(projects.length ? ['/projects'] : []), '/links', '/about'];

  assert.equal(count, expectedPages.length + posts.length);
  assert.equal(locs.length, count);
  assert.equal(new Set(locs).size, count);
  for (const pathname of expectedPages) {
    assert.ok(locs.includes(`${siteUrl}${pathname}`), `missing page ${pathname}`);
  }
  for (const pathname of ['/search', '/subscribe', '/ds', '/friends', '/not-found']) {
    assert.ok(!locs.includes(`${siteUrl}${pathname}`), `utility route leaked into sitemap: ${pathname}`);
  }
  for (const post of posts) {
    assert.ok(locs.includes(`${siteUrl}/articles/${encodeURIComponent(post.slug)}`), `missing post ${post.slug}`);
  }
  assert.match(xml, /<loc>https:\/\/flygeon\.top\/<\/loc>\s*<lastmod>2026-08-28<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/flygeon\.top\/about<\/loc>\s*<\/url>/);
  assert.match(xml, /<loc>https:\/\/flygeon\.top\/articles\/newer%20%26%20notes<\/loc>\s*<lastmod>2026-08-28<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/flygeon\.top\/articles\/older<\/loc>\s*<lastmod>2026-08-01<\/lastmod>/);
});

test('robots.txt points crawlers to the generated sitemap', () => {
  assert.equal(buildRobotsTxt(), 'User-agent: *\nAllow: /\n\nSitemap: https://flygeon.top/sitemap.xml\n');
});

test('every Markdown post is present in both RSS and sitemap', async () => {
  const files = (await readdir(new URL('../src/posts/', import.meta.url))).filter((name) => name.endsWith('.md'));
  const allPosts = loadPosts();
  const feed = buildFeedXml({ now });
  const sitemap = buildSitemapXml();
  const locs = [...sitemap.xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

  assert.equal(allPosts.length, files.length);
  assert.equal(feed.count, files.length);
  assert.equal((feed.xml.match(/<item>/g) || []).length, files.length);
  assert.equal(sitemap.count, locs.length);
  for (const post of allPosts) {
    const url = `${siteUrl}/articles/${encodeURIComponent(post.slug)}`;
    assert.ok(feed.xml.includes(`<link>${escapeXml(url)}</link>`), `RSS is missing ${post.slug}`);
    assert.ok(locs.includes(escapeXml(url)), `sitemap is missing ${post.slug}`);
  }
});
