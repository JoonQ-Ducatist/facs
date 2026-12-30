import { socialCampaigns } from './socialCampaigns.js';
import { localeHome } from './locale.js';
import { isAnalyticsQaSession } from './analyticsAudience.js';

const EXTERNAL_PROFILE_EVENTS = new Set([
  'external_profile_opened', 'external_profile_selected', 'external_profile_share_requested', 'external_profile_share_handoff', 'external_profile_friend_opened', 'external_profile_site_clicked',
]);
const EVENT_NAMES = new Set([
  'social_landing',
  'practice_share_requested', 'practice_share_handoff', 'practice_friend_opened', 'practice_friend_answered',
  'guide_practice_answered', 'guide_practice_signin', 'first_rating_next_clicked', 'first_rating_upload_clicked',
  'otp_failed','email_request_failed','oauth_start_failed','publish_failed','safety_report_submit',
  ...EXTERNAL_PROFILE_EVENTS,
  'profile_friend_opened', 'profile_direct_opened', 'profile_practice_answered',
  'profile_practice_signin', 'profile_practice_authenticated', 'profile_practice_first_saved',
  'comparison_guide_viewed','comparison_guide_practice_clicked','interview_guide_viewed','interview_guide_practice_clicked','date_guide_viewed','date_guide_practice_clicked','profile_guide_viewed','profile_guide_practice_clicked','authenticated_entry','guest_demo_opened','guest_demo_answered','guest_demo_signin_clicked','participation_barrier_photo','participation_barrier_privacy','participation_barrier_rating','participation_barrier_access','participation_barrier_browse','rating_feed_viewed','rating_prompt_started','rating_vote_saved','rating_skipped','rating_returned','rating_session_completed','rating_followup_opened','rating_followup_unavailable','rating_followup_saved','visitor_opened', 'signup_completed', 'first_vote', 'vote_completed', 'upload_opened', 'media_selected', 'publish_attempted', 'upload_completed', 'result_viewed', 'share_requested', 'boost_requested', 'invite_link_created', 'invite_share_requested', 'invite_share_handoff', 'invite_opened', 'invite_response_saved', 'invite_own_photo_clicked', 'invite_other_ratings_clicked', 'invite_referral_claimed', 'result_card_created', 'result_card_save_requested', 'result_card_share_requested', 'result_card_share_handoff']);
const INTERVIEW_GUIDE_PATH = /^(?:\/(?:ko|zh|es))?\/guides\/what-to-wear-to-a-job-interview(?:\.html|\/)?$/;
const DATE_GUIDE_PATH = /^(?:\/(?:ko|zh|es))?\/guides\/what-to-wear-on-a-first-date(?:\.html|\/)?$/;
const INTERVIEW_DEMO_PATH = /^\/(?:ko\/?|zh\/?|es\/?)?$/;
const INTERVIEW_CAMPAIGN = 'interview_outfit_20261213';
const INTERVIEW_CHANNEL_MEDIA = new Map([
  ['threads', 'organic_social'],
  ['instagram', 'organic_social'],
  ['youtube', 'organic_social'],
  ['pinterest', 'organic_social'],
  ['tumblr', 'organic_social'],
  ['tiktok', 'organic_video'],
  ['producthunt', 'community'],
  ['reddit', 'community'],
  ['github', 'community'],
]);
const INTERVIEW_EVENTS = new Set([
  'interview_guide_viewed',
  'interview_guide_practice_clicked',
  'guest_demo_opened',
  'guest_demo_answered',
  'guest_demo_signin_clicked',
]);
const DATE_EVENTS = new Set(['date_guide_viewed', 'date_guide_practice_clicked', 'guest_demo_opened', 'guest_demo_answered', 'guest_demo_signin_clicked']);
const PRODUCTION_HOSTS = new Set(['www.factsmack.com', 'factsmack.com']);

function productionOrigin(windowRef) {
  try {
    const url = new URL(windowRef?.location?.origin);
    return url.protocol === 'https:' && PRODUCTION_HOSTS.has(url.hostname) ? url.origin : null;
  } catch { return null; }
}

function referralOrigin(documentRef) {
  try {
    const url = new URL(documentRef?.referrer);
    return ['https:', 'http:'].includes(url.protocol) ? `${url.origin}/` : '';
  } catch { return ''; }
}

function isAuthReferral(documentRef) {
  try {
    return ['accounts.google.com', 'accounts.google.co.kr', 'rrcntobfmxlwbbjtlbge.supabase.co'].includes(new URL(documentRef?.referrer).hostname);
  } catch { return false; }
}

function measurementId(environment = import.meta.env ?? {}) {
  const value = String(environment.VITE_GA_MEASUREMENT_ID ?? '').trim();
  return /^G-[A-Z0-9]+$/i.test(value) ? value : null;
}

function interviewCampaignFields(location) {
  const path = location?.pathname;
  const query = new URLSearchParams(location?.search);
  if (!INTERVIEW_GUIDE_PATH.test(path) && !(INTERVIEW_DEMO_PATH.test(path) && query.get('demo') === 'interview')) return {};

  const source = query.get('utm_source');
  const medium = query.get('utm_medium');
  const campaign = query.get('utm_campaign');
  if (campaign === INTERVIEW_CAMPAIGN && INTERVIEW_CHANNEL_MEDIA.get(source) === medium) {
    return { campaign_source: source, campaign_medium: medium, campaign_name: campaign };
  }
  if (source === 'github' && medium === 'community' && campaign === 'interview_zh_20261213' && path.startsWith('/zh/')) {
    return { campaign_source: source, campaign_medium: medium, campaign_name: campaign };
  }
  return {};
}

function dateCampaignFields(location) {
  const path = location?.pathname;
  const query = new URLSearchParams(location?.search);
  if (!DATE_GUIDE_PATH.test(path) && !(INTERVIEW_DEMO_PATH.test(path) && query.get('demo') === 'date')) return {};
  const source = query.get('utm_source');
  const medium = query.get('utm_medium');
  const campaign = query.get('utm_campaign');
  if (campaign === 'first_date_outfit_20261219' && INTERVIEW_CHANNEL_MEDIA.get(source) === medium) {
    return { campaign_source: source, campaign_medium: medium, campaign_name: campaign };
  }
  return {};
}

// Explicit campaign combinations published by the team. Never forward arbitrary UTM text.
const PHOTO_FIRST_MEDIA = new Map([...INTERVIEW_CHANNEL_MEDIA, ['tiktok', 'organic_social']]);
const RECENT_CAMPAIGNS = new Map([
  ['photo_first_20261221', PHOTO_FIRST_MEDIA],
  ['profile_friend_20261225', new Map(['threads','tumblr','pinterest','github','bluesky','medium','reddit'].map(source => [source, 'interactive_card']))],
  ['profile_photo_choice_20261221', new Map([['github', 'interactive_card'], ['medium', 'interactive_card']])],
  ['profile_tools_20261230', new Map([['ignlab', 'directory'], ['freenosignup', 'directory']])],
  ['guest_outfit_20261221', new Map([['techtools_launchpad', 'directory']])],
  ['guest_outfit_20261220', new Map([['free5', 'banner']])],
  ['embed_readme_20261220', new Map([['github', 'banner']])],
]);

// Only the approved links can attach attribution. Keep it across the sign-in
// redirect for this tab, never forward the raw URL or authentication data.
const SOCIAL_KEY = 'facs_social_campaign_v1';
const SOCIAL_WINDOW = 30 * 60 * 1000;

function socialCampaign(windowRef) {
  const location = windowRef?.location;
  const params = new URLSearchParams(location?.search);
  const campaign = params.get('utm_campaign');
  const entry = socialCampaigns.get(campaign);
  const source = entry?.source;
  const locale = entry?.locale ?? 'en';
  const medium = source === 'reddit' ? 'comment' : 'social';
  const storage = windowRef?.sessionStorage;
  if (source && location?.pathname === localeHome(locale) && params.get('utm_source') === source
    && params.get('utm_medium') === medium
    && (params.get('locale') ?? (locale === 'en' ? null : locale)) === locale
    && (!entry.demo || params.get('demo') === entry.demo)) {
    try {
      const stored = JSON.parse(storage?.getItem(SOCIAL_KEY) || 'null');
      if (stored?.campaign !== campaign || stored.until <= Date.now()) {
        storage?.setItem(SOCIAL_KEY, JSON.stringify({campaign, until:Date.now()+SOCIAL_WINDOW}));
      }
    } catch { /* The current link still works when storage is disabled. */ }
    return { campaign_source:source, campaign_medium:medium, campaign_name:campaign };
  }
  if (params.has('utm_campaign') || params.has('utm_source') || params.has('utm_medium')) {
    try { storage?.removeItem(SOCIAL_KEY); } catch { /* No persistence. */ }
    return {};
  }
  if (!['/', '/ko/', '/es/', '/zh/', '/auth/callback'].includes(location?.pathname)) return {};
  try {
    const stored = JSON.parse(storage?.getItem(SOCIAL_KEY) || 'null');
    const savedSource = socialCampaigns.get(stored?.campaign)?.source;
    if (savedSource && stored.until > Date.now() && stored.until <= Date.now()+SOCIAL_WINDOW) {
      return { campaign_source:savedSource, campaign_medium:savedSource==='reddit'?'comment':'social', campaign_name:stored.campaign };
    }
    storage?.removeItem(SOCIAL_KEY);
  } catch { /* No persistence. */ }
  return {};
}

function recentCampaignFields(location) {
  if (!INTERVIEW_DEMO_PATH.test(location?.pathname) && !INTERVIEW_GUIDE_PATH.test(location?.pathname)
    && !DATE_GUIDE_PATH.test(location?.pathname) && !/^(?:\/(?:ko|zh|es))?\/guides\/how-to-choose-a-profile-photo(?:\.html|\/)?$/.test(location?.pathname)) return {};
  const query = new URLSearchParams(location?.search);
  const source = query.get('utm_source');
  const medium = query.get('utm_medium');
  const campaign = query.get('utm_campaign');
  if (RECENT_CAMPAIGNS.get(campaign)?.get(source) !== medium || !medium) return {};
  const content = query.get('utm_content');
  return { campaign_source: source, campaign_medium: medium, campaign_name: campaign,
    ...(['ko', 'en', 'zh', 'es', 'issue73', 'desarrolloweb'].includes(content) ? { campaign_content: content } : {}) };
}

export function campaignFields(windowRef, documentRef) {
  const path = windowRef?.location?.pathname;
  if (isAuthReferral(documentRef)) return {};
  const social = socialCampaign(windowRef);
  if (social.campaign_source) return social;
  const recent = recentCampaignFields(windowRef?.location);
  if (recent.campaign_source) return recent;
  const date = dateCampaignFields(windowRef?.location);
  if (date.campaign_source) return date;
  const interview = interviewCampaignFields(windowRef?.location);
  if (interview.campaign_source || INTERVIEW_GUIDE_PATH.test(path)) return interview;
  const chinese = ['/zh', '/zh/', '/zh/guides/how-to-choose-a-profile-photo', '/zh/guides/how-to-choose-a-profile-photo.html'].includes(path);
  const spanish = ['/es', '/es/', '/es/guides/how-to-choose-a-profile-photo', '/es/guides/how-to-choose-a-profile-photo.html'].includes(path);
  if (!chinese && !spanish && !['/', '/ko/', '/ko', '/ko/guides/how-to-choose-a-profile-photo', '/ko/guides/how-to-choose-a-profile-photo.html', '/guides/how-to-choose-a-profile-photo', '/guides/how-to-choose-a-profile-photo.html'].includes(path)) return {};
  const query = new URLSearchParams(windowRef.location.search);
  const referrer = referralOrigin(documentRef);
  const source = query.get('utm_source');
  const campaign = query.get('utm_campaign');
  if (chinese) {
    if (['threads', 'pinterest'].includes(source)
      && query.get('utm_medium') === 'organic_social' && campaign === 'zh_work_profile_20261205') {
      return { campaign_source: source, campaign_medium: 'organic_social', campaign_name: campaign };
    }
    if (['https://www.baidu.com/', 'https://m.baidu.com/'].includes(referrer)
      || (source === 'baidu' && query.get('utm_medium') === 'organic' && query.get('demo') === 'profile')) {
      return { campaign_source: 'baidu', campaign_medium: 'organic' };
    }
  }
  if (['threads', 'pinterest', 'tumblr', 'instagram'].includes(source)
    && query.get('utm_medium') === 'organic_social' && campaign === 'work_profile_photo_20261203') {
    return { campaign_source: source, campaign_medium: 'organic_social', campaign_name: campaign };
  }
  if ((source === 'google' && query.get('utm_medium') === 'organic' && query.get('demo') === 'profile') || ['https://www.google.com/', 'https://www.google.co.kr/'].includes(referrer)) {
    return { campaign_source: 'google', campaign_medium: 'organic' };
  }
  if (query.get('utm_source') === 'youtube') {
    if (query.get('utm_medium') === 'organic' && query.get('utm_campaign') === 'en-first' && query.get('utm_content') === 'channel-profile') {
      return { campaign_source: 'youtube', campaign_medium: 'organic_video', campaign_name: 'en-first', campaign_content: 'channel-profile' };
    }
    if (query.get('utm_medium') === 'organic_video' && query.get('utm_campaign') === 'guest_rating_popup_20261129') {
      return { campaign_source: 'youtube', campaign_medium: 'organic_video', campaign_name: 'guest_rating_popup_20261129' };
    }
  }
  if (['https://www.youtube.com/', 'https://m.youtube.com/', 'https://youtube.com/', 'https://youtu.be/'].includes(referrer)) {
    return { campaign_source: 'youtube', campaign_medium: 'organic_video', campaign_name: 'youtube_referral' };
  }
  if ((source === 'naver' && query.get('utm_medium') === 'organic' && query.get('demo') === 'profile') || ['https://search.naver.com/', 'https://m.search.naver.com/'].includes(referrer)) {
    return { campaign_source: 'naver', campaign_medium: 'organic' };
  }
  return {};
}

/** Loads privacy-reduced GA4 and never supplies email, handles, media URLs, or member IDs. */
export function initializeGa4({ environment = import.meta.env ?? {}, documentRef = globalThis.document, windowRef = globalThis.window } = {}) {
  const id = measurementId(environment);
  const blocked = windowRef?.__facsAnalyticsBlocked !== false || isAnalyticsQaSession(windowRef);
  try { if (id && windowRef) windowRef[`ga-disable-${id}`] = blocked; } catch { return false; }
  if (blocked) return false;
  const origin = productionOrigin(windowRef);
  if (!id || !documentRef?.head || !origin) return false;
  try {
    windowRef.dataLayer ??= [];
    windowRef.gtag ??= function gtag() { windowRef.dataLayer.push(arguments); };
    if (!documentRef.querySelector(`script[data-facs-ga4="${id}"]`)) {
      const script = documentRef.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      script.dataset.facsGa4 = id;
      documentRef.head.append(script);
      windowRef.gtag('js', new Date());
      windowRef.gtag('config', id, {
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        send_page_view: true,
        page_location: `${origin}/`,
        page_title: 'FACt.Smack',
        facs_audience: 'external',
        page_referrer: isAuthReferral(documentRef) ? '' : referralOrigin(documentRef),
        ...(isAuthReferral(documentRef) ? { ignore_referrer: true } : campaignFields(windowRef, documentRef)),
      });
    }
    return true;
  } catch { return false; }
}

/** Emits only a bounded product milestone with no free-form or identifying properties. */
export function trackGa4Event(name, { environment = import.meta.env ?? {}, windowRef = globalThis.window, locale, ratingType, channel } = {}) {
  if (!EVENT_NAMES.has(name) || !initializeGa4({ environment, windowRef, documentRef: windowRef?.document })) return false;
  try {
    const dimensions = { facs_audience: 'external' };
    const social = socialCampaign(windowRef);
    if (name === 'social_landing' && !social.campaign_name) return false;
    if (!isAuthReferral(windowRef.document)) {
      Object.assign(dimensions, recentCampaignFields(windowRef.location));
      if (INTERVIEW_EVENTS.has(name)) Object.assign(dimensions, interviewCampaignFields(windowRef.location));
      if (DATE_EVENTS.has(name)) Object.assign(dimensions, dateCampaignFields(windowRef.location));
    }
    Object.assign(dimensions, social);
    if (EXTERNAL_PROFILE_EVENTS.has(name) && ['threads', 'tumblr', 'pinterest', 'github', 'bluesky', 'medium', 'reddit'].includes(channel)) {
      dimensions.campaign_source = channel;
      dimensions.campaign_medium = 'interactive_card';
      dimensions.campaign_name = 'profile_friend_20261225';
    }
    if (['en', 'ko', 'zh', 'es'].includes(locale)) dimensions.facs_locale = locale;
    if (['outfit', 'age', 'profile', 'other'].includes(ratingType)) dimensions.facs_rating_type = ratingType;
    windowRef.gtag('event', name, dimensions);
    if (name === 'first_vote' && social.campaign_name) {
      try { windowRef.sessionStorage?.removeItem(SOCIAL_KEY); } catch { /* No persistence. */ }
    }
    if (ratingType === 'profile') {
      const query = new URLSearchParams(windowRef.location.search);
      const profileEvent = {
        guest_demo_opened: query.get('via') === 'friend' && query.get('demo') === 'profile'
          ? 'profile_friend_opened' : 'profile_direct_opened',
        guest_demo_answered: 'profile_practice_answered',
        guest_demo_signin_clicked: 'profile_practice_signin',
      }[name];
      if (profileEvent) windowRef.gtag('event', profileEvent, dimensions);
    }
    // The first vote is also a completed vote. Keep the existing milestone and
    // total-vote series without adding properties or touching server analytics.
    if (name === 'first_vote') windowRef.gtag('event', 'vote_completed', dimensions);
    return true;
  } catch { return false; }
}
