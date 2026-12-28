import { projects as contentProjects, site as contentSite } from '../content.js';

// Site metadata is read from the single content file the owner edits.
export const SITE = {
  url: contentSite.url,
  host: contentSite.host,
  title: contentSite.title,
  brand: contentSite.brand,
  author: contentSite.author,
  description: contentSite.description,
};

export const NAV = [
  { id: '', icon: 'home', builtin: true },
  { id: 'articles', icon: 'article', builtin: true },
  { id: 'archive', icon: 'calendar_month', builtin: true },
  { id: 'tags', icon: 'sell', builtin: true },
  ...(contentProjects.length ? [{ id: 'projects', icon: 'apps', builtin: true }] : []),
  { id: 'links', icon: 'link', label: '友链' },
  { id: 'about', icon: 'person', label: '关于' },
];

export const PAGES = [
  {
    id: 'links',
    title: '友链',
    description: `${contentSite.author} 的朋友们的网站。`,
  },
  {
    id: 'about',
    title: '关于',
    description: '本站的版权政策、评论政策和用到的开源项目的协议。',
  },
];

export const HOME_RECENT_POSTS = 5;

export const MARKDOWN_OPTS = {
  breaks: false,
  alerts: true,
  katex: true,
  footnotes: true,
  highPriorityImages: 1,
  eagerImages: 3,
};

// Comments, annotations and friend applications are served by the EdgeOne API in ./server.
// VITE_API_ORIGIN overrides the deployed API origin (e.g. for local development).
export const COMMENTS = {
  enabled: true,
  repo: 'Flygeon/PRBLOG',
  category: 'General',
  annotations: true,
  apiOrigin: import.meta.env?.VITE_API_ORIGIN || 'https://api.flygeon.top',
  refreshSeconds: 5,
};

export const SUBSCRIBE = { enabled: false };
export const VIEWS = { enabled: false };
export const API_ORIGIN = '';
export const READ_ONLY_REMOTE = true;

export const THEME_KEY = 'cubepress:theme-mode';
