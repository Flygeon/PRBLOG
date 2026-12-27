import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyFriendApplication,
  FRIEND_APPLICATION_LIMITS,
  friendApplicationPayload,
  friendApplicationReturnUrl,
  validateFriendApplication,
} from '../src/lib/friendApplication.js';

const valid = {
  title: 'Alice 的小站',
  avatarUrl: 'https://img.example.com/avatar.png',
  description: '记录代码与生活',
  siteUrl: 'http://example.com/blog',
  consent: true,
};

test('accepts a complete application with HTTP or HTTPS URLs', () => {
  assert.deepEqual(validateFriendApplication(valid), {});
  assert.deepEqual(validateFriendApplication({ ...valid, siteUrl: 'https://example.com' }), {});
  assert.deepEqual(validateFriendApplication({ ...valid, avatarUrl: 'HTTP://img.example.com/a.png' }), {});
});

test('requires every field and the public consent checkbox', () => {
  const errors = validateFriendApplication(createEmptyFriendApplication());
  assert.deepEqual(errors, {
    title: 'required',
    description: 'required',
    avatarUrl: 'required',
    siteUrl: 'required',
    consent: 'required',
  });
  assert.equal(validateFriendApplication({ ...valid, title: '   ' }).title, 'required');
  assert.equal(validateFriendApplication({ ...valid, consent: 'yes' }).consent, 'required');
});

test('enforces field length limits', () => {
  assert.equal(validateFriendApplication({ ...valid, title: 'a'.repeat(FRIEND_APPLICATION_LIMITS.title + 1) }).title, 'tooLong');
  assert.equal(validateFriendApplication({ ...valid, description: 'a'.repeat(FRIEND_APPLICATION_LIMITS.description + 1) }).description, 'tooLong');
  assert.equal(validateFriendApplication({ ...valid, avatarUrl: 'https://example.com/' + 'a'.repeat(FRIEND_APPLICATION_LIMITS.url) }).avatarUrl, 'tooLong');
  assert.equal(validateFriendApplication({ ...valid, siteUrl: 'https://example.com/' + 'a'.repeat(FRIEND_APPLICATION_LIMITS.url) }).siteUrl, 'tooLong');
});

test('does not fetch or inspect images, but rejects non-HTTP URL schemes', () => {
  assert.deepEqual(validateFriendApplication({ ...valid, avatarUrl: 'https://example.com/not-really-an-image' }), {});
  for (const value of ['javascript:alert(1)', 'data:image/png;base64,abc', 'ftp://example.com/a.png', '/avatar.png', 'example.com/avatar.png', 'https://']) {
    assert.equal(validateFriendApplication({ ...valid, avatarUrl: value }).avatarUrl, 'invalid', value);
  }
  assert.equal(validateFriendApplication({ ...valid, siteUrl: 'javascript:alert(1)' }).siteUrl, 'invalid');
  assert.equal(validateFriendApplication({ ...valid, title: 'bad\ntitle' }).title, 'invalid');
});

test('builds a trimmed request payload without adding fields', () => {
  assert.deepEqual(friendApplicationPayload({
    title: '  小站  ',
    avatarUrl: ' https://img.example.com/a.png ',
    description: ' 一句话 ',
    siteUrl: ' https://example.com ',
    consent: true,
    extra: 'ignored',
  }), {
    title: '小站',
    avatarUrl: 'https://img.example.com/a.png',
    description: '一句话',
    siteUrl: 'https://example.com',
    consent: true,
  });
});

test('OAuth return URL reopens the form on the canonical friends route', () => {
  assert.equal(friendApplicationReturnUrl({ pathname: '/links', origin: 'https://flygeon.top' }), 'https://flygeon.top/links?apply=1');
  assert.equal(friendApplicationReturnUrl({ pathname: '/friends', origin: 'https://flygeon.top' }), 'https://flygeon.top/links?apply=1');
  assert.equal(friendApplicationReturnUrl({ pathname: '/links', origin: 'http://127.0.0.1:5173' }), 'http://127.0.0.1:5173/links?apply=1');
});
