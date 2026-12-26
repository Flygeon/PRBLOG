import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { COMMENTS } from '../lib/config.js';
import { getDiscussion, postComment, toggleReaction } from '../lib/api.js';
import { useSession } from '../lib/session.js';
import { renderMarkdown } from '../lib/markdown.js';
import { Icon } from './Icon.jsx';

export const REACTION_TYPES = ['THUMBS_UP', 'THUMBS_DOWN', 'LAUGH', 'HOORAY', 'CONFUSED', 'HEART', 'ROCKET', 'EYES'];
export const REACTION_EMOJI = {
  THUMBS_UP: '\u{1F44D}',
  THUMBS_DOWN: '\u{1F44E}',
  LAUGH: '\u{1F604}',
  HOORAY: '\u{1F389}',
  CONFUSED: '\u{1F615}',
  HEART: '\u2764\uFE0F',
  ROCKET: '\u{1F680}',
  EYES: '\u{1F440}',
};
const EMOJI = REACTION_EMOJI;
const POLL_MS = (COMMENTS.refreshSeconds || 5) * 1000;

function timeAgo(iso, s) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  if (diff < 60e3) return s.comments.justNow;
  if (diff < 3600e3) return s.comments.minutesAgo(Math.floor(diff / 60e3));
  if (diff < 86400e3) return s.comments.hoursAgo(Math.floor(diff / 3600e3));
  return s.comments.daysAgo(Math.floor(diff / 86400e3));
}

function reactionsOf(item) {
  return REACTION_TYPES.map((type) => {
    const r = item?.reactions?.[type];
    return { type, count: r?.count ?? 0, viewerHasReacted: Boolean(r?.viewerHasReacted) };
  });
}

// Renders editor preview with the same Markdown pipeline as article bodies.
function previewHtml(text) {
  return renderMarkdown(text, { highlights: {}, diagrams: {} });
}

function EditorBox({ value, onInput, onSend, sending, sendLabel, placeholder, s, user, onLogout, autoFocus }) {
  const [tab, setTab] = useState(0);
  const areaRef = useRef(null);
  useEffect(() => {
    if (autoFocus && areaRef.current) {
      areaRef.current.focus();
      areaRef.current.scrollIntoView?.({ block: 'nearest' });
    }
  }, [autoFocus]);
  const empty = !value.trim();
  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !empty && !sending) {
      e.preventDefault();
      onSend();
    }
  };
  const html = useMemo(() => (tab === 1 ? previewHtml(value) : ''), [tab, value]);
  return (
    <div class="editor">
      <div class="editor__header">
        {user ? (
          <div class="editor__user">
            {user.avatarUrl ? <img class="editor__avatar" width="24" height="24" src={user.avatarUrl} alt={user.login} /> : null}
            <span class="editor__username">{user.login}</span>
          </div>
        ) : null}
        <div class="editor__tabs">
          <button type="button" class={'editor__tab' + (tab === 0 ? ' editor__tab--active' : '')} aria-pressed={tab === 0} onClick={() => setTab(0)}>
            {s.comments.write}
          </button>
          <button type="button" class={'editor__tab' + (tab === 1 ? ' editor__tab--active' : '')} aria-pressed={tab === 1} onClick={() => setTab(1)}>
            {s.comments.preview}
          </button>
        </div>
        {user && onLogout ? (
          <button type="button" class="editor__logout" onClick={onLogout}>{s.comments.logout}</button>
        ) : null}
      </div>
      <div class="editor__body">
        {tab === 0 ? (
          <textarea
            ref={areaRef}
            class="editor__textarea"
            rows={4}
            value={value}
            placeholder={placeholder}
            aria-label={placeholder}
            onInput={(e) => onInput(e.currentTarget.value)}
            onKeyDown={onKeyDown}
          />
        ) : (
          <div class="editor__preview">
            {value.trim() ? <div class="comment-card__body" dangerouslySetInnerHTML={{ __html: html }} /> : <p class="editor__preview-empty">{s.comments.previewEmpty}</p>}
          </div>
        )}
      </div>
      <div class="editor__footer">
        <button
          type="button"
          class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
          disabled={empty || sending}
          onClick={onSend}
        >
          <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
          <span class="mdc-button__label">{sending ? s.comments.sending : sendLabel}</span>
          <span class="mat-focus-indicator"></span>
          <span class="mat-mdc-button-touch-target"></span>
        </button>
      </div>
    </div>
  );
}

export function Reactions({ targetId, reactions, canReact, onToggle, compact, s, className = '' }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef(null);
  const items = reactions || reactionsOf(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  const toggle = async (type) => {
    if (!canReact || busy) return;
    setBusy(true);
    setMenuOpen(false);
    try { await onToggle(targetId, type); } finally { setBusy(false); }
  };

  return (
    <div class={'reactions' + (compact ? ' reactions--compact ' : ' ') + className} ref={wrapRef}>
      {items.filter((r) => r.count > 0).map((r) => {
        const label = s.comments.reactionNames[r.type] ?? r.type;
        const tip = `${EMOJI[r.type] ?? r.type} ${label}` + (canReact ? ` · ${r.viewerHasReacted ? s.comments.undoReaction : s.comments.loginToReact}` : ` · ${s.comments.loginToReact}`);
        return (
          <button
            key={r.type}
            type="button"
            class={'reaction-chip' + (canReact && r.viewerHasReacted ? ' reaction-chip--mine' : '') + (!canReact ? ' reaction-chip--readonly' : '')}
            disabled={!canReact || busy}
            aria-pressed={canReact ? r.viewerHasReacted : undefined}
            aria-label={tip}
            title={tip}
            onClick={() => toggle(r.type)}
          >
            <span class="reaction-chip__emoji" aria-hidden="true">{EMOJI[r.type] ?? r.type}</span>
            <span class="reaction-chip__count">{r.count}</span>
          </button>
        );
      })}
      {canReact ? (
        <button
          type="button"
          class="reaction-add"
          aria-label={s.comments.addReaction}
          title={s.comments.addReaction}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          disabled={busy}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <Icon name="add_reaction" />
        </button>
      ) : null}
      {canReact && menuOpen ? (
        <div class="reaction-menu mat-mdc-menu-panel" role="menu" aria-label={s.comments.addReaction}>
          <div class="mat-mdc-menu-content">
            <div class="reaction-menu__grid">
              {items.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  role="menuitem"
                  class={'reaction-menu__item mat-mdc-menu-item' + (r.viewerHasReacted ? ' reaction-menu__item--mine' : '')}
                  aria-label={s.comments.reactionNames[r.type] ?? r.type}
                  title={s.comments.reactionNames[r.type] ?? r.type}
                  aria-pressed={r.viewerHasReacted}
                  onClick={() => toggle(r.type)}
                >
                  <span class="mat-mdc-menu-item-text">{EMOJI[r.type]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReplyEditor({ placeholder, sendLabel, s, onSend, onCancel }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState(0);
  const empty = !text.trim();
  const submit = async () => {
    if (empty || sending) return;
    setSending(true);
    try {
      const ok = await onSend(text);
      if (ok) { setText(''); onCancel?.(); }
    } finally { setSending(false); }
  };
  return (
    <div class="reply-editor">
      <div class="editor__header editor__header--compact">
        <div class="editor__tabs">
          <button type="button" class={'editor__tab editor__tab--sm' + (tab === 0 ? ' editor__tab--active' : '')} aria-pressed={tab === 0} onClick={() => setTab(0)}>
            {s.comments.write}
          </button>
          <button type="button" class={'editor__tab editor__tab--sm' + (tab === 1 ? ' editor__tab--active' : '')} aria-pressed={tab === 1} onClick={() => setTab(1)}>
            {s.comments.preview}
          </button>
        </div>
      </div>
      <div class="editor__body">
        {tab === 0 ? (
          <textarea
            class="editor__textarea editor__textarea--sm"
            rows={3}
            value={text}
            placeholder={placeholder}
            aria-label={placeholder}
            onInput={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !empty) { e.preventDefault(); submit(); } }}
          />
        ) : (
          <div class="editor__preview editor__preview--sm">
            {empty ? <p class="editor__preview-empty">{s.comments.previewEmpty}</p> : <div class="comment-card__body" dangerouslySetInnerHTML={{ __html: previewHtml(text) }} />}
          </div>
        )}
      </div>
      <div class="editor__footer">
        <button type="button" class="mdc-button mat-mdc-button-base mat-mdc-button mat-unthemed _mat-animation-noopable" onClick={onCancel}>
          <span class="mdc-button__label">{s.comments.cancel}</span>
        </button>
        <button
          type="button"
          class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
          disabled={empty || sending}
          onClick={submit}
        >
          <span class="mdc-button__label">{sending ? s.comments.sending : sendLabel}</span>
        </button>
      </div>
    </div>
  );
}

function ReplyItem({ rootId, reply, session, s, onToggleReaction, onReply }) {
  const [open, setOpen] = useState(false);
  const author = reply.author || { login: 'ghost', avatarUrl: '', url: '' };
  return (
    <div class="reply">
      <div class="reply-card">
        {author.avatarUrl ? <img class="reply-card__avatar" width="28" height="28" loading="lazy" src={author.avatarUrl} alt={author.login} /> : null}
        <div class="reply-card__content">
          <div class="reply-card__header">
            <a class="reply-card__author" target="_blank" rel="noopener" href={author.url || '#'}>{author.login}</a>
            <span class="comment-card__dot">·</span>
            <span class="comment-card__time" title={reply.createdAt}>{timeAgo(reply.createdAt, s)}</span>
            {session.isLoggedIn ? (
              <button type="button" class="comment-card__reply-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                <Icon name="reply" /> {s.comments.reply}
              </button>
            ) : null}
          </div>
          <div class="reply-card__body" dangerouslySetInnerHTML={{ __html: reply.bodyHTML || '' }} />
          <Reactions targetId={reply.id} reactions={reactionsOf(reply)} canReact={session.isLoggedIn} compact s={s} onToggle={onToggleReaction} />
          {open ? (
            <div class="reply-editor reply-editor--nested">
              <ReplyEditor
                placeholder={s.comments.replyPlaceholder}
                sendLabel={s.comments.reply}
                s={s}
                onCancel={() => setOpen(false)}
                onSend={(body) => onReply(rootId, rootId, body)}
              />
            </div>
          ) : null}
        </div>
      </div>
      {reply.replies && reply.replies.length ? (
        <div class="reply__children">
          {reply.replies.map((child) => (
            <ReplyItem key={child.id} rootId={rootId} reply={child} session={session} s={s} onToggleReaction={onToggleReaction} onReply={onReply} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CommentCard({ comment, session, s, onToggleReaction, onReply }) {
  const [replyOpen, setReplyOpen] = useState(false);
  const author = comment.author || { login: 'ghost', avatarUrl: '', url: '' };
  return (
    <article class="comment-card">
      <div class="comment-card__main">
        {author.avatarUrl ? <img class="comment-card__avatar" width="36" height="36" loading="lazy" src={author.avatarUrl} alt={author.login} /> : null}
        <div class="comment-card__content">
          <div class="comment-card__header">
            <a class="comment-card__author" target="_blank" rel="noopener" href={author.url || '#'}>{author.login}</a>
            <span class="comment-card__dot">·</span>
            <span class="comment-card__time" title={comment.createdAt}>{timeAgo(comment.createdAt, s)}</span>
            {session.isLoggedIn ? (
              <button type="button" class="comment-card__reply-btn" aria-expanded={replyOpen} onClick={() => setReplyOpen((v) => !v)}>
                <Icon name="reply" /> {s.comments.reply}
              </button>
            ) : null}
          </div>
          <div class="comment-card__body" dangerouslySetInnerHTML={{ __html: comment.bodyHTML || '' }} />
          <div class="comment-card__footer">
            <Reactions targetId={comment.id} reactions={reactionsOf(comment)} canReact={session.isLoggedIn} compact s={s} onToggle={onToggleReaction} />
          </div>
        </div>
      </div>
      {replyOpen ? (
        <ReplyEditor
          placeholder={s.comments.replyPlaceholder}
          sendLabel={s.comments.reply}
          s={s}
          onCancel={() => setReplyOpen(false)}
          onSend={(body) => onReply(comment.id, comment.id, body)}
        />
      ) : null}
      {comment.replies && comment.replies.length ? (
        <div class="comment-card__replies">
          {comment.replies.map((r) => (
            <ReplyItem key={r.id} rootId={comment.id} reply={r} session={session} s={s} onToggleReaction={onToggleReaction} onReply={onReply} />
          ))}
        </div>
      ) : null}
    </article>
  );
}

export function Comments({ term, s }) {
  const session = useSession();
  const [discussion, setDiscussion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const seqRef = useRef(0);
  const timerRef = useRef(0);

  const refresh = async () => {
    const seq = ++seqRef.current;
    try {
      const list = await getDiscussion(term);
      if (seq !== seqRef.current) return;
      setFailed(list === null);
      setDiscussion(list && list[0] ? list[0] : null);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!COMMENTS.enabled) return undefined;
    setLoading(true);
    setFailed(false);
    setDiscussion(null);
    refresh();
    timerRef.current = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, POLL_MS);
    return () => clearInterval(timerRef.current);
  }, [term, session.token]);


  const showError = (message) => {
    setError(message);
    setTimeout(() => setError(''), 4000);
  };

  const applyLocalReaction = (subjectId, type) => {
    setDiscussion((prev) => {
      if (!prev) return prev;
      const flip = (reactions) => {
        const current = reactions?.[type] ?? { count: 0, viewerHasReacted: false };
        const next = !current.viewerHasReacted;
        return { ...reactions, [type]: { count: Math.max(0, current.count + (next ? 1 : -1)), viewerHasReacted: next } };
      };
      if (prev.id === subjectId) return { ...prev, reactions: flip(prev.reactions) };
      return {
        ...prev,
        comments: prev.comments.map((c) => {
          if (c.id === subjectId) return { ...c, reactions: flip(c.reactions) };
          if (!c.replies || !c.replies.length) return c;
          return { ...c, replies: c.replies.map((r) => (r.id === subjectId ? { ...r, reactions: flip(r.reactions) } : r)) };
        }),
      };
    });
  };

  const findReaction = (subjectId, type) => {
    if (!discussion) return false;
    if (discussion.id === subjectId) return Boolean(discussion.reactions?.[type]?.viewerHasReacted);
    for (const c of discussion.comments) {
      if (c.id === subjectId) return Boolean(c.reactions?.[type]?.viewerHasReacted);
      for (const r of c.replies || []) if (r.id === subjectId) return Boolean(r.reactions?.[type]?.viewerHasReacted);
    }
    return false;
  };

  const toggleReactionFor = async (subjectId, type) => {
    if (!session.isLoggedIn) return;
    const active = !findReaction(subjectId, type);
    applyLocalReaction(subjectId, type);
    try {
      await toggleReaction({ subjectId, content: type, active });
    } catch (e) {
      applyLocalReaction(subjectId, type);
      showError(e.message || s.comments.sendFailed);
    }
  };

  const submitComment = async () => {
    const body = text.trim();
    if (!body || sending || !session.isLoggedIn) return;
    setSending(true);
    try {
      await postComment({ term, body });
      setText('');
      await refresh();
    } catch (e) {
      showError(e.message || s.comments.sendFailed);
    } finally {
      setSending(false);
    }
  };

  // GitHub Discussions only nest one level: replies to a reply attach to the root comment.
  const submitReply = async (rootId, replyToId, body) => {
    if (!session.isLoggedIn) return false;
    try {
      await postComment({ term, body: body.trim(), replyToId: replyToId || rootId || null, discussionId: discussion?.id || null });
      await refresh();
      return true;
    } catch (e) {
      showError(e.message || s.comments.sendFailed);
      return false;
    }
  };

  if (!COMMENTS.enabled) return null;

  const count = discussion ? discussion.totalCommentCount ?? 0 : 0;
  const threadReactions = reactionsOf(discussion);
  const articleReactionCount = threadReactions.reduce((sum, r) => sum + r.count, 0);

  return (
    <app-comments>
      <section class="comments">
        <h2 class="comments__title">
          <Icon name="forum" /> {s.comments.title}{' '}
          {count ? <span class="comments__count">{count}</span> : null}
        </h2>

        {session.isLoggedIn ? (
          <EditorBox
            user={session.viewer}
            onLogout={session.logout}
            placeholder={s.comments.placeholder}
            value={text}
            onInput={setText}
            onSend={submitComment}
            sending={sending}
            sendLabel={s.comments.submit}
            s={s}
          />
        ) : (
          <div class="editor__login">
            <Icon name="chat_bubble" class="editor__login-icon" />
            <p>{s.comments.loginHint}</p>
            <button
              type="button"
              class="mdc-button mat-mdc-button-base mat-tonal-button mat-unthemed _mat-animation-noopable"
              disabled={!session.ready}
              onClick={() => session.login()}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
              <Icon name="login" />
              <span class="mdc-button__label"> {s.comments.login} </span>
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
          </div>
        )}

        {error ? <p class="comments__status" role="alert">{error}</p> : null}

        {discussion && articleReactionCount > 0 ? (
          <div class="comments__reactions">
            <span class="comments__reactions-label">{s.comments.articleReactions(articleReactionCount)}</span>
            <Reactions
              targetId={discussion.id}
              reactions={threadReactions}
              canReact={session.isLoggedIn}
              s={s}
              onToggle={toggleReactionFor}
            />
          </div>
        ) : null}

        {loading && !discussion ? (
          <p class="comments__status">{s.comments.loading}</p>
        ) : failed && !discussion ? (
          <p class="comments__status" role="alert">{s.comments.failed}</p>
        ) : discussion ? (
          discussion.comments.length ? (
            discussion.comments.map((c) => (
              <CommentCard key={c.id} comment={c} session={session} s={s} onToggleReaction={toggleReactionFor} onReply={submitReply} />
            ))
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
