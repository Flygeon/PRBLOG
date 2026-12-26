import { useEffect, useState } from 'preact/hooks';
import { API_ORIGIN } from '../lib/config.js';
import { Icon } from '../components/Icon.jsx';
import { SubscribeForm } from '../components/SubscribeForm.jsx';

const TOKEN_RE = /^[0-9a-f]{48}$/;

export function Subscribe({ mode, s }) {
  const [status, setStatus] = useState('idle');
  const [email, setEmail] = useState(null);
  const [error, setError] = useState('');
  const [token] = useState(() => new URLSearchParams(location.search).get('token') ?? '');

  const post = async (action) => {
    setStatus('working');
    setError('');
    try {
      if (!API_ORIGIN) throw new Error('no backend');
      const r = await fetch(`${API_ORIGIN}/api/subscribe/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (r.status === 400 || r.status === 404) {
        setStatus('invalid');
        return;
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      setEmail(data.email ?? null);
      setStatus('done');
    } catch {
      setError(s.subscribePage.network);
      setStatus('idle');
    }
  };

  useEffect(() => {
    if (mode === 'form') return;
    if (!TOKEN_RE.test(token)) {
      setStatus('invalid');
      return;
    }
    if (mode === 'confirm') post('confirm');
  }, [mode, token]);

  if (mode === 'form') {
    return (
      <app-subscribe-page>
        <div class="sub-page">
          <h1 class="sub-page__title">{s.subscribePage.subscribe}</h1>
          <p class="sub-page__text">{s.subscribePage.subscribeText}</p>
          <SubscribeForm bare s={s} />
        </div>
      </app-subscribe-page>
    );
  }

  if (mode === 'confirm') {
    return (
      <app-subscribe-page>
        <div class="sub-page">
          {status === 'done' ? (
            <>
              <Icon name="check_circle" class="sub-page__icon" />
              <h1 class="sub-page__title">{s.subscribePage.done}</h1>
              <p class="sub-page__text">
                {s.subscribePage.doneBefore} <strong>{email}</strong>
                {s.subscribePage.doneAfter}{' '}
                <a class="mdc-button mat-mdc-button-base mat-tonal-button mat-unthemed _mat-animation-noopable" href="/articles">
                  <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                  <span class="mdc-button__label">{s.subscribePage.viewArticles}</span>
                  <span class="mat-focus-indicator"></span>
                  <span class="mat-mdc-button-touch-target"></span>
                </a>
              </p>
            </>
          ) : status === 'invalid' ? (
            <>
              <h1 class="sub-page__title">{s.subscribePage.invalid}</h1>
              <p class="sub-page__text">{s.subscribePage.invalidText}</p>
              <SubscribeForm bare s={s} />
            </>
          ) : (
            <>
              <h1 class="sub-page__title">{s.subscribePage.confirming}</h1>
              {error ? (
                <p role="alert" class="sub-page__error">
                  {error}{' '}
                  <button class="mdc-button mat-mdc-button-base mat-tonal-button mat-unthemed _mat-animation-noopable" onClick={() => post('confirm')}>
                    <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                    <span class="mdc-button__label">{s.subscribePage.retry}</span>
                    <span class="mat-focus-indicator"></span>
                    <span class="mat-mdc-button-touch-target"></span>
                  </button>
                </p>
              ) : null}
            </>
          )}
        </div>
      </app-subscribe-page>
    );
  }

  // unsubscribe
  return (
    <app-subscribe-page>
      <div class="sub-page">
        {status === 'done' ? (
          <>
            <Icon name="check_circle" class="sub-page__icon" />
            <h1 class="sub-page__title">{s.subscribePage.unsubscribed}</h1>
            <p class="sub-page__text">
              {email ? (
                <>
                  <strong>{email}</strong>
                  {s.subscribePage.unsubEmailAfter}{' '}
                </>
              ) : (
                s.subscribePage.unsubNoEmail
              )}
              {s.subscribePage.unsubMiddle}{' '}
              <a href="/subscribe">{s.subscribePage.resubscribe}</a>
              {s.subscribePage.unsubEnd}
            </p>
          </>
        ) : status === 'invalid' ? (
          <>
            <h1 class="sub-page__title">{s.subscribePage.incomplete}</h1>
            <p class="sub-page__text">{s.subscribePage.incompleteText}</p>
          </>
        ) : (
          <>
            <h1 class="sub-page__title">{s.subscribePage.unsubscribe}</h1>
            <p class="sub-page__text">{s.subscribePage.unsubscribeText}</p>
            <button
              class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
              disabled={status === 'working'}
              onClick={() => post('unsubscribe')}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
              <span class="mdc-button__label">
                {' '}
                {status === 'working' ? s.subscribePage.working : s.subscribePage.unsubscribe}{' '}
              </span>
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
            {error ? (
              <p role="alert" class="sub-page__error">
                {error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </app-subscribe-page>
  );
}
