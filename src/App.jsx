import { useEffect, useMemo, useState } from 'preact/hooks';
import { installLinkInterceptor, parseRoute, useLocation } from './lib/router.js';
import { s } from './lib/i18n.js';
import { useTheme } from './lib/theme.js';
import { initSession, peekPost, prefetchPages, resolveRouteData } from './lib/api.js';
import { installHistoryTransitionFlag, runViewTransition, transitionDirection } from './lib/viewTransition.js';
import { PAGES, SITE } from './lib/config.js';
import { Shell } from './components/Shell.jsx';
import { ImageViewer } from './components/ImageViewer.jsx';
import { Icon } from './components/Icon.jsx';
import { Home } from './pages/Home.jsx';
import { Articles } from './pages/Articles.jsx';
import { Article } from './pages/Article.jsx';
import { Archive } from './pages/Archive.jsx';
import { Tags } from './pages/Tags.jsx';
import { Projects } from './pages/Projects.jsx';
import { About } from './pages/About.jsx';
import { Friends } from './pages/Friends.jsx';
import { Search } from './pages/Search.jsx';
import { Subscribe } from './pages/Subscribe.jsx';
import { DesignSystem } from './pages/DesignSystem.jsx';

const SITE_TITLE = SITE.title;

function NotFound() {
  return (
    <app-not-found>
      <div class="detail detail--empty" style={{ maxWidth: '100%' }}>
        <h1>404</h1>
        <p>{s.notFound.text}</p>
        <a
          class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
          href="/"
        >
          <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
          <span class="mdc-button__label">{s.notFound.home}</span>
          <span class="mat-focus-indicator"></span>
          <span class="mat-mdc-button-touch-target"></span>
        </a>
      </div>
    </app-not-found>
  );
}

function pageMeta(route) {
  const desc = SITE.description;
  switch (route.name) {
    case 'home':
      return { title: SITE_TITLE, description: desc };
    case 'article': {
      const post = peekPost(route.slug);
      const image = post?.cover ? (post.cover.startsWith('/') ? `${SITE.url}${post.cover}` : post.cover) : null;
      return { title: post && post.title ? `${post.title} - ${SITE_TITLE}` : SITE_TITLE, description: post?.summary || desc, image };
    }
    case 'articles':
      return { title: `${s.nav.articles} - ${SITE_TITLE}`, description: s.seo.articles };
    case 'archive':
      return { title: `${s.nav.archive} - ${SITE_TITLE}`, description: s.seo.archive };
    case 'tags':
      return { title: `${s.nav.tags} - ${SITE_TITLE}`, description: s.seo.tags };
    case 'projects':
      return { title: `${s.nav.projects} - ${SITE_TITLE}`, description: s.seo.projects };
    case 'links': {
      const page = PAGES.find((p) => p.id === 'links');
      return { title: `${page.title} - ${SITE_TITLE}`, description: page.description || desc };
    }
    case 'about': {
      const page = PAGES.find((p) => p.id === 'about');
      return { title: `${page.title} - ${SITE_TITLE}`, description: page.description || desc };
    }
    case 'search':
      return { title: `${s.titles.search} - ${SITE_TITLE}`, description: desc };
    case 'subscribe': {
      const t = route.mode === 'confirm' ? s.titles.confirm : route.mode === 'unsubscribe' ? s.titles.unsubscribe : s.titles.subscribe;
      return { title: `${t} - ${SITE_TITLE}`, description: s.seo.subscribe };
    }
    case 'ds':
      return { title: `设计系统 - ${SITE_TITLE}`, description: desc };
    case 'notFound':
      return { title: `${s.titles.notFound} - ${SITE_TITLE}`, description: desc };
    default:
      return { title: SITE_TITLE, description: desc };
  }
}

function setMetaTag(selector, content) {
  if (!content) return;
  const meta = document.querySelector(selector);
  if (meta) meta.setAttribute('content', content);
}

export function setMeta(title, description, image, route) {
  if (title) document.title = title;
  setMetaTag('meta[name="description"]', description);
  setMetaTag('meta[property="og:title"]', title);
  setMetaTag('meta[property="og:description"]', description);
  const canonicalPath = route?.name === 'article'
    ? `/articles/${route.slug}`
    : route?.name === 'ds'
      ? '/'
      : `/${route?.path ?? ''}`.replace(/\/+/g, '/');
  const canonicalUrl = `${SITE.url}${canonicalPath === '/' ? '/' : canonicalPath}`;
  setMetaTag('meta[property="og:url"]', canonicalUrl);
  setMetaTag('meta[property="og:image"]', image || `${SITE.url}/og-image.png`);
  setMetaTag('meta[property="og:type"]', image ? 'article' : 'website');
  setMetaTag('meta[name="twitter:title"]', title);
  setMetaTag('meta[name="twitter:description"]', description);
  setMetaTag('meta[name="twitter:image"]', image || `${SITE.url}/og-image.png`);
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.append(canonical);
  }
  canonical.href = canonicalUrl;
}

export function App() {
  const loc = useLocation();
  const targetRoute = useMemo(() => parseRoute(loc.pathname), [loc.pathname]);
  const [route, setRoute] = useState(targetRoute);
  const [mode, setMode] = useTheme();
  const [viewer, setViewer] = useState(null);

  useEffect(() => {
    const offLink = installLinkInterceptor();
    const offHistory = installHistoryTransitionFlag();
    return () => {
      offLink();
      offHistory();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (targetRoute.name === route.name && targetRoute.path === route.path && targetRoute.slug === route.slug) return;
    resolveRouteData(targetRoute).then(() => {
      if (!alive) return;
      const direction = transitionDirection(route, targetRoute);
      runViewTransition(() => setRoute(targetRoute), direction);
    });
    return () => {
      alive = false;
    };
  }, [targetRoute]);

  useEffect(() => {
    prefetchPages();
    initSession();
    document.documentElement.lang = 'zh-CN';
  }, []);

  useEffect(() => {
    const meta = pageMeta(route);
    setMeta(meta.title, meta.description, meta.image, route);
  }, [route.name, route.mode, route.path]);

  const openImage = (images, start) => setViewer({ images, start, key: Date.now() });
  const openViewer = (images, start) => setViewer({ images, start, key: Date.now() });

  let page;
  let key = route.path + '|' + (route.mode || '');
  switch (route.name) {
    case 'home':
      page = <Home key={key} s={s} onOpenImage={openImage} />;
      break;
    case 'articles':
      page = <Articles key={key} s={s} />;
      break;
    case 'article':
      page = <Article key={key} slug={route.slug} s={s} onOpenImage={openImage} />;
      break;
    case 'archive':
      page = <Archive key={key} s={s} />;
      break;
    case 'tags':
      page = <Tags key={key} s={s} />;
      break;
    case 'projects':
      page = <Projects key={key} s={s} onOpenViewer={openViewer} />;
      break;
    case 'links':
      page = <Friends key={key} s={s} />;
      break;
    case 'about':
      page = <About key={key} pageId={route.name} s={s} onOpenImage={openImage} />;
      break;
    case 'search':
      page = <Search key={key} s={s} />;
      break;
    case 'subscribe':
      page = <Subscribe key={key} mode={route.mode} s={s} />;
      break;
    case 'ds':
      page = <DesignSystem key={key} />;
      break;
    default:
      page = <NotFound key={key} />;
  }

  return (
    <app-root>
      <Shell
        s={s}
        route={route}
        mode={mode}
        onToggleTheme={() => setMode(mode === 'dark' ? 'light' : 'dark')}
      >
        {page}
      </Shell>
      {viewer ? (
        <ImageViewer
          key={viewer.key}
          images={viewer.images}
          start={viewer.start}
          s={s}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </app-root>
  );
}

export { Icon };
