import { useEffect, useMemo, useRef, useState } from 'preact/hooks';

const RAIL_X = 5;
const INDENT = 14;
const LABEL_GAP = 14;
const SCROLL_OFFSET = 96;
const PIN_OFFSET = 24;
const TURN_DEADBAND = 2;
const TRAVEL_SPRING = { k: 140, c: 26, m: 0.6 };
const TURN_SPRING = { k: 260, c: 30, m: 1 };

let uidCounter = 0;

export function parseTocItems(markdown) {
  const re = /^(#{1,6})\s+(.+)$/gm;
  const items = [];
  let m;
  while ((m = re.exec(markdown || '')) !== null) {
    const level = m[1].length;
    if (level < 2 || level > 4) continue;
    const text = m[2].replace(/[*_`~\[\]]/g, '').trim();
    const id = text
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
      .replace(/\s+/g, '-');
    items.push({ id, text, level });
  }
  return items;
}

class Spring {
  constructor(p) {
    this.p = p;
    this.value = 0;
    this.target = 0;
    this.velocity = 0;
  }
  jump(n) {
    this.value = this.target = n;
    this.velocity = 0;
  }
  step(dt) {
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = (-this.p.k * (this.value - this.target) - this.p.c * this.velocity) / this.p.m;
      this.velocity += a * h;
      this.value += this.velocity * h;
    }
    if (this.settled) this.jump(this.target);
  }
  get settled() {
    return Math.abs(this.value - this.target) < 0.01 && Math.abs(this.velocity) < 0.01;
  }
}

function buildGeo(nodes, height) {
  const points = [{ x: nodes[0].x, y: 0 }, nodes[0]];
  const idx = [1];
  for (let a = 1; a < nodes.length; a++) {
    const s = nodes[a - 1];
    const m = nodes[a];
    if (s.x !== m.x) {
      const bend = (m.y - s.y) * 0.3;
      points.push({ x: s.x, y: s.y + bend }, { x: m.x, y: m.y - bend });
    }
    points.push(m);
    idx.push(points.length - 1);
  }
  const cum = [0];
  for (let a = 1; a < points.length; a++) {
    cum.push(cum[a - 1] + Math.hypot(points[a].x - points[a - 1].x, points[a].y - points[a - 1].y));
  }
  return {
    nodes,
    points,
    cum,
    nodeLengths: idx.map((i) => cum[i]),
    total: cum[cum.length - 1],
    d: points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' '),
    width: Math.max(...nodes.map((n) => n.x)) + RAIL_X + 4,
    height,
  };
}

function pointAt(geo, len) {
  const { points, cum } = geo;
  let o = 1;
  while (o < cum.length - 1 && cum[o] < len) o++;
  const a = cum[o] - cum[o - 1];
  const s = a > 0 ? Math.min(1, Math.max(0, (len - cum[o - 1]) / a)) : 0;
  return {
    x: points[o - 1].x + (points[o].x - points[o - 1].x) * s,
    y: points[o - 1].y + (points[o].y - points[o - 1].y) * s,
  };
}

function headerHeight() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) || 0;
}

export function Toc({ markdown, s }) {
  const items = useMemo(() => parseTocItems(markdown || ''), [markdown]);
  if (items.length <= 1) return <app-toc />;
  return (
    <app-toc>
      <TocNav items={items} s={s} />
    </app-toc>
  );
}

function TocNav({ items, s }) {
  const uidRef = useRef(null);
  if (!uidRef.current) uidRef.current = `toc-rail-${uidCounter++}`;
  const uid = uidRef.current;

  const listRef = useRef(null);
  const rowRefs = useRef([]);
  const progressRef = useRef(null);
  const holeRefs = useRef([]);
  const planeRef = useRef(null);
  const [geo, setGeo] = useState(null);
  const [reached, setReached] = useState(1);

  const machine = useRef(null);
  if (!machine.current) {
    const turn = new Spring(TURN_SPRING);
    turn.jump(180);
    machine.current = {
      travel: new Spring(TRAVEL_SPRING),
      turn,
      planeX: 0,
      planeY: 0,
      facing: 1,
      turnFrom: 0,
      placed: false,
      pinned: null,
      userScrolled: false,
      raf: 0,
      lastFrame: 0,
      contentRo: null,
      watchedContent: null,
      geo: null,
      reached: 1,
    };
  }

  const minLevel = Math.min(...items.map((i) => i.level));
  const depth = (item) => item.level - minLevel;

  const measure = () => {
    const list = listRef.current;
    const rows = rowRefs.current.filter(Boolean);
    const m = machine.current;
    if (!list || !rows.length || rows.length !== items.length) return;
    const nodes = items.map((item, i) => ({
      x: RAIL_X + depth(item) * INDENT,
      y: rows[i].offsetTop + rows[i].offsetHeight / 2,
    }));
    const prev = m.geo;
    if (prev && prev.height === list.offsetHeight && prev.nodes.every((n, i) => n.x === nodes[i]?.x && n.y === nodes[i]?.y)) return;
    const g = buildGeo(nodes, list.offsetHeight);
    m.geo = g;
    setGeo(g);
  };

  const pose = (n) => {
    const m = machine.current;
    const g = m.geo;
    if (!g || !g.total) return;
    const t = pointAt(g, n);
    const o = pointAt(g, Math.max(0, n - 1));
    const a = pointAt(g, Math.min(g.total, n + 1));
    m.planeX = t.x;
    m.planeY = t.y;
    for (const hole of holeRefs.current) {
      if (hole) {
        hole.setAttribute('cx', `${t.x}`);
        hole.setAttribute('cy', `${t.y}`);
      }
    }
    if (progressRef.current) progressRef.current.setAttribute('stroke-dashoffset', `${1 - n / g.total}`);
    const angle = (Math.atan2(a.y - o.y, a.x - o.x) * 180) / Math.PI + 90 + (m.facing < 0 ? 180 : 0);
    const target = m.turn.target;
    m.turn.target = angle + 360 * Math.round((target - angle) / 360);
    const count = g.nodeLengths.filter((len) => len <= n + 0.5).length;
    if (count !== m.reached) {
      m.reached = count;
      setReached(count);
    }
  };

  const renderPlane = () => {
    const m = machine.current;
    const plane = planeRef.current;
    if (!plane || !m.placed) return;
    plane.style.transform = `translate(${m.planeX}px, ${m.planeY}px) rotate(${m.turn.value}deg)`;
    plane.style.visibility = 'visible';
  };

  const tick = (now) => {
    const m = machine.current;
    const dt = Math.min(0.05, (now - m.lastFrame) / 1000);
    m.lastFrame = now;
    m.travel.step(dt);
    pose(m.travel.value);
    m.turn.step(dt);
    renderPlane();
    if (m.travel.settled && m.turn.settled) {
      m.raf = 0;
      return;
    }
    m.raf = requestAnimationFrame(tick);
  };

  const kick = () => {
    const m = machine.current;
    if (!m.raf) {
      m.lastFrame = performance.now();
      m.raf = requestAnimationFrame(tick);
    }
  };

  const aim = (n) => {
    const m = machine.current;
    const from = m.turnFrom;
    if ((n - from) * m.facing > 0) m.turnFrom = n;
    else if (Math.abs(n - from) > TURN_DEADBAND) {
      m.facing = m.facing > 0 ? -1 : 1;
      m.turnFrom = n;
    }
    m.travel.target = n;
    kick();
  };

  const watchContent = () => {
    const m = machine.current;
    const first = items[0];
    const container = first ? document.getElementById(first.id)?.parentElement : null;
    if (!container || container === m.watchedContent) return;
    m.contentRo?.disconnect();
    m.contentRo = new ResizeObserver(() => sync());
    m.contentRo.observe(container);
    m.watchedContent = container;
  };

  const sync = () => {
    const m = machine.current;
    const g = m.geo;
    const list = listRef.current;
    if (!g || !list || !list.offsetParent) return;
    const nodeLengths = g.nodeLengths;
    watchContent();
    if (m.pinned !== null) {
      aim(nodeLengths[m.pinned] ?? nodeLengths[0]);
      return;
    }
    const scrollY = window.scrollY;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight;
    const remaining = Math.max(0, docH - vh - scrollY);
    const top = Math.min(SCROLL_OFFSET, scrollY) + headerHeight();
    const line = top + Math.max(0, vh - top - remaining);
    const tops = items.map((it) => {
      const el = document.getElementById(it.id);
      return el ? el.getBoundingClientRect().top : Infinity;
    });
    let k = -1;
    for (let i = tops.length - 1; i >= 0; i--) {
      if (tops[i] <= line) {
        k = i;
        break;
      }
    }
    let dist;
    if (k === -1) dist = nodeLengths[0];
    else if (k === nodeLengths.length - 1) dist = nodeLengths[k];
    else {
      const span = tops[k + 1] - tops[k];
      const f = span > 0 ? (line - tops[k]) / span : 0;
      dist = nodeLengths[k] + Math.min(1, Math.max(0, f)) * (nodeLengths[k + 1] - nodeLengths[k]);
    }
    aim(dist);
    if (!m.placed) {
      m.placed = true;
      m.travel.jump(dist);
      pose(dist);
      m.turn.jump(m.turn.target);
      renderPlane();
    }
  };

  const syncRef = useRef(sync);
  syncRef.current = sync;

  useEffect(() => {
    const m = machine.current;
    m.placed = false;
    m.pinned = null;
    m.turn.jump(180);
    m.travel.jump(0);
    m.turnFrom = 0;
    m.facing = 1;
    measure();
  }, [items]);

  useEffect(() => {
    if (geo) {
      const m = machine.current;
      requestAnimationFrame(() => {
        syncRef.current();
        pose(m.travel.value);
        renderPlane();
      });
    }
  }, [geo]);

  useEffect(() => {
    const m = machine.current;
    const list = listRef.current;
    if (!list) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(list);
    const userScroll = () => {
      m.userScrolled = true;
    };
    const onScroll = () => {
      if (m.pinned !== null && m.userScrolled) m.pinned = null;
      syncRef.current();
    };
    const onResize = () => syncRef.current();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', userScroll, { passive: true });
    window.addEventListener('touchstart', userScroll, { passive: true });
    window.addEventListener('pointerdown', userScroll);
    window.addEventListener('keydown', userScroll);
    window.addEventListener('resize', onResize);
    measure();
    requestAnimationFrame(() => syncRef.current());
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', userScroll);
      window.removeEventListener('touchstart', userScroll);
      window.removeEventListener('pointerdown', userScroll);
      window.removeEventListener('keydown', userScroll);
      window.removeEventListener('resize', onResize);
      m.contentRo?.disconnect();
      if (m.raf) cancelAnimationFrame(m.raf);
      m.raf = 0;
    };
  }, []);

  const scrollTo = (e, idx) => {
    e.preventDefault();
    const m = machine.current;
    const el = document.getElementById(items[idx].id);
    if (!el) return;
    m.pinned = idx;
    m.userScrolled = false;
    syncRef.current();
    const top = el.getBoundingClientRect().top + window.scrollY - headerHeight() - PIN_OFFSET;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  const scrollToTop = (e) => {
    e.preventDefault();
    const m = machine.current;
    m.pinned = null;
    m.userScrolled = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const active = Math.max(0, reached - 1);
  const nodes = geo?.nodes ?? [];
  const total = items.length;

  return (
    <nav class="toc" aria-label={s.article.toc}>
      <p class="toc__title">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 4h12M2 8h8M2 12h10"></path>
        </svg>{' '}
        {s.article.toc}{' '}
      </p>
      <ul class="toc__list" ref={listRef}>
        {geo ? (
          <svg class="toc__rail" aria-hidden="true" width={geo.width} height={geo.height}>
            <defs>
              <linearGradient id={`${uid}-fade`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={nodes[0].y - 4}>
                <stop offset="0" stop-color="black" />
                <stop offset="1" stop-color="white" />
              </linearGradient>
              <mask
                id={uid}
                maskUnits="userSpaceOnUse"
                x="-8"
                y="-8"
                width={geo.width + 16}
                height={geo.height + 16}
              >
                <rect x="-8" y="-8" width={geo.width + 16} height={geo.height + 16} fill={`url(#${uid}-fade)`} />
                {nodes.map((n, i) => (
                  <circle key={i} cx={n.x} cy={n.y} r="4" fill="black" />
                ))}
                <circle
                  ref={(el) => {
                    holeRefs.current[0] = el;
                  }}
                  r="4"
                  fill="black"
                />
              </mask>
              <mask
                id={`${uid}-nodes`}
                maskUnits="userSpaceOnUse"
                x="-8"
                y="-8"
                width={geo.width + 16}
                height={geo.height + 16}
              >
                <rect x="-8" y="-8" width={geo.width + 16} height={geo.height + 16} fill="white" />
                <circle
                  ref={(el) => {
                    holeRefs.current[1] = el;
                  }}
                  r="4"
                  fill="black"
                />
              </mask>
            </defs>
            <g mask={`url(#${uid})`}>
              <path class="toc__track" d={geo.d} />
              <path
                ref={progressRef}
                class="toc__progress"
                d={geo.d}
                pathLength="1"
                stroke-dasharray="1 1"
              />
            </g>
            <g mask={`url(#${uid}-nodes)`}>
              {nodes.map((n, i) => (
                <circle
                  key={i}
                  class={'toc__node' + (i < reached ? ' toc__node--covered' : '')}
                  cx={n.x}
                  cy={n.y}
                  r={i < reached ? 3 : 3.25}
                />
              ))}
            </g>
          </svg>
        ) : null}
        {items.map((item, i) => (
          <li
            key={item.id + i}
            ref={(el) => {
              rowRefs.current[i] = el;
            }}
          >
            <a
              class={'toc__link' + (i === active ? ' toc__link--active' : '')}
              style={{ 'padding-left': `${RAIL_X + depth(item) * INDENT + LABEL_GAP}px` }}
              aria-current={i === active ? 'location' : null}
              href={`#${item.id}`}
              onClick={(e) => scrollTo(e, i)}
            >
              {item.text}
            </a>
          </li>
        ))}
        <div class="toc__plane" ref={planeRef} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M12 2 20.5 21 12 17.5 3.5 21z" />
          </svg>
        </div>
      </ul>
      <button type="button" class="toc__top" onClick={scrollToTop}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"></path>
        </svg>{' '}
        {s.article.backToTop}{' '}
      </button>
    </nav>
  );
}
