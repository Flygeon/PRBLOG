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

export { VIEWS, COMMENTS };

// ---- Discussions backend (comments + annotations) ---------------------------------------

const API_ORIGIN = COMMENTS.apiOrigin || '';
const SESSION_KEY = 'flygeon:blog-session';
const VIEWER_KEY = 'flygeon:blog-viewer';

export const DISCUSSION_CATEGORY = COMMENTS.category || 'General';

let sessionToken = '';
let sessionViewer = null;

function storageGet(key) {
  try { return localStorage.getItem(key) || ''; } catch { return ''; }
}
function storageSet(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* storage disabled */ }
}

// apiOrigin may be empty: requests then go to same-origin /api (Vite proxy in dev,
// Worker route in production). Only an explicit enabled=false turns the feature off.
export function apiEnabled() {
  return Boolean(COMMENTS.enabled);
}

export function currentSession() {
  return { token: sessionToken, viewer: sessionViewer, ready: sessionReady };
}

let sessionReady = false;
const sessionListeners = new Set();

export function onSessionChange(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function emitSession() {
  for (const listener of sessionListeners) listener();
}

async function apiFetch(path, { method = 'GET', body, auth = true, timeoutMs = 20000 } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(`${API_ORIGIN}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await response.json(); } catch { /* non-JSON error page */ }
  if (!response.ok) {
    const error = new Error((data && data.error) || `HTTP ${response.status}`);
    error.status = response.status;
    error.code = data && data.code;
    error.field = (data && data.field) || null;
    throw error;
  }
  return data;
}

function normalizeAuthor(author) {
  const a = author || {};
  return {
    login: a.login || 'ghost',
    avatarUrl: a.avatarUrl || '',
    url: a.url || (a.login ? `https://github.com/${a.login}` : ''),
  };
}

function normalizeReactions(reactions) {
  const out = {};
  for (const [type, value] of Object.entries(reactions || {})) {
    if (!value || typeof value !== 'object') continue;
    out[type] = { count: Number(value.count) || 0, viewerHasReacted: Boolean(value.viewerHasReacted) };
  }
  return out;
}

function normalizeReplies(list) {
  return (Array.isArray(list) ? list : []).filter(Boolean).map((reply) => ({
    id: reply.id,
    author: normalizeAuthor(reply.author),
    body: reply.body || '',
    bodyHTML: reply.bodyHTML || '',
    createdAt: reply.createdAt || '',
    reactions: normalizeReactions(reply.reactions),
    replies: normalizeReplies(reply.replies),
  }));
}

function normalizeDiscussion(discussion) {
  if (!discussion) return null;
  return {
    id: discussion.id,
    url: discussion.url || '',
    totalCommentCount: Number(discussion.totalCommentCount) || 0,
    reactions: normalizeReactions(discussion.reactions),
    comments: (Array.isArray(discussion.comments) ? discussion.comments : []).filter(Boolean).map((comment) => ({
      id: comment.id,
      author: normalizeAuthor(comment.author),
      body: comment.body || '',
      bodyHTML: comment.bodyHTML || '',
      createdAt: comment.createdAt || '',
      reactions: normalizeReactions(comment.reactions),
      replies: normalizeReplies(comment.replies),
    })),
  };
}

export function setSession(token, viewer) {
  sessionToken = token || '';
  sessionViewer = viewer || null;
  storageSet(SESSION_KEY, sessionToken);
  storageSet(VIEWER_KEY, sessionViewer ? JSON.stringify(sessionViewer) : '');
  sessionReady = true;
  emitSession();
}

export function clearSession() {
  setSession('', null);
}

export function startOAuth(returnTo = window.location.href) {
  window.location.href = `${API_ORIGIN}/api/oauth/login?return_to=${encodeURIComponent(returnTo)}`;
}

// Restores the session after the OAuth callback (?giscus=<sealed token>) or from storage.
let sessionInitPromise = null;

export function initSession() {
  if (!sessionInitPromise) {
    sessionInitPromise = restoreSession().finally(() => { sessionInitPromise = null; });
  }
  return sessionInitPromise;
}

async function restoreSession() {
  if (!apiEnabled()) {
    sessionReady = true;
    return;
  }
  const url = new URL(window.location.href);
  const callback = url.searchParams.get('giscus');
  if (callback) {
    sessionToken = callback;
    sessionViewer = null;
    sessionReady = false;
    url.searchParams.delete('giscus');
    const clean = url.pathname + url.search + url.hash;
    window.history.replaceState(null, '', clean || '/');
  } else {
    sessionToken = storageGet(SESSION_KEY);
    try { sessionViewer = JSON.parse(storageGet(VIEWER_KEY) || 'null'); } catch { sessionViewer = null; }
  }
  if (!sessionToken) {
    sessionReady = true;
    emitSession();
    return;
  }
  try {
    const data = await apiFetch('/api/session', { auth: true });
    if (data && data.user) {
      setSession(sessionToken, data.user);
      return;
    }
  } catch (error) {
    if (error.status === 401) clearSession();
  }
  sessionReady = true;
  emitSession();
}

export async function logout() {
  try { if (apiEnabled() && sessionToken) await apiFetch('/api/logout', { method: 'POST', body: {} }); } catch { /* local logout still succeeds */ }
  clearSession();
}

// Returns the discussion list for a term. The caller (Comments/Annotations) passes the
// upstream term verbatim so the backend can map it to a GitHub Discussions thread.
export async function getDiscussion(term, { fresh = false } = {}) {
  if (!apiEnabled()) return null;
  const params = new URLSearchParams({ term, category: DISCUSSION_CATEGORY });
  if (fresh) params.set('fresh', '1');
  try {
    const data = await apiFetch(`/api/discussions/thread?${params.toString()}`, { auth: Boolean(sessionToken) });
    if (!data || !Array.isArray(data.discussions)) return null;
    return data.discussions.map(normalizeDiscussion).filter(Boolean);
  } catch (error) {
    if (error.status === 401) clearSession();
    return null;
  }
}

export async function postComment({ term, category = DISCUSSION_CATEGORY, body, replyToId = null, discussionId = null }) {
  try {
    const data = await apiFetch('/api/comments', { method: 'POST', body: { term, category, body, replyToId, discussionId } });
    return normalizeComment(data.comment);
  } catch (error) {
    if (error.status === 401) clearSession();
    throw error;
  }
}

function normalizeComment(comment) {
  const out = normalizeReplies([comment])[0] || {};
  out.replyCount = Array.isArray(out.replies) ? out.replies.length : 0;
  return out;
}

export async function submitFriendApplication(application) {
  try {
    const data = await apiFetch('/api/friend-links/applications', { method: 'POST', body: application });
    const discussion = data && data.discussion;
    if (!discussion || typeof discussion.url !== 'string' || !/^https?:\/\//i.test(discussion.url)) {
      throw new Error('invalid application response');
    }
    return discussion;
  } catch (error) {
    if (error.status === 401) clearSession();
    throw error;
  }
}

export async function toggleReaction({ subjectId, content, active }) {
  try {
    return await apiFetch('/api/reactions', { method: 'POST', body: { subjectId, content, active } });
  } catch (error) {
    if (error.status === 401) clearSession();
    throw error;
  }
}

export async function fetchSession() {
  if (!apiEnabled() || !sessionToken) return null;
  try {
    const data = await apiFetch('/api/session', { auth: true });
    return data.user || null;
  } catch { return null; }
}
