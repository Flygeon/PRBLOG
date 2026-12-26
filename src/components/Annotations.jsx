import { useEffect, useRef, useState } from 'preact/hooks';
import { getDiscussion } from '../lib/api.js';
import { Icon } from './Icon.jsx';

const EXCLUDE_TEXT = 'pre, .md-code, [data-md-widget], .katex, .md-diagram, .md-figure, .md-cards, .md-chart, script, style, button, textarea';
const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, figcaption, summary, blockquote';
const CLICK_EXCLUDE = 'a, button, img, input, textarea, summary, label, video, .md-code, [data-md-widget]';
const FRAGMENT = '#:~:text=';
const HL_ANNOT = 'cp-annot';
const HL_HOVER = 'cp-annot-hover';
const HL_ACTIVE = 'cp-annot-active';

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
  tpl.innerHTML = bodyHTML;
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
  return { selector, noteHTML: wrap.innerHTML.trim() };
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
  const { exact, prefix, suffix } = selector;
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

export function Annotations({ slug, s, getRoot }) {
  const [annotations, setAnnotations] = useState([]);
  const [panel, setPanel] = useState(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const anchoredRef = useRef([]);
  const indexRef = useRef(null);
  const hoverFrameRef = useRef(0);
  const annotationsRef = useRef([]);
  const panelRef = useRef(null);
  const dialogRef = useRef(null);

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
    paint(HL_ACTIVE, target.selector && indexRef.current ? [indexRef.current.range(target.start, target.end)] : []);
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

  useEffect(() => {
    let alive = true;
    setPanel(null);
    setAnnotations([]);
    annotationsRef.current = [];
    anchoredRef.current = [];
    if (!slug) return;
    const load = () => getDiscussion(`annotations/zh/${slug}`);
    load().then((list) => {
      if (!alive || !list) return;
      const discussion = list[0];
      if (!discussion) return;
      const parsed = (discussion.comments || [])
        .map((comment) => {
          const p = parseAnnotationComment(comment.bodyHTML || '');
          return p ? { comment, selector: p.selector, noteHTML: p.noteHTML } : null;
        })
        .filter(Boolean);
      annotationsRef.current = parsed;
      setAnnotations(parsed);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  useEffect(() => {
    reanchorRef.current();
  }, [annotations]);

  useEffect(() => {
    const root = getRoot();
    if (!root) return;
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

  useEffect(
    () => () => {
      document.documentElement.style.overflow = '';
    },
    [],
  );

  const count = annotations.length;
  const summaryText = s.annotations.summary(count);

  const sorted = [...annotations].sort(
    (a, b) => likeCount(b) - likeCount(a) || a.comment.createdAt.localeCompare(b.comment.createdAt),
  );

  return (
    <app-annotations>
      <div class="annot-summary">
        <span aria-hidden="true" class="material-symbols-outlined">
          edit_note
        </span>
        {count ? (
          <>
            <button type="button" class="annot-summary__link" onClick={() => open({ selector: null, start: 0, end: 0 })}>
              {' '}
              {summaryText}{' '}
            </button>
            <span class="annot-summary__sep" aria-hidden="true">
              ·
            </span>
          </>
        ) : null}
        <span>{s.annotations.hint}</span>
      </div>
      <dialog
        ref={dialogRef}
        class="annot-sheet"
        aria-label={s.annotations.title}
        onClose={onSheetClosed}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSheet();
        }}
      >
        {panel ? (
          <div class="annot-sheet__inner" tabindex="-1" autofocus>
            <div aria-hidden="true" class="annot-sheet__handle"></div>
            <header class="annot-sheet__head">
              <h2 class="annot-sheet__title">
                {panel.selector ? s.annotations.title : s.annotations.all(count)}
              </h2>
              <button
                class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed"
                aria-label={s.annotations.close}
                title={s.annotations.close}
                onClick={closeSheet}
              >
                <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
                <span aria-hidden="true" class="material-symbols-outlined">
                  close
                </span>
                <span class="mat-focus-indicator"></span>
                <span class="mat-mdc-button-touch-target"></span>
              </button>
            </header>
            <div class="annot-sheet__body">
              {panel.selector ? (
                <div class="annot-passage">
                  <blockquote class="annot-passage__text" lang="zh-CN">
                    {' '}
                    {panel.selector.exact}{' '}
                  </blockquote>
                  <div class="annot-passage__actions">
                    {panel.selector.exact.length > 90 ? (
                      <button type="button" class="annot-chip" onClick={() => setQuoteOpen((v) => !v)}>
                        {' '}
                        {quoteOpen ? s.annotations.collapse : s.annotations.expand}{' '}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      class="annot-chip"
                      onClick={() => {
                        navigator.clipboard?.writeText(panel.selector.exact).then(() => {
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        });
                      }}
                    >
                      <span aria-hidden="true" class="material-symbols-outlined">
                        content_copy
                      </span>{' '}
                      {copied ? s.annotations.copied : s.annotations.copy}{' '}
                    </button>
                  </div>
                </div>
              ) : null}
              {panel.selector && sorted.length ? (
                <h3 class="annot-list__title">{s.annotations.count(sorted.length)}</h3>
              ) : null}
              <ul class="annot-list">
                {sorted.length ? (
                  sorted.map((item) => (
                    <li class="annot-item" key={item.comment.id}>
                      <img
                        width="32"
                        height="32"
                        loading="lazy"
                        class="annot-item__avatar"
                        src={item.comment.author.avatarUrl}
                        alt={item.comment.author.login}
                      />
                      <div class="annot-item__main">
                        <div class="annot-item__meta">
                          <a
                            target="_blank"
                            rel="noopener"
                            class="annot-item__author"
                            href={item.comment.author.url}
                          >
                            {item.comment.author.login}
                          </a>
                          <span class="annot-item__time">{timeAgo(item.comment.createdAt, s)}</span>
                        </div>
                        <button type="button" class="annot-item__quote" title={s.annotations.jump}>
                          {item.selector.exact}
                        </button>
                        <div class="annot-item__body" dangerouslySetInnerHTML={{ __html: item.noteHTML }} />
                        {likeCount(item) ? (
                          <div class="annot-item__actions">
                            <button type="button" class="annot-chip" disabled>
                              <span aria-hidden="true" class="material-symbols-outlined">
                                thumb_up
                              </span>{' '}
                              {likeCount(item)}{' '}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  ))
                ) : (
                  <li class="annot-empty">{s.annotations.empty}</li>
                )}
              </ul>
            </div>
          </div>
        ) : null}
      </dialog>
    </app-annotations>
  );
}
