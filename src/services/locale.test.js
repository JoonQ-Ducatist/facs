import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { localeUrl, rememberAuthLocale, resolveLocale } from './locale.js';

const browser = (hostname, languages = []) => ({
  location: { hostname, pathname: '/' },
  navigator: { languages, language: languages[0] },
});

test('English is the stable default in development and production regardless of browser language', () => {
  assert.equal(resolveLocale('', browser('localhost', ['ko-KR'])), 'en');
  assert.equal(resolveLocale('', browser('facs.example', ['ko-KR'])), 'en');
});

test('explicit supported locale takes priority over browser preference', () => {
  assert.equal(resolveLocale('?locale=en', browser('example.com', ['ko-KR'])), 'en');
  assert.equal(resolveLocale('?locale=ko', browser('example.com', ['en-US'])), 'ko');
});

test('the Korean path identifies the Korean language version', () => {
  const koreanPath = browser('facs.example', ['en-US']);
  koreanPath.location.pathname = '/ko/';
  assert.equal(resolveLocale('', koreanPath), 'ko');
});

test('auth callback restores the locale selected before leaving for authentication', () => {
  const values = new Map();
  const callbackBrowser = {
    location: { hostname: 'facs.example', pathname: '/auth/callback' },
    navigator: { languages: ['ko-KR'], language: 'ko-KR' },
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  rememberAuthLocale('en', callbackBrowser);
  assert.equal(resolveLocale('', callbackBrowser), 'en');
  assert.equal(values.size, 0);
});

test('Vercel keeps the SPA fallback and does not force geo redirects', async () => {
  const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(config.redirects ?? [], []);
  assert.deepEqual(config.rewrites, [{source:'/feedback',destination:'/feedback.html'},{source:'/guides/how-to-choose-a-profile-photo',destination:'/guides/how-to-choose-a-profile-photo.html'},{source:'/ko/guides/how-to-choose-a-profile-photo',destination:'/ko/guides/how-to-choose-a-profile-photo.html'},{source:'/zh/guides/how-to-choose-a-profile-photo',destination:'/zh/guides/how-to-choose-a-profile-photo.html'},{source:'/es/guides/how-to-choose-a-profile-photo',destination:'/es/guides/how-to-choose-a-profile-photo.html'},{source:'/guides/what-to-wear-to-a-job-interview',destination:'/guides/what-to-wear-to-a-job-interview.html'},{source:'/ko/guides/what-to-wear-to-a-job-interview',destination:'/ko/guides/what-to-wear-to-a-job-interview.html'},{source:'/es/guides/what-to-wear-to-a-job-interview',destination:'/es/guides/what-to-wear-to-a-job-interview.html'},{source:'/zh/guides/what-to-wear-to-a-job-interview',destination:'/zh/guides/what-to-wear-to-a-job-interview.html'},{source:'/guides/what-to-wear-on-a-first-date',destination:'/guides/what-to-wear-on-a-first-date.html'},{source:'/ko/guides/what-to-wear-on-a-first-date',destination:'/ko/guides/what-to-wear-on-a-first-date.html'},{source:'/zh/guides/what-to-wear-on-a-first-date',destination:'/zh/guides/what-to-wear-on-a-first-date.html'},{source:'/es/guides/what-to-wear-on-a-first-date',destination:'/es/guides/what-to-wear-on-a-first-date.html'},{source:'/guides/compare-photo-feedback-services',destination:'/guides/compare-photo-feedback-services.html'},{source:'/ko/guides/compare-photo-feedback-services',destination:'/ko/guides/compare-photo-feedback-services.html'},{source:'/zh/guides/compare-photo-feedback-services',destination:'/zh/guides/compare-photo-feedback-services.html'},{source:'/es/guides/compare-photo-feedback-services',destination:'/es/guides/compare-photo-feedback-services.html'},
    ...['/ko', '', '/zh', '/es'].flatMap(prefix =>
      ['profile-photo-circle-crop', 'fix-backlit-portrait'].map(slug => ({
        source: prefix + '/guides/' + slug, destination: prefix + '/guides/' + slug + '.html',
      }))
    ),
    {source:'/s/:postId',destination:'/api/share?post=:postId'},{source:'/((?!api/).*)',destination:'/index.html'}]);
});

test('language switching uses clean locale paths and preserves unrelated state', () => {
  assert.equal(localeUrl('en', 'https://example.com/ko/?post=card-1&locale=ko#comments'), '/?post=card-1#comments');
  assert.equal(localeUrl('ko', 'https://example.com/?post=card-1&locale=en'), '/ko/?post=card-1');
  assert.equal(localeUrl('ko', 'https://example.com/auth/callback?code=abc'), '/auth/callback?code=abc&locale=ko');
});

test('Chinese browser defaults to Simplified Chinese while explicit and saved language take precedence', () => {
  const client = browser('example.com', ['zh-TW', 'en-US']);
  assert.equal(resolveLocale('', client), 'zh');
  assert.equal(resolveLocale('?locale=en', client), 'en');
  client.localStorage = { getItem: () => 'en' };
  assert.equal(resolveLocale('', client), 'en');
  client.location.pathname = '/zh/';
  assert.equal(resolveLocale('', client), 'zh');
});

test('Chinese navigation, sharing and invitations preserve query state and the invitation fragment', () => {
  assert.equal(localeUrl('zh', 'https://example.com/ko/?demo=profile&qa=1#example'), '/zh/?demo=profile&qa=1#example');
  assert.equal(localeUrl('en', 'https://example.com/zh/?demo=profile'), '/?demo=profile');
  assert.equal(localeUrl('zh', 'https://example.com/feedback?locale=ko#token'), '/feedback?locale=zh#token');
  assert.equal(localeUrl('zh', 'https://example.com/auth/callback?code=abc'), '/auth/callback?code=abc&locale=zh');
});
