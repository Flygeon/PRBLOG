import { useEffect, useState } from 'preact/hooks';
import { clearSession, currentSession, initSession, logout, onSessionChange, startOAuth } from '../lib/api.js';

// Shared GitHub login state for comments and annotations.
export function useSession() {
  const [state, setState] = useState(() => currentSession());

  useEffect(() => {
    let alive = true;
    const sync = () => { if (alive) setState({ ...currentSession() }); };
    const off = onSessionChange(sync);
    initSession().then(sync);
    sync();
    return () => { alive = false; off(); };
  }, []);

  return {
    token: state.token,
    viewer: state.viewer,
    ready: state.ready,
    isLoggedIn: Boolean(state.token && state.viewer),
    login: (returnTo = window.location.href) => startOAuth(returnTo),
    logout: () => logout(),
  };
}
