import { useEffect, useState } from 'preact/hooks';

// Route data is resolved before the page component mounts, so `peek` normally
// returns a value synchronously. That keeps the page at full height on the
// very first frame of a route switch and avoids the scrollbar flicker.
// `load` is only a fallback for the initial page load (cold cache).
export function useData(peek, load, deps) {
  const [state, setState] = useState(() => {
    const value = peek();
    return { value: value !== undefined && value !== null ? value : undefined };
  });

  useEffect(() => {
    if (state.value !== undefined) return;
    let alive = true;
    load()
      .then((value) => {
        if (alive) setState({ value });
      })
      .catch(() => {
        if (alive) setState({ value: [] });
      });
    return () => {
      alive = false;
    };
  }, deps);

  return state;
}
