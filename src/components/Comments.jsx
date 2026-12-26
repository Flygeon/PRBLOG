import { useEffect, useRef, useState } from 'preact/hooks';
import { getDiscussion } from '../lib/api.js';
import { API_ORIGIN, COMMENTS } from '../lib/config.js';
import { Icon } from './Icon.jsx';

const EMOJI = {
  THUMBS_UP: '\u{1F44D}',
  THUMBS_DOWN: '\u{1F44E}',
  LAUGH: '\u{1F604}',
  HOORAY: '\u{1F389}',
  CONFUSED: '\u{1F615}',
  HEART: '\u2764\uFE0F',
  ROCKET: '\u{1F680}',
  EYES: '\u{1F440}',
};

function timeAgo(iso, s) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  if (diff < 60e3) return s.comments.justNow;
  if (diff < 3600e3) return s.comments.minutesAgo(Math.floor(diff / 60e3));
  if (diff < 86400e3) return s.comments.hoursAgo(Math.floor(diff / 3600e3));
  return s.comments.daysAgo(Math.floor(diff / 86400e3));
}

function Reactions({ reactions, compact, s }) {
  if (!reactions) return null;
  const list = Object.entries(reactions).filter(([, r]) => r && r.count > 0);
  if (!list.length) return null;
  return (
    <div class={'reactions' + (compact ? ' reactions--compact' : '')}>
      {list.map(([type, r]) => {
        const label = s.comments.reactionNames[type] ?? type;
        const tip = `${EMOJI[type] ?? type} ${label} · ${s.comments.loginToReact}`;
        return (
          <button
            key={type}
            type="button"
            class="reaction-chip reaction-chip--readonly"
            aria-label={tip}
            title={tip}
          >
            <span class="reaction-chip__emoji" aria-hidden="true">
              {EMOJI[type] ?? type}
            </span>
            <span class="reaction-chip__count">{r.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function Reply({ reply, s }) {
  return (
    <div class="reply">
      <div class="reply-card">
        {reply.author?.avatarUrl ? (
          <img
            class="reply-card__avatar"
            width="28"
            height="28"
            loading="lazy"
            src={reply.author.avatarUrl}
            alt={reply.author.login}
          />
        ) : null}
        <div class="reply-card__content">
          <div class="reply-card__header">
            <a
              class="reply-card__author"
              target="_blank"
              rel="noopener"
              href={reply.author?.url || '#'}
            >
              {reply.author?.login}
            </a>
            <span class="comment-card__dot">·</span>
            <span class="comment-card__time" title={reply.createdAt}>
              {timeAgo(reply.createdAt, s)}
            </span>
          </div>
          <div class="reply-card__body" dangerouslySetInnerHTML={{ __html: reply.bodyHTML || '' }} />
          <Reactions reactions={reply.reactions} compact s={s} />
        </div>
      </div>
      {reply.replies && reply.replies.length ? (
        <div class="reply__children">
          {reply.replies.map((child) => (
            <Reply key={child.id} reply={child} s={s} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CommentCard({ comment, s }) {
  return (
    <div class="comment-card">
      <div class="comment-card__main">
        {comment.author?.avatarUrl ? (
          <img
            class="comment-card__avatar"
            width="36"
            height="36"
            loading="lazy"
            src={comment.author.avatarUrl}
            alt={comment.author.login}
          />
        ) : null}
        <div class="comment-card__content">
          <div class="comment-card__header">
            <a
              class="comment-card__author"
              target="_blank"
              rel="noopener"
              href={comment.author?.url || '#'}
            >
              {comment.author?.login}
            </a>
            <span class="comment-card__dot">·</span>
            <span class="comment-card__time" title={comment.createdAt}>
              {timeAgo(comment.createdAt, s)}
            </span>
          </div>
          <div class="comment-card__body" dangerouslySetInnerHTML={{ __html: comment.bodyHTML || '' }} />
          <div class="comment-card__footer">
            <Reactions reactions={comment.reactions} compact s={s} />
          </div>
        </div>
      </div>
      {comment.replies && comment.replies.length ? (
        <div class="comment-card__replies">
          {comment.replies.map((r) => (
            <Reply key={r.id} reply={r} s={s} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Comments({ term, s }) {
  const [discussion, setDiscussion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!COMMENTS.enabled) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    setDiscussion(null);

    const refresh = () => {
      const seq = ++seqRef.current;
      getDiscussion(term)
        .then((list) => {
          if (!alive || seq !== seqRef.current) return;
          if (list === null) {
            setFailed(true);
            return;
          }
          const d = list[0] || null;
          setDiscussion(
            d
              ? {
                  id: d.id,
                  url: d.url,
                  totalCommentCount: d.totalCommentCount ?? 0,
                  reactions: d.reactions || {},
                  comments: d.comments || [],
                }
              : null,
          );
          setFailed(false);
        })
        .finally(() => {
          if (alive && seq === seqRef.current) setLoading(false);
        });
    };

    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [term]);

  const login = () => {
    if (!API_ORIGIN) return;
    window.location.href = `${API_ORIGIN}/api/oauth/authorize?redirect_uri=${encodeURIComponent(window.location.href)}`;
  };

  const count = discussion?.totalCommentCount ?? 0;
  const articleReactionCount = discussion
    ? Object.values(discussion.reactions || {}).reduce((a, r) => a + (r?.count ?? 0), 0)
    : 0;

  return (
    <app-comments>
      <section class="comments">
        <h2 class="comments__title">
          <Icon name="forum" /> {s.comments.title}{' '}
          {count ? <span class="comments__count">{count}</span> : null}
        </h2>
        {!loading && articleReactionCount ? (
          <div class="comments__reactions">
            <Reactions reactions={discussion.reactions} s={s} />
          </div>
        ) : null}
        <div class="editor__login">
          <Icon name="chat_bubble" class="editor__login-icon" />
          <p>{s.comments.loginHint}</p>
          <button
            class="mdc-button mat-mdc-button-base mat-tonal-button mat-unthemed _mat-animation-noopable"
            onClick={login}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
            <Icon name="login" />
            <span class="mdc-button__label"> {s.comments.login} </span>
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        </div>
        {loading && !discussion ? (
          <p class="comments__status">{s.comments.loading}</p>
        ) : failed && !discussion ? (
          <p class="comments__status">{s.comments.loading}</p>
        ) : discussion ? (
          discussion.comments.length ? (
            discussion.comments.map((c) => <CommentCard key={c.id} comment={c} s={s} />)
          ) : (
            <p class="comments__empty">{s.comments.empty}</p>
          )
        ) : (
          <p class="comments__empty">{s.comments.empty}</p>
        )}
      </section>
    </app-comments>
  );
}
