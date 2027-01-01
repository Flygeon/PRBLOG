#!/usr/bin/env node
// 设计系统静态校验：npm run check:ds（npm run build 前由 prebuild 自动执行）。
// 只校验项目自有代码（src/** 与 index.html 的样式除外）；原站导出的 public/styles-*.css 为冻结层。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COLOR_VARS,
  UNDERLINE_TOKENS,
  CORNER_TOKENS,
  DS_TOKEN_VALUES,
  DS_TOKENS,
  DURATIONS,
  EASINGS,
  ELEVATION_LEVELS,
  FONTS,
  M3_TOKENS,
  SPACING,
  TYPE_ROLES,
  WEIGHTS,
  BREAKPOINTS,
} from '../src/design-system/tokens.js';
import { COMPONENTS, CONTROLS, EXCEPTIONS, ICON_WHITELIST, PATTERNS } from '../src/design-system/registry.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESIGN_SYSTEM_FILE = path.join(ROOT, 'src/design-system/tokens.js');
const DS_PAGE_FILE = path.join(ROOT, 'src/pages/DesignSystem.jsx');
const LEGACY_CSS_FILE = path.join(ROOT, 'public/styles-D2IHU2SS.css');
const DESIGN_CSS_FILE = path.join(ROOT, 'src/styles/design-system.css');

const errors = [];
const skipped = [];

function relative(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function report(file, line, rule, message) {
  const rel = relative(file);
  const exception = EXCEPTIONS.find((item) => item.file === rel && item.rule === rule);
  if (exception) {
    skipped.push({ file: rel, line, rule, reason: exception.reason });
    return;
  }
  errors.push({ file: rel, line, rule, message });
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const SOURCE_FILES = walk(path.join(ROOT, 'src'));
const CSS_FILES = SOURCE_FILES.filter((file) => file.endsWith('.css'));
const JS_FILES = SOURCE_FILES.filter((file) => /\.(js|jsx)$/.test(file));
const JSX_FILES = SOURCE_FILES.filter((file) => file.endsWith('.jsx'));

const LINE_AT = (source, index) => source.slice(0, index).split('\n').length;
const NORMALIZE = (value) => value.replace(/\s+/g, ' ').trim();

const COLOR_KEYWORDS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
    'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
    'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
    'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
    'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
    'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
    'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue ' +
    'slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke ' +
    'yellow yellowgreen'
  ).split(' '),
);

// ---------- 值校验 ----------

const SPACING_VARS = new Set(SPACING.map((item) => item.cssVar));
const TYPE_SET = new Set(TYPE_ROLES);
const FONT_VARS = new Set(FONTS.map((item) => item.cssVar));
const WEIGHT_VARS = new Set(WEIGHTS.map((item) => item.cssVar));
const DURATION_VARS = new Set(DURATIONS.map((item) => item.cssVar));
const EASING_VARS = new Set(EASINGS.map((item) => item.cssVar));
const MOTION_VARS = new Set([...DURATION_VARS, ...EASING_VARS]);
const RADIUS_VARS = new Set(CORNER_TOKENS.map((name) => `--mat-sys-corner-${name}`));
const ELEVATION_VARS = new Set(ELEVATION_LEVELS.map((name) => `--mat-sys-${name}`));
const COLOR_VAR_SET = new Set(COLOR_VARS);
const COLOR_VAR_SET_WITH_UNDERLINE = new Set([...COLOR_VARS, ...UNDERLINE_TOKENS.map((item) => item.cssVar)]);
const BREAKPOINT_VALUES = new Set(BREAKPOINTS.map((item) => item.value));

function splitTopLevel(value) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      current += ch;
      if (ch === quote && value[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && /\s/.test(ch)) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function varNames(value) {
  return [...value.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)].map((match) => match[1]);
}

function findRawColor(value) {
  const withoutVars = value.replace(/var\([^()]*\)/g, ' var ');
  const hex = withoutVars.match(/#[0-9a-fA-F]{3,8}\b/);
  if (hex) return hex[0];
  const fn = withoutVars.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i);
  if (fn) return `${fn[0]}…)`;
  for (const word of withoutVars.match(/[a-zA-Z][a-zA-Z-]*/g) || []) {
    if (COLOR_KEYWORDS.has(word.toLowerCase())) return word;
  }
  return null;
}

function checkGenericVars(value, file, line) {
  for (const name of varNames(value)) {
    if (name.startsWith('--mat-sys-') && !M3_TOKENS.has(name)) {
      report(file, line, 'unknown-var', `未在设计系统中定义的令牌 ${name}`);
    } else if (name.startsWith('--ds-') && !DS_TOKENS.has(name)) {
      report(file, line, 'unknown-var', `未在设计系统中定义的令牌 ${name}`);
    }
  }
}

function validateColor(value, prop) {
  const raw = findRawColor(value);
  if (raw) return `禁止使用颜色字面量 ${raw}，请使用 --mat-sys-* 颜色令牌`;
  const allowed = prop === 'text-decoration-color' ? COLOR_VAR_SET_WITH_UNDERLINE : COLOR_VAR_SET;
  for (const name of varNames(value)) {
    if (!allowed.has(name)) return `颜色属性只能使用设计系统颜色令牌，发现 ${name}`;
  }
  return null;
}

function validateSpacing(value) {
  for (const part of splitTopLevel(value)) {
    if (['0', 'auto', 'inherit', 'initial', 'unset'].includes(part)) continue;
    if (/^var\(--ds-space-[0-9]+\)$/.test(part) && SPACING_VARS.has(part.slice(4, -1))) continue;
    return `间距 "${part}" 不在设计系统间距刻度中，请使用 var(--ds-space-*)`;
  }
  return null;
}

function validateRadius(value) {
  for (const part of splitTopLevel(value)) {
    if (['0', 'inherit', 'initial', 'unset'].includes(part)) continue;
    if (/^var\(--mat-sys-corner-[a-z-]+\)$/.test(part) && RADIUS_VARS.has(part.slice(4, -1))) continue;
    return `圆角 "${part}" 不在设计系统圆角令牌中`;
  }
  return null;
}

function validateElevation(value) {
  const trimmed = value.trim();
  if (['none', 'inherit', 'initial', 'unset'].includes(trimmed)) return null;
  if (/^var\(--mat-sys-level[0-5]\)$/.test(trimmed)) return null;
  if (trimmed === 'var(--ds-shadow-card)') return null;
  return `阴影 "${trimmed}" 必须使用 var(--mat-sys-level0..5) 或 var(--ds-shadow-card)`;
}

function validateFontSize(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit') return null;
  const match = /^var\(--mat-sys-([a-z-]+)-size\)$/.exec(trimmed);
  if (match && TYPE_SET.has(match[1])) return null;
  return `字号 "${trimmed}" 不在设计系统字号刻度中，请使用 var(--mat-sys-<role>-size)`;
}

function validateFontFamily(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit') return null;
  if (/^var\(--ds-font-(sans|mono|serif|icon)\)$/.test(trimmed) && FONT_VARS.has(trimmed.slice(4, -1))) return null;
  const match = /^var\(--mat-sys-([a-z-]+)-font\)$/.exec(trimmed);
  if (match && TYPE_SET.has(match[1])) return null;
  return `字体 "${trimmed}" 不在设计系统字体令牌中`;
}

function validateFontWeight(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit' || trimmed === 'normal') return null;
  if (/^var\(--ds-weight-(regular|medium|semibold|bold)\)$/.test(trimmed) && WEIGHT_VARS.has(trimmed.slice(4, -1))) {
    return null;
  }
  if (/^var\(--mat-sys-[a-z-]+-weight(?:-prominent)?\)$/.test(trimmed) && M3_TOKENS.has(trimmed.slice(4, -1))) return null;
  return `字重 "${trimmed}" 不在设计系统字重令牌中`;
}

function validateLineHeight(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit' || trimmed === 'normal') return null;
  const match = /^var\(--mat-sys-([a-z-]+)-line-height\)$/.exec(trimmed);
  if (match && TYPE_SET.has(match[1])) return null;
  return `行高 "${trimmed}" 不在设计系统行高令牌中`;
}

function validateLetterSpacing(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit' || trimmed === 'normal') return null;
  const match = /^var\(--mat-sys-([a-z-]+)-tracking\)$/.exec(trimmed);
  if (match && TYPE_SET.has(match[1])) return null;
  return `字距 "${trimmed}" 不在设计系统字距令牌中`;
}

function validateFontShorthand(value) {
  const trimmed = value.trim();
  if (trimmed === 'inherit') return null;
  const match = /^var\(--mat-sys-([a-z-]+)\)$/.exec(trimmed);
  if (match && TYPE_SET.has(match[1])) return null;
  return `font 简写 "${trimmed}" 必须使用 var(--mat-sys-<role>)`;
}

function validateMotion(value) {
  const trimmed = value.trim();
  if (['none', 'inherit', 'initial', 'unset'].includes(trimmed)) return null;
  for (const name of varNames(trimmed)) {
    if (name.startsWith('--ds-') && !MOTION_VARS.has(name)) {
      return `动效令牌 ${name} 不是时长或缓动令牌`;
    }
    if (name.startsWith('--mat-sys-')) return `动效应使用 --ds-duration-* / --ds-ease-*，发现 ${name}`;
  }
  const residual = trimmed.replace(/var\([^()]*\)/g, ' VAR ');
  if (/(^|[^\w-])(?:\d*\.)?\d+(?:ms|s)\b/.test(residual)) {
    return '动效时长必须使用 var(--ds-duration-*)';
  }
  if (/\b(?:cubic-bezier|steps|linear|ease|ease-in|ease-out|ease-in-out)\b/.test(residual)) {
    return '缓动函数必须使用 var(--ds-ease-*)';
  }
  return null;
}

const COLOR_PROPS = new Set([
  'color',
  'background',
  'background-color',
  'border',
  'border-color',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline',
  'outline-color',
  'fill',
  'stroke',
  'caret-color',
  'text-decoration-color',
  'accent-color',
  'column-rule-color',
]);
const SPACING_PROPS = new Set([
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'margin-block',
  'margin-block-start',
  'margin-block-end',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'padding-block',
  'padding-block-start',
  'padding-block-end',
  'padding-inline',
  'padding-inline-start',
  'padding-inline-end',
  'gap',
  'row-gap',
  'column-gap',
]);
const RADIUS_PROPS = new Set([
  'border-radius',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
]);
const MOTION_PROPS = new Set([
  'transition',
  'transition-duration',
  'transition-timing-function',
  'animation',
  'animation-duration',
  'animation-timing-function',
]);

function validateCssDeclaration(prop, value, file, line) {
  checkGenericVars(value, file, line);
  if (COLOR_PROPS.has(prop)) {
    const message = validateColor(value, prop);
    if (message) report(file, line, 'color', message);
    return;
  }
  if (SPACING_PROPS.has(prop)) {
    const message = validateSpacing(value);
    if (message) report(file, line, 'spacing', message);
    return;
  }
  if (RADIUS_PROPS.has(prop)) {
    const message = validateRadius(value);
    if (message) report(file, line, 'radius', message);
    return;
  }
  if (prop === 'box-shadow') {
    const message = validateElevation(value);
    if (message) report(file, line, 'elevation', message);
    return;
  }
  if (prop === 'font-size') {
    const message = validateFontSize(value);
    if (message) report(file, line, 'font-size', message);
    return;
  }
  if (prop === 'font-family') {
    const message = validateFontFamily(value);
    if (message) report(file, line, 'font-family', message);
    return;
  }
  if (prop === 'font-weight') {
    const message = validateFontWeight(value);
    if (message) report(file, line, 'font-weight', message);
    return;
  }
  if (prop === 'line-height') {
    const message = validateLineHeight(value);
    if (message) report(file, line, 'line-height', message);
    return;
  }
  if (prop === 'letter-spacing') {
    const message = validateLetterSpacing(value);
    if (message) report(file, line, 'letter-spacing', message);
    return;
  }
  if (prop === 'font') {
    const message = validateFontShorthand(value);
    if (message) report(file, line, 'font', message);
    return;
  }
  if (MOTION_PROPS.has(prop)) {
    const message = validateMotion(value);
    if (message) report(file, line, 'motion', message);
  }
}

// ---------- 注册表匹配 ----------

const CLASS_ENTRIES = [...CONTROLS, ...PATTERNS];

function classAllowed(token) {
  for (const entry of CLASS_ENTRIES) {
    if (entry.classes?.includes(token)) return true;
    if (entry.prefixes?.some((prefix) => token === prefix || token.startsWith(`${prefix}__`) || token.startsWith(`${prefix}--`))) {
      return true;
    }
    if (entry.patterns?.some((pattern) => pattern.test(token))) return true;
  }
  return false;
}

// ---------- 令牌定义校验 ----------

function checkLegacyTokenSet() {
  const legacy = fs.readFileSync(LEGACY_CSS_FILE, 'utf8');
  const match = /html\[data-seed=azure\]\[data-theme=light\]\{([^}]*)\}/.exec(legacy);
  if (!match) {
    report(LEGACY_CSS_FILE, 1, 'token-def', '无法解析原站 M3 令牌块（html[data-seed=azure][data-theme=light]）');
    return;
  }
  const defined = new Set();
  for (const part of match[1].split(';')) {
    const index = part.indexOf(':');
    if (index > 0) defined.add(part.slice(0, index).trim());
  }
  for (const name of M3_TOKENS) {
    if (!defined.has(name)) {
      report(DESIGN_SYSTEM_FILE, 1, 'token-def', `设计系统登记的令牌 ${name} 在原站样式中不存在`);
    }
  }
}

// ---------- CSS 解析 ----------

function parseCss(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const declarations = [];
  const selectors = [];
  const mediaQueries = [];
  const stack = [];
  let index = 0;
  let line = 1;
  let buffer = '';
  let bufferLine = 0;

  const append = (ch) => {
    if (!buffer && !/\s/.test(ch)) bufferLine = line;
    buffer += ch;
  };
  const currentSelector = () => {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (!stack[i].atRule) return stack[i].prelude;
    }
    return '';
  };
  const flush = () => {
    const raw = buffer.trim();
    const startLine = bufferLine || line;
    buffer = '';
    bufferLine = 0;
    if (!raw || raw.startsWith('@')) return;
    const colon = raw.indexOf(':');
    if (colon <= 0) return;
    const prop = raw.slice(0, colon).trim();
    const value = raw.slice(colon + 1).trim();
    const selector = currentSelector();
    if (!selector && !stack.some((item) => item.atRule)) return;
    declarations.push({ prop, value, line: startLine, selector });
  };

  while (index < text.length) {
    const ch = text[index];
    if (ch === '"' || ch === "'") {
      append(ch);
      index++;
      while (index < text.length) {
        const inner = text[index];
        if (inner === '\n') line++;
        append(inner);
        index++;
        if (inner === ch && text[index - 2] !== '\\') break;
      }
      continue;
    }
    if (ch === '{') {
      const prelude = buffer.trim();
      const atRule = prelude.startsWith('@');
      const frameLine = bufferLine || line;
      stack.push({ prelude, atRule, line: frameLine });
      if (!atRule && prelude) selectors.push({ selector: prelude, line: frameLine });
      if (atRule && /^@media\b/.test(prelude)) mediaQueries.push({ prelude, line: frameLine });
      buffer = '';
      bufferLine = 0;
      index++;
      continue;
    }
    if (ch === '}') {
      flush();
      stack.pop();
      buffer = '';
      bufferLine = 0;
      index++;
      continue;
    }
    if (ch === ';') {
      flush();
      index++;
      continue;
    }
    if (ch === '\n') line++;
    append(ch);
    index++;
  }

  return { declarations, selectors, mediaQueries };
}

function checkAuthoredCss() {
  const definedTokens = new Map();

  for (const file of CSS_FILES) {
    const source = fs.readFileSync(file, 'utf8');
    const parsed = parseCss(source);

    for (const item of parsed.selectors) {
      for (const match of item.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
        const token = match[1];
        if (!classAllowed(token)) {
          report(file, item.line, 'class', `类名 "${token}" 未在设计系统 registry.js 中登记`);
        }
      }
    }

    for (const media of parsed.mediaQueries) {
      for (const match of media.prelude.matchAll(/(?:max|min)-width\s*:\s*([0-9.]+(?:px|rem|em))/g)) {
        const value = match[1];
        if (!BREAKPOINT_VALUES.has(value)) {
          report(file, media.line, 'breakpoint', `断点 ${value} 不在设计系统断点令牌中（${[...BREAKPOINT_VALUES].join(' / ')}）`);
        }
      }
    }

    for (const declaration of parsed.declarations) {
      const { prop, value, line } = declaration;

      if (prop.startsWith('--')) {
        checkGenericVars(value, file, line);
        if (prop.startsWith('--mat-sys-')) {
          report(file, line, 'token-def', `不得在自有样式中重定义原站令牌 ${prop}`);
        } else if (prop.startsWith('--ds-')) {
          if (!DS_TOKEN_VALUES.has(prop)) {
            report(file, line, 'token-def', `未在设计系统 tokens.js 中登记的令牌 ${prop}`);
          } else {
            const expected = NORMALIZE(DS_TOKEN_VALUES.get(prop));
            if (NORMALIZE(value) !== expected) {
              report(file, line, 'token-def', `令牌 ${prop} 的值为 "${value}"，与 tokens.js 的 "${expected}" 不一致`);
            }
            definedTokens.set(prop, { file, line });
          }
        } else {
          const raw = findRawColor(value);
          if (raw) report(file, line, 'color', `自定义属性 ${prop} 使用了颜色字面量 ${raw}`);
        }
        continue;
      }

      validateCssDeclaration(prop, value, file, line);
    }
  }

  for (const [name] of DS_TOKEN_VALUES) {
    if (!definedTokens.has(name)) {
      report(DESIGN_CSS_FILE, 1, 'token-def', `缺少设计令牌定义 ${name}`);
    }
  }
}

// ---------- JSX / JS 解析 ----------

function scanBalanced(source, startIndex) {
  let depth = 0;
  let quote = null;
  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    if (ch === '}' || ch === ')' || ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevelBy(source, separator) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  let offset = 0;
  let partStart = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      current += ch;
      if (ch === '\\') {
        i++;
        current += source[i] ?? '';
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    if (ch === '}' || ch === ')' || ch === ']') depth--;
    if (depth === 0 && ch === separator) {
      parts.push({ text: current, offset: partStart });
      current = '';
      partStart = i + 1;
      continue;
    }
    current += ch;
  }
  parts.push({ text: current, offset: partStart });
  return parts;
}

function topLevelColon(text) {
  let depth = 0;
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    if (ch === '}' || ch === ')' || ch === ']') depth--;
    if (depth === 0 && ch === ':') return i;
  }
  return -1;
}

function toKebab(key) {
  if (key.startsWith('--')) return key;
  return key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

function parseInlineLiteral(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    if (!inner.includes('${')) return { kind: 'literal', value: inner };
  }
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    if (!inner.includes('${')) return { kind: 'literal', value: inner };
  }
  if (trimmed.startsWith('`') && trimmed.endsWith('`') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    if (!inner.includes('${')) return { kind: 'literal', value: inner };
  }
  return { kind: 'expression', value: trimmed };
}

function checkInlineStyleCategory(cssProp, value, file, line) {
  let rule = null;
  let validate = null;
  if (COLOR_PROPS.has(cssProp)) {
    rule = 'inline-color';
    validate = validateColor;
  } else if (SPACING_PROPS.has(cssProp)) {
    rule = 'inline-spacing';
    validate = validateSpacing;
  } else if (RADIUS_PROPS.has(cssProp)) {
    rule = 'inline-radius';
    validate = validateRadius;
  } else if (cssProp === 'box-shadow') {
    rule = 'inline-elevation';
    validate = validateElevation;
  } else if (MOTION_PROPS.has(cssProp)) {
    rule = 'inline-motion';
    validate = validateMotion;
  } else if (cssProp === 'font-size') {
    rule = 'inline-typography';
    validate = validateFontSize;
  } else if (cssProp === 'font-family') {
    rule = 'inline-typography';
    validate = validateFontFamily;
  } else if (cssProp === 'font-weight') {
    rule = 'inline-typography';
    validate = validateFontWeight;
  } else if (cssProp === 'line-height') {
    rule = 'inline-typography';
    validate = validateLineHeight;
  } else if (cssProp === 'letter-spacing') {
    rule = 'inline-typography';
    validate = validateLetterSpacing;
  } else if (cssProp === 'font') {
    rule = 'inline-typography';
    validate = validateFontShorthand;
  }
  if (!rule) return;

  if (value.kind === 'expression') {
    const staticToken = /^tokenVar\s*\(\s*(['"`])(--[a-zA-Z0-9-]+)\1\s*\)$/.exec(value.value);
    if (staticToken) {
      if (!M3_TOKENS.has(staticToken[2]) && !DS_TOKENS.has(staticToken[2])) {
        report(file, line, rule, `令牌 ${staticToken[2]} 未在设计系统中定义`);
      }
      return;
    }
    if (/^tokenVar\s*\(/.test(value.value)) return;
    report(file, line, rule, `内联样式必须通过 tokenVar() 使用设计令牌（${cssProp}）`);
    return;
  }

  const message = validate(value.value);
  if (message) report(file, line, rule, message);
}

function checkInlineStyles(source, file) {
  for (const match of source.matchAll(/\bstyle\s*=\s*\{/g)) {
    const open = match.index + match[0].length - 1;
    const close = scanBalanced(source, open);
    if (close < 0) continue;
    let body = source.slice(open + 1, close).trim();
    if (!body.startsWith('{') || !body.endsWith('}')) continue;
    body = body.slice(1, -1);
    const bodyOffset = open + 1 + source.slice(open + 1, close).indexOf('{') + 1;
    for (const entry of splitTopLevelBy(body, ',')) {
      const text = entry.text.trim();
      if (!text) continue;
      const colon = topLevelColon(text);
      if (colon < 0) continue;
      const rawKey = text.slice(0, colon).trim();
      const rawValue = text.slice(colon + 1).trim();
      if (!rawValue) continue;
      const key = rawKey.replace(/^['"]|['"]$/g, '');
      if (key.startsWith('--')) continue;
      const cssProp = toKebab(key);
      const line = LINE_AT(source, bodyOffset + entry.offset + (entry.text.length - entry.text.trimStart().length));
      const value = parseInlineLiteral(rawValue);
      checkInlineStyleCategory(cssProp, value, file, line);
    }
  }
}

function extractStringLiterals(expression) {
  const literals = [];
  let i = 0;
  while (i < expression.length) {
    const ch = expression[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let value = '';
      i++;
      while (i < expression.length) {
        const c = expression[i];
        if (c === '\\') {
          value += expression[i + 1] ?? '';
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          break;
        }
        if (quote === '`' && c === '$' && expression[i + 1] === '{') {
          let depth = 0;
          let start = i + 2;
          const innerStart = start;
          for (let j = i + 1; j < expression.length; j++) {
            if (expression[j] === '{') depth++;
            if (expression[j] === '}') {
              depth--;
              if (depth === 0) {
                literals.push(...extractStringLiterals(expression.slice(innerStart, j)));
                i = j + 1;
                break;
              }
            }
          }
          value += ' ';
          continue;
        }
        value += c;
        i++;
      }
      literals.push(value);
      continue;
    }
    i++;
  }
  return literals;
}

function classTokensIn(text) {
  return text
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => /^-?[A-Za-z_][A-Za-z0-9_-]*$/.test(token));
}

function checkClasses(source, file, seen) {
  const check = (token, index) => {
    if (!token || classAllowed(token)) return;
    const line = LINE_AT(source, index);
    const key = `${file}:${line}:${token}`;
    if (seen.has(key)) return;
    seen.add(key);
    report(file, line, 'class', `类名 "${token}" 未在设计系统 registry.js 中登记`);
  };

  for (const match of source.matchAll(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const value = match[1] ?? match[2] ?? '';
    for (const token of classTokensIn(value)) check(token, match.index);
  }

  for (const match of source.matchAll(/\bclass\s*=\s*\{/g)) {
    const open = match.index + match[0].length - 1;
    const close = scanBalanced(source, open);
    if (close < 0) continue;
    const expression = source.slice(open + 1, close);
    for (const literal of extractStringLiterals(expression)) {
      for (const token of classTokensIn(literal)) check(token, match.index);
    }
  }
}

function checkIcons(source, file) {
  const whitelist = new Set(ICON_WHITELIST);
  const literal = /<(?:Icon|SpanIcon)\s+name="([^"]+)"/g;
  for (const match of source.matchAll(literal)) {
    if (!whitelist.has(match[1])) {
      report(file, LINE_AT(source, match.index), 'icon', `图标 "${match[1]}" 未登记在 registry.js 的 ICON_WHITELIST 中（字体子集可能缺少该字形）`);
    }
  }
  if (file.endsWith('src/lib/config.js')) {
    for (const match of source.matchAll(/icon:\s*'([^']+)'/g)) {
      if (!whitelist.has(match[1])) {
        report(file, LINE_AT(source, match.index), 'icon', `导航图标 "${match[1]}" 未登记在 registry.js 的 ICON_WHITELIST 中（字体子集可能缺少该字形）`);
      }
    }
  }
  const dynamic = /<Icon\s+name=\{(?:'([^']+)'|[^}]*\?\s*'([^']+)'\s*:\s*'([^']+)'\s*)\}/g;
  for (const match of source.matchAll(dynamic)) {
    for (const name of match.slice(1)) {
      if (name && !whitelist.has(name)) {
        report(file, LINE_AT(source, match.index), 'icon', `图标 "${name}" 未登记在 registry.js 的 ICON_WHITELIST 中（字体子集可能缺少该字形）`);
      }
    }
  }
}

function checkFileSyntax(source, file, seenClasses) {
  checkInlineStyles(source, file);
  checkIcons(source, file);

  if (file.endsWith('.jsx')) {
    for (const match of source.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)) {
      const name = match[1];
      if (!COMPONENTS.includes(name)) {
        report(file, LINE_AT(source, match.index), 'component', `组件 <${name}> 未在设计系统 registry.js 中登记`);
      }
    }
    for (const match of source.matchAll(/\bfunction\s+([A-Z][A-Za-z0-9]*)\s*\(/g)) {
      const name = match[1];
      if (!COMPONENTS.includes(name)) {
        report(file, LINE_AT(source, match.index), 'component', `组件函数 ${name} 未在设计系统 registry.js 中登记`);
      }
    }
  }

  checkClasses(source, file, seenClasses);
}

// ---------- 控件演示完整性 ----------

function checkControlDemos() {
  const source = fs.readFileSync(DS_PAGE_FILE, 'utf8');
  for (const control of CONTROLS) {
    if (!source.includes(`case '${control.id}':`)) {
      report(DS_PAGE_FILE, 1, 'control-demo', `控件 ${control.id}（${control.name}）在 /ds 页面缺少演示`);
    }
  }
}

// ---------- 执行 ----------

checkLegacyTokenSet();
checkAuthoredCss();

const seenClasses = new Set();
for (const file of JS_FILES) {
  checkFileSyntax(fs.readFileSync(file, 'utf8'), file, seenClasses);
}
checkControlDemos();

errors.sort((a, b) => {
  const fileCompare = a.file.localeCompare(b.file);
  return fileCompare !== 0 ? fileCompare : a.line - b.line;
});

if (errors.length) {
  console.error(`设计系统检查未通过：${errors.length} 个问题`);
  for (const error of errors) {
    console.error(`  ${error.file}:${error.line} [${error.rule}] ${error.message}`);
  }
  if (skipped.length) console.error(`另有 ${skipped.length} 处已在 registry.js 中声明的例外被跳过`);
  process.exit(1);
}

console.log(
  `设计系统检查通过：扫描 ${SOURCE_FILES.length} 个源文件（${CSS_FILES.length} 个样式、${JS_FILES.length} 个脚本），0 个问题` +
    (skipped.length ? `，跳过 ${skipped.length} 处已声明例外` : ''),
);
for (const item of skipped) {
  console.log(`  例外 ${item.file}:${item.line} [${item.rule}] ${item.reason}`);
}
