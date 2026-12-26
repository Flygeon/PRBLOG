import { useMemo } from 'preact/hooks';
import { peekLinks } from '../lib/api.js';
import { Icon } from '../components/Icon.jsx';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function Friends({ s }) {
  const items = useMemo(() => shuffle(peekLinks()), []);

  return (
    <app-about>
      <div class="friends-page">
        <header class="page__header">
          <h1 class="section-title">
            {s.nav.links} <span class="friends-page__count">{s.links.count(items.length)}</span>
          </h1>
        </header>

        <section class="friends__grid" aria-label="友链列表">
          {items.map((item) => (
            <a
              key={item.title}
              class="friend-card"
              href={item.siteurl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div class="friend-card__avatar">
                <img src={item.imgurl} alt={`${item.title} 头像`} loading="lazy" />
              </div>
              <div class="friend-card__info">
                <div class="friend-card__title">{item.title}</div>
                <div class="friend-card__desc">{item.desc}</div>
              </div>
              <Icon name="chevron_right" class="friend-card__arrow" />
            </a>
          ))}
        </section>

        <div class="friends__note">
          <p>欢迎交换友链！如果你也想出现在这里，可以通过 <a href="https://github.com/Flygeon" target="_blank" rel="noopener noreferrer">GitHub</a> 联系我。</p>
          <p>申请格式：标题、头像、描述、网站地址。</p>
        </div>
      </div>
    </app-about>
  );
}
