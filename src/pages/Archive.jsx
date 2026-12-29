import { useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { peekIndex } from '../lib/api.js';
import { postLinkProps } from '../lib/post.js';

function groupPosts(list) {
  const years = new Map();
  for (const post of list) {
    const year = post.date.slice(0, 4);
    const month = post.date.slice(5, 7);
    if (!years.has(year)) years.set(year, new Map());
    const months = years.get(year);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(post);
  }
  return Array.from(years, ([year, months]) => ({
    year,
    months: Array.from(months, ([month, posts]) => ({ key: `${year}-${month}`, month, posts })),
  }));
}

function toggleKey(setter, key) {
  setter((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
}

export function Archive({ s }) {
  const list = peekIndex() ?? [];
  const groups = groupPosts(list);
  const [collapsedYears, setCollapsedYears] = useState(() => new Set());
  const [collapsedMonths, setCollapsedMonths] = useState(() => new Set());

  return (
    <app-archive>
      <div class="archive">
        <h1 class="archive__title">
          {' '}
          {s.nav.archive} <span class="archive__count">{s.posts.count(list.length)}</span>
        </h1>
        {groups.map((g) => {
          const yearOpen = !collapsedYears.has(g.year);
          const yearPanelId = `archive-year-${g.year}`;
          return (
            <section class="archive__year" key={g.year}>
              <h2 class="archive__year-label">
                <button
                  type="button"
                  class="archive__toggle"
                  aria-expanded={yearOpen}
                  aria-controls={yearPanelId}
                  onClick={() => toggleKey(setCollapsedYears, g.year)}
                >
                  <Icon name="chevron_right" class="archive__toggle-icon" />
                  {g.year}
                </button>
              </h2>
              <div
                class="ds-collapse"
                id={yearPanelId}
                data-open={yearOpen ? 'true' : 'false'}
                aria-hidden={!yearOpen}
                inert={yearOpen ? undefined : ''}
              >
                <div class="ds-collapse__inner">
                  {g.months.map((m) => {
                    const monthOpen = !collapsedMonths.has(m.key);
                    const monthPanelId = `archive-month-${m.key}`;
                    return (
                      <section class="archive__month" key={m.key}>
                        <h3 class="archive__month-label">
                          <button
                            type="button"
                            class="archive__toggle"
                            aria-expanded={monthOpen}
                            aria-controls={monthPanelId}
                            onClick={() => toggleKey(setCollapsedMonths, m.key)}
                          >
                            <Icon name="chevron_right" class="archive__toggle-icon" />
                            {m.month} 月
                          </button>
                        </h3>
                        <div
                          class="ds-collapse"
                          id={monthPanelId}
                          data-open={monthOpen ? 'true' : 'false'}
                          aria-hidden={!monthOpen}
                          inert={monthOpen ? undefined : ''}
                        >
                          <div class="ds-collapse__inner">
                            <div class="archive__timeline">
                              {m.posts.map((p) => (
                                <a class="archive__item" key={p.slug} {...postLinkProps(p)}>
                                  <span class="archive__date">{p.date.slice(5)}</span>
                                  <span class="archive__item-title">{p.title}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </app-archive>
  );
}
