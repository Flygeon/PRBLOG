# AGENTS.md

Preact 10 + Vite 7 的静态个人博客（cubk.cn 界面风格复刻 + 旧站 Flygeon 内容迁移）。纯中文、无后端、构建产物为静态文件。

## 协作边界与验证规则（强制）

1. **严格按用户的明确要求修改，不擅自改 UI，不乱动其它东西。** 用户只要求局部调整时，就在原有实现和视觉基础上做最小修改；未明确要求前，不重做设计、不顺手重构、不扩大改动范围，也不擅自操作用户其它文件或进程。
2. **默认只跑静态校验，通过即可交付。** 用户没有明确要求时，不主动启动浏览器，也不跑冒烟、构建或其它额外测试，避免额外测试导致 OOM；只有无人值守的长线任务才自行完成必要测试。用户明确要求测试时除外。

## Git 提交规则（强制）

- **不要自行 commit。** 只有用户明确要求“提交这次改动”时才允许执行 `git commit`；任务做完、测试通过、改动看起来完整，都不构成自行提交的理由。
- **提交信息与纳入提交的内容（文件 / 改动范围）一律由用户指定。** 不要替用户拟定 commit message，不要擅自 `git add -A` 或把未指定的改动塞进提交。
- 没有收到明确的提交指令时，停在未提交状态，向用户报告改了什么即可。可以只读查看 `git status` / `git diff`，但不要为了“收尾”自行暂存或提交。

## 部署与发布（重要）

- **主站由 Cloudflare 绑定本仓库自动发布**：向 `origin/master` 推送后，Cloudflare 会自动拉取、构建并上线静态站，不需要手工上传 `dist/`。`dist/` 被 `.gitignore` 忽略，不能靠本地构建或提交 `dist/` 上线；改完并确认构建通过后，需推送对应提交，最终以线上实际引用的新 bundle 为准。只修改本地文件或只改 API 不会更新主站。
- **API 是独立仓库与独立部署**：`server/` 是嵌套 Git 仓库（`PRBLOG-API`），运行在 EdgeOne Makers 国际站 `overseas` 区域；推送到 API 仓库不会自动更新 EdgeOne，仍需用 `edgeone makers deploy --area overseas` 发布。主站只读取 `src/lib/config.js` 的 `COMMENTS.apiOrigin`（生产默认 `https://api.flygeon.top`）；登录由 API 的 `/api/oauth/login` 跳到 GitHub，GitHub OAuth App 登记的回调与 API 实际路由必须同为 `https://api.flygeon.top/oauth/callback`，改回调路径时要同步改 GitHub App、EdgeOne 函数入口并先部署 API，再推送主站由 Cloudflare 重建。

## 命令

```bash
npm install
npm run dev        # Vite 开发服务器 http://127.0.0.1:5173
npm run check:ds   # 设计系统静态校验，违规直接报错退出
npm test           # Node 内置测试：frontmatter 解析
npm run test:smoke # 重新构建并用系统 Edge 冒烟检查路由（外部请求会被拦截）
npm run build      # 生产构建，输出 dist/（prebuild 会自动跑 check:ds）
npm run preview    # 预览构建结果 http://127.0.0.1:4173
```

- 只使用 npm（`package-lock.json` 存在）。没有 lint/type-check 脚本；`npm test` 运行 Node 内置单元测试，`npm run test:smoke` 构建后用系统 Edge 检查路由。Edge 不在默认路径时设置 `EDGE_PATH`。
- **日常改动只跑 `npm run check:ds`**，不要主动执行 `npm run build` 或 `npm run test:smoke`（两者会重新构建、耗内存且易触发 OOM）；只有用户手动要求，或准备上线生产环境时才运行构建与冒烟测试。
- 这台机器 Node 内存偏紧：构建前可设 `NODE_OPTIONS=--max-old-space-size=2048`；无头浏览器验证用 `playwright-core` + 系统 Edge（`--no-sandbox --disable-dev-shm-usage --disable-gpu`），单个 context 即可，避免多开上下文触发 OOM。

## 目录

```
index.html                # 入口；含主题初始化脚本、Material Symbols 字体、meta
src/
  main.jsx                # render(<App />)
  App.jsx                 # 路由分发、页面元信息（title/description）、图片查看器状态
  content.js              # 唯一内容配置：site / pages / links / projects
  posts/*.md              # 文章（每篇一个 .md，frontmatter + Markdown 正文）
  i18n/zh.json            # 界面文案（单一中文，脚本内嵌 __FN__ 函数字符串）
  design-system/          # 设计系统单一事实来源：tokens.js（令牌）/ registry.js（控件、类名、组件、例外）/ demos.jsx（可交互控件演示）
  lib/                    # api / config / frontmatter / i18n / markdown / posts / post / router / search / theme / useData / viewTransition
  components/             # Shell / Markdown / Toc / ImageViewer / RepoCard / Annotations / Comments / SubscribeForm / FallbackBanner / Icon
  pages/                  # Home / Articles / Article / Archive / Tags / Projects / Friends / About / Search / Subscribe / DesignSystem(/ds)
  styles/design-system.css # 设计系统页面样式 + --ds-* 令牌定义（自有样式，静态校验范围）
public/
  styles-D2IHU2SS.css     # 原站主样式表（M3 令牌 + 字体 @font-face）
  styles-components.css   # 组件样式（已去除 Angular 作用域属性；文件末尾追加了本项目新样式）
  media/                  # 自托管字体（HarmonyOS Sans SC / JetBrains Mono / Literata）
  favicon.ico / favicon-32.png / favicon-32-dark.png / icon.png / apple-touch-icon.png / og-image.png  # 来自旧站的真实图标
scripts/
  check-design-system.mjs # 设计系统静态校验脚本（npm run check:ds / prebuild）
  smoke-routes.mjs        # 生产构建的路由冒烟检查（npm run test:smoke）
tests/
  frontmatter.test.js     # frontmatter 解析单元测试（npm test）
```

## 内容模型（改内容只动这两个地方）

- `src/content.js`：`site`（站名/作者/简介/社交）、`pages`（`home` / `about` 的 Markdown 正文，字符串）、`links`（友链卡片数组：`title/imgurl/desc/siteurl`）、`projects`（作品数组）。
- `src/posts/*.md`：frontmatter 字段 `title`（必填）、`date`（`YYYY-MM-DD`，必填）、`tags`（简单 YAML 列表）、`summary`、`short`、`excerpt`、`cover`。解析器在 `src/lib/frontmatter.js`，去 BOM，支持 `[a, b]` 内联列表与 `- ` 列表；仅覆盖博客元数据所需的简单格式，不支持嵌套 YAML。不要引入 gray-matter。
- 文章按 `date` 降序；首页取前 5 篇；标签页的标签由文章 `tags` 自动汇总；`/friends` 是旧站路由别名，解析为 `links`。
- 文章正文字段名不要改回旧站的 `published` / `description` / `image`（迁移时已映射）。

## 数据层（`src/lib/api.js`）

- 全部内容本地内联，函数均返回 Promise/Promise.resolve，保持旧调用形态；`peek*` 为同步版本。
- 路由切换前 `resolveRouteData()` 解析数据，`App.jsx` 用 `runViewTransition` 切换页面，`useData` 同步 peek 缓存，避免空壳导致滚动条闪烁（曾修复过的 bug，勿回退成先渲染空壳再异步填充）。
- 站内跳转统一走 `router.js` 的 `installLinkInterceptor`（拦截同源 `<a>`，`pushState` 后用自定义 `routechange` 事件通知），锚点 `#` 不拦截。
- `API_ORIGIN = ''`，评论/批注/阅读数/订阅等远端功能已关闭（`COMMENTS.enabled=false`、`VIEWS.enabled=false`）；`Annotations`/`Comments`/`SubscribeForm` 仍保留但不再请求原站后端。

## Markdown 渲染（`src/lib/markdown.js`）

- marked 16 + marked-alert + marked-katex-extension + marked-footnote + DOMPurify。
- 自定义扩展：
  - `contentTabsExtension`：`=== "标签"` 代码标签页（btoa 编码配置）。
  - `fencedBlockExtension`：`:::repo owner/name`（→ `[data-md-widget="repo"]`，由 `Markdown.jsx` 挂载 `RepoCard`）、`:::download`、`:::cubepress-copyright`。
  - `spoilerExtension`：`:spoiler[文字]` → `<spoiler>文字</spoiler>`；CSS 在 `styles-components.css` 末尾（默认文字色=背景色遮挡，hover/focus-visible 显示）。
  - 标题 `heading` 生成 id（slugify）；图片输出 `data-full` / `data-full-size` 供灯箱；代码块输出 `data-lang` / `data-code`；`diagrams` 预计算 HTML 在 sanitize 之后注入。
- DOMPurify 白名单 `ADD_TAGS: ['details','summary','spoiler']`，`ADD_ATTR` 含 `data-lang/data-code/data-copy/data-md-widget/data-config/data-diagram/data-full/...`；新增自定义标签/属性必须同步加白名单，否则会被清掉。
- 旧站语法已转换：`:::tip` → `> [!TIP]`、`::github{repo="x/y"}` → `:::repo x/y`、`:spoiler[]` 保留原语法。继续支持这些写法即可。

## 样式与动画（历史教训，不要推翻）

- **CSS 是原站导出的**。已做的作用域清理：删除 `[_ngcontent-ng-c\d+]` 属性选择器、`[_nghost-ng-c\d+]` 换成标签选择器（`app-shell` 等）、`%COMP%`/动画名中的 Angular 作用域前缀。改样式时不要重新引入 `_ngcontent`/`_nghost` 选择器，否则选择器永远不匹配。
- **页面切换用 View Transitions API**（`src/lib/viewTransition.js`）：文章详情权重 2、其它 1；`forward/backward/fade-through` 写入 `html[data-page-transition]`，CSS 里已有 `::view-transition-old/new(root)` 关键帧（`page-fade-out`、`page-fade-in-scale`、`page-to-left/from-right` 等）。`topbar` 与 `nav-fab` 有独立 `view-transition-name`。浏览器 popstate 带 `hasUAVisualTransition` 时跳过自定义过渡。
- 页面元件保留原站 DOM 类名（`shell`/`topbar`/`md-body`/`post`/`toc` 等），不要改名——样式表依赖它们。
- 第三方 CSS 变量用 `--mat-sys-*`（M3 令牌），不要写死颜色；暗色由 `html[data-theme="dark"]` 控制。
- `ImageViewer`：原生 `<dialog>`，自带手势（滚轮/双击/捏合/拖拽/滑动切图/下拉关闭），`data-full` 懒加载原图。
- `Toc`：SVG 轨道 + 弹簧物理（`Spring` 类，k/c/m 参数与原站一致），plane 必须放在 `<ul class="toc__list">` 内（定位基准在 ul），轨道 `path.toc__track` 不能加 `stroke-dasharray` 属性（CSS `2 5` 虚线会被覆盖成实线）；节点坐标在 `cx/cy`，不要改。
- `Shell.jsx` 只有顶栏（RSS、搜索、主题切换）与右下角 FAB；**语言切换与 `/en` 路由已彻底移除**，不要加回。
- **图标字体子集只有少量 ligature 字形**：新增 `<Icon name="...">` 前必须实测该名字在 `public/media/material-symbols-outlined.woff2` 中是否渲染为 `1em`（`canvas.measureText(name).width` 应约等于字号）；缺失字形会退化成按字面文本宽度渲染并被裁成乱字母（例如 `arrow_forward` 按 312px 渲染、`north` 按 120px 渲染，而 `arrow_upward`/`keyboard_arrow_up` 同样缺失）。不要凭 Material Symbols 官方图标名推断可用，优先复用已验证的图标（如 `chevron_right`、`close`、`menu`、`check_circle`）或用 CSS 旋转已有图标；当前可用清单以 `chevron_right`、`chevron_left`、`close`、`menu`、`search`、`rss_feed`、`light_mode`、`dark_mode`、`check_circle` 等为准。冒烟脚本 `scripts/smoke-routes.mjs` 会检查可见图标宽度是否为 1em。

## 设计系统（`/ds` 与静态校验）

- **展示页 `/ds`**：`src/pages/DesignSystem.jsx`，路由在 `router.js` 与 `App.jsx`，不加入顶栏导航；当前页签同步到 `?tab=controls`，从其它页面返回时保留页签。两个可切换选项卡：
  - **基础**：字体、字号（M3 15 级）、间距、字重、颜色令牌（51 个 M3 颜色角色，色值随明暗主题实时读取）、圆角、阴影、动效、断点。
  - **控件**：展示 `registry.js` 中 `CONTROLS` 的全部控件。**这一栏只能出现控件本身和对应控件名，不要加标题、分组、说明等任何描述性文字**。新增控件必须同时添加 `CONTROLS` 条目与 `DesignSystem.jsx` 里的 `case '<id>':` 演示（校验脚本会检查演示是否齐全）。
  - **控件演示必须自包含**：实现放在 `src/design-system/demos.jsx`，只能用占位内容，**不要读取真实文章/友链数据，也不要在点击后跳转到真实页面**；交互（点击、输入、清空、选中、切换、复制、展开、键盘操作等）全部在控件内部完成，并同步 `aria-pressed` / `aria-expanded` 等状态。
- **令牌唯一事实来源**：`src/design-system/tokens.js`。
  - 颜色（51 个角色）、字号（`display/headline/title/body/label` × `large/medium/small`）、圆角、阴影沿用原站的 `--mat-sys-*` 令牌（定义在 `public/styles-D2IHU2SS.css` 的 `html[data-seed=azure][data-theme=light]` 块），不要写死颜色/字号/圆角/阴影。卡片阴影使用自有令牌 `--ds-shadow-card`（`0 12px 24px -4px rgba(0, 0, 0, 0.14)`，X0 / Y12 / 模糊 24 / 扩散 -4 / 黑 14%）。
  - 自有令牌在 `src/styles/design-system.css` 的 `:root` 定义，必须与 `tokens.js` 的值完全一致：`--ds-font-sans|mono|serif|icon`、`--ds-space-1|2|3|4|5|6|8|10|12|16`（4px 基准）、`--ds-weight-regular|medium|semibold|bold`、`--ds-duration-fast|normal|slow`、`--ds-ease-standard|emphasized`、`--ds-breakpoint-sm|md`（599px / 960px）。
  - 字号/行高/字重/字距用法：`font-size: var(--mat-sys-<role>-size)`、`line-height: var(--mat-sys-<role>-line-height)`、`letter-spacing: var(--mat-sys-<role>-tracking)`、`font-weight: var(--ds-weight-*)`，或用 `font: var(--mat-sys-<role>)`。行内样式里动态令牌值统一通过 `tokenVar()`（从 `tokens.js` 导入）传入，例如 `style={{ backgroundColor: tokenVar(cssVar) }}`。
- **组件与类名登记**：`src/design-system/registry.js`。
  - `CONTROLS`：`/ds` 控件清单 + 控件允许的类名（含原站 Material 类名）。
  - `PATTERNS`：页面级结构的 BEM 前缀（自动允许 `prefix`、`prefix__*`、`prefix--*`）、精确类名或正则；JSX 与自有 CSS 里的类名都必须在这里登记。原站组件类（`mat-*` / `mdc-*` / `cdk-*`）也必须出现在某个控件/模式的 `classes` 中。
  - `COMPONENTS`：JSX 中允许出现的组件标签与组件函数名；新增组件必须登记，否则校验报错。
  - `ICON_WHITELIST`：自托管图标字体子集 `public/media/material-symbols-outlined.woff2` 中已实测渲染为 1em 的 ligature 名称。`check:ds` 会检查所有 `<Icon name="...">` 与导航图标配置是否在此白名单内；新增图标前须先在浏览器实测字形宽度并登记。
  - `EXCEPTIONS`：确实属于数据或几何计算的例外必须写清 `reason`（当前含 `RepoCard` 的 GitHub 语言品牌色、`Toc` 由 SVG 几何计算的 `padding-left`、`layout.css` 的对齐偏移计算）。
- **样式落点**：新的自有样式一律写到 `src/styles/*.css`（由 `main.jsx` 引入），只使用设计令牌。`public/styles-D2IHU2SS.css`、`public/styles-components.css` 与原站 `index.html` 内联启动样式是冻结的原站导出层，**不参与数值校验，也不要往里追加新样式**。
- **静态校验**：`scripts/check-design-system.mjs`，通过 `npm run check:ds` 手动执行，`npm run build` 前由 `prebuild` 自动执行；任何违规按 `文件:行 [规则] 说明` 输出并以退出码 1 阻止构建。检查范围：令牌定义与 CSS 同步；CSS 与 JSX 内联样式的字号、字体、字重、行高、字距、颜色、间距、圆角、阴影、动效；未知 `--mat-sys-*` / `--ds-*` 引用；媒体查询断点；自有 CSS 类选择器、JSX 类名、组件标签/函数登记；图标白名单 `ICON_WHITELIST`；`CONTROLS` 演示完整性。改完界面后先跑 `npm run check:ds`；不要通过删检查或放宽规则来绕过，确实需要新值就登记令牌/控件/类名，确属例外则写进 `EXCEPTIONS` 并说明原因。

## 常见陷阱

- `src/lib/config.js` 顶部从 `content.js` 读 `site`；`SITE.brand` / `SITE.description` 现在是字符串（旧双语言版本是对象，已改）。
- `content.js` 的 `pages` 是字符串（不是 `{zh, en}`）；`links`/`projects` 是数组；`api.js` 的 `getPage/peekPage` 直接返回 `{ markdown, fallback: false }`。
- 文章 Markdown 通过 `import.meta.glob` 在构建时内联进主 bundle，文章越多 JS 越大（27 篇约 540KB / 184KB gzip），属正常。
- `public/` 中没有原站图片/生成数据（已删 74MB）；新图片放 `public/`，用 `/xxx` 引用。
- 验证页面用 `http://127.0.0.1:5173`（dev）或 `4173`（preview），不要用 `file://`。
- 页面 title 有两处设置：`App.jsx` 的 `pageMeta(route)`（非文章页，以及文章页的初始标题）+ `Article.jsx` 里负责文章加载后设置 `post.title` 标题（两处都保留，否则初始加载会闪站点名）。改标题逻辑时两处一起看。
