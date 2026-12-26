import { useEffect, useState } from 'preact/hooks';
import { THEME_KEY } from './config.js';

const EVT = 'themechange';

function systemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function readMode() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return systemDark() ? 'dark' : 'light';
}

function apply(mode) {
  const dark = mode === 'dark';
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-seed', 'azure');
  root.style.colorScheme = dark ? 'dark' : 'light';
}

export function setMode(mode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {}
  apply(mode);
  window.dispatchEvent(new Event(EVT));
}

export function useTheme() {
  const [mode, setModeState] = useState(readMode);
  useEffect(() => {
    const on = () => setModeState(readMode());
    window.addEventListener(EVT, on);
    window.addEventListener('storage', on);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => {
      try {
        if (localStorage.getItem(THEME_KEY) === 'light' || localStorage.getItem(THEME_KEY) === 'dark') return;
      } catch {}
      apply(systemDark() ? 'dark' : 'light');
      setModeState(systemDark() ? 'dark' : 'light');
    };
    mq.addEventListener?.('change', onMq);
    return () => {
      window.removeEventListener(EVT, on);
      window.removeEventListener('storage', on);
      mq.removeEventListener?.('change', onMq);
    };
  }, []);
  return [mode, setMode];
}
