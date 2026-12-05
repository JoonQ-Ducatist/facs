import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { localizeSeoHtml } from '../../scripts/localize-seo-html.mjs';
import { invitationLocale, invitationMessage, invitationUrl } from '../features/feedback/entryIntent.js';
import { setPwaLocale } from './pwaInstall.js';

test('Chinese discovery HTML and PWA preserve the same app identity and scope', async () => {
  const read = path => readFile(new URL(path, import.meta.url), 'utf8');
  const html = localizeSeoHtml(await read('../../index.html'), 'zh');
  assert.match(html, /<html lang="zh-Hans">/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.factsmack\.com\/zh\/"/);
  assert.match(html, /href="\/manifest-zh\.webmanifest"/);
  const [zh, ko, en] = await Promise.all(['manifest-zh', 'manifest-ko', 'manifest'].map(async name => JSON.parse(await read(`../../public/${name}.webmanifest`))));
  assert.equal(zh.start_url, '/zh/?source=pwa');
  for (const field of ['id', 'scope', 'display', 'icons']) {
    assert.deepEqual(zh[field], ko[field]);
    assert.deepEqual(zh[field], en[field]);
  }
  const manifest = { setAttribute: (key, value) => assert.deepEqual([key, value], ['href', '/manifest-zh.webmanifest']) };
  setPwaLocale('zh', { querySelector: () => manifest });
});

test('Chinese invite copy retains the age and forwardable-link disclosure', () => {
  const url = invitationUrl('https://example.com', 'demo', 'zh');
  assert.equal(url, 'https://example.com/feedback?locale=zh#demo');
  assert.equal(invitationLocale('?locale=zh', 'Hello', 'en-US'), 'zh');
  assert.equal(invitationLocale('?locale=en', '你好', 'zh-CN'), 'en');
  assert.match(invitationMessage(url, 'zh'), /14 周岁.*链接可转发/);
});
