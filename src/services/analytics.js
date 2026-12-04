import { isAnalyticsQaSession } from './analyticsAudience.js';
import { supabase } from './supabaseClient.js';
import { trackGa4Event } from './ga4.js';
import { isLocalQaAccountMode } from './localQaAccounts.js';

/** The detailed event trail is useful for local QA, but is not needed in production browsers. */
const STORAGE_KEY = 'facs_analytics_v1';
const SESSION_KEY = 'facs_analytics_session_v1';
const MAX_EVENTS = 500;

/** 정의: 허용된 제품 이벤트만 저장해 화면 문구·사용자 입력·사진 URL 등 식별 가능 데이터를 수집하지 않는다. */
export const ANALYTICS_EVENT = {
  RATING_FEED_VIEWED: 'rating_feed_viewed',
  RATING_PROMPT_STARTED: 'rating_prompt_started',
  RATING_VOTE_SAVED: 'rating_vote_saved',
  RATING_SKIPPED: 'rating_skipped',
  RATING_RETURNED: 'rating_returned',
  RATING_SESSION_COMPLETED: 'rating_session_completed',
  VISITOR_OPENED: 'visitor_opened',
  SIGNUP_COMPLETED: 'signup_completed', // Legacy server series: completed authenticated entry, not new accounts.
  AUTHENTICATED_ENTRY: 'authenticated_entry',
  FIRST_VOTE: 'first_vote',
  VOTE_COMPLETED: 'vote_completed',
  UPLOAD_OPENED: 'upload_opened',
  MEDIA_SELECTED: 'media_selected',
  PUBLISH_ATTEMPTED: 'publish_attempted',
  UPLOAD_COMPLETED: 'upload_completed',
  RESULT_VIEWED: 'result_viewed',
  SHARE_REQUESTED: 'share_requested',
  BOOST_REQUESTED: 'boost_requested',
};

/** The server accepts only funnel milestones. Supporting product telemetry stays local. */
const SERVER_EVENT_NAMES = new Set([
  ANALYTICS_EVENT.VISITOR_OPENED,
  ANALYTICS_EVENT.SIGNUP_COMPLETED,
  ANALYTICS_EVENT.FIRST_VOTE,
  ANALYTICS_EVENT.UPLOAD_OPENED,
  ANALYTICS_EVENT.MEDIA_SELECTED,
  ANALYTICS_EVENT.PUBLISH_ATTEMPTED,
  ANALYTICS_EVENT.UPLOAD_COMPLETED,
  ANALYTICS_EVENT.RESULT_VIEWED,
]);

function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/** An anonymous, browser-session identifier; it is never derived from auth, email, or device data. */
export function getAnalyticsSessionId(storage = globalThis.sessionStorage) {
  try {
    const existing = storage?.getItem(SESSION_KEY);
    if (isUuid(existing)) return existing;
    const next = globalThis.crypto?.randomUUID?.();
    if (!isUuid(next)) return null;
    storage?.setItem(SESSION_KEY, next);
    return next;
  } catch { return null; }
}

/** Sends no client timestamp or free-form properties; PostgreSQL supplies the canonical time. */
export async function recordAnalyticsEvent(name, { postId = null, client = supabase, sessionId = getAnalyticsSessionId() } = {}) {
  if (!SERVER_EVENT_NAMES.has(name) || !isUuid(sessionId) || (postId !== null && !isUuid(postId)) || !client?.rpc) return false;
  const { error } = await client.rpc('record_classified_analytics_event', {
    input_event_name: name,
    input_session_id: sessionId,
    input_post_id: postId,
    input_is_qa: isAnalyticsQaSession(),
  });
  return !error;
}

function readEvents() {
  if (typeof window === 'undefined') return [];
  if (!isLocalQaAccountMode()) {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
    return [];
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) ?? '[]';
    const events = JSON.parse(stored);
    return Array.isArray(events) ? events : [];
  } catch { return []; }
}

/** @param {keyof typeof ANALYTICS_EVENT | string} name @param {{ postId?: string, category?: string, evaluationType?: string, locale?: string, source?: string }} [properties] */
export function trackEvent(name, properties = {}) {
  if (typeof window === 'undefined') return;
  const event = { name, occurredAt: new Date().toISOString(), properties };
  const events = readEvents();
  if (isLocalQaAccountMode()) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...events, event].slice(-MAX_EVENTS))); } catch { /* Storage may be unavailable. */ }
    window.dispatchEvent(new CustomEvent('facs:analytics', { detail: event }));
  }
  // The GA4 adapter requires a configured measurement ID and sends only the
  // bounded event name, never local QA properties or IDs.
  const ratingType = properties.evaluationType === 'NUMERIC_AGE' ? 'age'
    : properties.category === 'SocialProfile' ? 'profile'
    : ['Outfit', 'Work', 'Date', 'Fitness'].includes(properties.category) ? 'outfit'
    : properties.evaluationType ? 'other' : undefined;
  trackGa4Event(name, { locale: properties.locale, ratingType });
  // Analytics must never delay a vote, upload, or navigation. The adapter only
  // receives the optional server post UUID, never the local QA properties.
  void recordAnalyticsEvent(name === ANALYTICS_EVENT.AUTHENTICATED_ENTRY ? ANALYTICS_EVENT.SIGNUP_COMPLETED : name, { postId: properties.postId }).catch(() => {});
}

/** 정의: 개발·QA에서 퍼널 순서만 점검할 수 있는 읽기 전용 스냅샷이다. */
export function getAnalyticsSnapshot() { return readEvents(); }
