// 设计系统令牌的唯一事实来源。`/ds` 页面与 `scripts/check-design-system.mjs` 都读取本文件。
// 颜色、字号、圆角、阴影沿用原站 M3 令牌（--mat-sys-*）；间距、字体栈、字重、动效由本项目定义（--ds-*）。

export const COLOR_GROUPS = [
  {
    title: '主色',
    tokens: [
      'primary',
      'on-primary',
      'primary-container',
      'on-primary-container',
      'primary-fixed',
      'primary-fixed-dim',
      'on-primary-fixed',
      'on-primary-fixed-variant',
      'inverse-primary',
      'surface-tint',
    ],
  },
  {
    title: '次要色',
    tokens: [
      'secondary',
      'on-secondary',
      'secondary-container',
      'on-secondary-container',
      'secondary-fixed',
      'secondary-fixed-dim',
      'on-secondary-fixed',
      'on-secondary-fixed-variant',
    ],
  },
  {
    title: '第三色',
    tokens: [
      'tertiary',
      'on-tertiary',
      'tertiary-container',
      'on-tertiary-container',
      'tertiary-fixed',
      'tertiary-fixed-dim',
      'on-tertiary-fixed',
      'on-tertiary-fixed-variant',
    ],
  },
  {
    title: '错误色',
    tokens: ['error', 'on-error', 'error-container', 'on-error-container'],
  },
  {
    title: '表面与容器',
    tokens: [
      'background',
      'on-background',
      'surface',
      'on-surface',
      'surface-variant',
      'on-surface-variant',
      'surface-bright',
      'surface-dim',
      'surface-container-lowest',
      'surface-container-low',
      'surface-container',
      'surface-container-high',
      'surface-container-highest',
      'inverse-surface',
      'inverse-on-surface',
      'outline',
      'outline-variant',
      'scrim',
      'shadow',
    ],
  },
  {
    title: '中性色',
    tokens: ['neutral10', 'neutral-variant20'],
  },
];

export const TYPE_ROLES = [
  'display-large',
  'display-medium',
  'display-small',
  'headline-large',
  'headline-medium',
  'headline-small',
  'title-large',
  'title-medium',
  'title-small',
  'body-large',
  'body-medium',
  'body-small',
  'label-large',
  'label-medium',
  'label-small',
];

export const CORNER_TOKENS = [
  'none',
  'extra-small',
  'small',
  'medium',
  'large',
  'extra-large',
  'full',
  'extra-small-top',
  'extra-large-top',
  'large-top',
  'large-start',
  'large-end',
];

export const ELEVATION_LEVELS = ['level0', 'level1', 'level2', 'level3', 'level4', 'level5'];

export const STATE_OPACITIES = [
  'hover-state-layer-opacity',
  'focus-state-layer-opacity',
  'dragged-state-layer-opacity',
  'pressed-state-layer-opacity',
];

export const FONTS = [
  {
    id: 'sans',
    name: '无衬线',
    cssVar: '--ds-font-sans',
    value: 'HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif',
    sample: '设计系统 Aa 123',
  },
  {
    id: 'mono',
    name: '等宽',
    cssVar: '--ds-font-mono',
    value:
      'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, monospace',
    sample: 'const design = true;',
  },
  {
    id: 'serif',
    name: '衬线',
    cssVar: '--ds-font-serif',
    value: 'Literata Variable, Georgia, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, serif',
    sample: 'Design system Aa',
  },
  {
    id: 'icon',
    name: '图标',
    cssVar: '--ds-font-icon',
    value: 'Material Symbols Outlined',
    sample: 'home',
  },
];

export const SPACING = [
  { name: '1', cssVar: '--ds-space-1', value: '4px' },
  { name: '2', cssVar: '--ds-space-2', value: '8px' },
  { name: '3', cssVar: '--ds-space-3', value: '12px' },
  { name: '4', cssVar: '--ds-space-4', value: '16px' },
  { name: '5', cssVar: '--ds-space-5', value: '20px' },
  { name: '6', cssVar: '--ds-space-6', value: '24px' },
  { name: '8', cssVar: '--ds-space-8', value: '32px' },
  { name: '10', cssVar: '--ds-space-10', value: '40px' },
  { name: '12', cssVar: '--ds-space-12', value: '48px' },
  { name: '16', cssVar: '--ds-space-16', value: '64px' },
];

export const WEIGHTS = [
  { name: 'regular', cssVar: '--ds-weight-regular', value: '400' },
  { name: 'medium', cssVar: '--ds-weight-medium', value: '500' },
  { name: 'semibold', cssVar: '--ds-weight-semibold', value: '600' },
  { name: 'bold', cssVar: '--ds-weight-bold', value: '700' },
];

export const DURATIONS = [
  { name: 'fast', cssVar: '--ds-duration-fast', value: '150ms' },
  { name: 'normal', cssVar: '--ds-duration-normal', value: '200ms' },
  { name: 'slow', cssVar: '--ds-duration-slow', value: '300ms' },
];

export const EASINGS = [
  { name: 'standard', cssVar: '--ds-ease-standard', value: 'cubic-bezier(0.2, 0, 0, 1)' },
  { name: 'emphasized', cssVar: '--ds-ease-emphasized', value: 'cubic-bezier(0.34, 1.4, 0.64, 1)' },
];

export const MOTION_PATTERNS = [
  {
    id: 'collapse',
    name: '展开 / 收起',
    duration: '--ds-duration-normal',
    easing: '--ds-ease-standard',
    description: '内容高度在 1fr 与 0fr 之间过渡并同步淡入淡出，箭头旋转 90°，连接线同步显隐。',
    accessibility: '收起后通过 inert 与 aria-hidden 移出键盘焦点和无障碍树；开启“减少动态效果”时取消过渡。',
  },
];

export const BREAKPOINTS = [
  { name: 'sm', cssVar: '--ds-breakpoint-sm', value: '599px' },
  { name: 'md', cssVar: '--ds-breakpoint-md', value: '960px' },
];

export const RADII = [
  { name: 'none', cssVar: '--mat-sys-corner-none' },
  { name: 'extra-small', cssVar: '--mat-sys-corner-extra-small' },
  { name: 'small', cssVar: '--mat-sys-corner-small' },
  { name: 'medium', cssVar: '--mat-sys-corner-medium' },
  { name: 'large', cssVar: '--mat-sys-corner-large' },
  { name: 'extra-large', cssVar: '--mat-sys-corner-extra-large' },
  { name: 'full', cssVar: '--mat-sys-corner-full' },
];

export const CARD_SHADOW_TOKEN = {
  cssVar: '--ds-shadow-card',
  value: '0 12px 24px -4px rgba(0, 0, 0, 0.14)',
};

// 与批注 ::highlight(cp-annot) 共用的下划线参数，供正文内联链接复用。
export const UNDERLINE_TOKENS = [
  { name: 'decoration-color', cssVar: '--ds-underline-color', value: 'color-mix(in srgb, var(--mat-sys-primary) 75%, transparent)' },
  { name: 'decoration-thickness', cssVar: '--ds-underline-thickness', value: '1.5px' },
  { name: 'decoration-offset', cssVar: '--ds-underline-offset', value: '4px' },
];

export const ELEVATIONS = [
  ...ELEVATION_LEVELS.map((level) => ({ name: level, cssVar: `--mat-sys-${level}` })),
  { name: 'card', cssVar: CARD_SHADOW_TOKEN.cssVar },
];

export const COLOR_VARS = COLOR_GROUPS.flatMap((g) => g.tokens.map((t) => `--mat-sys-${t}`));

export const TYPE_VARS = TYPE_ROLES.flatMap((role) => [
  `--mat-sys-${role}-size`,
  `--mat-sys-${role}-line-height`,
  `--mat-sys-${role}-weight`,
  `--mat-sys-${role}-tracking`,
]);

export const M3_TOKENS = new Set([
  ...COLOR_VARS,
  ...TYPE_ROLES.flatMap((role) => [
    `--mat-sys-${role}`,
    `--mat-sys-${role}-size`,
    `--mat-sys-${role}-line-height`,
    `--mat-sys-${role}-weight`,
    `--mat-sys-${role}-tracking`,
    `--mat-sys-${role}-font`,
  ]),
  ...['label-large', 'label-medium'].map((role) => `--mat-sys-${role}-weight-prominent`),
  ...CORNER_TOKENS.map((c) => `--mat-sys-corner-${c}`),
  ...ELEVATION_LEVELS.map((l) => `--mat-sys-${l}`),
  ...STATE_OPACITIES.map((o) => `--mat-sys-${o}`),
]);

export const DS_TOKEN_VALUES = new Map(
  [...FONTS, ...SPACING, ...WEIGHTS, ...DURATIONS, ...EASINGS, ...BREAKPOINTS, CARD_SHADOW_TOKEN, ...UNDERLINE_TOKENS].map((item) => [item.cssVar, item.value]),
);

export const DS_TOKENS = new Set(DS_TOKEN_VALUES.keys());

export function tokenVar(name) {
  return `var(${name.startsWith('--') ? name : `--${name}`})`;
}
