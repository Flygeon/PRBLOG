import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { NAV, SITE } from '../lib/config.js';
import { prefetchSearch } from '../lib/api.js';
import { navigate } from '../lib/router.js';

export function Shell({ s, route, mode, onToggleTheme, children }) {
  const [fabOpen, setFabOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  const navItems = NAV.map((item) => ({
    id: item.id,
    icon: item.icon,
    label: item.builtin ? s.nav[item.id || 'home'] : item.label,
  }));

  const seg = route.path.split('/').filter(Boolean);
  const first = seg[0] ?? '';
  const activeId = navItems.some((n) => n.id === first) ? first : undefined;

  useEffect(() => {
    setFabOpen(false);
  }, [route.href]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrolled(y > 0);
      setProgress(max > 0 ? Math.min(100, Math.round((y / max) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [route.href]);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  useEffect(() => {
    const onKeydown = (e) => {
      if (e.isComposing || e.altKey) return;
      const t = e.target instanceof Element ? e.target.closest('input, textarea, select, [contenteditable="true"]') : null;
      const slash = e.key === '/' && !t && !e.ctrlKey && !e.metaKey;
      const ctrlK = e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey);
      if (!slash && !ctrlK) return;
      e.preventDefault();
      const input = document.querySelector('.search__input');
      if (input) input.focus();
      else navigate('/search');
    };
    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, []);

  const modeLabel = mode === 'dark' ? s.shell.dark : s.shell.light;

  return (
    <div class="shell">
      <header class="topbar">
        <div class="topbar__inner">
          <a class="topbar__brand" href="/" aria-label={SITE.brand}>
            <img class="topbar__brand-avatar" src="/images/avatar.png" alt="" width="28" height="28" />
            <span class="topbar__brand-name">{SITE.brand}</span>
          </a>
          <nav class="topbar__nav" aria-label={s.nav.label}>
            {navItems.map((item) => {
              const active = activeId === item.id;
              const href = '/' + item.id;
              return (
                <a
                  key={item.id}
                  class={'topbar__link' + (active ? ' topbar__link--active' : '')}
                  aria-current={active ? 'page' : null}
                  href={href}
                >
                  <Icon name={item.icon} class="topbar__link-icon" /> {item.label}{' '}
                </a>
              );
            })}
          </nav>
          <div class="topbar__actions">
            <a
              type="application/rss+xml"
              class="mat-mdc-tooltip-trigger topbar__icon"
              href="/feed.xml"
              aria-label={s.shell.rss}
            >
              <Icon name="rss_feed" />
            </a>
            <a
              class="mat-mdc-tooltip-trigger topbar__icon topbar__icon--travellings"
              href="https://www.travellings.cn/go.html"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.shell.travellings}
              title={s.shell.travellings}
            >
              <svg class="topbar__travellings-icon" viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false">
                <path d="M160-340v-380q0-53 27.5-84.5t72.5-48q45-16.5 102.5-22T480-880q66 0 124.5 5.5t102 22q43.5 16.5 68.5 48t25 84.5v380q0 59-40.5 99.5T660-200l60 60v20h-80l-80-80H400l-80 80h-80v-20l60-60q-59 0-99.5-40.5T160-340Zm320-460q-106 0-155 12.5T258-760h448q-15-17-64.5-28.5T480-800ZM240-560h200v-120H240v120Zm420 80H240h480-60Zm-140-80h200v-120H520v120ZM340-320q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm280 0q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm-320 40h360q26 0 43-17t17-43v-140H240v140q0 26 17 43t43 17Zm180-480h226-448 222Z"/>
              </svg>
            </a>
            <a
              class="mat-mdc-tooltip-trigger topbar__icon"
              aria-label={s.titles.search}
              href="/search"
              onMouseEnter={() => prefetchSearch()}
              onFocus={() => prefetchSearch()}
            >
              <Icon name="search" />
            </a>
            <button
              type="button"
              class="mat-mdc-tooltip-trigger topbar__icon"
              aria-label={modeLabel}
              onClick={onToggleTheme}
            >
              <Icon name={mode === 'dark' ? 'dark_mode' : 'light_mode'} />
            </button>
          </div>
        </div>
      </header>
      <main class="shell__content">{children}</main>
      <app-nav-fab>
        <div
          class={'nav-fab__scrim' + (fabOpen ? ' nav-fab__scrim--open' : '')}
          onClick={() => setFabOpen(false)}
        ></div>
        <nav
          class={
            'nav-fab' +
            (fabOpen ? ' nav-fab--open' : '') +
            (scrolled ? ' nav-fab--scrolled' : '')
          }
          aria-label={s.nav.label}
        >
          <ul id="nav-fab-menu" class="nav-fab__menu" inert={fabOpen ? undefined : ''}>
            {navItems.map((item, idx) => {
              const active = activeId === item.id;
              return (
                <li key={item.id}>
                  <a
                    class={'nav-fab__item' + (active ? ' nav-fab__item--active' : '')}
                    style={{ '--i': String(6 - idx) }}
                    aria-current={active ? 'page' : null}
                    href={'/' + item.id}
                  >
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            class="mdc-fab mat-mdc-fab-base mat-mdc-fab mat-mdc-button-base nav-fab__toggle mat-accent _mat-animation-noopable"
            aria-controls="nav-fab-menu"
            aria-expanded={fabOpen ? 'true' : 'false'}
            aria-label={scrolled ? s.nav.backToTop : fabOpen ? s.nav.close : s.nav.open}
            onClick={scrolled ? scrollToTop : () => setFabOpen((v) => !v)}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-fab__ripple"></span>
            {scrolled ? (
              <span class="nav-fab__progress" aria-hidden="true">
                <span class="nav-fab__percent">{progress}%</span>
              </span>
            ) : (
              <Icon name={fabOpen ? 'close' : 'menu'} />
            )}
            <span class="mdc-button__label"></span>
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        </nav>
      </app-nav-fab>
    </div>
  );
}
