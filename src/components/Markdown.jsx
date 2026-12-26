import { useEffect, useMemo, useRef } from 'preact/hooks';
import { render } from 'preact';
import { renderMarkdown, imageInfo } from '../lib/markdown.js';
import { SITE } from '../lib/config.js';
import { RepoCard } from './RepoCard.jsx';
import { Icon } from './Icon.jsx';

function CopyrightCard() {
  return (
    <div class="mat-ripple cp-card">
      <div class="cp-card__icon">
        <Icon name="deployed_code" />
      </div>
      <div class="cp-card__body">
        <div class="cp-card__title">{SITE.brand}</div>
        <div class="cp-card__desc">使用 Markdown 构建</div>
        <div class="cp-card__meta">
          <span>Angular 22.0.5</span>
          <span class="cp-card__sep">·</span>
          <span>CSR</span>
          <span class="cp-card__sep">·</span>
          <span>Win32</span>
        </div>
      </div>
    </div>
  );
}

const NO_LIGHTBOX = 'a, [data-md-widget], .md-cards, .md-figure, .md-diagram';

function decodeConfig(el) {
  const raw = el.dataset.config || '';
  return JSON.parse(decodeURIComponent(escape(atob(raw))));
}

export function Markdown({ source, highlights, diagrams, s, onOpenImage, onRendered }) {
  const bodyRef = useRef(null);
  const html = useMemo(
    () => renderMarkdown(source || '', { highlights: highlights || {}, diagrams: diagrams || {} }),
    [source, highlights, diagrams],
  );

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const mounted = [];
    body.querySelectorAll('[data-md-widget]').forEach((el) => {
      const kind = el.dataset.mdWidget;
      if (kind === 'repo' && el.dataset.config) {
        try {
          const cfg = decodeConfig(el);
          render(<RepoCard repo={cfg.repo} s={s} />, el);
          mounted.push(el);
        } catch {
          /* ignore malformed config */
        }
      } else if (kind === 'cubepress-copyright') {
        render(<CopyrightCard />, el);
        mounted.push(el);
      }
    });
    onRendered?.(body);
    return () => {
      for (const el of mounted) render(null, el);
    };
  }, [html]);

  const onClick = (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const img = target.closest('img');
    if (img && bodyRef.current && img.closest('.md-body') === bodyRef.current && !img.closest(NO_LIGHTBOX)) {
      const all = [...bodyRef.current.querySelectorAll('img')].filter((d) => !d.closest(NO_LIGHTBOX));
      onOpenImage?.(all.map(imageInfo), Math.max(0, all.indexOf(img)));
      return;
    }

    const copyBtn = target.closest('[data-copy]');
    if (copyBtn) {
      const block = copyBtn.closest('.md-code');
      if (!block) return;
      const code = decodeURIComponent(block.dataset.code || '');
      navigator.clipboard?.writeText(code).then(() => {
        copyBtn.classList.add('is-copied');
        setTimeout(() => copyBtn.classList.remove('is-copied'), 3000);
      });
      return;
    }

    const anchor = target.closest('a[href^="#"]');
    if (anchor) {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const id = decodeURIComponent(href.slice(1));
      const body = bodyRef.current;
      let dest = null;
      try {
        dest = body?.querySelector(`#${CSS.escape(id)}`) ?? document.getElementById(id);
      } catch {
        dest = document.getElementById(id);
      }
      if (!dest) return;
      e.preventDefault();
      dest.scrollIntoView({ behavior: 'smooth', block: 'center' });
      body?.querySelectorAll('[data-current-target]').forEach((el) => el.removeAttribute('data-current-target'));
      dest.setAttribute('data-current-target', '');
    }
  };

  return (
    <app-markdown>
      <div class="md-body" ref={bodyRef} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
    </app-markdown>
  );
}
