import { isFeedPostAvailable } from '../growth/availability.js';

// The waiting list only includes posts with at most ten ratings. A member
// coming from practice can also rate older, popular posts in the regular feed.
export async function ratingEntryPage({ userId, cursor, loadPage, loadVotes }) {
  const mode = cursor?.mode ?? 'waiting';
  const page = await loadPage({ mode, cursor: cursor?.postId ?? null });
  if (page.error) return page;

  const candidates = page.data.filter(card =>
    card.visibility === 'public' && card.authorId !== userId && !card.isMyUpload
    && isFeedPostAvailable(card) && card.media?.some(item => !item.unavailable)
  );
  const votes = candidates.length ? await loadVotes(candidates.map(card => card.id)) : { data: new Set() };
  if (votes.error) return votes;
  const data = candidates.filter(card => !votes.data.has(card.id));

  if (!cursor && !data.length && !page.meta.hasMore) {
    return ratingEntryPage({ userId, cursor: { mode: 'all' }, loadPage, loadVotes });
  }
  const nextCursor = page.meta.nextCursor ? { mode, postId: page.meta.nextCursor } : null;
  return { ...page, data, meta: { ...page.meta, nextCursor } };
}
