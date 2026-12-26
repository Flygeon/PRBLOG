import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';

const TEST_SITE_KEY = '1x00000000000000000000AA';
const ORIGINAL_SITE_KEY = '0x4AAAAAAFk6Iv_cbv-hSCCP';
const MOCK_KEY = 'cubepress:clone:subscribed';

let turnstilePromise = null;
function loadTurnstile() {
  if (!turnstilePromise) {
    turnstilePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => {
        script.remove();
        turnstilePromise = null;
        reject(new Error('turnstile load failed'));
      };
      document.head.appendChild(script);
    });
  }
  return turnstilePromise;
}

function siteKey() {
  return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? TEST_SITE_KEY : ORIGINAL_SITE_KEY;
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export function SubscribeForm({ s, bare = false, class: cls }) {
  const [state, setState] = useState('idle');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const stateRef = useRef('idle');
  const inputRef = useRef(null);
  const captchaRef = useRef(null);
  const widgetRef = useRef(null);
  const turnstileRef = useRef(null);
  const widgetIdRef = useRef(null);

  const updateState = (next) => {
    stateRef.current = next;
    setState(next);
  };

  const removeWidget = () => {
    if (widgetIdRef.current && turnstileRef.current) {
      try {
        turnstileRef.current.remove(widgetIdRef.current);
      } catch {
        /* ignore */
      }
    }
    widgetIdRef.current = null;
  };

  useEffect(() => () => removeWidget(), []);

  const closeCaptcha = () => {
    const dlg = captchaRef.current;
    if (dlg && dlg.open) dlg.close();
  };

  const onCaptchaClosed = () => {
    removeWidget();
    if (stateRef.current === 'verifying') updateState('idle');
  };

  const send = async (email, token) => {
    // Static clone: no backend is available, so the confirmation step is simulated.
    await delay(500);
    try {
      const already = localStorage.getItem(MOCK_KEY) === email;
      if (!already) localStorage.setItem(MOCK_KEY, email);
      setSentTo(email);
      updateState(already ? 'active' : 'pending');
    } catch {
      setError(s.subscribeForm.network);
      updateState('idle');
    }
  };

  const submit = async () => {
    const input = inputRef.current;
    if (!input || stateRef.current !== 'idle' || !input.reportValidity()) return;
    const email = input.value.trim();
    setError('');
    updateState('verifying');
    const dlg = captchaRef.current;
    if (!dlg) return;
    dlg.showModal();
    setCaptchaLoading(true);
    let turnstile;
    try {
      turnstile = await loadTurnstile();
    } catch {
      closeCaptcha();
      setError(s.subscribeForm.captchaLoadFailed);
      updateState('idle');
      return;
    } finally {
      setCaptchaLoading(false);
    }
    if (!dlg.open) return;
    turnstileRef.current = turnstile;
    const fail = (message) => {
      closeCaptcha();
      setError(message);
    };
    widgetIdRef.current = turnstile.render(widgetRef.current, {
      sitekey: siteKey(),
      action: 'subscribe',
      theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
      size: innerWidth < 380 ? 'compact' : 'normal',
      retry: 'never',
      language: 'zh-cn',
      callback: (token) => {
        updateState('sending');
        closeCaptcha();
        send(email, token);
      },
      'error-callback': () => fail(s.subscribeForm.captchaError),
      'expired-callback': () => fail(s.subscribeForm.captchaExpired),
      'timeout-callback': () => fail(s.subscribeForm.captchaTimeout),
    });
  };

  const onEnter = (e) => {
    if (e.isComposing) return;
    e.preventDefault();
    submit();
  };

  const reset = () => {
    setError('');
    updateState('idle');
  };

  return (
    <app-subscribe-form class={cls}>
      <section class={'subscribe' + (bare ? ' subscribe--bare' : '')}>
        {!bare ? (
          <div class="subscribe__head">
            <span class="subscribe__icon">
              <Icon name="mail" />
            </span>
            <div>
              <h2 class="subscribe__title">{s.subscribeForm.title}</h2>
              <p class="subscribe__desc">{s.subscribeForm.desc}</p>
            </div>
          </div>
        ) : null}
        {state === 'pending' ? (
          <p role="status" class="subscribe__done">
            {' '}
            {s.subscribeForm.sentBefore} <strong>{sentTo}</strong>
            {s.subscribeForm.sentAfter}{' '}
            <button class="subscribe__link" onClick={reset}>
              {s.subscribeForm.switchEmail}
            </button>
          </p>
        ) : state === 'active' ? (
          <p role="status" class="subscribe__done">
            <strong>{sentTo}</strong>
            {s.subscribeForm.activeAfter}{' '}
            <button class="subscribe__link" onClick={reset}>
              {s.subscribeForm.switchEmail}
            </button>
          </p>
        ) : (
          <div class="subscribe__form">
            <input
              ref={inputRef}
              type="email"
              name="email"
              required
              autocomplete="email"
              class="subscribe__input"
              placeholder={s.subscribeForm.placeholder}
              aria-label={s.subscribeForm.email}
              readOnly={state !== 'idle'}
              onKeyDown={onEnter}
            />
            <button
              class="mdc-button mat-mdc-button-base mdc-button--unelevated mat-mdc-unelevated-button mat-unthemed _mat-animation-noopable"
              type="button"
              disabled={state !== 'idle'}
              onClick={submit}
            >
              <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
              <span class="mdc-button__label">
                {' '}
                {state === 'sending' ? s.subscribeForm.sending : s.subscribeForm.submit}{' '}
              </span>
              <span class="mat-focus-indicator"></span>
              <span class="mat-mdc-button-touch-target"></span>
            </button>
          </div>
        )}
        {error ? (
          <p role="alert" class="subscribe__error">
            {error}
          </p>
        ) : null}
      </section>
      <dialog
        ref={captchaRef}
        class="captcha"
        aria-label={s.subscribeForm.captcha}
        onClose={onCaptchaClosed}
      >
        <h2 class="captcha__title">{s.subscribeForm.captcha}</h2>
        <div class="captcha__widget">
          {captchaLoading ? <span class="captcha__loading">{s.subscribeForm.captchaLoading}</span> : null}
          <div ref={widgetRef}></div>
        </div>
        <div class="captcha__actions">
          <button
            class="mdc-button mat-mdc-button-base mat-mdc-button mat-unthemed _mat-animation-noopable"
            type="button"
            onClick={closeCaptcha}
          >
            <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
            <span class="mdc-button__label">{s.subscribeForm.cancel}</span>
            <span class="mat-focus-indicator"></span>
            <span class="mat-mdc-button-touch-target"></span>
          </button>
        </div>
      </dialog>
    </app-subscribe-form>
  );
}
