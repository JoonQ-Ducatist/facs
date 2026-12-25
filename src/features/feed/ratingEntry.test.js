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
