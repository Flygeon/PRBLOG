import { Marked } from 'marked';
import markedAlert from 'marked-alert';
import markedKatex from 'marked-katex-extension';
import markedFootnote from 'marked-footnote';
import DOMPurify from 'dompurify';
import { MARKDOWN_OPTS } from './config.js';

export function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// 53-bit string hash, identical to the original build so precomputed
// highlight / diagram keys keep matching.
export function contentHash(lang, code) {
  const s = `${lang}\n${code}`;
  let n = 3735928559;
  let i = 1103547991;
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt(k);
    n = Math.imul(n ^ c, 2654435761);
    i = Math.imul(i ^ c, 1597334677);
  }
  n = Math.imul(n ^ (n >>> 16), 2246822507) ^ Math.imul(i ^ (i >>> 13), 3266489909);
  i = Math.imul(i ^ (i >>> 16), 2246822507) ^ Math.imul(n ^ (n >>> 13), 3266489909);
  return (4294967296 * (2097151 & i) + (n >>> 0)).toString(36);
}

export function slugifyHeading(text) {
  return String(text)
    .replace(/<[^>]*>/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
    .replace(/\s+/g, '-');
}

const VIDEO_RE = /\.(mp4|webm|mov|m4v|ogv)(?:[?#]|$)/i;
const WIDGET_ROOT_SELECTOR = 'a, [data-md-widget], .md-cards, .md-figure, .md-diagram';

function b64json(value) {
  const json = JSON.stringify(value);
  return btoa(unescape(encodeURIComponent(json)));
}

function contentTabsExtension(highlight) {
  return {
    extensions: [
      {
        name: 'contentTabs',
        level: 'block',
        start(src) {
          const i = src.indexOf('\n=== "');
          return i >= 0 ? i + 1 : src.startsWith('=== "') ? 0 : undefined;
        },
        tokenizer(src) {
          const re = /^=== "([^"\n]+)"[ \t]*\n((?:(?:[ \t]*\n)|(?: {4}.*\n?)|(?:\t.*\n?))*)/;
          const tabs = [];
          let consumed = 0;
          let raw = '';
          for (;;) {
            const chunk = src.slice(consumed);
            const m = re.exec(chunk);
            if (!m) break;
            const label = m[1];
            const text = m[2]
              .split('\n')
              .map((v) => v.replace(/^ {4}|^\t/, ''))
              .join('\n')
              .replace(/\n+$/, '')
              .replace(/^\n+/, '');
            const fence = /^```([\w+#.-]*)\s*\n([\s\S]*?)\n```\s*$/.exec(text);
            if (fence) tabs.push({ label, lang: (fence[1] || 'text').trim(), code: fence[2] });
            else tabs.push({ label, lang: 'text', code: text });
            raw += m[0];
            consumed += m[0].length;
          }
          return tabs.length ? { type: 'contentTabs', raw, tabs } : undefined;
        },
        renderer(token) {
          const first = token.tabs[0];
          const code = encodeURIComponent(first.code);
          const config = b64json(token.tabs);
          const hl = highlight(first.lang, first.code);
          return (
            `<div class="md-code md-code--tabs" data-lang="${escapeHtml(first.lang)}" data-code="${code}" data-tabs-config="${config}"${hl ? ' data-hl' : ''}>` +
            '<div class="md-code__header"><span class="md-code__lang" data-tabs-anchor></span>' +
            '<button type="button" class="md-code__copy" aria-label="Copy code" data-copy><span class="md-code__copy-icon" aria-hidden="true"></span>' +
            '<span class="md-code__copy-text" aria-hidden="true"><span class="md-code__copy-text-inner"><span>Copy</span><span>Copied</span></span></span></button></div>' +
            (hl ?? `<pre><code class="language-${escapeHtml(first.lang)}">${escapeHtml(first.code)}</code></pre>`) +
            '</div>'
          );
        },
      },
    ],
  };
}

function fencedBlockExtension() {
  return {
    extensions: [
      {
        name: 'fencedBlock',
        level: 'block',
        start(src) {
          const m = /(^|\n):::(?:repo|download|cubepress-copyright)\b/.exec(src);
          if (m) return m.index + (m[1] ? 1 : 0);
          return undefined;
        },
        tokenizer(src) {
          const head = /^:::(repo|download|cubepress-copyright)([^\n]*)\n/.exec(src);
          if (!head) return undefined;
          const kind = head[1];
          const header = head[2].trim();
          const lines = src.slice(head[0].length).split('\n');
          const body = [];
          let closed = false;
          for (const line of lines) {
            if (/^:::[ \t]*$/.test(line)) {
              closed = true;
              break;
            }
            body.push(line);
          }
          if (!closed) return undefined;
          const text = body.join('\n');
          return {
            type: 'fencedBlock',
            raw: head[0] + text + (text ? '\n' : '') + ':::\n',
            kind,
            header,
            body: text,
          };
        },
        renderer(token) {
          if (token.kind === 'cubepress-copyright') return '<div data-md-widget="cubepress-copyright"></div>';
          if (token.kind === 'repo') {
            const repo = token.header || token.body.trim();
            return `<div data-md-widget="repo" data-config="${b64json({ repo })}"></div>`;
          }
          const fields = {};
          for (const line of token.body.split('\n')) {
            const at = line.indexOf(':');
            if (at <= 0) continue;
            const key = line.slice(0, at).trim().toLowerCase();
            const val = line.slice(at + 1).trim();
            if (key && val) fields[key] = val;
          }
          const cfg = {
            title: fields.title ?? fields['标题'] ?? '',
            desc: fields.desc ?? fields['描述'] ?? fields.description ?? '',
            link: fields.link ?? fields['链接'] ?? fields.url ?? '',
            icon: fields.icon ?? fields['图标'] ?? '',
            size: fields.size ?? fields['大小'] ?? '',
            filename: fields.filename ?? fields['文件名'] ?? '',
          };
          return `<div data-md-widget="download" data-config="${b64json(cfg)}"></div>`;
        },
      },
    ],
  };
}

// :spoiler[text] -> <spoiler>text</spoiler> (black bar revealed on hover/focus)
function spoilerExtension() {
  return {
    extensions: [
      {
        name: 'spoiler',
        level: 'inline',
        start(src) {
          const i = src.indexOf(':spoiler[');
          return i >= 0 ? i : undefined;
        },
        tokenizer(src) {
          const m = /^:spoiler\[([^\]]*)\]/.exec(src);
          if (!m) return undefined;
          return {
            type: 'spoiler',
            raw: m[0],
            tokens: this.lexer.inlineTokens(m[1]),
          };
        },
        renderer(token) {
          return `<spoiler>${this.parser.parseInline(token.tokens)}</spoiler>`;
        },
      },
    ],
  };
}

function createRenderer({ highlights, diagrams }) {
  let imageIndex = 0;

  function renderImage(href, title, text) {
    if (VIDEO_RE.test(href)) {
      let out = `<video class="md-video" src="${escapeHtml(href)}" controls playsinline preload="metadata"`;
      if (text) out += ` aria-label="${escapeHtml(text)}"`;
      if (title) out += ` title="${escapeHtml(title)}"`;
      return `${out}></video>`;
    }
    const m = /#(\d+)x(\d+)(?:;(\d+)x(\d+)\.(\w+))?$/.exec(href);
    const src = m ? href.slice(0, m.index) : href;
    let out = `<img src="${escapeHtml(src)}" alt="${escapeHtml(text || '')}"`;
    if (title) out += ` title="${escapeHtml(title)}"`;
    if (m) out += ` width="${m[1]}" height="${m[2]}"`;
    if (m && m[5]) {
      const full = src.replace(/\.webp$/i, `.${m[5]}`);
      out += ` data-full="${escapeHtml(full)}" data-full-size="${m[3]}x${m[4]}"`;
    }
    const idx = imageIndex++;
    if (idx < MARKDOWN_OPTS.highPriorityImages) out += ' fetchpriority="high"';
    else if (idx >= MARKDOWN_OPTS.eagerImages) out += ' loading="lazy"';
    return `${out} decoding="async">`;
  }

  function renderCodeBlock(code, lang, fullLang = lang) {
    if (lang === 'figure' || lang === 'mermaid') {
      const key = contentHash(lang, code);
      if (diagrams[key]) {
        const cls = lang === 'figure' ? 'md-figure' : 'md-diagram';
        return `<div class="${cls}" data-diagram="${key}"></div>`;
      }
    }
    if (lang === 'figure-live') {
      const h = Math.min(1200, Math.max(80, Number(/\bheight=(\d+)/.exec(fullLang)?.[1] ?? 400)));
      return `<div class="md-figure md-figure--live" data-md-widget="figure-live" data-config="${b64json({ code, height: h })}" style="min-height:${h}px"></div>`;
    }
    const encoded = encodeURIComponent(code);
    const label = lang === 'text' ? '' : lang;
    const hl = highlights[contentHash(lang, code)];
    const fallback = `<pre><code class="language-${escapeHtml(lang)}">${escapeHtml(code)}</code></pre>`;
    return (
      `<div class="md-code" data-lang="${escapeHtml(lang)}" data-code="${encoded}"${hl ? ' data-hl' : ''}>` +
      `<div class="md-code__header"><span class="md-code__lang">${escapeHtml(label)}</span>` +
      '<button type="button" class="md-code__copy" aria-label="Copy code" data-copy><span class="md-code__copy-icon" aria-hidden="true"></span>' +
      '<span class="md-code__copy-text" aria-hidden="true"><span class="md-code__copy-text-inner"><span>Copy</span><span>Copied</span></span></span></button></div>' +
      (hl ?? fallback) +
      '</div>'
    );
  }

  return { renderImage, renderCodeBlock };
}

export function renderMarkdown(source, { highlights = {}, diagrams = {} } = {}) {
  const renderer = createRenderer({ highlights, diagrams });
  const marked = new Marked({ gfm: true, breaks: MARKDOWN_OPTS.breaks });

  if (MARKDOWN_OPTS.alerts) marked.use(markedAlert());
  if (MARKDOWN_OPTS.katex) {
    marked.use(markedKatex({ throwOnError: false, output: 'html', strict: false, nonStandard: true }));
  }
  if (MARKDOWN_OPTS.footnotes) marked.use(markedFootnote({ description: '' }));

  marked.use(contentTabsExtension((l, c) => highlights[contentHash(l, c)]));
  marked.use(fencedBlockExtension());
  marked.use(spoilerExtension());

  marked.use({
    renderer: {
      heading({ text, depth }) {
        return `<h${depth} id="${escapeHtml(slugifyHeading(text))}">${text}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const full = (lang || 'text').trim();
        const name = full.split(/\s+/)[0];
        return renderer.renderCodeBlock(text, name, full);
      },
      image({ href, title, text }) {
        return renderer.renderImage(href, title, text);
      },
    },
  });

  let html = marked.parse(source, { async: false });

  html = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ['details', 'summary', 'spoiler'],
    ADD_ATTR: [
      'data-lang',
      'data-code',
      'data-copy',
      'data-hl',
      'data-tabs-config',
      'data-tabs-anchor',
      'data-current-target',
      'data-md-widget',
      'data-config',
      'data-diagram',
      'data-chart',
      'data-full',
      'data-full-size',
      'fetchpriority',
    ],
  });

  // Diagrams are injected after sanitising so their embedded <style> blocks survive.
  html = html.replace(/<div class="(md-diagram|md-figure)" data-diagram="(\w+)"><\/div>/g, (_m, cls, key) =>
    `<div class="${cls}" data-diagram="${key}">${diagrams[key] ?? ''}</div>`,
  );

  return html;
}

export { WIDGET_ROOT_SELECTOR };

export function imageInfo(img) {
  const [w, h] = (img.dataset.fullSize ?? '').split('x').map(Number);
  const full = img.dataset.full;
  return {
    src: img.currentSrc || img.src,
    width: Number(img.getAttribute('width')) || img.naturalWidth || null,
    height: Number(img.getAttribute('height')) || img.naturalHeight || null,
    full: full && w && h ? { src: full, width: w, height: h } : null,
    alt: img.alt,
  };
}
