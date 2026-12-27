import { analyticsAccessToken } from './googleAccess.js';
import { EXTERNAL_ANALYTICS_POLICY, externalEventFilter, externalFunnelEvent } from './analyticsAudience.js';

const profilePracticeSteps = [
  'profile_practice_answered', 'profile_practice_signin', 'profile_practice_authenticated', 'profile_practice_first_saved',
];
export const GA_INSIGHT_EVENTS = [
  'social_landing',
  'practice_share_requested', 'practice_share_handoff', 'practice_friend_opened', 'practice_friend_answered',
  'guide_practice_answered', 'guide_practice_signin', 'first_rating_next_clicked', 'first_rating_upload_clicked',
  'otp_failed','email_request_failed','oauth_start_failed','publish_failed','safety_report_submit',
  'external_profile_opened', 'external_profile_selected', 'external_profile_share_requested', 'external_profile_share_handoff', 'external_profile_friend_opened', 'external_profile_site_clicked',
  'profile_friend_opened', 'profile_direct_opened', ...profilePracticeSteps,
  'comparison_guide_viewed', 'comparison_guide_practice_clicked',
  'interview_guide_viewed', 'interview_guide_practice_clicked',
  'date_guide_viewed', 'date_guide_practice_clicked',
  'profile_guide_viewed', 'profile_guide_practice_clicked', 'guest_demo_opened', 'guest_demo_answered',
  'guest_demo_signin_clicked', 'authenticated_entry', 'first_vote', 'vote_completed',
  'rating_feed_viewed', 'rating_prompt_started', 'rating_vote_saved', 'rating_skipped',
  'rating_followup_opened', 'rating_followup_unavailable', 'rating_followup_saved',
  'upload_opened', 'media_selected', 'publish_attempted', 'upload_completed', 'result_viewed',
  'invite_link_created', 'invite_share_requested', 'invite_share_handoff', 'invite_opened', 'invite_response_saved',
  'invite_own_photo_clicked', 'invite_other_ratings_clicked', 'invite_referral_claimed',
  'result_card_created', 'result_card_save_requested', 'result_card_share_requested', 'result_card_share_handoff',
];
const GUIDES = { funnel: 'profile', funnelInterview: 'interview', funnelDate: 'date', funnelComparison: 'comparison' };
const guideSteps = guide => [`${guide}_guide_viewed`, `${guide}_guide_practice_clicked`, 'guest_demo_answered', 'first_vote'];
const JOURNEYS = {
  funnelProfileFriend: ['profile_friend_opened', ...profilePracticeSteps],
  funnelProfileDirect: ['profile_direct_opened', ...profilePracticeSteps],
  funnelGuest: ['guest_demo_opened', 'guest_demo_answered', 'guest_demo_signin_clicked', 'authenticated_entry', 'first_vote'],
  funnelRating: ['first_vote', 'rating_followup_opened', 'rating_followup_saved'],
  funnelUpload: ['upload_opened', 'media_selected', 'publish_attempted', 'upload_completed'],
  funnelViral: ['invite_opened', 'invite_response_saved', 'invite_own_photo_clicked', 'invite_referral_claimed', 'first_vote'],
};
const FUNNEL_STEPS = { ...Object.fromEntries(Object.entries(GUIDES).map(([section, guide]) => [section, guideSteps(guide)])), ...JOURNEYS };

export function gaInsightRequests(days) {
  if (![7, 30].includes(days)) throw Error('INPUT');
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: 'yesterday' }];
  const dimensionFilter = externalEventFilter(GA_INSIGHT_EVENTS);
  const metrics = [{ name: 'eventCount' }];
  return {
    totals: { dateRanges, dimensions: [{ name: 'eventName' }], metrics, dimensionFilter },
    // GA4 campaignName is scoped to key events. Practice steps need the session campaign.
    social: {
      dateRanges, dimensions: [{ name: 'sessionSourceMedium' }, { name: 'sessionCampaignName' }, { name: 'eventName' }],
      metrics: [...metrics, { name: 'sessions' }],
      dimensionFilter: { andGroup: { expressions: [
        externalEventFilter(['social_landing','guest_demo_opened','guest_demo_answered','guest_demo_signin_clicked','authenticated_entry','first_vote']),
        { filter: { fieldName: 'sessionCampaignName', inListFilter: { values: [
          'lighting_1226','age_guess_1226','dating_3sec_1226','gym_mirror_1226','friends_lie_1226','rd_reply_1226',
        ] } } },
      ] } },
      limit: 50,
    },
    channels: {
      dateRanges, dimensions: [{ name: 'sessionSourceMedium' }, { name: 'sessionCampaignName' }, { name: 'eventName' }],
      metrics: [...metrics, { name: 'sessions' }], dimensionFilter, limit: 250,
      orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
    },
    context: {
      dateRanges, dimensions: [{ name: 'customEvent:facs_locale' }, { name: 'customEvent:facs_rating_type' }, { name: 'eventName' }],
      metrics, dimensionFilter, limit: 100,
    },
    daily: { dateRanges, dimensions: [{ name: 'date' }, { name: 'eventName' }], metrics, dimensionFilter, limit: 1000 },
    devices: { dateRanges, dimensions: [{ name: 'deviceCategory' }, { name: 'eventName' }], metrics, dimensionFilter, limit: 100 },
    ...Object.fromEntries(Object.entries(FUNNEL_STEPS).map(([section, steps]) => [section, {
      dateRanges,
      funnel: {
        isOpenFunnel: false,
        steps: steps.map((name, index) => ({
          name,
          ...(index ? { withinDurationFromPriorStep: '1800s' } : {}),
          filterExpression: externalFunnelEvent(name),
        })),
      },
    }])),
  };
}

function readMetric(value) {
  if (value == null || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function limited(report, table = report) {
  return Boolean(report?.metadata?.subjectToThresholding || table?.metadata?.subjectToThresholding
    || report?.metadata?.dataLossFromOtherRow || table?.metadata?.dataLossFromOtherRow
    || report?.metadata?.samplingMetadatas?.length || table?.metadata?.samplingMetadatas?.length
    || (table?.rowCount ?? 0) > (table?.rows?.length ?? 0));
}

export function summarizeGaInsights({ totals, social, channels, context, daily, devices, ...funnelReports }) {
  const dimensions = row => row.dimensionValues?.map(i => i.value) ?? [];
  const metric = (row, index = 0) => readMetric(row.metricValues?.[index]?.value);
  const countByEvent = new Map((totals?.rows ?? []).map(row => [dimensions(row)[0], metric(row)]));
  const funnels = Object.fromEntries(Object.entries(FUNNEL_STEPS).map(([section, names]) => {
    const report = funnelReports[section];
    const table = report?.funnelTable;
    const userMetric = table?.metricHeaders?.findIndex(metric => metric.name === 'activeUsers') ?? -1;
    const steps = new Map();
    for (const row of table?.rows ?? []) {
      const [step] = dimensions(row);
      if (step) steps.set(step.replace(/^\d+\.\s*/, ''), userMetric < 0 ? null : metric(row, userMetric));
    }
    return [section, { steps: table && userMetric >= 0 ? names.map(name => ({ name, users: steps.get(name) ?? null })) : null, limited: limited(report, table) }];
  }));
  const guideFunnels = Object.fromEntries(Object.entries(GUIDES).map(([section, guide]) => [guide, funnels[section]]));
  const groupedEvents = report => report ? (report.rows ?? []).flatMap(row => {
    const [group, event] = dimensions(row);
    return GA_INSIGHT_EVENTS.includes(event) ? [{ group, event, events: metric(row) }] : [];
  }) : null;
  return {
    audiencePolicy: EXTERNAL_ANALYTICS_POLICY,
    daily: groupedEvents(daily),
    devices: groupedEvents(devices),
    journeys: { profileFriend: funnels.funnelProfileFriend, profileDirect: funnels.funnelProfileDirect, guest: funnels.funnelGuest, rating: funnels.funnelRating, upload: funnels.funnelUpload, viral: funnels.funnelViral },
    totals: totals ? GA_INSIGHT_EVENTS.map(name => ({ name, count: countByEvent.get(name) ?? null })) : null,
    social: social ? (social.rows ?? []).flatMap(row => {
      const [source, campaign, event] = dimensions(row);
      return GA_INSIGHT_EVENTS.includes(event) ? [{ source, campaign, event, events: metric(row), sessions: metric(row, 1) }] : [];
    }) : null,
    channels: channels ? (channels.rows ?? []).flatMap(row => {
      const [source, campaign, event] = dimensions(row);
      return GA_INSIGHT_EVENTS.includes(event) ? [{ source, campaign, event, events: metric(row), sessions: metric(row, 1) }] : [];
    }) : null,
    context: context ? (context.rows ?? []).flatMap(row => {
      const [locale, ratingType, event] = dimensions(row);
      return GA_INSIGHT_EVENTS.includes(event) ? [{ locale, ratingType, event, events: metric(row) }] : [];
    }) : null,
    guideFunnels,
    funnel: guideFunnels.profile.steps,
    limited: { totals: limited(totals), channels: limited(channels), context: limited(context), daily: limited(daily), devices: limited(devices), funnel: guideFunnels.profile.limited },
  };
}

export async function loadGaInsights(days, env = process.env, fetcher = fetch) {
  const requests = gaInsightRequests(days);
  const property = String(env.GA4_PROPERTY_ID || '557370310');
  if (!/^\d+$/.test(property)) throw Error('UNAVAILABLE');
  const token = await analyticsAccessToken(env, fetcher);
  const results = await Promise.allSettled(Object.entries(requests).map(async ([section, body]) => {
    const method = section.startsWith('funnel') ? 'v1alpha:runFunnelReport' : 'v1beta:runReport';
    const [version, operation] = method.split(':');
    const response = await fetcher(`https://analyticsdata.googleapis.com/${version}/properties/${property}:${operation}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(7500),
    });
    if (!response.ok) throw Error('UNAVAILABLE');
    return [section, await response.json()];
  }));
  if (!results.some(result => result.status === 'fulfilled')) throw Error('UNAVAILABLE');
  return { ...summarizeGaInsights(Object.fromEntries(results.filter(result => result.status === 'fulfilled').map(result => result.value))), days, checkedAt: new Date().toISOString() };
}
