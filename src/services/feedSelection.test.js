import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFeedCardIndex, newYearEntry, markGreetingSeen } from './feedSelection.js';

const cards = [{ id: 'fresh' }, { id: 'older-1' }, { id: 'older-2' }];

test('a just-published post is the first card shown in Shuffle', () => {
  assert.equal(resolveFeedCardIndex(cards, 2, 'ALL', 'fresh'), 0);
});

test('category browsing and deliberate navigation do not force a featured post', () => {
  assert.equal(resolveFeedCardIndex(cards, 1, 'Outfit', 'fresh'), 1);
  assert.equal(resolveFeedCardIndex(cards, 4, 'ALL', null), 1);
});

test('the seasonal greeting is shown once per member only during the New Year window', () => {
  const map = new Map();
  const storage = { getItem: key => map.get(key), setItem: (key,value) => map.set(key,value) };
  const now = Date.parse('2027-01-01T00:00:00Z');
  const id = newYearEntry('a', storage, now);
  assert.ok(id);
  markGreetingSeen('a', 'another-post', storage);
  assert.equal(newYearEntry('a', storage, now), id);
  markGreetingSeen('a', id, storage);
  assert.equal(newYearEntry('a', storage, now), null);
  assert.equal(newYearEntry('b', storage, now), id);
  assert.equal(newYearEntry('b', storage, Date.parse('2027-01-04T00:00:00+09:00')), null);
  assert.equal(newYearEntry('b', {getItem() { throw Error('denied'); }}, now), null);
});
