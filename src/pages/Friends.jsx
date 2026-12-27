import { useEffect, useMemo, useState } from 'preact/hooks';
import { peekLinks } from '../lib/api.js';
import { useSession } from '../lib/session.js';
import { FriendApplicationDialog } from '../components/FriendApplicationDialog.jsx';
import { Icon, MaterialButton } from '../components/Icon.jsx';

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
  const session = useSession();
  const [applyOpen, setApplyOpen] = useState(false);

  useEffect(() => {
    if (!session.ready) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('apply') !== '1') return;
    url.searchParams.delete('apply');
    url.searchParams.delete('auth_error');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    setApplyOpen(true);
  }, [session.ready]);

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

        <div class="friends__apply">
          <MaterialButton variant="filled" class="friends__apply-button" onClick={() => setApplyOpen(true)}>
            <span class="mdc-button__label">{s.friendApplication.trigger}</span>
          </MaterialButton>
        </div>
        <FriendApplicationDialog open={applyOpen} onClose={() => setApplyOpen(false)} session={session} s={s} />
      </div>
    </app-about>
  );
}
