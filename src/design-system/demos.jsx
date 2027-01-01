import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import { s } from '../lib/i18n.js';
import { useTheme } from '../lib/theme.js';

function spawnRipple(event) {
  const host = event.currentTarget;
  if (!(host instanceof HTMLElement)) return;
  let layer = host.querySelector(':scope > .ds-ripple-layer');
  if (!layer) {
    layer = document.createElement('span');
    layer.className = 'ds-ripple-layer';
    layer.setAttribute('aria-hidden', 'true');
    host.appendChild(layer);
  }
  const rect = host.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  const keyboard = event.type === 'keydown' || (event.clientX === 0 && event.clientY === 0);
  const x = (keyboard ? rect.width / 2 : event.clientX - rect.left) - size / 2;
  const y = (keyboard ? rect.height / 2 : event.clientY - rect.top) - size / 2;
  const ripple = document.createElement('span');
  ripple.className = 'ds-ripple-element';
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  layer.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

const rippleHandlers = {
  onPointerDown: spawnRipple,
  onKeyDown: (event) => {
    if (event.key === 'Enter' || event.key === ' ') spawnRipple(event);
  },
};

export function DsTabs({ idPrefix, label, tabs, value, onChange, panelClassName = 'ds-panel', children }) {
  const tabRefs = useRef([]);

  const onTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    onChange(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <>
      <div class="ds-tabs" role="tablist" aria-label={label}>
        {tabs.map((tab, index) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${tab.id}`}
              aria-selected={active}
              aria-controls={active ? `${idPrefix}-panel-${tab.id}` : undefined}
              tabIndex={active ? 0 : -1}
              class={'ds-tab ds-ripple-host' + (active ? ' ds-tab--active' : '')}
              onClick={() => onChange(tab.id)}
              onPointerDown={spawnRipple}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') spawnRipple(event);
                onTabKeyDown(event, index);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        class={panelClassName}
        id={`${idPrefix}-panel-${value}`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${value}`}
        tabIndex={0}
      >
        {children}
      </div>
    </>
  );
}

export function DsButtonDemo() {
  return (
    <div class="ds-demo-row">
      {[
        'mat-mdc-button',
        'mat-tonal-button',
        'mdc-button--unelevated mat-mdc-unelevated-button',
        'mat-mdc-outlined-button mdc-button--outlined',
      ].map((variant) => (
        <button
          key={variant}
          type="button"
          class={`mdc-button mat-mdc-button-base ${variant} mat-unthemed _mat-animation-noopable ds-ripple-host`}
          {...rippleHandlers}
        >
          <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
          <span class="mdc-button__label">按钮</span>
          <span class="mat-focus-indicator"></span>
          <span class="mat-mdc-button-touch-target"></span>
        </button>
      ))}
    </div>
  );
}

export function DsIconButtonDemo() {
  const [mode, setMode] = useTheme();
  const [pressed, setPressed] = useState(false);
  const themeLabel = mode === 'dark' ? s.shell.light : s.shell.dark;

  return (
    <div class="ds-demo-row">
      <button
        type="button"
        class={
          'mat-mdc-icon-button mat-mdc-button-base mat-unthemed ds-ripple-host ds-icon-button' +
          (pressed ? ' ds-icon-button--active' : '')
        }
        aria-label={s.titles.search}
        aria-pressed={pressed}
        onClick={() => setPressed((value) => !value)}
        {...rippleHandlers}
      >
        <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
        <Icon name="search" />
        <span class="mat-focus-indicator"></span>
        <span class="mat-mdc-button-touch-target"></span>
      </button>
      <button
        type="button"
        class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed ds-ripple-host ds-icon-button"
        aria-label={themeLabel}
        onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
        {...rippleHandlers}
      >
        <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
        <Icon name={mode === 'dark' ? 'dark_mode' : 'light_mode'} />
        <span class="mat-focus-indicator"></span>
        <span class="mat-mdc-button-touch-target"></span>
      </button>
    </div>
  );
}

export function DsFabDemo() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(null);
  const rootRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items = [
    { id: 'one', icon: 'home', label: '操作一' },
    { id: 'two', icon: 'article', label: '操作二' },
  ];

  const selectAction = (id) => {
    setActive(id);
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <div class={'ds-fab-demo' + (open ? ' nav-fab--open' : '')} ref={rootRef}>
      <ul id="ds-fab-menu" class="nav-fab__menu" inert={open ? undefined : ''}>
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              class={
                'nav-fab__item ds-ripple-host' + (active === item.id ? ' nav-fab__item--active' : '')
              }
              style={{ '--i': String(items.length - 1 - index) }}
              aria-pressed={active === item.id}
              onClick={() => selectAction(item.id)}
              {...rippleHandlers}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        ref={toggleRef}
        type="button"
        class="mdc-fab mat-mdc-fab-base mat-mdc-fab mat-mdc-button-base mat-accent _mat-animation-noopable nav-fab__toggle ds-ripple-host"
        aria-controls="ds-fab-menu"
        aria-expanded={open}
        aria-label={open ? s.nav.close : s.nav.open}
        onClick={() => setOpen((value) => !value)}
        {...rippleHandlers}
      >
        <span class="mat-mdc-button-persistent-ripple mdc-fab__ripple"></span>
        <Icon name={open ? 'close' : 'menu'} />
        <span class="mdc-button__label"></span>
        <span class="mat-focus-indicator"></span>
        <span class="mat-mdc-button-touch-target"></span>
      </button>
    </div>
  );
}

export function DsInputDemo() {
  const [value, setValue] = useState('');
  const inputRef = useRef(null);

  const clear = () => {
    setValue('');
    inputRef.current?.focus();
  };

  return (
    <div class="ds-demo-field">
      <div class="ds-input-demo">
        <input
          ref={inputRef}
          type="text"
          class="subscribe__input"
          aria-label="输入框"
          value={value}
          onInput={(event) => setValue(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            clear();
          }}
        />
        {value ? (
          <button
            type="button"
            class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed ds-input-demo__clear ds-ripple-host"
            aria-label={s.search.clear}
            onClick={clear}
            {...rippleHandlers}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
            <Icon name="close" />
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

const SEARCH_ITEMS = ['占位条目一', '占位条目二', '占位条目三', '示例条目一', '示例条目二'];

export function DsSearchFieldDemo() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const trimmed = query.trim();
  const results = trimmed ? SEARCH_ITEMS.filter((item) => item.includes(trimmed)) : [];
  const showResults = open && trimmed.length > 0 && results.length > 0;

  const clear = () => {
    setQuery('');
    setOpen(false);
    setActive(0);
    inputRef.current?.focus();
  };

  const select = (value) => {
    setQuery(value);
    setOpen(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      clear();
      return;
    }
    if (!showResults) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((value) => (value + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((value) => (value - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const value = results[active] ?? results[0];
      if (value) select(value);
    }
  };

  return (
    <div class="ds-demo-field">
      <div class="ds-search-demo">
        <div class="search__box">
          <Icon name="search" class="search__icon" />
          <input
            ref={inputRef}
            type="search"
            class="search__input"
            role="combobox"
            aria-label={s.search.label}
            aria-autocomplete="list"
            aria-expanded={showResults ? 'true' : 'false'}
            aria-controls="ds-search-results"
            enterkeyhint="search"
            autocomplete="off"
            value={query}
            onInput={(event) => {
              setQuery(event.currentTarget.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
          />
          {query ? (
            <button
              type="button"
              class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed search__clear ds-ripple-host"
              aria-label={s.search.clear}
              onClick={clear}
              {...rippleHandlers}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
              <Icon name="close" />
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
          ) : null}
        </div>
        {showResults ? (
          <ul class="ds-search-results" id="ds-search-results" role="listbox">
            {results.map((item, index) => (
              <li key={item} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  class={'ds-search-result ds-ripple-host' + (index === active ? ' ds-search-result--active' : '')}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => select(item)}
                  {...rippleHandlers}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export function DsTagDemo() {
  const [active, setActive] = useState('first');

  return (
    <div class="ds-demo-row">
      {['first', 'second'].map((id) => {
        const selected = active === id;
        return (
          <button
            key={id}
            type="button"
            class={'tag-chip ds-ripple-host' + (selected ? ' tag-chip--active' : '')}
            aria-pressed={selected}
            onClick={() => setActive((value) => (value === id ? null : id))}
            {...rippleHandlers}
          >
            <Icon name="sell" /> 标签 <span class="tag-chip__count">3</span>
          </button>
        );
      })}
      <button type="button" class="tag-chip" aria-pressed={false} onClick={() => {}}>
        <Icon name="sell" /> 标签 <span class="tag-chip__count">3</span>
      </button>
    </div>
  );
}

const TABS_DEMO = [
  { id: 'one', label: '选项一' },
  { id: 'two', label: '选项二' },
  { id: 'three', label: '选项三' },
];

export function DsTabsDemo() {
  const [value, setValue] = useState('one');
  const current = TABS_DEMO.find((tab) => tab.id === value);

  return (
    <div class="ds-tabs-demo">
      <DsTabs
        idPrefix="ds-tabs-demo"
        label="选项卡"
        tabs={TABS_DEMO}
        value={value}
        onChange={setValue}
        panelClassName="ds-tab-panel"
      >
        {current ? `内容${current.label.slice(-1)}` : ''}
      </DsTabs>
    </div>
  );
}

function useCardToggle() {
  const [active, setActive] = useState(false);
  const toggle = () => setActive((value) => !value);
  const onKeyDown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    spawnRipple(event);
    toggle();
  };
  return { active, toggle, onKeyDown };
}

export function DsCardDemo() {
  const { active, toggle, onKeyDown } = useCardToggle();
  return (
    <div class="ds-demo-field">
      <div
        class={'post-card ds-card-demo ds-ripple-host' + (active ? ' ds-card-demo--active' : '')}
        role="button"
        tabindex="0"
        aria-pressed={active}
        onClick={toggle}
        onPointerDown={spawnRipple}
        onKeyDown={onKeyDown}
      >
        <h3 class="post-card__title">卡片标题</h3>
        <p class="post-card__summary">卡片摘要文字</p>
        <span class="post-card__date">2026-01-01</span>
      </div>
    </div>
  );
}

export function DsFriendCardDemo() {
  const { active, toggle, onKeyDown } = useCardToggle();
  return (
    <div class="ds-demo-field">
      <div
        class={'friend-card ds-card-demo ds-ripple-host' + (active ? ' ds-card-demo--active' : '')}
        role="button"
        tabindex="0"
        aria-pressed={active}
        onClick={toggle}
        onPointerDown={spawnRipple}
        onKeyDown={onKeyDown}
      >
        <div class="friend-card__avatar">
          <img src="/icon.png" alt="" loading="lazy" />
        </div>
        <div class="friend-card__info">
          <div class="friend-card__title">友链标题</div>
          <div class="friend-card__desc">友链描述</div>
        </div>
        <Icon name="chevron_right" class="friend-card__arrow" />
      </div>
    </div>
  );
}

export function DsListItemDemo() {
  const { active, toggle, onKeyDown } = useCardToggle();
  return (
    <div class="ds-demo-field">
      <div
        class={'post-item ds-card-demo ds-ripple-host' + (active ? ' ds-card-demo--active' : '')}
        role="button"
        tabindex="0"
        aria-pressed={active}
        onClick={toggle}
        onPointerDown={spawnRipple}
        onKeyDown={onKeyDown}
      >
        <div class="post-item__content">
          <span class="post-item__title">列表标题</span>
          <span class="post-item__date">2026-01-01</span>
        </div>
        <p class="post-item__summary">列表摘要</p>
      </div>
    </div>
  );
}

export function DsCodeBlockDemo() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(0);
  const code = 'const design = true;';

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
    },
    [],
  );

  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = code;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        area.remove();
      } catch {
        ok = false;
      }
    }
    if (!ok) return;
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div class="ds-demo-md">
      <div class="md-body">
        <div class="md-code" data-lang="js">
          <div class="md-code__header">
            <span class="md-code__lang">js</span>
            <button
              type="button"
              class={'md-code__copy ds-ripple-host' + (copied ? ' is-copied' : '')}
              aria-label={copied ? '已复制' : '复制代码'}
              onClick={copy}
              {...rippleHandlers}
            >
              <span class="md-code__copy-icon" aria-hidden="true"></span>
              <span class="md-code__copy-text" aria-hidden="true">
                <span class="md-code__copy-text-inner">
                  <span>Copy</span>
                  <span>Copied</span>
                </span>
              </span>
            </button>
          </div>
          <pre>
            <code>{code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

export function DsCollapseDemo({ idPrefix = 'ds-collapse-demo' } = {}) {
  const [open, setOpen] = useState(true);
  const panelId = `${idPrefix}-panel`;

  return (
    <div class="ds-collapse-demo">
      <button
        type="button"
        class="ds-collapse-demo__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="chevron_right" class="ds-collapse-demo__icon" />
        分组标题
      </button>
      <div
        class="ds-collapse ds-collapse-demo__panel"
        id={panelId}
        data-open={open ? 'true' : 'false'}
        aria-hidden={!open}
        inert={open ? undefined : ''}
      >
        <div class="ds-collapse__inner">
          <ul class="ds-collapse-demo__list">
            <li class="ds-collapse-demo__item">条目一</li>
            <li class="ds-collapse-demo__item">条目二</li>
            <li class="ds-collapse-demo__item">条目三</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export function DsLinkDemo() {
  return (
    <p class="ds-demo-md">
      这是一段包含<a class="ds-link" href="#ds-link-demo" onClick={(e) => e.preventDefault()}>内联链接</a>的示例文字，
      以及<a class="ds-link ds-link--plain" href="#ds-link-demo" onClick={(e) => e.preventDefault()}>继承文字颜色</a>的变体。
    </p>
  );
}

export function DsExpansionPanelDemo() {
  const [expanded, setExpanded] = useState(true);

  const toggle = () => setExpanded((value) => !value);

  return (
    <div class="ds-demo-field">
      <mat-expansion-panel class={'mat-expansion-panel' + (expanded ? ' mat-expanded' : '')}>
        <mat-expansion-panel-header
          role="button"
          class={'mat-expansion-panel-header mat-focus-indicator' + (expanded ? ' mat-expanded' : '')}
          id="ds-expansion-header"
          tabindex="0"
          aria-controls="ds-expansion-body"
          aria-expanded={expanded ? 'true' : 'false'}
          onClick={toggle}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            toggle();
          }}
        >
          <span class="mat-content">
            <mat-panel-title class="mat-expansion-panel-header-title">折叠面板</mat-panel-title>
          </span>
          <span class="mat-expansion-indicator">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960" aria-hidden="true" focusable="false">
              <path d="M480-345 240-585l56-56 184 184 184-184 56 56-240 240Z"></path>
            </svg>
          </span>
        </mat-expansion-panel-header>
        <div class="mat-expansion-panel-content-wrapper" inert={expanded ? undefined : ''}>
          <div
            role="region"
            class="mat-expansion-panel-content"
            id="ds-expansion-body"
            aria-labelledby="ds-expansion-header"
          >
            <div class="mat-expansion-panel-body">
              <p>面板内容</p>
            </div>
          </div>
        </div>
      </mat-expansion-panel>
    </div>
  );
}
