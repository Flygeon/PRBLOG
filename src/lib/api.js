import { COMMENTS, VIEWS } from './config.js';
import { pages as contentPages, projects as contentProjects, links as contentLinks } from '../content.js';
import { posts as contentPosts } from './posts.js';

// All content comes from src/content.js and src/posts/*.md — no backend, no i18n.

export function getIndex() {
  return Promise.resolve(contentPosts);
}

export function peekIndex() {
  return contentPosts;
}

export function getPost(slug) {
  return Promise.resolve(contentPosts.find((p) => p.slug === slug) || false);
}

export function peekPost(slug) {
  return contentPosts.find((p) => p.slug === slug) || false;
}

export function getPage(id) {
  const markdown = contentPages[id] || '';
  return Promise.resolve({ markdown, fallback: false });
}

export function peekPage(id) {
  return { markdown: contentPages[id] || '', fallback: false };
}

export function getProjects() {
  return Promise.resolve(contentProjects || []);
}

export function peekProjects() {
  return contentProjects || [];
}

export function peekLinks() {
  return contentLinks || [];
}

export function getSearchIndex() {
  return Promise.resolve(
    contentPosts.map((p) => ({
      path: `/articles/${p.slug}`,
      title: p.title || '',
      date: p.date || '',
      tags: p.tags || [],
      summary: p.summary || '',
      text: (p.markdown || '').replace(/[#*`>\[\]]/g, ' '),
    })),
  );
}

export function peekSearchIndex() {
  return getSearchIndex();
}

export function prefetchSearch() {}
export function prefetchPages() {}

export function resolveRouteData() {
  return Promise.resolve();
}

export async function getViews() {
  return 0;
}

export async function getBatchViews() {
  return {};
}

export function prefetchDiscussion() {}

export async function getDiscussion() {
  return null;
}

export { VIEWS, COMMENTS };
