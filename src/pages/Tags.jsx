import { useEffect, useRef, useState } from 'preact/hooks';
import { peekIndex } from '../lib/api.js';
import { postLinkProps } from '../lib/post.js';
import { Icon } from '../components/Icon.jsx';

// Keep in sync with --ds-duration-normal: the whole tag cloud fades out for this
// long, then the new set of chips fades back in.
const FADE_MS = 200;

function allTagsOf(posts) {
  const map = new Map();
  for (const p of posts) {
    for (const t of p.tags || []) map.set(t, (map.get(t) ?? 0) + 1);
  }
  return Array.from(map, ([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
}

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Tags({ s }) {
  const list = peekIndex() ?? [];
  // What the chip cloud currently shows: null => every tag, otherwise only that tag.
  const [shownTag, setShownTag] = useState(null);
  const [filtered, setFiltered] = useState([]);
  const [resultsTag, setResultsTag] = useState(null);
  const [resultsLeaving, setResultsLeaving] = useState(false);
  // Group fade state. `leaving` is cleared only when the fade-out window ends;
  // `entering` marks freshly swapped chips that were mounted invisible and are
  // about to fade in (cleared after the browser has painted them once).
  const [leaving, setLeaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const timers = useRef([]);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  const after = (ms, fn) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  useEffect(() => {
    const tag = new URLSearchParams(location.search).get('tag');
    if (!tag) return;
    const posts = list.filter((p) => (p.tags || []).includes(tag));
    setFiltered(posts);
    setResultsTag(tag);
    if (allTagsOf(list).some((t) => t.tag === tag)) setShownTag(tag);
  }, []);

  useEffect(() => () => clearTimers(), []);

  // Let the invisible state paint once, then transition the new chips in.
  useEffect(() => {
    if (!entering) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEntering(false));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [entering]);

  const allTags = allTagsOf(list);
  const visibleTags = shownTag ? allTags.filter((t) => t.tag === shownTag) : allTags;
  const resultsOpen = resultsTag !== null;

  const selectTag = (tag) => {
    clearTimers();
    const reduced = prefersReducedMotion();

    // Every change goes through the same group fade: cloud out -> swap -> cloud in.
    if (reduced) {
      setLeaving(false);
      setEntering(false);
      if (shownTag === tag) {
        setShownTag(null);
        setResultsLeaving(false);
        setResultsTag(null);
        setFiltered([]);
      } else {
        setShownTag(tag);
        setResultsTag(tag);
        setResultsLeaving(false);
        setFiltered(list.filter((p) => (p.tags || []).includes(tag)));
      }
      return;
    }

    const deselecting = shownTag === tag;
    setLeaving(true);
    setResultsLeaving(true);
    after(FADE_MS, () => {
      setLeaving(false);
      setEntering(true);
      if (deselecting) {
        setShownTag(null);
        setResultsTag(null);
        setResultsLeaving(false);
        setFiltered([]);
      } else {
        setShownTag(tag);
        setResultsTag(tag);
        setResultsLeaving(false);
        setFiltered(list.filter((p) => (p.tags || []).includes(tag)));
      }
    });
  };

  return (
    <app-tags>
      <div class="tags-page">
        <h1 class="tags-page__title">
          {s.nav.tags} <span class="tags-page__count">{s.tags.count(allTags.length)}</span>
        </h1>
        <div
          class={
            'tags-page__cloud' +
            (leaving ? ' tags-page__cloud--leaving' : '') +
            (entering ? ' tags-page__cloud--enter' : '')
          }
        >
          {visibleTags.map((t) => {
            const active = shownTag === t.tag;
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
        {resultsOpen ? (
          <div class={'tags-page__results' + (resultsLeaving ? ' tags-page__results--leaving' : '')}>
            <h2 class="tags-page__subtitle">
              <Icon name="sell" />
              {' '}
              {resultsTag}{' '}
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
          </div>
        ) : null}
      </div>
    </app-tags>
  );
}
