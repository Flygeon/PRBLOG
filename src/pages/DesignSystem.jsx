import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../components/Icon.jsx';
import {
  DsButtonDemo,
  DsCardDemo,
  DsCodeBlockDemo,
  DsCollapseDemo,
  DsExpansionPanelDemo,
  DsFabDemo,
  DsFriendCardDemo,
  DsIconButtonDemo,
  DsInputDemo,
  DsListItemDemo,
  DsLinkDemo,
  DsSearchFieldDemo,
  DsTabs,
  DsTabsDemo,
  DsTagDemo,
} from '../design-system/demos.jsx';
import { CONTROLS } from '../design-system/registry.js';
import {
  BREAKPOINTS,
  COLOR_GROUPS,
  COLOR_VARS,
  DURATIONS,
  EASINGS,
  ELEVATIONS,
  FONTS,
  MOTION_PATTERNS,
  RADII,
  SPACING,
  TYPE_ROLES,
  TYPE_VARS,
  WEIGHTS,
  tokenVar,
} from '../design-system/tokens.js';
import { navigate } from '../lib/router.js';

const RESOLVED_VARS = [
  ...COLOR_VARS,
  ...TYPE_VARS,
  ...RADII.map((item) => item.cssVar),
  ...ELEVATIONS.map((item) => item.cssVar),
];

function useResolvedVars(names) {
  const [values, setValues] = useState({});

  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(document.documentElement);
      const next = {};
      for (const name of names) next[name] = style.getPropertyValue(name).trim();
      setValues(next);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-seed'],
    });
    return () => observer.disconnect();
  }, []);

  return values;
}

const TABS = [
  { id: 'foundations', label: '基础' },
  { id: 'controls', label: '控件' },
];

function renderControl(id) {
  switch (id) {
    case 'button':
      return <DsButtonDemo />;
    case 'icon-button':
      return <DsIconButtonDemo />;
    case 'fab':
      return <DsFabDemo />;
    case 'input':
      return <DsInputDemo />;
    case 'search-field':
      return <DsSearchFieldDemo />;
    case 'tag':
      return <DsTagDemo />;
    case 'link':
      return <DsLinkDemo />;
    case 'icon':
      return <Icon name="home" class="ds-icon-demo" />;
    case 'tabs':
      return <DsTabsDemo />;
    case 'card':
      return <DsCardDemo />;
    case 'friend-card':
      return <DsFriendCardDemo />;
    case 'list-item':
      return <DsListItemDemo />;
    case 'alert':
      return (
        <div class="ds-demo-md">
          <div class="md-body">
            <div class="markdown-alert markdown-alert-note" role="note">
              <p class="markdown-alert-title">提示</p>
              <p>提示内容</p>
            </div>
          </div>
        </div>
      );
    case 'code-block':
      return <DsCodeBlockDemo />;
    case 'collapse-motion':
      return <DsCollapseDemo />;
    case 'expansion-panel':
      return <DsExpansionPanelDemo />;
    default:
      return null;
  }
}

export function DesignSystem() {
  const [tab, setTab] = useState(() =>
    new URLSearchParams(location.search).get('tab') === 'controls' ? 'controls' : 'foundations',
  );
  const resolved = useResolvedVars(RESOLVED_VARS);

  const changeTab = (next) => {
    setTab(next);
    navigate(`/ds?tab=${next}`, { replace: true });
  };

  const specOf = (role) => {
    const size = resolved[`--mat-sys-${role}-size`] || '—';
    const line = resolved[`--mat-sys-${role}-line-height`] || '—';
    const weight = resolved[`--mat-sys-${role}-weight`] || '—';
    const tracking = resolved[`--mat-sys-${role}-tracking`] || '—';
    return `${size} / ${line} · ${weight} · ${tracking}`;
  };

  return (
    <app-ds>
      <div class="ds-page">
        <DsTabs idPrefix="ds-page" label="设计系统" tabs={TABS} value={tab} onChange={changeTab}>
          {tab === 'foundations' ? (
            <>
              <section class="ds-section">
                <h2 class="ds-section__title">字体</h2>
                <div class="ds-section__body">
                  <div class="ds-font-list">
                    {FONTS.map((font) => (
                      <div class="ds-font" key={font.id}>
                        <div class="ds-font__sample" data-font={font.id}>
                          {font.sample}
                        </div>
                        <div class="ds-font__name">{font.name}</div>
                        <code class="ds-token">{font.cssVar}</code>
                        <p class="ds-font__stack">{font.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">字号</h2>
                <div class="ds-section__body">
                  <div class="ds-type-list">
                    {TYPE_ROLES.map((role) => (
                      <div class="ds-type" key={role}>
                        <div class="ds-type__meta">
                          <code class="ds-token">{`--mat-sys-${role}`}</code>
                          <span class="ds-type__spec">{specOf(role)}</span>
                        </div>
                        <div class="ds-type__sample" data-type={role}>
                          设计系统 Aa 123
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">间距</h2>
                <div class="ds-section__body">
                  <div class="ds-space-list">
                    {SPACING.map((space) => (
                      <div class="ds-space" key={space.cssVar}>
                        <code class="ds-token">{space.cssVar}</code>
                        <span class="ds-space__bar" style={{ inlineSize: tokenVar(space.cssVar) }}></span>
                        <span class="ds-space__label">{space.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">字重</h2>
                <div class="ds-section__body">
                  <div class="ds-weight-list">
                    {WEIGHTS.map((weight) => (
                      <div class="ds-weight" key={weight.cssVar}>
                        <span class="ds-weight__sample" style={{ fontWeight: tokenVar(weight.cssVar) }}>
                          设计系统 Aa
                        </span>
                        <span class="ds-weight__name">{`${weight.cssVar} · ${weight.value}`}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">颜色令牌</h2>
                <div class="ds-section__body">
                  <div class="ds-color-groups">
                    {COLOR_GROUPS.map((group) => (
                      <section class="ds-color-group" key={group.title}>
                        <h3 class="ds-color-group__title">{group.title}</h3>
                        <div class="ds-color-list">
                          {group.tokens.map((token) => {
                            const cssVar = `--mat-sys-${token}`;
                            return (
                              <div class="ds-color" key={token}>
                                <span class="ds-color__swatch" style={{ backgroundColor: tokenVar(cssVar) }}></span>
                                <code class="ds-color__name">{cssVar}</code>
                                <span class="ds-color__value">{resolved[cssVar] || '—'}</span>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">圆角</h2>
                <div class="ds-section__body">
                  <div class="ds-radius-list">
                    {RADII.map((radius) => (
                      <div class="ds-radius" key={radius.cssVar}>
                        <span class="ds-radius__box" style={{ borderRadius: tokenVar(radius.cssVar) }}></span>
                        <code class="ds-radius__name">{radius.cssVar}</code>
                        <span class="ds-radius__value">{resolved[radius.cssVar] || '—'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">阴影</h2>
                <div class="ds-section__body">
                  <div class="ds-elevation-list">
                    {ELEVATIONS.map((elevation) => (
                      <div class="ds-elevation" key={elevation.cssVar}>
                        <span class="ds-elevation__box" style={{ boxShadow: tokenVar(elevation.cssVar) }}></span>
                        <code class="ds-elevation__name">{elevation.cssVar}</code>
                        <span class="ds-elevation__value">{resolved[elevation.cssVar] || '—'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">动效</h2>
                <div class="ds-section__body">
                  <div class="ds-token-list">
                    {[...DURATIONS, ...EASINGS].map((item) => (
                      <div class="ds-token-row" key={item.cssVar}>
                        <code class="ds-token-row__name">{item.cssVar}</code>
                        <span class="ds-token-row__value">{item.value}</span>
                      </div>
                    ))}
                  </div>
                  <div class="ds-motion__list">
                    {MOTION_PATTERNS.map((motion) => (
                      <article class="ds-motion" key={motion.id}>
                        <div class="ds-motion__preview">
                          <DsCollapseDemo idPrefix={`ds-motion-${motion.id}`} />
                        </div>
                        <div class="ds-motion__body">
                          <h3 class="ds-motion__title">{motion.name}</h3>
                          <div class="ds-motion__tokens">
                            <code class="ds-token">{motion.duration}</code>
                            <code class="ds-token">{motion.easing}</code>
                          </div>
                          <p class="ds-motion__desc">{motion.description}</p>
                          <p class="ds-motion__note">{motion.accessibility}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>

              <section class="ds-section">
                <h2 class="ds-section__title">断点</h2>
                <div class="ds-section__body">
                  <div class="ds-token-list">
                    {BREAKPOINTS.map((item) => (
                      <div class="ds-token-row" key={item.cssVar}>
                        <code class="ds-token-row__name">{item.cssVar}</code>
                        <span class="ds-token-row__value">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <div class="ds-grid">
              {CONTROLS.map((control) => (
                <div class="ds-item" key={control.id}>
                  <div class="ds-item__stage">{renderControl(control.id)}</div>
                  <div class="ds-item__name">{control.name}</div>
                </div>
              ))}
            </div>
          )}
        </DsTabs>
      </div>
    </app-ds>
  );
}
