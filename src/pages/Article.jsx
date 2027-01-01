import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getPost, getViews, peekPost } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import { COMMENTS, SITE } from '../lib/config.js';
import { setMeta } from '../App.jsx';
import { Icon } from '../components/Icon.jsx';
import { Markdown } from '../components/Markdown.jsx';
import { Toc } from '../components/Toc.jsx';
import { Annotations } from '../components/Annotations.jsx';
import { Comments } from '../components/Comments.jsx';

function TagChip({ label }) {
  return (
    <a class="tag-chip" href={`/tags?tag=${encodeURIComponent(label)}`}>
      <Icon name="sell" />
      {' '}
      {label}
    </a>
  );
}

function TocPanel({ markdown, s }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div class="detail__toc-inline">
      <mat-expansion-panel class={'mat-expansion-panel' + (expanded ? ' mat-expanded' : '')}>
        <mat-expansion-panel-header
          role="button"
          class={'mat-expansion-panel-header mat-focus-indicator' + (expanded ? ' mat-expanded' : '')}
          id="mat-expansion-panel-header-0"
          tabindex="0"
          aria-controls="cdk-accordion-child-0"
          aria-expanded={expanded ? 'true' : 'false'}
          aria-disabled="false"
          onClick={() => setExpanded((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded((v) => !v);
            }
          }}
        >
          <span class="mat-content">
            <mat-panel-title class="mat-expansion-panel-header-title">
              <Icon name="toc" /> {s.article.toc}{' '}
            </mat-panel-title>
          </span>
          <span class="mat-expansion-indicator">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960" aria-hidden="true" focusable="false">
              <path d="M480-345 240-585l56-56 184 184 184-184 56 56-240 240Z"></path>
            </svg>
          </span>
        </mat-expansion-panel-header>
        <div class="mat-expansion-panel-content-wrapper" inert={expanded ? undefined : ''}>
          <div role="region" class="mat-expansion-panel-content" id="cdk-accordion-child-0" aria-labelledby="mat-expansion-panel-header-0">
            <div class="mat-expansion-panel-body">
              <Toc markdown={markdown} s={s} />
            </div>
          </div>
        </div>
      </mat-expansion-panel>
    </div>
  );
}

function ArticleNotFound({ s }) {
  return (
    <app-article-detail>
      <div class="detail detail--empty">
        <h1>404</h1>
        <p>{s.article.notFound}</p>
        <a
          class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
          href="/articles"
        >
          <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
          <span class="mdc-button__label">{s.article.back}</span>
          <span class="mat-focus-indicator"></span>
          <span class="mat-mdc-button-touch-target"></span>
        </a>
      </div>
    </app-article-detail>
  );
}

export function Article({ slug, s, onOpenImage }) {
  const { value: post } = useData(
    () => {
      const p = peekPost(slug);
      return p !== undefined ? p || false : undefined;
    },
    () => getPost(slug).then((v) => v || false).catch(() => false),
    [slug],
  );
  const [views, setViews] = useState(0);
  const mdRootRef = useRef(null);

  useEffect(() => {
    if (!post || !post.slug) return;
    let alive = true;
    getViews(slug).then((v) => alive && setViews(v || 0));
    return () => {
      alive = false;
    };
  }, [slug, post && post.slug]);

  useEffect(() => {
    if (post === undefined || post === null) return;
    if (post === false) {
      setMeta(`${s.article.notFound} - ${SITE.title}`, SITE.description, null, null);
      return;
    }
    const image = post.cover ? (post.cover.startsWith('/') ? `${SITE.url}${post.cover}` : post.cover) : null;
    setMeta(`${post.title} - ${SITE.title}`, post.summary || SITE.description, image, { name: 'article', slug: post.slug });
  }, [post]);

  const renderedMarkdown = useMemo(() => {
    if (!post || !post.markdown) return '';
    return post.markdown.replace(/(\(|\bsrc=["'])images\//g, `$1/posts/${post.slug}/images/`);
  }, [post]);

  if (post === undefined || post === null) return <app-article-detail />;
  if (post === false) return <ArticleNotFound s={s} />;

  const hasToc = /^#{2,4}\s+.+$/m.test(renderedMarkdown);

  return (
    <app-article-detail>
      <div class={'detail-layout' + (hasToc ? '' : ' detail-layout--no-toc')}>
        <article class="detail">
          <header class="detail__header">
            <h1 class={'detail__title' + (post.short ? ' detail__title--short' : '')}>
              {post.title}
            </h1>
            <div class="detail__meta">
              <span class="detail__date">
                <Icon name="calendar_today" /> {post.date}{' '}
              </span>
              {views ? (
                <span class="detail__views">
                  <Icon name="visibility" /> {s.posts.views(views)}{' '}
                </span>
              ) : null}
              {post.tags && post.tags.length ? (
                <div class="detail__tags">
                  {post.tags.map((t) => (
                    <TagChip key={t} label={t} />
                  ))}
                </div>
              ) : null}
            </div>
          </header>
          {hasToc ? <TocPanel markdown={renderedMarkdown} s={s} /> : null}
          <Markdown
            source={renderedMarkdown}
            highlights={post.highlights}
            diagrams={post.diagrams}
            s={s}
            onOpenImage={onOpenImage}
            onRendered={(el) => {
              mdRootRef.current = el;
            }}
          />
          {COMMENTS.annotations ? (
            <Annotations slug={post.slug} s={s} getRoot={() => mdRootRef.current} />
          ) : null}
          <p class="detail__license">
            {s.article.licenseBefore}
            <a
              class="ds-link ds-link--plain"
              href="https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans"
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.article.licenseLink}
            </a>
            {s.article.licenseAfter}
          </p>
          <Comments term={'/articles/' + post.slug} s={s} />
        </article>
        {hasToc ? (
          <aside class="detail-sidebar">
            <Toc markdown={renderedMarkdown} s={s} />
          </aside>
        ) : null}
      </div>
    </app-article-detail>
  );
}
