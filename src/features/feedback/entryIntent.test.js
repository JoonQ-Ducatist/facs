import test from 'node:test';import assert from 'node:assert/strict';
import{rememberEntryIntent,clearEntryIntent,entryUrl,invitationUrl,invitationLocale,shareInvitation}from'./entryIntent.js';
const store=()=>{const m=new Map;return{setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k),removeItem:k=>m.delete(k)}};
test('upload destination survives auth callback within the tab and expires',()=>{const s=store();assert.equal(rememberEntryIntent('?intent=upload',s,100),'upload');assert.equal(rememberEntryIntent('',s,110),'upload');assert.equal(rememberEntryIntent('',s,31*60000),null);});
test('management destination is fixed and cannot redirect to an external URL',()=>{const s=store();assert.equal(rememberEntryIntent('?intent=https://evil.example',s,100),null);assert.equal(rememberEntryIntent('?intent=tests',s,100),'tests');clearEntryIntent(s);assert.equal(rememberEntryIntent('',s,110),null);assert.equal(entryUrl('tests','ko'),'/ko/?intent=tests');});
test('invitation language preserves explicit locale, token fragments, and old links', () => {
 const origin = 'https://www.factsmack.com';
 const token = 'a'.repeat(64);
 assert.equal(invitationUrl(origin, token, 'ko'), origin + '/feedback?locale=ko#' + token);
 assert.equal(invitationUrl(origin, token, 'en'), origin + '/feedback?locale=en#' + token);
 assert.equal(invitationLocale('', '첫 출근에 어울리나요?'), 'ko');
 assert.equal(invitationLocale('', 'Would you wear this to work?'), 'en');
 assert.equal(invitationLocale('?locale=en', '첫 출근에 어울리나요?'), 'en');
 assert.equal(invitationLocale('?locale=ko', 'Would you wear this to work?'), 'ko');
 assert.equal(entryUrl('upload', 'en'), '/?intent=upload');
});
test('device share cancel does not copy or claim that the invitation was shared',async()=>{let copied=false;const result=await shareInvitation('https://example.test/feedback#token','en',{share:async()=>{const e=new Error;e.name='AbortError';throw e},clipboard:{writeText:async()=>{copied=true}}});assert.equal(result,'cancelled');assert.equal(copied,false);});
test('unsupported device share safely falls back to copying exact invite',async()=>{let copied;assert.equal(await shareInvitation('https://example.test/feedback#secret','ko',{clipboard:{writeText:async text=>{copied=text}}}),'copied');assert.equal(copied,'https://example.test/feedback#secret');});

test('a new practice link replaces stale sign-in intent in the same tab', () => {
  for (const demo of ['profile', 'interview', 'date', 'age', 'outfit']) {
    const storage = store();
    rememberEntryIntent('?intent=rate-profile', storage, 100);
    assert.equal(rememberEntryIntent('?demo=' + demo + '&via=friend', storage, 200), null);
    assert.equal(rememberEntryIntent('', storage, 300), null);
  }
});

test('an explicit destination or authentication callback keeps the intended action', () => {
  const storage = store();
  assert.equal(rememberEntryIntent('?intent=rate-profile&demo=profile', storage, 100), 'rate-profile');
  assert.equal(rememberEntryIntent('?code=callback&demo=profile', storage, 200), 'rate-profile');
  assert.equal(rememberEntryIntent('?demo=unknown', storage, 300), 'rate-profile');
  assert.equal(rememberEntryIntent('', storage, 400), 'rate-profile');
});
