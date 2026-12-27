import { useEffect, useRef, useState } from 'preact/hooks';
import { submitFriendApplication } from '../lib/api.js';
import {
  createEmptyFriendApplication,
  FRIEND_APPLICATION_LIMITS,
  friendApplicationPayload,
  friendApplicationReturnUrl,
  validateFriendApplication,
} from '../lib/friendApplication.js';
import { Icon, MaterialButton } from './Icon.jsx';

const FIELD_ORDER = ['title', 'description', 'avatarUrl', 'siteUrl', 'consent'];

export function FriendApplicationDialog({ open, onClose, session, s }) {
  const copy = s.friendApplication;
  const [draft, setDraft] = useState(createEmptyFriendApplication);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState('');
  const dialogRef = useRef(null);
  const canEdit = session.ready && session.isLoggedIn && !submitting;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    document.documentElement.style.overflow = '';
  }, []);

  const resetForm = () => {
    setDraft(createEmptyFriendApplication());
    setErrors({});
    setSubmitError('');
    setFallbackUrl('');
  };

  const requestClose = () => {
    if (submitting) return;
    if (fallbackUrl) setFallbackUrl('');
    onClose();
  };

  const handleNativeClose = () => {
    document.documentElement.style.overflow = '';
  };

  const updateField = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    if (submitError) setSubmitError('');
  };

  const login = () => {
    session.login(friendApplicationReturnUrl(window.location));
  };

  const errorText = (field) => {
    const code = errors[field];
    if (!code) return '';
    return copy.validation[field]?.[code] || code;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canEdit) return;
    const nextErrors = validateFriendApplication(draft);
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length) {
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) document.getElementById(`friend-apply-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    const pendingTab = window.open('about:blank', '_blank');
    if (pendingTab) pendingTab.opener = null;

    let discussion;
    try {
      discussion = await submitFriendApplication(friendApplicationPayload(draft));
    } catch (error) {
      if (pendingTab && !pendingTab.closed) pendingTab.close();
      setSubmitting(false);
      if (error.status === 401) setSubmitError(copy.errors.unauthorized);
      else if (error.code === 'duplicate_application') setSubmitError(copy.errors.duplicate);
      else if (error.code === 'validation_error' && error.field) {
        setErrors((current) => ({ ...current, [error.field]: error.message || 'invalid' }));
        setSubmitError(copy.errors.checkFields);
      } else setSubmitError(copy.errors.submitFailed);
      return;
    }

    setSubmitting(false);
    resetForm();
    if (pendingTab && !pendingTab.closed) {
      try {
        pendingTab.location.href = discussion.url;
        onClose();
        return;
      } catch {
        // Fall through to the in-dialog link when the browser will not let us navigate the new tab.
      }
    }
    setFallbackUrl(discussion.url);
  };

  const field = (name, { type = 'text', maxLength, autocomplete = 'off' } = {}) => {
    const value = draft[name];
    const invalid = Boolean(errors[name]);
    const id = `friend-apply-${name}`;
    return { id, name, value, invalid, type, maxLength, autocomplete, error: errorText(name) };
  };
  const title = field('title', { maxLength: FRIEND_APPLICATION_LIMITS.title });
  const description = field('description', { maxLength: FRIEND_APPLICATION_LIMITS.description });
  const avatarUrl = field('avatarUrl', { type: 'url', maxLength: FRIEND_APPLICATION_LIMITS.url, autocomplete: 'url' });
  const siteUrl = field('siteUrl', { type: 'url', maxLength: FRIEND_APPLICATION_LIMITS.url, autocomplete: 'url' });

  return (
    <dialog
      ref={dialogRef}
      class="friend-apply"
      aria-labelledby="friend-apply-heading"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={handleNativeClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) requestClose();
      }}
    >
      <div class="friend-apply__panel">
        <header class="friend-apply__header">
          <div class="friend-apply__heading">
            <h2 id="friend-apply-heading" class="friend-apply__title">{copy.title}</h2>
            <p class="friend-apply__subtitle">{copy.subtitle}</p>
          </div>
          <button type="button" class="friend-apply__close" aria-label={copy.close} onClick={requestClose} disabled={submitting}>
            <Icon name="close" />
          </button>
        </header>

        <div class="friend-apply__body">
          {fallbackUrl ? (
            <div class="friend-apply__fallback" role="status">
              <Icon name="check_circle" class="friend-apply__fallback-icon" />
              <h3 class="friend-apply__fallback-title">{copy.fallbackTitle}</h3>
              <p class="friend-apply__fallback-text">{copy.fallbackHint}</p>
              <a class="friend-apply__fallback-link" href={fallbackUrl} target="_blank" rel="noopener noreferrer">{copy.fallbackLink}</a>
            </div>
          ) : (
            <>
              {!session.ready ? <p class="friend-apply__checking" role="status">{copy.checking}</p> : null}
              {session.ready && !session.isLoggedIn ? (
                <div class="friend-apply__login" role="status">
                  <div class="friend-apply__login-copy">
                    <strong class="friend-apply__login-title">{copy.loginTitle}</strong>
                    <p class="friend-apply__login-hint">{copy.loginHint}</p>
                  </div>
                  <MaterialButton variant="filled" type="button" onClick={login}>
                    <span class="mdc-button__label">{copy.loginButton}</span>
                  </MaterialButton>
                </div>
              ) : null}

              <form class="friend-apply__form" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
                <div class="friend-apply__fields">
                  {[title, siteUrl, avatarUrl, description].map((item, index) => (
                    <div key={item.name} class={'friend-apply__field' + (item.invalid ? ' friend-apply__field--invalid' : '')}>
                      <label class="friend-apply__label" for={item.id}>{copy.fields[item.name].label}</label>
                      <input
                        id={item.id}
                        name={item.name}
                        class="friend-apply__input"
                        type={item.type}
                        value={item.value}
                        placeholder={copy.fields[item.name].placeholder}
                        maxlength={item.maxLength}
                        autocomplete={item.autocomplete}
                        spellcheck={false}
                        disabled={!canEdit}
                        aria-invalid={item.invalid ? 'true' : undefined}
                        aria-describedby={item.invalid ? `${item.id}-error` : undefined}
                        autofocus={index === 0 && canEdit}
                        onInput={(event) => updateField(item.name, event.currentTarget.value)}
                      />
                      {item.invalid ? <p id={`${item.id}-error`} class="friend-apply__error" role="alert">{item.error}</p> : null}
                    </div>
                  ))}
                </div>

                <label class={'friend-apply__consent' + (errors.consent ? ' friend-apply__consent--invalid' : '')}>
                  <input
                    id="friend-apply-consent"
                    name="consent"
                    type="checkbox"
                    checked={draft.consent}
                    disabled={!canEdit}
                    aria-invalid={errors.consent ? 'true' : undefined}
                    aria-describedby={errors.consent ? 'friend-apply-consent-error' : undefined}
                    onInput={(event) => updateField('consent', event.currentTarget.checked)}
                  />
                  <span>{copy.consent}</span>
                </label>
                {errors.consent ? <p id="friend-apply-consent-error" class="friend-apply__error" role="alert">{errorText('consent')}</p> : null}

                {submitError ? <p class="friend-apply__submit-error" role="alert">{submitError}</p> : null}

                <div class="friend-apply__actions">
                  <button type="button" class="friend-apply__cancel" onClick={requestClose} disabled={submitting}>{copy.cancel}</button>
                  <MaterialButton variant="filled" type="submit" disabled={!canEdit}>
                    <span class="mdc-button__label">{submitting ? copy.submitting : copy.submit}</span>
                  </MaterialButton>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
