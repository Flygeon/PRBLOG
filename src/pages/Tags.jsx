import { useEffect, useState } from 'preact/hooks';
import { peekIndex } from '../lib/api.js';
import { postLinkProps } from '../lib/post.js';
import { Icon } from '../components/Icon.jsx';

function allTagsOf(posts) {
  const map = new Map();
  for (const p of posts) {
    for (const t of p.tags || []) map.set(t, (map.get(t) ?? 0) + 1);
  }
  return Array.from(map, ([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
}

export function Tags({ s }) {
  const list = peekIndex() ?? [];
  const [activeTag, setActiveTag] = useState(null);
  const [filtered, setFiltered] = useState([]);

  useEffect(() => {
    setActiveTag(null);
    setFiltered([]);
    const tag = new URLSearchParams(location.search).get('tag');
    if (tag) {
      setActiveTag(tag);
      setFiltered(list.filter((p) => (p.tags || []).includes(tag)));
    }
  }, []);

  const allTags = allTagsOf(list);
  const knownActiveTag = allTags.some((t) => t.tag === activeTag) ? activeTag : null;

  const selectTag = (tag) => {
    if (activeTag === tag) {
      setActiveTag(null);
      setFiltered([]);
      return;
    }
    setActiveTag(tag);
    setFiltered(list.filter((p) => (p.tags || []).includes(tag)));
  };

  return (
    <app-tags>
      <div class="tags-page">
        <h1 class="tags-page__title">
          {s.nav.tags} <span class="tags-page__count">{s.tags.count(allTags.length)}</span>
        </h1>
        <div class="tags-page__cloud">
          {allTags.map((t) => {
            if (knownActiveTag && knownActiveTag !== t.tag) return null;
            const active = activeTag === t.tag;
            return (
              <button
                type="button"
                key={t.tag}
                class={'tag-chip' + (active ? ' tag-chip--active' : '')}
                aria-pressed={active}
                onClick={() => selectTag(t.tag)}
              >
                <Icon name="sell" />
                {' '}
                {t.tag}{' '}
                <span class="tag-chip__count">{t.count}</span>
              </button>
            );
          })}
        </div>
        {activeTag ? (
          <>
            <h2 class="tags-page__subtitle">
              <Icon name="sell" />
              {' '}
              {activeTag}{' '}
              <span class="tags-page__badge">{s.posts.short(filtered.length)}</span>
            </h2>
            <div class="tags-page__list">
              {filtered.map((p) => (
                <a class="post-card" key={p.slug} {...postLinkProps(p)}>
                  <h3 class="post-card__title">{p.title}</h3>
                  {p.summary ? <p class="post-card__summary">{p.summary}</p> : null}
                  <span class="post-card__date">{p.date}</span>
                </a>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </app-tags>
  );
}
