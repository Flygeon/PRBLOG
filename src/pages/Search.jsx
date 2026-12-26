import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { getSearchIndex } from '../lib/api.js';
import { navigate } from '../lib/router.js';
import { normalizeDocs, search } from '../lib/search.js';
import { Icon } from '../components/Icon.jsx';

function Highlighted({ parts }) {
  return parts.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text));
}

export function Search({ s }) {
  const [index, setIndex] = useState(null);
  const [status, setStatus] = useState('idle');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const timerRef = useRef(0);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q') ?? '';
    setQuery(q);
    if (inputRef.current) inputRef.current.value = q;
    inputRef.current?.focus();
    let alive = true;
    setStatus('loading');
    getSearchIndex()
      .then((raw) => {
        if (!alive) return;
        setIndex(normalizeDocs(raw));
        setStatus('ready');
      })
      .catch(() => alive && setStatus('failed'));
    return () => {
      alive = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  const results = useMemo(() => (index ? search(index, query) : []), [index, query]);

  const onInput = (value) => {
    setQuery(value);
    setActive(0);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const q = value.trim();
      const base = '/search';
      navigate(q ? `${base}?q=${encodeURIComponent(q)}` : base, { replace: true });
    }, 300);
  };

  const clear = () => {
    onInput('');
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.focus();
    }
  };

  const onKeyDown = (e) => {
    const total = results.length;
    if (!total || e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : total - 1)) % total);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = results[active];
      if (hit) navigate(hit.doc.path);
    }
  };

  useEffect(() => {
    document.getElementById(`search-hit-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const trimmed = query.trim();
  let statusNode = null;
  if (status === 'failed') statusNode = <p class="search__status">{s.search.failed}</p>;
  else if (trimmed && status !== 'ready') statusNode = <p class="search__status">{s.search.loading}</p>;
  else if (trimmed && !results.length) statusNode = <p class="search__status">{s.search.empty}</p>;
  else if (trimmed) {
    statusNode = (
      <>
        <p class="search__status" aria-live="polite">
          {s.search.count(results.length)}
        </p>
        <ol class="search__results">
          {results.map((hit, i) => (
            <li key={hit.doc.path}>
              <a
                class={'hit' + (i === active ? ' hit--active' : '')}
                id={'search-hit-' + i}
                href={hit.doc.path}
                onMouseEnter={() => setActive(i)}
              >
                <div class="hit__head">
                  <span class="hit__title">
                    <Highlighted parts={hit.title} />
                  </span>
                  {hit.doc.date ? (
                    <time class="hit__date" datetime={hit.doc.date}>
                      {hit.doc.date}
                    </time>
                  ) : null}
                </div>
                <p class="hit__snippet">
                  <Highlighted parts={hit.snippet} />
                </p>
                {hit.doc.tags && hit.doc.tags.length ? (
                  <div class="hit__tags">
                    {hit.doc.tags.map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                ) : null}
              </a>
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <app-search>
      <div class="search">
        <div class="search__box">
          <Icon name="search" class="search__icon" />
          <input
            ref={inputRef}
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            class="search__input"
            placeholder={s.search.placeholder}
            aria-label={s.search.label}
            onInput={(e) => onInput(e.currentTarget.value)}
            onKeyDown={onKeyDown}
          />
          {query ? (
            <button
              class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed search__clear"
              type="button"
              aria-label={s.search.clear}
              onClick={clear}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
              <Icon name="close" />
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
          ) : null}
        </div>
        {statusNode}
      </div>
    </app-search>
  );
}
