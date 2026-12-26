// Minimal frontmatter parser for blog metadata; intentionally not a full YAML parser.
export function parseFrontmatter(raw) {
  raw = raw.replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!match) return { data: {}, content: raw.trim() };

  const data = {};
  let currentKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const listItem = /^-\s+(.*)$/.exec(trimmed);
    if (listItem && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(unquote(listItem[1].trim()));
      continue;
    }

    const kv = /^([\w-]+)\s*:\s*(.*)$/.exec(trimmed);
    if (!kv) continue;
    currentKey = kv[1];
    const value = kv[2].trim();
    if (value === '') data[currentKey] = '';
    else if (value === 'true') data[currentKey] = true;
    else if (value === 'false') data[currentKey] = false;
    else if (value.startsWith('[') && value.endsWith(']')) {
      const items = value.slice(1, -1).trim();
      data[currentKey] = items ? items.split(',').map((item) => unquote(item.trim())) : [];
    } else data[currentKey] = unquote(value);
  }

  return { data, content: raw.slice(match[0].length).trim() };
}

function unquote(value) {
  if (value.length >= 2 && ((value[0] === '"' && value[value.length - 1] === '"') || (value[0] === "'" && value[value.length - 1] === "'"))) {
    return value.slice(1, -1);
  }
  return value;
}
