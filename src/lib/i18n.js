import zhRaw from '../i18n/zh.json';

function hydrate(value) {
  if (Array.isArray(value)) return value.map(hydrate);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = hydrate(v);
    return out;
  }
  if (typeof value === 'string' && value.startsWith('__FN__')) {
    try {
      // eslint-disable-next-line no-new-func
      return new Function('return (' + value.slice(6) + ')')();
    } catch {
      return () => '';
    }
  }
  return value;
}

// The site is Chinese-only. i18n JSON is kept as the single source of UI strings.
export const s = hydrate(zhRaw);
export const strings = () => s;
