import { isFeedPostAvailable } from '../growth/availability.js';

// The waiting list only includes posts with at most ten ratings. A member
// coming from practice can also rate older, popular posts in the regular feed.
export async function ratingEntryPage({ userId, cursor, loadPage, loadVotes, preferProfile = false, preferWork = false }) {
  const mode = cursor?.mode ?? 'waiting';
  const profile = cursor?.profile ?? preferProfile;
  const work = !profile && (cursor?.work ?? (!cursor && preferWork));
  const page = await loadPage({
    mode, cursor: cursor?.postId ?? null, ...(profile && { category: 'SocialProfile' }), ...(work && { category: 'Work' }),
  });
  if (page.error) return page;

  const candidates = page.data.filter(card =>
    card.visibility === 'public' && card.authorId !== userId && !card.isMyUpload
    && isFeedPostAvailable(card) && card.media?.some(item => !item.unavailable)
  );
  const votes = candidates.length ? await loadVotes(candidates.map(card => card.id)) : { data: new Set() };
  if (votes.error) return votes;
  const data = candidates.filter(card => !votes.data.has(card.id));

  if (!cursor && !data.length && !page.meta.hasMore) {
    return ratingEntryPage({ userId, cursor: { mode: 'all', profile, ...(work && { work }) }, loadPage, loadVotes });
  }
  if ((profile || work) && !data.length && !page.meta.hasMore) {
    return ratingEntryPage({ userId, loadPage, loadVotes });
  }
  // Once the preferred category runs out, continue with the remaining categories.
  const nextCursor = page.meta.nextCursor ? { mode, profile, ...(work && { work }), postId: page.meta.nextCursor }
    : profile || work ? { mode: 'waiting', profile: false } : null;
  return { ...page, data, meta: { ...page.meta, hasMore: Boolean(nextCursor), nextCursor } };
}
