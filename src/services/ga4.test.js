import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignFields, initializeGa4, trackGa4Event } from './ga4.js';

test('GA4 rejects missing IDs and non-production origins before loading', () => {
  const documentRef = { head: { append() {} }, querySelector: () => null, createElement: () => ({ dataset: {} }) };
  const windowRef = { __facsAnalyticsBlocked: false, document: documentRef };
  assert.equal(initializeGa4({ environment: {}, documentRef, windowRef }), false);
  for (const origin of ['http://localhost:4173', 'https://product-test-abc-joonq-ducatist.vercel.app', 'https://factsmack.com.attacker.invalid', 'http://www.factsmack.com']) {
    windowRef.location = { origin };
    assert.equal(initializeGa4({ environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, documentRef, windowRef }), false);
  }
});

test('GA4 emits only allowed event names after its configuration gate', () => {
  const scripts = [];
  const documentRef = { referrer: 'https://accounts.google.com/o/oauth?email=private@example.test#token', head: { append: (script) => scripts.push(script) }, querySelector: () => scripts[0] ?? null, createElement: () => ({ dataset: {} }) };
  const calls = [];
  const windowRef = { __facsAnalyticsBlocked: false, document: documentRef, location: { origin: 'https://www.factsmack.com', pathname: '/auth/callback', search: '?code=secret', hash: '#access_token=secret' }, dataLayer: [], gtag: (...args) => calls.push(args) };
  assert.equal(trackGa4Event('upload_completed', { environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, windowRef }), true);
  assert.equal(trackGa4Event('email_entered', { environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, windowRef }), false);
  assert.equal(scripts.length, 1);
  assert.deepEqual(calls.at(-1), ['event', 'upload_completed', { facs_audience: 'external' }]);
  assert.equal(trackGa4Event('upload_opened', { environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, windowRef }), true);
  assert.deepEqual(calls.at(-1), ['event', 'upload_opened', { facs_audience: 'external' }]);
  assert.equal(trackGa4Event('first_vote', { environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, windowRef }), true);
  assert.deepEqual(calls.slice(-2), [['event', 'first_vote', { facs_audience: 'external' }], ['event', 'vote_completed', { facs_audience: 'external' }]]);
  for (const event of ['guest_demo_opened', 'guest_demo_answered', 'guest_demo_signin_clicked']) {
    assert.equal(trackGa4Event(event, { environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, windowRef }), true);
    assert.deepEqual(calls.at(-1), ['event', event, { facs_audience: 'external' }]);
  }
  assert.equal(calls.filter(([name]) => name === 'config').length, 1);
  assert.deepEqual(calls.find(([name]) => name === 'config'), ['config', 'G-TEST123', { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: true, page_location: 'https://www.factsmack.com/', page_title: 'FACt.Smack', facs_audience: 'external', page_referrer: '', ignore_referrer: true }]);
  assert.doesNotMatch(JSON.stringify(calls), /private@example|access_token|code=secret/);
});

test('GA4 preserves safe external referral origins and failures never escape to app actions', () => {
  const calls = [];
  const documentRef = { referrer: 'https://www.google.com/search?q=private', head: { append() {} }, querySelector: () => null, createElement: () => ({ dataset: {} }) };
  const windowRef = { __facsAnalyticsBlocked: false, document: documentRef, location: { origin: 'https://www.factsmack.com' }, gtag: (...args) => calls.push(args) };
  const environment = { VITE_GA_MEASUREMENT_ID: 'G-TEST123' };
  assert.equal(trackGa4Event('result_viewed', { environment, windowRef }), true);
  const config = calls.find(([name]) => name === 'config')[2];
  assert.equal(config.page_referrer, 'https://www.google.com/');
  assert.equal(config.ignore_referrer, undefined);
  documentRef.head.append = () => { throw new Error('blocked tag'); };
  assert.equal(trackGa4Event('result_viewed', { environment, windowRef }), false);
  documentRef.querySelector = () => ({});
  windowRef.gtag = () => { throw new Error('event blocked'); };
  assert.equal(trackGa4Event('upload_completed', { environment, windowRef }), false);
});

test('internal QA disables an already-loaded Google tag without sending further events',()=>{const environment={VITE_GA_MEASUREMENT_ID:'G-TEST123'};const calls=[];const documentRef={head:{append(){throw Error('must not load');}},querySelector:()=>({})};const windowRef={document:documentRef,location:{origin:'https://www.factsmack.com'},__facsAnalyticsBlocked:true,gtag:(...args)=>calls.push(args)};assert.equal(trackGa4Event('first_vote',{environment,windowRef}),false);assert.equal(windowRef['ga-disable-G-TEST123'],true);assert.equal(calls.length,0);windowRef.__facsAnalyticsBlocked=false;assert.equal(trackGa4Event('result_viewed',{environment,windowRef}),true);assert.equal(windowRef['ga-disable-G-TEST123'],false);});


test('allowlisted YouTube acquisition preserves sanitized GA4 config and milestone events', () => {
  const safeQuery = '?utm_source=youtube&utm_medium=organic_video&utm_campaign=guest_rating_popup_20261129';
  function record({ pathname = '/ko/', search = '', referrer = '' }) {
    const calls = [];
    let script;
    const documentRef = { referrer, head: { append(value) { script = value; } }, querySelector: () => script, createElement: () => ({ dataset: {} }) };
    const windowRef = { __facsAnalyticsBlocked: false, document: documentRef, location: { origin: 'https://www.factsmack.com', pathname, search, hash: '#private' }, gtag: (...args) => calls.push(args) };
    const environment = { VITE_GA_MEASUREMENT_ID: 'G-TEST123' };
    assert.equal(trackGa4Event('guest_demo_answered', { environment, windowRef }), true);
    assert.equal(trackGa4Event('first_vote', { environment, windowRef }), true);
    assert.equal(trackGa4Event('rating_followup_saved', { environment, windowRef }), true);
    assert.doesNotMatch(JSON.stringify(calls), /private|utm_term|utm_content/);
    assert.deepEqual(calls.at(-1), ['event', 'rating_followup_saved', { facs_audience: 'external' }]);
    return calls.find(([command]) => command === 'config')[2];
  }
  const tagged = record({ search: safeQuery + '&utm_term=private&utm_content=private' });
  assert.equal(tagged.campaign_name, 'guest_rating_popup_20261129');
  assert.equal(tagged.campaign_source, 'youtube');
  assert.equal(tagged.page_location, 'https://www.factsmack.com/');
  const liveChannel = record({ search: '?locale=en&utm_source=youtube&utm_medium=organic&utm_campaign=en-first&utm_content=channel-profile' });
  assert.equal(liveChannel.campaign_name, 'en-first');
  assert.equal(liveChannel.campaign_content, 'channel-profile');
  assert.equal(record({ referrer: 'https://www.youtube.com/redirect?x=private' }).campaign_name, 'youtube_referral');
  assert.equal(record({ referrer: 'https://m.search.naver.com/search.naver?query=private' }).campaign_source, 'naver');
  assert.equal(record({ referrer: 'https://www.google.com/search?q=private' }).page_referrer, 'https://www.google.com/');
  const localGoogleAuth = record({ referrer: 'https://accounts.google.co.kr/oauth/callback?code=private' });
  assert.equal(localGoogleAuth.page_referrer, '');
  assert.equal(localGoogleAuth.ignore_referrer, true);

  assert.equal(record({ search: '?utm_source=private' }).campaign_source, undefined);
  assert.equal(record({ search: safeQuery, pathname: '/feedback' }).campaign_source, undefined);
});


test('guide campaign and GA4 context allow only known marketing values', () => {
  const location = new URL('https://www.factsmack.com/guides/how-to-choose-a-profile-photo?utm_source=threads&utm_medium=organic_social&utm_campaign=work_profile_photo_20261203&utm_term=private');
  assert.deepEqual(campaignFields({ location }), {campaign_source:'threads',campaign_medium:'organic_social',campaign_name:'work_profile_photo_20261203'});
  location.searchParams.set('utm_campaign', 'private');
  assert.deepEqual(campaignFields({ location }), {});
  const calls = [];
  const documentRef = { head: { append() {} }, querySelector: () => ({}) };
  const windowRef = { __facsAnalyticsBlocked: false, document: documentRef, location, gtag: (...args) => calls.push(args) };
  const environment = { VITE_GA_MEASUREMENT_ID: 'G-TEST123' };
  trackGa4Event('profile_guide_viewed', { environment, windowRef, locale: 'en', ratingType: 'profile' });
  trackGa4Event('guest_demo_answered', { environment, windowRef, locale: 'private', ratingType: 'private', inviteId:'private' });
  assert.deepEqual(calls, [
    ['event', 'profile_guide_viewed', { facs_audience: 'external', facs_locale: 'en', facs_rating_type: 'profile' }],
    ['event', 'guest_demo_answered', { facs_audience: 'external' }],
  ]);
});

test('Chinese guide accepts known acquisition sources without forwarding arbitrary fields', () => {
  const origin = 'https://www.factsmack.com';
  const guide = '/zh/guides/how-to-choose-a-profile-photo';
  const exercise = '/zh/?demo=profile';
  const fields = (path, referrer) => campaignFields({ location: new URL(path, origin) }, { referrer });
  assert.deepEqual(fields(guide, 'https://m.baidu.com/s?wd=private'), { campaign_source: 'baidu', campaign_medium: 'organic' });
  assert.deepEqual(fields(exercise + '&utm_source=baidu&utm_medium=organic&utm_term=private'), { campaign_source: 'baidu', campaign_medium: 'organic' });
  assert.deepEqual(fields(exercise + '&utm_source=pinterest&utm_medium=organic_social&utm_campaign=zh_work_profile_20261205'), {
    campaign_source: 'pinterest', campaign_medium: 'organic_social', campaign_name: 'zh_work_profile_20261205',
  });
  assert.deepEqual(fields(guide + '?utm_source=pinterest&utm_medium=organic_social&utm_campaign=private'), {});
  assert.deepEqual(fields(guide, 'https://www.baidu.com.example.org/s'), {});
});

test('interview campaign survives each localized guide and demo path', () => {
  const origin = 'https://www.factsmack.com';
  const query = 'utm_source=reddit&utm_medium=community&utm_campaign=interview_outfit_20261213';
  const expected = { campaign_source: 'reddit', campaign_medium: 'community', campaign_name: 'interview_outfit_20261213' };
  for (const prefix of ['', '/ko', '/zh', '/es']) {
    const guide = new URL(`${prefix}/guides/what-to-wear-to-a-job-interview?${query}&utm_term=private`, origin);
    const demo = new URL(`${prefix}/?demo=interview&${query}&utm_content=private`, origin);
    assert.deepEqual(campaignFields({ location: guide }), expected);
    assert.deepEqual(campaignFields({ location: demo }), expected);
  }
  const legacy = new URL('/zh/?demo=interview&utm_source=github&utm_medium=community&utm_campaign=interview_zh_20261213', origin);
  assert.equal(campaignFields({ location: legacy }).campaign_name, 'interview_zh_20261213');
});

test('interview campaign stays limited to known values, routes, and events', () => {
  const origin = 'https://www.factsmack.com';
  const query = 'utm_source=threads&utm_medium=organic_social&utm_campaign=interview_outfit_20261213';
  const documentRef = { head: { append() {} }, querySelector: () => ({}) };
  const calls = [];
  const windowRef = { __facsAnalyticsBlocked: false, document: documentRef, gtag: (...args) => calls.push(args) };
  const environment = { VITE_GA_MEASUREMENT_ID: 'G-TEST123' };
  for (const [url, events] of [
    [`/es/guides/what-to-wear-to-a-job-interview?${query}`, ['interview_guide_viewed', 'interview_guide_practice_clicked']],
    [`/es/?demo=interview&${query}&utm_content=private`, ['guest_demo_opened', 'guest_demo_answered', 'guest_demo_signin_clicked']],
  ]) {
    windowRef.location = new URL(url, origin);
    for (const name of events) {
      assert.equal(trackGa4Event(name, { environment, windowRef, locale: 'es', ratingType: 'outfit' }), true);
      assert.deepEqual(calls.at(-1), ['event', name, {
        campaign_source: 'threads', campaign_medium: 'organic_social', campaign_name: 'interview_outfit_20261213',
        facs_audience: 'external', facs_locale: 'es', facs_rating_type: 'outfit',
      }]);
    }
  }
  trackGa4Event('first_vote', { environment, windowRef });
  assert.deepEqual(calls.at(-1), ['event', 'vote_completed', { facs_audience: 'external' }]);
  for (const url of [
    `/es/?${query}`, `/es/?demo=profile&${query}`, `/feedback?demo=interview&${query}`,
    `/es/?demo=interview&${query.replace('threads', 'private')}`,
    `/es/?demo=interview&${query.replace('organic_social', 'private')}`,
    `/es/?demo=interview&${query.replace('interview_outfit_20261213', 'private')}`,
  ]) {
    assert.deepEqual(campaignFields({ location: new URL(url, origin) }), {});
  }
  documentRef.referrer = 'https://accounts.google.com/oauth';
  assert.deepEqual(campaignFields(windowRef, documentRef), {});
  trackGa4Event('guest_demo_answered', { environment, windowRef });
  assert.deepEqual(calls.at(-1), ['event', 'guest_demo_answered', { facs_audience: 'external' }]);
  assert.doesNotMatch(JSON.stringify(calls), /private/);
});


test('first-date guide campaign tracks bounded four-language guide and practice events', async () => {
  const { readFile } = await import('node:fs/promises');
  const reportSource = await readFile(new URL('../../server/gaInsights.js', import.meta.url), 'utf8');
  const origin = 'https://www.factsmack.com';
  const query = 'utm_source=github&utm_medium=community&utm_campaign=first_date_outfit_20261219';
  const expected = {campaign_source:'github',campaign_medium:'community',campaign_name:'first_date_outfit_20261219'};
  const calls = [];
  const windowRef = {__facsAnalyticsBlocked:false,document:{head:{append(){}},querySelector:()=>({})},gtag:(...args)=>calls.push(args)};
  const environment = {VITE_GA_MEASUREMENT_ID:'G-TEST123'};
  for (const [locale,prefix] of [['en',''],['ko','/ko'],['zh','/zh'],['es','/es']]) {
    for (const [url,events] of [
      [prefix+'/guides/what-to-wear-on-a-first-date?'+query, ['date_guide_viewed','date_guide_practice_clicked']],
      [prefix+'/?demo=date&'+query, ['guest_demo_opened','guest_demo_answered']],
    ]) {
      windowRef.location = new URL(url+'&utm_content=private',origin);
      assert.deepEqual(campaignFields(windowRef),expected);
      for (const event of events) {
        assert.ok(reportSource.includes("'" + event + "'"));
        assert.ok(trackGa4Event(event,{environment,windowRef,locale,ratingType:'outfit'}));
        assert.deepEqual(calls.at(-1),['event',event,{...expected,facs_audience:'external',facs_locale:locale,facs_rating_type:'outfit'}]);
      }
    }
  }
  assert.deepEqual(campaignFields({location:new URL('/zh/?demo=interview&'+query,origin)}),{});
  assert.deepEqual(campaignFields({location:new URL('/zh/?demo=date&'+query.replace('github','private'),origin)}),{});
  assert.doesNotMatch(JSON.stringify(calls),/private/);
});

test('published recent campaign and all milestone data are classified without retaining arbitrary parameters',()=>{
 const calls=[];const documentRef={head:{append(){}},querySelector:()=>({})};
 const windowRef={document:documentRef,location:new URL('https://www.factsmack.com/zh/?demo=interview&utm_source=github&utm_medium=community&utm_campaign=photo_first_20261221&utm_content=issue73&utm_term=private'),gtag:(...args)=>calls.push(args)};
 const environment={VITE_GA_MEASUREMENT_ID:'G-TEST123'};
 assert.equal(trackGa4Event('first_vote',{environment,windowRef}),false);
 windowRef.__facsAnalyticsBlocked=false;
 assert.equal(trackGa4Event('first_vote',{environment,windowRef,locale:'zh'}),true);
 assert.equal(calls[0][2].campaign_name,'photo_first_20261221');assert.equal(calls[1][2].facs_audience,'external');assert.doesNotMatch(JSON.stringify(calls),/private/);
});

test('profile links distinguish friend and direct visits without forwarding the selected answer', () => {
  for (const via of ['friend', 'direct']) {
    const calls = [];
    const windowRef = {
      __facsAnalyticsBlocked: false,
      document: { head: {}, querySelector: () => ({}) },
      location: { origin: 'https://www.factsmack.com', pathname: '/ko/', search: '?demo=profile&via=' + via, hash: '#pick=B' },
      gtag: (...args) => calls.push(args),
    };
    const options = { windowRef, environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, ratingType: 'profile' };
    trackGa4Event('guest_demo_opened', options);
    assert.equal(calls.at(-1)[1], 'profile_' + via + '_opened');
    trackGa4Event('guest_demo_answered', options);
    assert.equal(calls.at(-1)[1], 'profile_practice_answered');
    assert.doesNotMatch(JSON.stringify(calls), /pick=|#|via=/);
    windowRef.__facsAnalyticsBlocked = true;
    assert.equal(trackGa4Event('profile_practice_first_saved', options), false);
  }
});

test('external profile steps accept only approved campaign attributes and exclude QA', () => {
  const calls = [];
  const windowRef = {
    __facsAnalyticsBlocked: false,
    document: { head: {}, querySelector: () => ({}) },
    location: { origin: 'https://www.factsmack.com', pathname: '/profile-metrics.html', search: '' },
    gtag: (...args) => calls.push(args),
  };
  const options = { windowRef, environment: { VITE_GA_MEASUREMENT_ID: 'G-TEST123' }, locale: 'ko', ratingType: 'profile' };
  for (const step of ['opened', 'selected', 'share_requested', 'share_handoff', 'friend_opened', 'site_clicked']) {
    assert.equal(trackGa4Event('external_profile_' + step, { ...options, channel: 'threads', choice: 'A' }), true);
    assert.equal(calls.at(-1)[2].campaign_source, 'threads');
  }
  assert.equal(trackGa4Event('external_profile_selected', { ...options, channel: 'private' }), true);
  assert.doesNotMatch(JSON.stringify(calls), /choice|private|pick=/);
  windowRef.location.search = '?qa=1';
  assert.equal(trackGa4Event('external_profile_opened', options), false);
});

test('social attribution binds approved links to a single tab and survives the login redirect', () => {
  const environment = { VITE_GA_MEASUREMENT_ID:'G-TEST123' };
  const calls = [];
  const saved = new Map();
  const sessionStorage = { getItem:k=>saved.get(k), setItem:(k,v)=>saved.set(k,v), removeItem:k=>saved.delete(k) };
  const document = {head:{append(){}},querySelector:()=>true,referrer:''};
  const windowRef = {document,sessionStorage,__facsAnalyticsBlocked:false,gtag:(...args)=>calls.push(args)};
  const track = name=>trackGa4Event(name,{environment,windowRef,locale:'en'});
  const origin = 'https://www.factsmack.com';
  for (const [source,medium,campaign,path = '/?locale=en'] of [
    ['threads','social','lighting_1226'], ['threads','social','age_guess_1226'],
    ['threads','social','dating_3sec_1226'], ['x','social','gym_mirror_1226'],
    ['x','social','friends_lie_1226'], ['reddit','comment','rd_reply_1226'],
    ['instagram','social','ig_cafe_20261227','/ko/?demo=date'],
    ['pinterest','social','pin_entrevista_20261227','/es/?demo=interview'],
    ['tumblr','social','tm_headshot_20261227','/?locale=en&demo=profile'],
    ['tiktok','social','tt_headshot_20261227','/?locale=en&demo=profile'],
    ['youtube','social','yt_work_20261227','/zh/?demo=outfit'],
  ]) {
    windowRef.location = new URL(path+'&utm_source='+source+'&utm_medium='+medium+'&utm_campaign='+campaign,origin);
    document.referrer = '';
    for (const name of ['social_landing','guest_demo_opened','guest_demo_answered','guest_demo_signin_clicked']) {
      assert.equal(track(name),true);
      assert.equal(calls.at(-1)[2].campaign_name,campaign);
    }
    windowRef.location = new URL('/auth/callback?code=private',origin);
    document.referrer = 'https://accounts.google.com/';
    assert.equal(track('authenticated_entry'),true);
    assert.equal(calls.at(-1)[2].campaign_name,campaign);
    windowRef.location = new URL(origin);
    assert.equal(track('first_vote'),true);
    assert.equal(calls.at(-1)[2].campaign_name,campaign);
    assert.equal(saved.size,0);
  }
  assert.doesNotMatch(JSON.stringify(calls),/private/);
  windowRef.location = new URL('/?locale=en&utm_source=x&utm_medium=social&utm_campaign=lighting_1226',origin);
  assert.equal(track('social_landing'),false);
  windowRef.__facsAnalyticsBlocked = true;
  assert.equal(track('guest_demo_answered'),false);
});
