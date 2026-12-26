import { getIndex, getPage, peekIndex, peekPage } from '../lib/api.js';
import { HOME_RECENT_POSTS } from '../lib/config.js';
import { postHref } from '../lib/post.js';
import { Markdown } from '../components/Markdown.jsx';

export function Home({ s, onOpenImage }) {
  const page = peekPage('home') ?? { markdown: '', fallback: false };
  const posts = peekIndex() ?? [];
  const recentPosts = posts.slice(0, HOME_RECENT_POSTS);

  return (
    <app-home>
      <div class="home">
        <Markdown source={page.markdown} s={s} onOpenImage={onOpenImage} />
        {recentPosts.length ? (
          <section class="recent">
            <div class="recent__header">
              <h2>{s.home.recent}</h2>
              <a
                class="mdc-button mat-mdc-button-base mat-mdc-button mat-unthemed _mat-animation-noopable"
                href="/articles"
              >
                <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                <span class="mdc-button__label">{s.home.viewAll}</span>
                <span class="mat-focus-indicator"></span>
                <span class="mat-mdc-button-touch-target"></span>
              </a>
            </div>
            {recentPosts.map((p) => (
              <a class="post-item" href={postHref(p)} key={p.slug}>
                <div class="post-item__content">
                  <span class="post-item__title">{p.title}</span>
                  <span class="post-item__date">{p.date}</span>
                </div>
                {p.summary ? <p class="post-item__summary">{p.summary}</p> : null}
              </a>
            ))}
          </section>
        ) : null}
      </div>
    </app-home>
  );
}
