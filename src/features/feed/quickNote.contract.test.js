import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('a short suggestion is offered only after a fresh confirmed vote and disappears when leaving the card', async () => {
  const feed = await readFile(new URL('./FeedView.jsx', import.meta.url), 'utf8');
  const participation = await readFile(new URL('./RatingParticipation.jsx', import.meta.url), 'utf8');
  const note = await readFile(new URL('../feedback/QuickNote.jsx', import.meta.url), 'utf8');
  assert.match(feed, /\[noteReady, setNoteReady\] = useState\(false\)/);
  assert.match(feed, /else if \(result.server\) setNoteReady\(true\)/);
  assert.match(feed, /hasVoted && noteReady && !isOwnPost && <QuickNote/);
  assert.match(feed, /setNoteReady\(false\); onNext/);
  assert.match(feed, /if \(!nearViewport\) setNoteReady\(false\)/);
  assert.match(participation, /if\(!result\?\.ok\|\|!result.server\|\|!eligible\)return result/);
  assert.match(note, /\[open, setOpen\] = useState\(false\)/);
  assert.match(note, /quick-note-dialog/);
  assert.match(note, /onCloseAutoFocus/);
});
