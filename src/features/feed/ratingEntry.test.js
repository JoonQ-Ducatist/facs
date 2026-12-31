import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingEntryPage } from './ratingEntry.js';

function photo(id, changes = {}) {
  return { id, authorId: 'other', visibility: 'public', media: [{ url: 'photo.jpg' }], ...changes };
}

function fixture(waiting, all, voted = []) {
  const calls = [];
  const options = {
    userId: 'me',
    loadPage: async ({ mode, cursor }) => {
      calls.push([mode, cursor]);
      const data = mode === 'waiting' ? waiting : all;
      return { data, meta: { hasMore: false, nextCursor: null } };
    },
    loadVotes: async () => ({ data: new Set(voted) }),
  };
  return { calls, options };
}

test('practice return prioritises available photos and excludes unsafe or already rated entries', async () => {
  const { calls, options } = fixture([
    photo('mine', { authorId: 'me' }), photo('done'), photo('hidden', { comparisonMode: 'A_B' }),
    photo('missing', { media: [{ unavailable: true }] }), photo('private', { visibility: 'private' }),
    photo('eligible'),
  ], [], ['done']);
  assert.deepEqual((await ratingEntryPage(options)).data, [photo('eligible')]);
  assert.deepEqual(calls, [['waiting', null]]);
});

test('an empty waiting list can still lead to a popular unrated photo', async () => {
  const { calls, options } = fixture([], [photo('rated'), photo('popular', { yesVotes: 14 })], ['rated']);
  assert.deepEqual((await ratingEntryPage(options)).data, [photo('popular', { yesVotes: 14 })]);
  assert.deepEqual(calls, [['waiting', null], ['all', null]]);
});

test('an exhausted feed ends without repeating requests or suggesting a duplicate rating', async () => {
  const { calls, options } = fixture([], [photo('already-rated')], ['already-rated']);
  const page = await ratingEntryPage(options);
  assert.deepEqual(page.data, []);
  assert.equal(page.meta.hasMore, false);
  assert.equal(calls.length, 2);
});

test('a failed vote lookup is an error, not a fresh rating opportunity', async () => {
  const { options } = fixture([photo('unknown')], []);
  const failure = { error: 'offline' };
  options.loadVotes = async () => failure;
  assert.equal(await ratingEntryPage(options), failure);
});

test('profile practice prioritises profile photos then continues with other categories', async () => {
  const { options } = fixture([], []);
  const calls = [];
  options.loadPage = async ({ category, mode }) => {
    calls.push([category, mode]);
    return { data: [photo(category || 'other')], meta: { hasMore: false, nextCursor: null } };
  };
  const first = await ratingEntryPage({ ...options, preferProfile: true });
  assert.equal(first.data[0].id, 'SocialProfile');
  assert.equal(first.meta.hasMore, true);
  const next = await ratingEntryPage({ ...options, preferProfile: true, cursor: first.meta.nextCursor });
  assert.equal(next.data[0].id, 'other');
  assert.deepEqual(calls, [['SocialProfile', 'waiting'], [undefined, 'waiting']]);
});

test('already-rated profiles fall back to another category without a loop', async () => {
  const { options } = fixture([], [], ['profile']);
  options.loadPage = async ({ category }) => ({
    data: [photo(category ? 'profile' : 'other')], meta: { hasMore: false, nextCursor: null },
  });
  const page = await ratingEntryPage({ ...options, preferProfile: true });
  assert.equal(page.data[0].id, 'other');
  assert.equal(page.meta.hasMore, false);
});

test('work referral prioritises work photos then falls back to the rest of the feed', async () => {
  const { options } = fixture([], []);
  const calls = [];
  options.loadPage = async ({ category }) => {
    calls.push(category);
    return { data: [photo(category || 'other')], meta: { hasMore: false, nextCursor: null } };
  };
  const first = await ratingEntryPage({ ...options, preferWork: true });
  const next = await ratingEntryPage({ ...options, preferWork: true, cursor: first.meta.nextCursor });
  assert.deepEqual(calls, ['Work', undefined]);
  assert.equal(next.data[0].id, 'other');
});
