// Port of the original app's withViewTransitions callback.

// The original assigns weight 2 to article detail routes and 1 to everything
// else; entering a detail page is "forward", leaving is "backward", and
// same-weight navigation is "fade-through".
export function routeWeight(route) {
  return route.name === 'article' ? 2 : 1;
}

export function transitionDirection(from, to) {
  const delta = routeWeight(to) - routeWeight(from);
  if (delta > 0) return 'forward';
  if (delta < 0) return 'backward';
  return 'fade-through';
}

let skipNext = false;

// The browser sets hasUAVisualTransition on popstate for back/forward gestures.
// The original skips its own transition in that case to avoid doubling up.
export function installHistoryTransitionFlag() {
  const onPop = (e) => {
    if (e.hasUAVisualTransition === true) skipNext = true;
  };
  window.addEventListener('popstate', onPop);
  return () => window.removeEventListener('popstate', onPop);
}

export function shouldSkipTransition() {
  if (skipNext) {
    skipNext = false;
    return true;
  }
  return false;
}

// Resolves after the view transition's DOM update has been applied.
export function runViewTransition(update, direction) {
  const doc = document.documentElement;
  const animate = () => {
    if (direction && direction !== 'fade-through') doc.dataset.pageTransition = direction;
    else delete doc.dataset.pageTransition;
    update();
  };

  if (typeof document.startViewTransition !== 'function' || shouldSkipTransition()) {
    animate();
    return Promise.resolve();
  }

  const transition = document.startViewTransition(() => {
    animate();
  });
  transition.finished.finally(() => {
    delete doc.dataset.pageTransition;
  });
  return transition.ready.catch(() => {});
}
