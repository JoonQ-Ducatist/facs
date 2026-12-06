import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { localeUrl, manifestUrl, rememberAuthLocale, resolveLocale } from './locale.js';
import { binaryLabels } from '../features/growth/comparison.js';
import { defaultQuestion } from '../features/upload/defaultQuestion.js';
import { invitationLocale, invitationMessage, invitationUrl } from '../features/feedback/entryIntent.js';
import { localizeSeoHtml } from '../../scripts/localize-seo-html.mjs';
import { ES_POLICY } from '../features/legal/esPolicy.js';
import { ZH_POLICY } from '../features/legal/zhPolicy.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Spanish is inferred from regional browser settings and respects an explicit or saved language', () => {
  for (const language of ['es-ES', 'es-MX', 'es-419', 'es-AR']) {
    const browser = { location: { pathname: '/' }, navigator: { languages: [language] } };
    assert.equal(resolveLocale('', browser), 'es');
    assert.equal(resolveLocale('?locale=zh', browser), 'zh');
    browser.localStorage = { getItem: () => 'ko' };
    assert.equal(resolveLocale('', browser), 'ko');
    browser.location.pathname = '/es/';
    assert.equal(resolveLocale('', browser), 'es');
  }
});

test('Spanish switching and authentication preserve campaign and invitation state', () => {
  assert.equal(localeUrl('es', 'https://example.com/zh/?demo=profile&utm_source=threads#example'), '/es/?demo=profile&utm_source=threads#example');
  assert.equal(localeUrl('ko', 'https://example.com/es/?intent=upload'), '/ko/?intent=upload');
  assert.equal(localeUrl('es', 'https://example.com/feedback?locale=en#token'), '/feedback?locale=es#token');
  const data = new Map();
  const browser = { location: { pathname: '/auth/callback' }, localStorage: {
    getItem: key => data.get(key),
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } };
  rememberAuthLocale('es', browser);
  assert.equal(resolveLocale('', browser), 'es');
  assert.equal(data.size, 0);
});

test('Spanish ratings, suggestions, and no-login invitations keep the existing modes', () => {
  assert.deepEqual(binaryLabels(null, 'es'), ['Sí', 'No']);
  assert.deepEqual(binaryLabels({ comparisonMode: 'A_B' }, 'es'), ['A', 'B']);
  assert.equal(defaultQuestion('es', 'NUMERIC_AGE'), '¿Qué edad aparento?');
  assert.equal(invitationLocale('', '', 'es-419'), 'es');
  const link = invitationUrl('https://example.com', 'token', 'es');
  assert.equal(link, 'https://example.com/feedback?locale=es#token');
  assert.ok(invitationMessage(link, 'es').endsWith(link));
  assert.match(invitationMessage(link, 'es'), /14 años/);
});

test('Spanish SEO, install manifest and policy match the localized entry', async () => {
  const manifest = JSON.parse(await read('../../public/manifest-es.webmanifest'));
  assert.equal(manifestUrl('es'), '/manifest-es.webmanifest');
  assert.equal(manifest.lang, 'es');
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/es/?source=pwa');
  const html = localizeSeoHtml(await read('../../index.html'), 'es');
  assert.match(html, /<html lang="es"/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.factsmack\.com\/es\//);
  assert.match(html, /hreflang="es"/);
  assert.match(await read('../../es/guides/how-to-choose-a-profile-photo.html'), /href="\/es\/\?demo=profile"/);
  for (const [type, copy] of Object.entries(ES_POLICY)) {
    assert.equal(copy.sections.length, ZH_POLICY[type].sections.length);
  }
});
