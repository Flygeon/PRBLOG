export const FRIEND_APPLICATION_LIMITS = Object.freeze({ title: 80, description: 200, url: 2048 });

export function createEmptyFriendApplication() {
  return { title: '', avatarUrl: '', description: '', siteUrl: '', consent: false };
}

function isHttpUrl(value) {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function urlError(value) {
  if (!value) return 'required';
  if (value.length > FRIEND_APPLICATION_LIMITS.url) return 'tooLong';
  if (/[\u0000-\u001f\u007f]/.test(value) || !isHttpUrl(value)) return 'invalid';
  return '';
}

export function validateFriendApplication(draft) {
  const errors = {};
  const title = String(draft.title ?? '').trim();
  const description = String(draft.description ?? '').trim();
  const avatarUrl = String(draft.avatarUrl ?? '').trim();
  const siteUrl = String(draft.siteUrl ?? '').trim();

  if (!title) errors.title = 'required';
  else if (title.length > FRIEND_APPLICATION_LIMITS.title) errors.title = 'tooLong';
  else if (/[\u0000-\u001f\u007f]/.test(title)) errors.title = 'invalid';

  if (!description) errors.description = 'required';
  else if (description.length > FRIEND_APPLICATION_LIMITS.description) errors.description = 'tooLong';
  else if (/[\u0000-\u001f\u007f]/.test(description)) errors.description = 'invalid';

  const avatarError = urlError(avatarUrl);
  if (avatarError) errors.avatarUrl = avatarError;
  const siteError = urlError(siteUrl);
  if (siteError) errors.siteUrl = siteError;

  if (draft.consent !== true) errors.consent = 'required';
  return errors;
}

export function friendApplicationPayload(draft) {
  return {
    title: String(draft.title ?? '').trim(),
    avatarUrl: String(draft.avatarUrl ?? '').trim(),
    description: String(draft.description ?? '').trim(),
    siteUrl: String(draft.siteUrl ?? '').trim(),
    consent: draft.consent === true,
  };
}

export function friendApplicationReturnUrl(locationLike = window.location) {
  const url = new URL(locationLike.pathname === '/friends' ? '/links' : locationLike.pathname, locationLike.origin);
  url.searchParams.set('apply', '1');
  return url.toString();
}
