/** Keeps a just-published card visible in Shuffle until the member deliberately navigates away. */
export function resolveFeedCardIndex(cards, currentIndex, activeCategory, featuredPostId) {
  if (!cards?.length) return 0;
  if (activeCategory === 'ALL' && featuredPostId) {
    const featuredIndex = cards.findIndex((card) => card.id === featuredPostId);
    if (featuredIndex >= 0) return featuredIndex;
  }
  return ((currentIndex % cards.length) + cards.length) % cards.length;
}

// One public greeting, once per browser and account. The same RLS-checked
// feed query used for shared links still decides whether the photo is visible.
const newYearId = '48588bab-91a2-4887-8d6f-a3b3874986ec';
const greetingKey = userId => 'facs_greeting_2027:' + userId;

export function newYearEntry(userId, storage, now = Date.now()) {
  if (!userId || now < Date.parse('2026-12-31T09:00:52Z') || now >= Date.parse('2027-01-04T00:00:00+09:00')) return null;
  try {
    const local = storage ?? window.localStorage;
    return !local.getItem(greetingKey(userId)) ? newYearId : null;
  } catch { return null; }
}

export function markGreetingSeen(userId, id, storage) {
  if (id !== newYearId || !userId) return;
  try { (storage ?? window.localStorage).setItem(greetingKey(userId), '1'); } catch { /* Private browsing. */ }
}
