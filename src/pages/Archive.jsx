import { peekIndex } from '../lib/api.js';
import { postLinkProps } from '../lib/post.js';

export function Archive({ s }) {
  const list = peekIndex() ?? [];

  const map = new Map();
  for (const p of list) {
    const year = p.date.slice(0, 4);
    if (!map.has(year)) map.set(year, []);
    map.get(year).push(p);
  }
  const groups = Array.from(map, ([year, posts]) => ({ year, posts }));

  return (
    <app-archive>
      <div class="archive">
        <h1 class="archive__title">
          {' '}
          {s.nav.archive} <span class="archive__count">{s.posts.count(list.length)}</span>
        </h1>
        {groups.map((g) => (
          <section class="archive__year" key={g.year}>
            <h2 class="archive__year-label">{g.year}</h2>
            <div class="archive__timeline">
              {g.posts.map((p) => (
                <a class="archive__item" key={p.slug} {...postLinkProps(p)}>
                  <span class="archive__date">{p.date.slice(5)}</span>
                  <span class="archive__item-title">{p.title}</span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </app-archive>
  );
}
