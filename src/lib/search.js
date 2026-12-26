// Exact port of the original client-side search algorithm.

export function normalizeDocs(docs) {
  return docs.map((doc) => ({
    doc,
    title: (doc.title || '').toLowerCase(),
    tags: (doc.tags || []).map((t) => t.toLowerCase()),
    summary: (doc.summary || '').toLowerCase(),
    text: (doc.text || '').toLowerCase(),
  }));
}

export function tokenize(query) {
  return [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length);
}

function countOccurrences(haystack, needle, cap) {
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1 && count < cap; at = haystack.indexOf(needle, at + needle.length)) count++;
  return count;
}

export function splitHighlight(text, tokens) {
  if (!tokens.length || !text) return [{ text, hit: false }];
  const re = new RegExp(tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}

function makeSnippet(entry, tokens) {
  let first = -1;
  for (const t of tokens) {
    const p = entry.text.indexOf(t);
    if (p !== -1 && (first === -1 || p < first)) first = p;
  }
  if (first === -1) return entry.doc.summary || entry.doc.text.slice(0, 140);
  const start = Math.max(0, first - 40);
  const end = Math.min(entry.doc.text.length, start + 140);
  return (
    (start > 0 ? '\u2026' : '') +
    entry.doc.text.slice(start, end).trim() +
    (end < entry.doc.text.length ? '\u2026' : '')
  );
}

export function search(index, query, limit = 50) {
  const tokens = tokenize(query);
  if (!tokens.length) return [];
  const out = [];
  for (const entry of index) {
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      let s = 0;
      if (entry.title.includes(t)) s += entry.title.startsWith(t) ? 14 : 10;
      if (entry.tags.some((tag) => tag === t)) s += 8;
      else if (entry.tags.some((tag) => tag.includes(t))) s += 4;
      if (entry.summary.includes(t)) s += 3;
      const c = countOccurrences(entry.text, t, 20);
      if (c) s += 1 + Math.log2(c);
      if (!s) {
        ok = false;
        break;
      }
      score += s;
    }
    if (ok) {
      out.push({
        doc: entry.doc,
        score,
        title: splitHighlight(entry.doc.title, tokens),
        snippet: splitHighlight(makeSnippet(entry, tokens), tokens),
      });
    }
  }
  return out
    .sort((a, b) => b.score - a.score || (b.doc.date ?? '').localeCompare(a.doc.date ?? ''))
    .slice(0, limit);
}
