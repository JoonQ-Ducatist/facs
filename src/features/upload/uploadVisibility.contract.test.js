import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('upload visibility labels and descriptions follow all four selected languages after the question', async () => {
  const upload = await readFile(new URL('./UploadView.jsx', import.meta.url), 'utf8');
  for (const label of ['3. Visibilidad', '3. 可见范围', '3. Visibility', '3. 공개 범위', 'Público', '公开', 'Public', '전체 공개', 'Solo seguidores', '仅关注者可见', 'Followers only', '팔로워만', 'Cualquiera puede ver esta publicación en el feed.', '任何人都能在动态中看到这条帖子。', 'Anyone can see this post in the feed.', '피드에서 누구나 볼 수 있어요.']) {
    assert.ok(upload.includes(label), label);
  }
  assert.match(upload, /role="radiogroup" aria-label=/);
  assert.ok(upload.indexOf('id="question-input"') < upload.indexOf('role="radiogroup"'));
  assert.ok(upload.indexOf('role="radiogroup"') < upload.indexOf('Rights confirmation'));
});
