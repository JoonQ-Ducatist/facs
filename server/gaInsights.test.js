import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gaInsightRequests, summarizeGaInsights } from './gaInsights.js';

const row = (names, numbers) => ({ dimensionValues: names.map(value => ({ value })), metricValues: numbers.map(value => ({ value })) });

test('GA insight requests include bounded periods, channel sessions, context, and an ordered closed funnel', () => {
  const report = gaInsightRequests(30);
  assert.throws(() => gaInsightRequests(8), /INPUT/);
  assert.deepEqual(report.social.dimensions, report.channels.dimensions);
  const [audience, campaign] = report.social.dimensionFilter.andGroup.expressions;
  assert.equal(campaign.filter.fieldName, 'sessionCampaignName');
  assert.equal(audience.andGroup.expressions[1].filter.stringFilter.value, 'external');
  const events = audience.andGroup.expressions[0].filter.inListFilter.values;
  for (const name of ['social_landing','guest_demo_opened','guest_demo_answered','first_vote']) {
    assert.ok(events.includes(name));
  }
  assert.deepEqual(report.channels.dateRanges, [{startDate:'30daysAgo',endDate:'yesterday'}]);
  assert.ok(report.totals.dimensionFilter.andGroup.expressions[0].filter.inListFilter.values.includes('rating_followup_unavailable'));
  const external = report.totals.dimensionFilter.andGroup.expressions[0].filter.inListFilter.values;
  assert.equal(external.filter(name => name.startsWith('external_profile_')).length, 6);
  assert.deepEqual(report.context.dimensions.map(d => d.name), ['customEvent:facs_locale','customEvent:facs_rating_type','eventName']);
  assert.equal(report.funnel.funnel.isOpenFunnel, false);
  for (const [key, source] of [['funnelProfileFriend', 'friend'], ['funnelProfileDirect', 'direct']]) {
    const steps = report[key].funnel.steps;
    assert.deepEqual(steps.map(step => step.name), [
      'profile_' + source + '_opened', 'profile_practice_answered', 'profile_practice_signin',
      'profile_practice_authenticated', 'profile_practice_first_saved',
    ]);
    assert.ok(steps.every(step => step.filterExpression.funnelEventFilter.funnelParameterFilterExpression.funnelParameterFilter.stringFilter.value === 'external'));
  }
  assert.equal(report.totals.dimensionFilter.andGroup.expressions[1].filter.fieldName, 'customEvent:facs_audience');
  assert.equal(report.funnelGuest.funnel.steps[0].filterExpression.funnelEventFilter.funnelParameterFilterExpression.funnelParameterFilter.stringFilter.value, 'external');
  assert.deepEqual(report.funnelViral.funnel.steps.map(s => s.filterExpression.funnelEventFilter.eventName), ['invite_opened','invite_response_saved','invite_own_photo_clicked','invite_referral_claimed','first_vote']);
  assert.ok(report.totals.dimensionFilter.andGroup.expressions[0].filter.inListFilter.values.includes('result_card_created'));
  for (const [section, guide] of [['funnelInterview','interview'], ['funnelDate','date'], ['funnelComparison','comparison']]) {
    assert.equal(report[section].funnel.steps[0].filterExpression.funnelEventFilter.eventName, guide + '_guide_viewed');
  }
  assert.deepEqual(report.funnel.funnel.steps.map(s => s.filterExpression.funnelEventFilter.eventName), [
    'profile_guide_viewed','profile_guide_practice_clicked','guest_demo_answered','first_vote',
  ]);
});

test('GA insight summary keeps missing, limited, and zero rows distinct', () => {
  const model = summarizeGaInsights({
    totals: { rows: [row(['first_vote'], ['0'])] },
    channels: { metadata: { subjectToThresholding:true }, rows: [row(['youtube / organic_video','en-first','first_vote'], ['2','1'])] },
    funnel: { funnelTable: { metricHeaders:[{name:'activeUsers'}], rows: [row(['1. profile_guide_viewed'], ['3'])] } },
  });
  assert.equal(model.totals.find(e => e.name === 'first_vote').count, 0);
  assert.equal(model.totals.find(e => e.name === 'rating_followup_saved').count, null);
  assert.equal(model.limited.channels, true);
  assert.deepEqual(model.channels[0], {source:'youtube / organic_video',campaign:'en-first',event:'first_vote',events:2,sessions:1});
  assert.equal(model.funnel[0].users, 3);
  assert.equal(model.funnel[1].users, null);
  assert.equal(model.guideFunnels.interview.steps, null);
  assert.equal(model.guideFunnels.profile.steps[0].users, 3);
  assert.equal(model.context, null);
});

test('invite activation SQL restricts owners, requires admins for aggregates, and counts mature links only', async () => {
  const migration = await readFile(new URL('../supabase/migrations/202612030001_invite_activation_metrics.sql', import.meta.url),'utf8');
  assert.match(migration,/test.owner_id = auth.uid\(\)/);
  assert.match(migration,/analytics_account_is_internal\(auth.uid\(\)\)/);
  assert.match(migration,/role = 'admin'\) then/);
  assert.match(migration,/feedback_member_eligible\(test.owner_id\)/);
  assert.match(migration,/issued.created_at <= now\(\) - interval '24 hours' as matured/);
  assert.match(migration,/on conflict \(invite_id\) do nothing/i);
  assert.doesNotMatch(migration,/token_hash|visitor_hash|choice/);
});
