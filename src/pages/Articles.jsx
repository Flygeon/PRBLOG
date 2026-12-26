import { peekIndex } from '../lib/api.js';
import { postLinkProps } from '../lib/post.js';
import { Icon } from '../components/Icon.jsx';

function PostRow({ post, s }) {
  const linkProps = postLinkProps(post);

  if (post.short) {
    return (
      <div class="post post--short">
        <time class="post__date" datetime={post.date}>
          {post.date}
        </time>
        <div class="post__body">
          <p class="post__excerpt">{post.excerpt ?? post.title}</p>
          <div class="post__actions">
            <a class="post__more" {...linkProps}>
              {' '}
              {post.more ? s.posts.readMore : s.posts.open}{' '}
              <Icon name="open_in_new" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <a class="post" {...linkProps}>
      <time class="post__date" datetime={post.date}>
        {post.date}
      </time>
      <div class="post__body">
        <h2 class="post__title">{post.title}</h2>
        {post.summary ? <p class="post__summary">{post.summary}</p> : null}
        <div class="post__meta">
          {(post.tags || []).map((t) => (
            <span class="post__tag" key={t}>
              #{t}
            </span>
          ))}
        </div>
      </div>
      {post.cover ? <img class="post__cover" alt="" loading="lazy" src={post.cover} /> : null}
    </a>
  );
}

export function Articles({ s }) {
  const list = peekIndex() ?? [];

  return (
    <app-articles>
      <div class="articles">
        <h1 class="articles__title">
          {' '}
          {s.nav.articles} <span class="articles__count">{s.posts.count(list.length)}</span>
        </h1>
        {list.length ? (
          list.map((p) => <PostRow key={p.slug} post={p} s={s} />)
        ) : (
          <p class="articles__empty">{s.posts.empty}</p>
        )}
      </div>
    </app-articles>
  );
}
