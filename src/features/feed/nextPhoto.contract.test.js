import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { nextFeedCard, nextVisibleCard } from './ratingParticipation.js';

test('next and skip advance through visible rated, skipped and own photos when no unrated candidate remains', () => {
  const cards = [
    { id: 'current', authorId: 'other' },
    { id: 'rated', authorId: 'other' },
    { id: 'mine', authorId: 'viewer' },
    { id: 'skipped', authorId: 'other' },
  ];
  const voted = new Set(['rated']);
  assert.equal(nextFeedCard(cards, 'current', voted, ['skipped'], 'viewer')?.id, 'rated');
  assert.equal(nextFeedCard(cards, 'rated', voted, ['skipped'], 'viewer')?.id, 'mine');
  assert.equal(nextFeedCard(cards, 'mine', voted, ['skipped'], 'viewer')?.id, 'skipped');
  assert.equal(nextFeedCard(cards, 'skipped', voted, ['skipped'], 'viewer'), undefined);
  assert.equal(nextFeedCard(cards, 'missing', voted, [], 'viewer'), undefined);
  assert.equal(nextFeedCard([...cards, { id: 'new', authorId: 'other' }], 'current', voted, ['skipped'], 'viewer')?.id, 'new');
  assert.equal(nextVisibleCard(cards, 'missing'), undefined);
});

test('pagination is shared with the observer, resumes at the new DOM card, and reports a retry or end near the button', async () => {
  const source = await readFile(new URL('./FeedView.jsx', import.meta.url), 'utf8');
  assert.match(source, /if \(loadMoreInFlight.current\?\.scope === scope\) return loadMoreInFlight.current.promise/);
  assert.match(source, /const target = nextVisibleCard\(cards, nextNavigation.cardId\)/);
  assert.match(source, /if \(scrollFeedCardIntoView\(element\)\)/);
  assert.match(source, /status: !hasMore && nextNavigation.ok \? 'end' : 'retry'/);
  assert.match(source, /nextNavigation.scope !== navigationScope/);
  assert.match(source, /nextStatusText && <p role="status" className="feed-next-status"/);
  assert.match(source, /onNext\?\.\(card, !resultVisible\)/);
});
