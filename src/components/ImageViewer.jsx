import { useEffect, useReducer, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';

const MAX_ZOOM = 4;
const ZOOM_STEP = 1.5;
const DRAG_THRESHOLD = 6;
const SWIPE_X = 60;
const SWIPE_CLOSE_Y = 120;
const DOUBLE_TAP_MS = 300;

function clampOffset(a, size, viewport, center) {
  const lo = size / 2 - center;
  const hi = viewport - size / 2 - center;
  return Math.min(Math.max(lo, hi), Math.max(Math.min(lo, hi), a));
}

export function ImageViewer({ images, start = 0, s, onClose }) {
  const dialogRef = useRef(null);
  const stageRef = useRef(null);
  const imgRef = useRef(null);

  const indexRef = useRef(Math.min(images.length - 1, Math.max(0, start)));
  const viewRef = useRef({ s: 1, x: 0, y: 0 });
  const smoothRef = useRef(false);
  const draggingRef = useRef(false);
  const sizeRef = useRef({ w: 0, h: 0 });
  const naturalRef = useRef(null);
  const fullReadyRef = useRef(null);
  const fullLoadingRef = useRef(null);
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const lastTapRef = useRef({ t: 0, x: 0, y: 0 });
  const lastPointerTypeRef = useRef('');
  const closedRef = useRef(false);

  const [, force] = useReducer((v) => v + 1, 0);
  const total = images.length;
  const current = images[indexRef.current];
  const view = viewRef.current;

  const getDims = () => {
    if (current.full) return { w: current.full.width, h: current.full.height };
    if (current.width && current.height) return { w: current.width, h: current.height };
    return naturalRef.current;
  };

  const computeBox = () => {
    const { w: e, h: t } = sizeRef.current;
    const i = e < 600;
    const n = total > 1;
    const o = i ? 56 : 64;
    const c = i ? (n ? 80 : 16) : 24;
    const m = i ? 8 : n ? 72 : 24;
    const u = Math.max(0, t - o - c);
    return { w: Math.max(0, e - m * 2), h: u, cx: e / 2, cy: o + u / 2 };
  };

  const computeFit = () => {
    const dims = getDims();
    const box = computeBox();
    return dims && box.w && box.h ? Math.min(1, box.w / dims.w, box.h / dims.h) : 0;
  };

  const computeLayout = () => {
    const dims = getDims();
    const fit = computeFit();
    if (!dims || !fit) return null;
    const { cx, cy } = computeBox();
    const w = dims.w * fit;
    const h = dims.h * fit;
    return { w, h, left: cx - w / 2, top: cy - h / 2 };
  };

  const maxScale = () => Math.max(1, MAX_ZOOM / (computeFit() || 1));
  const clampScale = (scale) => Math.min(maxScale(), Math.max(1, scale));

  const caption = current.caption ?? (/^\s*\d*\s*$/.test(current.alt || '') ? '' : current.alt);
  const src = current.full && fullReadyRef.current === current.full.src ? current.full.src : current.src;
  const original = current.full?.src ?? current.src;

  const layout = computeLayout();
  const fit = computeFit();
  const percent = Math.round(fit * view.s * 100);
  const canZoomIn = view.s < maxScale() - 0.001;
  const canZoomOut = view.s > 1;
  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
  const opacity = view.s === 1 && view.y > 0 ? Math.max(0.3, 1 - view.y / 400) : 1;

  function close() {
    const d = dialogRef.current;
    if (d && d.open) d.close();
  }

  function setView(next, smooth = false) {
    const l = computeLayout();
    const scale = clampScale(next.s);
    smoothRef.current = smooth;
    if (!l || scale <= 1.001) {
      viewRef.current = { s: 1, x: 0, y: 0 };
      force();
      return;
    }
    const { w, h } = sizeRef.current;
    const box = computeBox();
    viewRef.current = {
      s: scale,
      x: clampOffset(next.x, l.w * scale, w, box.cx),
      y: clampOffset(next.y, l.h * scale, h, box.cy),
    };
    force();
    loadFull();
  }

  function loadFull() {
    const full = current.full;
    const l = computeLayout();
    if (
      !full ||
      !l ||
      fullReadyRef.current === full.src ||
      fullLoadingRef.current === full.src ||
      (viewRef.current.s <= 1 && l.w <= (current.width ?? 0) + 1)
    )
      return;
    fullLoadingRef.current = full.src;
    const img = new Image();
    img.src = full.src;
    img
      .decode()
      .then(
        () => {
          if (images[indexRef.current]?.full?.src === full.src) {
            fullReadyRef.current = full.src;
            force();
          }
        },
        () => {},
      )
      .finally(() => {
        if (fullLoadingRef.current === full.src) fullLoadingRef.current = null;
      });
  }

  function preloadNeighbors() {
    if (total < 2) return;
    for (const d of [1, -1]) new Image().src = images[(indexRef.current + d + total) % total].src;
  }

  function step(dir) {
    if (total < 2) return;
    indexRef.current = (indexRef.current + dir + total) % total;
    naturalRef.current = null;
    smoothRef.current = false;
    viewRef.current = { s: 1, x: 0, y: 0 };
    preloadNeighbors();
    loadFull();
    force();
  }

  function reset() {
    setView({ s: 1, x: 0, y: 0 }, true);
  }

  function zoomTo(scale, point, smooth) {
    const v = viewRef.current;
    const target = clampScale(scale);
    const box = computeBox();
    const ratio = target / v.s;
    setView(
      {
        s: target,
        x: point.x - box.cx - (point.x - box.cx - v.x) * ratio,
        y: point.y - box.cy - (point.y - box.cy - v.y) * ratio,
      },
      smooth,
    );
  }

  function zoomBy(factor) {
    const box = computeBox();
    zoomTo(viewRef.current.s * factor, { x: box.cx, y: box.cy }, true);
  }

  function pointOf(e) {
    const rect = stageRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function isOnImage(e) {
    const rect = imgRef.current.getBoundingClientRect();
    return e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  }

  function toggleZoom(point) {
    if (viewRef.current.s > 1) reset();
    else zoomTo(Math.max(2, 1 / (computeFit() || 1)), point, true);
  }

  function begin(onImage, moved) {
    const pts = [...pointersRef.current.values()];
    if (pts.length >= 2) {
      const [a, b] = pts;
      gestureRef.current = {
        kind: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view: viewRef.current,
      };
    } else if (pts.length === 1) {
      gestureRef.current = {
        kind: 'drag',
        start: pts[0],
        view: viewRef.current,
        moved,
        onImage,
        axis: null,
      };
    }
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    lastPointerTypeRef.current = e.pointerType;
    stageRef.current.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, pointOf(e));
    smoothRef.current = false;
    begin(isOnImage(e), false);
  }

  function onPointerMove(e) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, pointOf(e));
    const g = gestureRef.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      const [a, b] = [...pointersRef.current.values()];
      const scale = clampScale((g.view.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const box = computeBox();
      const ratio = scale / g.view.s;
      setView({
        s: scale,
        x: mid.x - box.cx - (g.mid.x - box.cx - g.view.x) * ratio,
        y: mid.y - box.cy - (g.mid.y - box.cy - g.view.y) * ratio,
      });
      return;
    }
    const cur = pointersRef.current.get(e.pointerId);
    const dx = cur.x - g.start.x;
    const dy = cur.y - g.start.y;
    if (!g.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    g.moved = true;
    draggingRef.current = true;
    if (g.view.s > 1) {
      setView({ s: g.view.s, x: g.view.x + dx, y: g.view.y + dy });
      return;
    }
    g.axis ??= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (g.axis === 'x') viewRef.current = { s: 1, x: total > 1 ? dx : dx / 4, y: 0 };
    else viewRef.current = { s: 1, x: 0, y: dy > 0 ? dy : dy / 4 };
    force();
  }

  function tap(e, onImage) {
    const p = pointOf(e);
    if (e.pointerType !== 'mouse') {
      const last = lastTapRef.current;
      if (e.timeStamp - last.t < DOUBLE_TAP_MS && Math.hypot(p.x - last.x, p.y - last.y) < 32) {
        lastTapRef.current = { t: 0, x: 0, y: 0 };
        toggleZoom(p);
        return;
      }
      lastTapRef.current = { t: e.timeStamp, x: p.x, y: p.y };
    }
    if (!onImage) close();
  }

  function onPointerUp(e, cancelled = false) {
    if (!pointersRef.current.delete(e.pointerId)) return;
    const g = gestureRef.current;
    if (pointersRef.current.size) {
      begin(false, true);
      return;
    }
    gestureRef.current = null;
    draggingRef.current = false;
    force();
    if (!g || g.kind === 'pinch') return;
    if (!g.moved) {
      if (!cancelled) tap(e, g.onImage);
      return;
    }
    if (g.view.s > 1) return;
    const { x, y } = viewRef.current;
    if (g.axis === 'x' && total > 1 && Math.abs(x) > SWIPE_X) step(x < 0 ? 1 : -1);
    else if (g.axis === 'y' && y > SWIPE_CLOSE_Y) close();
    else setView({ s: 1, x: 0, y: 0 }, true);
  }

  function onDblClick(e) {
    if (lastPointerTypeRef.current !== 'mouse' || !isOnImage(e)) return;
    toggleZoom(pointOf(e));
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft':
        step(-1);
        break;
      case 'ArrowRight':
        step(1);
        break;
      case '+':
      case '=':
        zoomBy(ZOOM_STEP);
        break;
      case '-':
      case '_':
        zoomBy(1 / ZOOM_STEP);
        break;
      case '0':
        reset();
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  useEffect(() => {
    const dlg = dialogRef.current;
    const stage = stageRef.current;
    document.documentElement.style.overflow = 'hidden';
    try {
      dlg.showModal();
    } catch {
      /* ignore */
    }
    const ro = new ResizeObserver(([entry]) => {
      sizeRef.current = { w: entry.contentRect.width, h: entry.contentRect.height };
      force();
      loadFull();
    });
    ro.observe(stage);
    preloadNeighbors();
    loadFull();

    const onWheel = (e) => {
      e.preventDefault();
      const mult = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const k = e.ctrlKey ? 0.01 : 0.0015;
      zoomTo(viewRef.current.s * Math.exp(-e.deltaY * mult * k), pointOf(e), false);
    };
    const onTouchMove = (e) => e.preventDefault();
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      ro.disconnect();
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('touchmove', onTouchMove);
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    loadFull();
  }, [indexRef.current, view.s]);

  const onDialogClosed = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      class={'viewer' + (view.s > 1 ? ' is-zoomed' : '') + (draggingRef.current ? ' is-dragging' : '')}
      aria-label={s.viewer.label}
      onClose={onDialogClosed}
      onKeyDown={onKeyDown}
    >
      <div
        class="viewer__stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerUp(e)}
        onPointerCancel={(e) => onPointerUp(e, true)}
        onDblClick={onDblClick}
      >
        <img
          ref={imgRef}
          draggable="false"
          class={
            'viewer__img' +
            (smoothRef.current ? ' is-smooth' : '') +
            (!layout ? ' is-pending' : '')
          }
          src={src}
          alt={current.alt || ''}
          style={{
            width: layout ? layout.w + 'px' : null,
            height: layout ? layout.h + 'px' : null,
            left: layout ? layout.left + 'px' : null,
            top: layout ? layout.top + 'px' : null,
            transform,
            opacity,
          }}
          onLoad={(e) => {
            const img = e.target;
            if (img.naturalWidth && img.naturalHeight) {
              naturalRef.current = { w: img.naturalWidth, h: img.naturalHeight };
              force();
            }
          }}
        />
      </div>
      <div class="viewer__bar">
        {caption || total > 1 ? (
          <span class="viewer__caption">
            {caption}
            {total > 1 ? (
              <span class="viewer__count">
                {' '}
                {indexRef.current + 1} / {total}
              </span>
            ) : null}
          </span>
        ) : null}
        <div class="viewer__tools">
          <div class="viewer__zoom">
            <button
              class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn"
              disabled={!canZoomOut}
              aria-label={s.viewer.zoomOut}
              title={s.viewer.zoomOut}
              onClick={() => zoomBy(1 / ZOOM_STEP)}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
              <Icon name="zoom_out" />
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
            <button class="viewer__percent" onClick={reset} aria-label={s.viewer.fit} title={s.viewer.fit}>
              {percent}%{' '}
            </button>
            <button
              class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn"
              disabled={!canZoomIn}
              aria-label={s.viewer.zoomIn}
              title={s.viewer.zoomIn}
              onClick={() => zoomBy(ZOOM_STEP)}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
              <Icon name="zoom_in" />
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
          </div>
          <a
            class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn"
            target="_blank"
            rel="noopener"
            href={original}
            aria-label={s.viewer.original}
            title={s.viewer.original}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
            <Icon name="open_in_new" />
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </a>
          <button
            class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn"
            autofocus
            aria-label={s.viewer.close}
            title={s.viewer.close}
            onClick={close}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
            <Icon name="close" />
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        </div>
      </div>
      {total > 1 ? (
        <>
          <button
            class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn viewer__nav viewer__nav--prev"
            aria-label={s.viewer.prev}
            title={s.viewer.prev}
            onClick={() => step(-1)}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
            <Icon name="chevron_left" />
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
          <button
            class="mat-mdc-icon-button mat-mdc-button-base mat-unthemed viewer__btn viewer__nav viewer__nav--next"
            aria-label={s.viewer.next}
            title={s.viewer.next}
            onClick={() => step(1)}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-icon-button__ripple"></span>
            <Icon name="chevron_right" />
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        </>
      ) : null}
    </dialog>
  );
}
