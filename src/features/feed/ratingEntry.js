import { isFeedPostAvailable } from '../growth/availability.js';

// The waiting list only includes posts with at most ten ratings. A member
// coming from practice can also rate older, popular posts in the regular feed.
export async function ratingEntryPage({ userId, cursor, loadPage, loadVotes, preferProfile = false }) {
  const mode = cursor?.mode ?? 'waiting';
  const profile = cursor?.profile ?? preferProfile;
  const page = await loadPage({
    mode, cursor: cursor?.postId ?? null, ...(profile && { category: 'SocialProfile' }),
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
    return ratingEntryPage({ userId, cursor: { mode: 'all', profile }, loadPage, loadVotes });
  }
  if (profile && !data.length && !page.meta.hasMore) {
    return ratingEntryPage({ userId, loadPage, loadVotes });
  }
  // Once the profile list runs out, continue with the remaining categories.
  const nextCursor = page.meta.nextCursor ? { mode, profile, postId: page.meta.nextCursor }
    : profile ? { mode: 'waiting', profile: false } : null;
  return { ...page, data, meta: { ...page.meta, hasMore: Boolean(nextCursor), nextCursor } };
}
