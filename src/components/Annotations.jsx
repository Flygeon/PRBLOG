import { useEffect, useRef, useState } from 'preact/hooks';
import DOMPurify from 'dompurify';
import { COMMENTS, SITE } from '../lib/config.js';
import { getDiscussion, postComment, toggleReaction } from '../lib/api.js';
import { useSession } from '../lib/session.js';
import { Icon } from './Icon.jsx';

const EXCLUDE_TEXT = 'pre, .md-code, [data-md-widget], .katex, .md-diagram, .md-figure, .md-cards, .md-chart, script, style, button, textarea';
const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, figcaption, summary, blockquote';
const CLICK_EXCLUDE = 'a, button, img, input, textarea, summary, label, video, .md-code, [data-md-widget]';
const FRAGMENT = '#:~:text=';
const HL_ANNOT = 'cp-annot';
const HL_HOVER = 'cp-annot-hover';
const HL_ACTIVE = 'cp-annot-active';
const POLL_MS = (COMMENTS.refreshSeconds || 5) * 1000;
const MAX_NOTE = 2000;

function sanitize(html) {
  return DOMPurify.sanitize(html || '', { USE_PROFILES: { html: true } });
}

function supportsHighlights() {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
}

function parseTextFragment(href) {
  const at = href.indexOf(FRAGMENT);
  if (at < 0) return null;
  const parts = href.slice(at + FRAGMENT.length).split('&')[0].split(',');
  try {
    let prefix = '';
    let suffix = '';
    if (parts.length > 1 && parts[0].endsWith('-')) prefix = decodeURIComponent(parts.shift().slice(0, -1));
    if (parts.length > 1 && parts[parts.length - 1].startsWith('-')) suffix = decodeURIComponent(parts.pop().slice(1));
    if (parts.length !== 1) return null;
    const exact = decodeURIComponent(parts[0]);
    return exact ? { exact, prefix, suffix } : null;
  } catch {
    return null;
  }
}

function parseAnnotationComment(bodyHTML) {
  const tpl = document.createElement('template');
  tpl.innerHTML = DOMPurify.sanitize(bodyHTML || '', { USE_PROFILES: { html: true } });
  const content = tpl.content;
  const links = [...content.querySelectorAll(`a[href*="${FRAGMENT}"]`)];
  const anchor = links[links.length - 1];
  if (!anchor) return null;
  const selector = parseTextFragment(anchor.getAttribute('href') ?? '');
  if (!selector) return null;
  (anchor.closest('p') ?? anchor).remove();
  const first = content.firstElementChild;
  if (first && first.tagName === 'BLOCKQUOTE') first.remove();
  const wrap = document.createElement('div');
  wrap.append(content);
  return { selector, noteHTML: sanitize(wrap.innerHTML.trim()) };
}

class TextIndex {
  constructor(root) {
    this.root = root;
    this.nodes = [];
    this.nodeIndex = new Map();
    this.firstChar = [];
    this.charNode = [];
    this.charOffset = [];
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        const excluded = node.parentElement?.closest(EXCLUDE_TEXT);
        return excluded && root.contains(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    const chars = [];
    let space = true;
    let lastBlock = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const index = this.nodes.push(node) - 1;
      this.nodeIndex.set(node, index);
      const block = node.parentElement?.closest(BLOCK_SELECTOR) ?? null;
      if (block !== lastBlock && !space && index > 0) {
        chars.push(' ');
        this.charNode.push(index - 1);
        this.charOffset.push(this.nodes[index - 1].length);
        space = true;
      }
      lastBlock = block;
      this.firstChar.push(chars.length);
      const data = node.data;
      for (let k = 0; k < data.length; k++) {
        const ch = data[k];
        if (/\s/.test(ch)) {
          if (space) continue;
          space = true;
          chars.push(' ');
        } else {
          space = false;
          chars.push(ch);
        }
        this.charNode.push(index);
        this.charOffset.push(k);
      }
    }
    this.text = chars.join('');
  }

  positionOf(node, offset) {
    const textIndex = node.nodeType === Node.TEXT_NODE ? this.nodeIndex.get(node) : undefined;
    if (textIndex !== undefined) {
      const end = this.firstChar[textIndex + 1] ?? this.text.length;
      for (let i = this.firstChar[textIndex]; i < end; i++) {
        if (this.charNode[i] === textIndex && this.charOffset[i] >= offset) return i;
      }
      return end;
    }
    const child = node.nodeType === Node.TEXT_NODE ? null : node.childNodes[offset] ?? null;
    const ref = child ?? node;
    const after = !child;
    for (let m = 0; m < this.nodes.length; m++) {
      const n = this.nodes[m];
      if (
        !(after && (ref === n || ref.contains(n))) &&
        (ref === n || ref.contains(n) || ref.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)
      ) {
        return this.firstChar[m];
      }
    }
    return this.text.length;
  }

  range(start, end) {
    const range = this.root.ownerDocument.createRange();
    const startNode = this.nodes[this.charNode[start]];
    range.setStart(startNode, Math.min(this.charOffset[start], startNode.length));
    const endNode = this.nodes[this.charNode[end - 1]];
    range.setEnd(endNode, Math.min(this.charOffset[end - 1] + 1, endNode.length));
    return range;
  }
}

function commonSuffix(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}
function commonPrefix(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

function matchSelector(index, selector) {
  const text = index.text;
  const { exact, prefix = '', suffix = '' } = selector;
  if (!exact) return null;
  let best = -1;
  let bestScore = -1;
  for (let at = text.indexOf(exact); at !== -1; at = text.indexOf(exact, at + 1)) {
    const before = text.slice(Math.max(0, at - prefix.length), at);
    const after = text.slice(at + exact.length, at + exact.length + suffix.length);
    const score = commonSuffix(before, prefix) + commonPrefix(after, suffix);
    if (score > bestScore) {
      best = at;
      bestScore = score;
    }
  }
  return best < 0 ? null : [best, best + exact.length];
}

function timeAgo(iso, s) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  if (diff < 60e3) return s.comments.justNow;
  if (diff < 3600e3) return s.comments.minutesAgo(Math.floor(diff / 60e3));
  if (diff < 86400e3) return s.comments.hoursAgo(Math.floor(diff / 3600e3));
  return s.comments.daysAgo(Math.floor(diff / 86400e3));
}

function likeCount(item) {
  return item.comment.reactions?.THUMBS_UP?.count ?? 0;
}
function likedByViewer(item) {
  return Boolean(item.comment.reactions?.THUMBS_UP?.viewerHasReacted);
}
function replyCountOf(item) {
  return (item.comment.replies || []).length;
}

function buildAnnotationBody({ note, selector, slug }) {
  const host = new URL(SITE.url).host;
  const quoted = selector.exact.split('\n').map((line) => `> ${line}`).join('\n');
  const url = `${SITE.url}/articles/${slug}${FRAGMENT}${encodeURIComponent(selector.exact)}`;
  const source = `[在 ${host} 查看原文](${url})`;
  return `${quoted}\n\n${note}\n\n<sub>${source}</sub>`;
}

export function Annotations({ slug, s, getRoot }) {
  const session = useSession();
  const [annotations, setAnnotations] = useState([]);
  const [panel, setPanel] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toolbar, setToolbar] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [replyFor, setReplyFor] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replySending, setReplySending] = useState(false);
  const [liking, setLiking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [anchorTick, setAnchorTick] = useState(0);

  const anchoredRef = useRef([]);
  const indexRef = useRef(null);
  const hoverFrameRef = useRef(0);
  const annotationsRef = useRef([]);
  const panelRef = useRef(null);
  const dialogRef = useRef(null);
  const discussionIdRef = useRef(null);
  const seqRef = useRef(0);
  const termRef = useRef('');

  annotationsRef.current = annotations;
  panelRef.current = panel;

  const paint = (name, ranges) => {
    if (!supportsHighlights()) return;
    if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
    else CSS.highlights.delete(name);
  };

  const reanchor = () => {
    const root = getRoot();
    if (!root) {
      anchoredRef.current = [];
      setAnchorTick((t) => t + 1);
      return;
    }
    const index = new TextIndex(root);
    indexRef.current = index;
    const anchored = [];
    for (const annotation of annotationsRef.current) {
      const span = matchSelector(index, annotation.selector);
      if (span) {
        anchored.push({
          annotation,
          start: span[0],
          end: span[1],
          range: index.range(span[0], span[1]),
        });
      }
    }
    anchoredRef.current = anchored;
    setAnchorTick((t) => t + 1);
    paint(HL_ANNOT, anchored.map((a) => a.range));
    const active = panelRef.current;
    if (active?.selector) {
      const span = matchSelector(index, active.selector);
      paint(HL_ACTIVE, span ? [index.range(span[0], span[1])] : []);
    }
  };
  const reanchorRef = useRef(reanchor);
  reanchorRef.current = reanchor;

  const hitTest = (x, y) =>
    anchoredRef.current.filter((item) =>
      [...item.range.getClientRects()].some(
        (r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 3 && y <= r.bottom + 3,
      ),
    );

  const open = (target) => {
    setPanel(target);
    setQuoteOpen(false);
    setCopied(false);
    setError('');
    setDraft('');
    setReplyFor(null);
    setReplyText('');
    setToolbar(null);
    if (!target.new) {
      paint(HL_ACTIVE, target.selector && indexRef.current ? [indexRef.current.range(target.start, target.end)] : []);
    }
    paint(HL_HOVER, []);
    getRoot()?.classList.remove('md-body--annot-hover');
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) {
      document.documentElement.style.overflow = 'hidden';
      dlg.showModal();
    }
  };

  const closeSheet = () => {
    const dlg = dialogRef.current;
    if (dlg && dlg.open) dlg.close();
  };

  const onSheetClosed = () => {
    document.documentElement.style.overflow = '';
    setPanel(null);
    paint(HL_ACTIVE, []);
  };

  const applyList = (list) => {
    const discussion = list && list[0];
    discussionIdRef.current = discussion?.id ?? null;
    if (!discussion) {
      annotationsRef.current = [];
      setAnnotations([]);
      return;
    }
    const parsed = (discussion.comments || [])
      .map((comment) => {
        const p = parseAnnotationComment(comment.bodyHTML || '');
        return p ? { comment, selector: p.selector, noteHTML: p.noteHTML } : null;
      })
      .filter(Boolean);
    annotationsRef.current = parsed;
    setAnnotations(parsed);
  };

  const refresh = async () => {
    if (!termRef.current) return;
    const seq = ++seqRef.current;
    try {
      const list = await getDiscussion(termRef.current, { fresh: true });
      if (seq === seqRef.current) applyList(list);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    setPanel(null);
    setAnnotations([]);
    annotationsRef.current = [];
    anchoredRef.current = [];
    setToolbar(null);
    if (!slug || !COMMENTS.enabled) return undefined;
    termRef.current = `annotations/zh/${slug}`;
    let alive = true;
    const seq = ++seqRef.current;
    setLoading(true);
    getDiscussion(termRef.current).then((list) => {
      if (!alive || seq !== seqRef.current) return;
      applyList(list);
      setLoading(false);
    });
    const timer = setInterval(() => {
      if (alive && document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [slug]);

  useEffect(() => {
    reanchorRef.current();
  }, [annotations]);

  // Re-render the summary once anchoring results are known (orphan count).
  const anchoredCount = annotations.length ? anchoredRef.current.length : 0;

  useEffect(() => {
    const root = getRoot();
    if (!root) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented) return;
      const sel = document.getSelection();
      if (!sel || !sel.isCollapsed) return;
      if (e.target instanceof Element && e.target.closest(CLICK_EXCLUDE)) return;
      const hits = hitTest(e.clientX, e.clientY);
      if (!hits.length) return;
      const smallest = hits.reduce((a, b) => (b.end - b.start < a.end - a.start ? b : a));
      open({ selector: smallest.annotation.selector, start: smallest.start, end: smallest.end });
    };
    const onLeave = () => {
      cancelAnimationFrame(hoverFrameRef.current);
      paint(HL_HOVER, []);
      root.classList.remove('md-body--annot-hover');
    };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !anchoredRef.current.length) return;
      cancelAnimationFrame(hoverFrameRef.current);
      const { clientX, clientY, target } = e;
      hoverFrameRef.current = requestAnimationFrame(() => {
        if (target instanceof Element && target.closest(CLICK_EXCLUDE)) {
          onLeave();
          return;
        }
        const hits = hitTest(clientX, clientY);
        root.classList.toggle('md-body--annot-hover', hits.length > 0);
        paint(HL_HOVER, hits.map((h) => h.range));
      });
    };
    root.addEventListener('click', onClick);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    reanchorRef.current();
    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(hoverFrameRef.current);
      onLeave();
      paint(HL_ANNOT, []);
      paint(HL_HOVER, []);
      paint(HL_ACTIVE, []);
    };
  }, [slug]);

  // Floating "edit_note 批注" affordance when a non-empty passage is selected.
  useEffect(() => {
    if (!COMMENTS.enabled) return undefined;
    const compute = () => {
      const root = getRoot();
      const sel = document.getSelection();
      if (!root || !sel || !sel.rangeCount || sel.isCollapsed) { setToolbar(null); return; }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) { setToolbar(null); return; }
      const anc = range.commonAncestorContainer;
      const element = anc.nodeType === Node.ELEMENT_NODE ? anc : anc.parentElement;
      if (element?.closest(EXCLUDE_TEXT) || element?.closest(CLICK_EXCLUDE)) { setToolbar(null); return; }
      const index = indexRef.current;
      if (!index) { setToolbar(null); return; }
      const selectionText = sel.toString();
      if (!selectionText.trim()) { setToolbar(null); return; }
      // Open selection must be visible to receive pointer events.
      if (range.startContainer === root && range.startOffset === 0 && range.endContainer === root && range.endOffset === root.childNodes.length) { setToolbar(null); return; }
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) { setToolbar(null); return; }
      const exact = selectionText.replace(/\s+/g, ' ').trim();
      let start = -1;
      try { start = index.text.indexOf(exact, Math.max(0, index.positionOf(range.startContainer, range.startOffset) - 4)); } catch { start = -1; }
      if (start < 0) start = index.text.indexOf(exact);
      if (start < 0) { setToolbar(null); return; }
      const end = start + exact.length;
      const x = Math.min(window.innerWidth - 70, Math.max(70, rect.left + rect.width / 2));
      const y = Math.max(8, rect.top - 44);
      setToolbar({ exact, start, end, x, y, selector: { exact } });
    };
    const schedule = () => requestAnimationFrame(compute);
    document.addEventListener('selectionchange', schedule);
    document.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [slug, session.ready]);

  useEffect(() => () => { document.documentElement.style.overflow = ''; }, []);

  const count = annotations.length;
  const sorted = [...annotations].sort(
    (a, b) => likeCount(b) - likeCount(a) || String(a.comment.createdAt).localeCompare(String(b.comment.createdAt)),
  );

  const sheetItems = (() => {
    if (!panel?.selector) return sorted;
    if (panel.new) return sorted.filter((item) => item.selector.exact === panel.selector.exact);
    const active = anchoredRef.current.find((a) => a.annotation === panel.annotation || a.start === panel.start);
    if (active) {
      return sorted.filter((item) => {
        const a = anchoredRef.current.find((x) => x.annotation === item);
        return a ? a.start < active.end && a.end > active.start : false;
      });
    }
    return sorted.filter((item) => item.selector.exact === panel.selector.exact);
  })();

  const orphanedCount = Math.max(0, count - anchoredCount);
  void anchorTick;

  const beginDraft = (target) => {
    setDraft('');
    setError('');
    open({ ...target, new: true });
  };

  const publish = async () => {
    const note = draft.trim();
    if (!panel?.selector || !note || sending) return;
    if (!session.isLoggedIn) { setError(s.annotations.login); return; }
    if (note.length > MAX_NOTE) { setError(s.annotations.failed); return; }
    setSending(true);
    setError('');
    try {
      const body = buildAnnotationBody({ note, selector: panel.selector, slug });
      const created = await postComment({ term: termRef.current, body });
      const parsed = parseAnnotationComment(created.bodyHTML || '');
      if (parsed) {
        const merged = [...annotationsRef.current, { comment: created, selector: parsed.selector, noteHTML: parsed.noteHTML }];
        annotationsRef.current = merged;
        setAnnotations(merged);
      }
      setDraft('');
      await refresh();
    } catch (e) {
      setError(e.message || s.annotations.failed);
    } finally {
      setSending(false);
    }
  };

  const like = async (item) => {
    if (!session.isLoggedIn || liking) return;
    const id = item.comment.id;
    const active = !likedByViewer(item);
    const flip = (on) => {
      const next = annotationsRef.current.map((a) => {
        if (a.comment.id !== id) return a;
        const current = a.comment.reactions?.THUMBS_UP ?? { count: 0, viewerHasReacted: false };
        return { ...a, comment: { ...a.comment, reactions: { ...a.comment.reactions, THUMBS_UP: { count: Math.max(0, current.count + (on ? 1 : -1)), viewerHasReacted: on } } } };
      });
      annotationsRef.current = next;
      setAnnotations(next);
    };
    setLiking(true);
    flip(active);
    try {
      await toggleReaction({ subjectId: id, content: 'THUMBS_UP', active });
      await refresh();
    } catch (e) {
      flip(!active);
      setError(e.message || s.annotations.failed);
    } finally {
      setLiking(false);
    }
  };

  const sendReply = async (item) => {
    const body = replyText.trim();
    if (!body || replySending || !session.isLoggedIn) return;
    setReplySending(true);
    setError('');
    try {
      await postComment({ term: termRef.current, body, replyToId: item.comment.id, discussionId: discussionIdRef.current });
      setReplyText('');
      setReplyFor(null);
      await refresh();
    } catch (e) {
      setError(e.message || s.annotations.failed);
    } finally {
      setReplySending(false);
    }
  };

  const onClickToolbar = (e) => {
    e.preventDefault();
    if (!toolbar) return;
    const { selector, start, end } = toolbar;
    beginDraft({ selector, start, end });
    document.getSelection()?.removeAllRanges();
  };

  if (!COMMENTS.enabled) return null;

  const summaryText = s.annotations.summary(count);
  const showComposer = Boolean(panel?.selector);
  const composerDisabled = !draft.trim() || sending;

  return (
    <app-annotations>
      <div class="annot-summary">
        <span aria-hidden="true" class="material-symbols-outlined">edit_note</span>
        {count ? (
          <>
            <button type="button" class="annot-summary__link" onClick={() => open({ selector: null, start: 0, end: 0 })}>
              {' '}{summaryText}{orphanedCount ? s.annotations.orphaned(orphanedCount) : ''}{' '}
            </button>
            <span class="annot-summary__sep" aria-hidden="true">·</span>
          </>
        ) : null}
        <span>{COMMENTS.enabled ? s.annotations.hint : ''}</span>
      </div>

      {toolbar && !panel ? (
        <button
          type="button"
          class="annot-toolbar"
          style={{ left: `${toolbar.x}px`, top: `${toolbar.y}px` }}
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClickToolbar}
        >
          <Icon name="edit_note" /> {s.annotations.annotate}
        </button>
      ) : null}

      <dialog
        ref={dialogRef}
        class="annot-sheet"
        aria-label={s.annotations.title}
        onClose={onSheetClosed}
        onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}
      >
        {panel ? (
          <div class="annot-sheet__inner" tabindex="-1" autofocus>
            <div aria-hidden="true" class="annot-sheet__handle"></div>
            <header class="annot-sheet__head">
              <h2 class="annot-sheet__title">{panel.selector ? s.annotations.title : s.annotations.all(count)}</h2>
              <button
                type="button"
                class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed"
                aria-label={s.annotations.close}
                title={s.annotations.close}
                onClick={closeSheet}
              >
                <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
                <Icon name="close" />
                <span class="mat-focus-indicator"></span>
                <span class="mat-mdc-button-touch-target"></span>
              </button>
            </header>
            <div class="annot-sheet__body">
              {panel.selector ? (
                <div class="annot-passage">
                  <blockquote class={'annot-passage__text' + (quoteOpen ? ' is-open' : '')} lang="zh-CN"> {panel.selector.exact} </blockquote>
                  <div class="annot-passage__actions">
                    {panel.selector.exact.length > 90 ? (
                      <button type="button" class="annot-chip" aria-expanded={quoteOpen} onClick={() => setQuoteOpen((v) => !v)}>
                        {quoteOpen ? s.annotations.collapse : s.annotations.expand}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      class="annot-chip"
                      onClick={() => {
                        navigator.clipboard?.writeText(panel.selector.exact).then(() => {
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }).catch(() => {});
                      }}
                    >
                      <Icon name="content_copy" /> {copied ? s.annotations.copied : s.annotations.copy}
                    </button>
                  </div>
                </div>
              ) : null}

              {loading && !count && panel.selector ? <p class="annot-empty">{s.comments.loading}</p> : null}

              {sheetItems.length ? (
                <>
                  {panel.selector ? <h3 class="annot-list__title">{s.annotations.count(sheetItems.length)}</h3> : null}
                  <ul class="annot-list">
                    {sheetItems.map((item) => {
                      const c = item.comment;
                      const author = c.author || { login: 'ghost', avatarUrl: '', url: '' };
                      const likes = likeCount(item);
                      const mine = likedByViewer(item);
                      return (
                        <li class="annot-item" key={c.id}>
                          {author.avatarUrl ? <img width="32" height="32" loading="lazy" class="annot-item__avatar" src={author.avatarUrl} alt={author.login} /> : null}
                          <div class="annot-item__main">
                            <div class="annot-item__meta">
                              <a target="_blank" rel="noopener" class="annot-item__author" href={author.url || '#'}>{author.login}</a>
                              <span class="annot-item__time" title={c.createdAt}>{timeAgo(c.createdAt, s)}</span>
                            </div>
                            <button type="button" class="annot-item__quote" title={s.annotations.jump} onClick={() => { const hit = anchoredRef.current.find((a) => a.annotation === item); if (hit) { closeSheet(); requestAnimationFrame(() => hit.range.startContainer.parentElement?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })); } }}>
                              {item.selector.exact}
                            </button>
                            <div class="annot-item__body" dangerouslySetInnerHTML={{ __html: item.noteHTML }} />
                            <div class="annot-item__actions">
                              <button
                                type="button"
                                class={'annot-chip' + (mine ? ' is-on' : '')}
                                disabled={!session.isLoggedIn || liking}
                                aria-pressed={session.isLoggedIn ? mine : undefined}
                                title={session.isLoggedIn ? (mine ? s.comments.undoReaction : s.annotations.like) : s.comments.loginToReact}
                                onClick={() => like(item)}
                              >
                                <Icon name="thumb_up" /> {likes ? likes : ''}
                              </button>
                              {session.isLoggedIn ? (
                                <button
                                  type="button"
                                  class="annot-chip"
                                  aria-expanded={replyFor === c.id}
                                  onClick={() => { setReplyFor(replyFor === c.id ? null : c.id); setReplyText(''); }}
                                >
                                  <Icon name="reply" /> {s.annotations.reply}
                                </button>
                              ) : null}
                            </div>

                            {c.replies && c.replies.length ? (
                              <ul class="annot-replies">
                                {c.replies.map((r) => (
                                  <li class="annot-reply-item" key={r.id}>
                                    {r.author?.avatarUrl ? <img width="24" height="24" loading="lazy" class="annot-reply-item__avatar" src={r.author.avatarUrl} alt={r.author.login} /> : null}
                                    <div class="annot-item__main">
                                      <div class="annot-item__meta">
                                        <a target="_blank" rel="noopener" class="annot-item__author" href={r.author?.url || '#'}>{r.author?.login}</a>
                                        <span class="annot-item__time">{timeAgo(r.createdAt, s)}</span>
                                      </div>
                                      <div class="annot-item__body" dangerouslySetInnerHTML={{ __html: sanitize(r.bodyHTML || '') }} />
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            ) : null}

                            {replyFor === c.id ? (
                              <div class="annot-reply">
                                <textarea
                                  rows={2}
                                  value={replyText}
                                  placeholder={s.annotations.replyTo(author.login)}
                                  aria-label={s.annotations.replyTo(author.login)}
                                  onInput={(e) => setReplyText(e.currentTarget.value)}
                                  onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sendReply(item); } }}
                                />
                                <div class="annot-composer__row">
                                  <button type="button" class="annot-chip" onClick={() => { setReplyFor(null); setReplyText(''); }}>{s.annotations.cancel}</button>
                                  <button type="button" class="annot-chip" disabled={!replyText.trim() || replySending} onClick={() => sendReply(item)}>
                                    {replySending ? s.annotations.sending : s.annotations.reply}
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : panel.selector && !loading ? (
                <p class="annot-empty">{s.annotations.empty}</p>
              ) : null}
            </div>

            {showComposer ? (
              <footer class="annot-composer">
                {!session.isLoggedIn ? (
                  <button
                    type="button"
                    class="mdc-button mat-mdc-button-base annot-composer__login mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
                    disabled={!session.ready}
                    onClick={() => session.login()}
                  >
                    <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                    <Icon name="login" />
                    <span class="mdc-button__label"> {s.annotations.login} </span>
                    <span class="mat-focus-indicator"></span>
                    <span class="mat-mdc-button-touch-target"></span>
                  </button>
                ) : (
                  <>
                    <textarea
                      rows={3}
                      value={draft}
                      maxLength={MAX_NOTE}
                      placeholder={s.annotations.placeholder}
                      aria-label={s.annotations.placeholder}
                      onInput={(e) => setDraft(e.currentTarget.value)}
                      onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); publish(); } }}
                    />
                    <div class="annot-composer__row">
                      {error ? <span class="annot-composer__error" role="alert">{error}</span> : <span />}
                      <button type="button" class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable" disabled={composerDisabled} onClick={publish}>
                        <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                        <span class="mdc-button__label">{sending ? s.annotations.sending : s.annotations.publish}</span>
                        <span class="mat-focus-indicator"></span>
                        <span class="mat-mdc-button-touch-target"></span>
                      </button>
                    </div>
                  </>
                )}
              </footer>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </app-annotations>
  );
}
