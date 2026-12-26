import { useEffect, useState } from 'preact/hooks';

const EVT = 'routechange';

export function currentLocation() {
  return {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    href: location.pathname + location.search + location.hash,
  };
}

export function notify() {
  window.dispatchEvent(new Event(EVT));
}

export function navigate(to, { replace = false } = {}) {
  const url = new URL(to, location.origin);
  const samePage = url.pathname === location.pathname;
  const target = url.pathname + url.search + url.hash;
  const cur = location.pathname + location.search + location.hash;
  if (target === cur) return;
  if (replace) history.replaceState(null, '', target);
  else history.pushState(null, '', target);
  if (!samePage) {
    if (url.hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (el) el.scrollIntoView();
      });
    } else {
      window.scrollTo(0, 0);
    }
  }
  notify();
}

export function useLocation() {
  const [loc, setLoc] = useState(currentLocation);
  useEffect(() => {
    const on = () => setLoc(currentLocation());
    window.addEventListener('popstate', on);
    window.addEventListener(EVT, on);
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener(EVT, on);
    };
  }, []);
  return loc;
}

export function installLinkInterceptor() {
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download')) return;
    const raw = a.getAttribute('href');
    if (!raw) return;
    if (raw.startsWith('#')) return;
    if (/^(https?:)?\/\//i.test(raw)) {
      const url = new URL(raw, location.href);
      if (url.origin !== location.origin) return;
    }
    if (/^(mailto|tel|javascript):/i.test(raw)) return;
    const url = new URL(raw, location.href);
    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}

export function parseRoute(pathname) {
  const seg = pathname.split('/').filter(Boolean);
  if (seg.length === 0) return { path: pathname, name: 'home' };
  if (seg[0] === 'articles') {
    if (seg.length === 1) return { path: pathname, name: 'articles' };
    if (seg.length === 2) return { path: pathname, name: 'article', slug: decodeURIComponent(seg[1]) };
  }
  if (seg.length === 1) {
    let name = seg[0];
    if (name === 'friends') name = 'links'; // legacy route from the old blog
    if (['archive', 'tags', 'projects', 'links', 'about', 'search', 'ds'].includes(name)) return { path: pathname, name };
    if (name === 'subscribe') return { path: pathname, name: 'subscribe', mode: 'form' };
  }
  if (seg.length === 2 && seg[0] === 'subscribe' && (seg[1] === 'confirm' || seg[1] === 'unsubscribe')) {
    return { path: pathname, name: 'subscribe', mode: seg[1] };
  }
  return { path: pathname, name: 'notFound' };
}
