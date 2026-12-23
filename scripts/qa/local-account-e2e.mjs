import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const url = process.env.FACS_LOCAL_SUPABASE_URL;
const key = process.env.FACS_LOCAL_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.FACS_LOCAL_SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) throw new Error('FACS_LOCAL_SUPABASE_URL and FACS_LOCAL_SUPABASE_PUBLISHABLE_KEY are required.');

const host = new URL(url).hostname;
if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('Local account E2E only permits a local Supabase URL.');
if (!serviceKey) throw new Error('A local-only service role key is required for the invitation journey.');
process.env.VITE_SUPABASE_URL = url;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = key;
process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
const { POST: guestFeedback } = await import('../../api/feedback.js');
const { POST: growthPost }=await import('../../api/growth.js');
const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});

const suffix = randomUUID().slice(0, 8);
const password = `facs-local-e2e-${suffix}-only`;

const E2E_CLEANUP_SQL = "begin; with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test'), e2e_posts as (select id from public.posts where author_id in (select id from e2e_members)) delete from public.reports where reporter_id in (select id from e2e_members) or target_id in (select id from e2e_posts); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test'), e2e_posts as (select id from public.posts where author_id in (select id from e2e_members)) delete from public.votes where voter_id in (select id from e2e_members) or post_id in (select id from e2e_posts); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test'), e2e_posts as (select id from public.posts where author_id in (select id from e2e_members)) delete from public.scraps where user_id in (select id from e2e_members) or post_id in (select id from e2e_posts); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test'), e2e_posts as (select id from public.posts where author_id in (select id from e2e_members)) delete from public.post_live_reaction_events where post_id in (select id from e2e_posts); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test'), e2e_posts as (select id from public.posts where author_id in (select id from e2e_members)) delete from public.post_boosts where requester_id in (select id from e2e_members) or post_id in (select id from e2e_posts); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.blocks where blocker_id in (select id from e2e_members) or blocked_id in (select id from e2e_members); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.follows where follower_id in (select id from e2e_members) or followed_id in (select id from e2e_members); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.post_media where post_id in (select id from public.posts where author_id in (select id from e2e_members)); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.post_private_details where post_id in (select id from public.posts where author_id in (select id from e2e_members)); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.posts where author_id in (select id from e2e_members); with e2e_members as (select id from auth.users where email like 'e2e.%@local.facts.test') delete from public.media_assets where owner_id in (select id from e2e_members); delete from public.profiles where id in (select id from auth.users where email like 'e2e.%@local.facts.test'); delete from auth.users where email like 'e2e.%@local.facts.test'; commit;";

function clearLocalE2eFixtures() {
  execFileSync('docker', ['exec', 'supabase_db_facs', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', E2E_CLEANUP_SQL], { stdio: 'pipe' });
}

if (!process.env.CI) clearLocalE2eFixtures();

async function personalizedFeedPostIds(client) {
  const { data, error } = await client.rpc('get_personalized_feed_post_ids', {
    page_size: 20,
    category_filter: null,
  });
  if (error) throw error;
  return new Set((data ?? []).map((item) => item.post_id).filter(Boolean));
}

async function createMember(label) {
  const email = `e2e.${label}.${suffix}@local.facts.test`;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedUp = await client.auth.signUp({ email, password });
  if (signedUp.error) throw signedUp.error;
  if (!signedUp.data.session) {
    const signedIn = await client.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw signedIn.error;
  }
  const { data: identity, error: identityError } = await client.auth.getUser();
  if (identityError || !identity.user) throw identityError ?? new Error('Local member session is missing.');
  const handle = `e2${label[0]}_${suffix}`;
  const { error: handleError } = await client.rpc('set_my_public_handle', { input_handle: handle });
  if (handleError) throw handleError;
  return { client, user: identity.user, handle };
}

const uploader = await createMember('uploader');
const evaluator = await createMember('evaluator');
const image = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMEUAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' });
const rights = { input_rights_confirmed: true, input_rights_document_version: 'photo-rights-v1' };

const { data: prepared, error: prepareError } = await uploader.client.rpc('create_post_upload_with_visibility', {
  input_category: 'outfit',
  input_evaluation: 'binary',
  input_question: '로컬 A/B E2E 평가 확인',
  input_age_min: null,
  input_age_max: null,
  input_media: [{ type: 'image', mimeType: 'image/png', byteSize: image.size, durationMs: null }],
  input_visibility: 'public',
  ...rights,
});
if (prepareError || !prepared?.length) throw prepareError ?? new Error('Upload preparation returned no target.');

const target = prepared[0];
const { error: storageError } = await uploader.client.storage.from('facs-media').upload(target.storage_path, image, { contentType: 'image/png', upsert: false });
if (storageError) throw storageError;

const { data: post, error: publishError } = await uploader.client.rpc('publish_post_upload', { target_post_id: target.post_id });
if (publishError || !post?.published_at) throw publishError ?? new Error('Published post is missing a server timestamp.');

const { data: visiblePost, error: visibilityError } = await evaluator.client.from('posts').select('id,published_at').eq('id', post.id).single();
if (visibilityError) throw visibilityError;
assert.equal(visiblePost.id, post.id, 'Evaluator cannot see uploader public post.');
const publicFeedIds = await personalizedFeedPostIds(evaluator.client);
assert(publicFeedIds.has(post.id), 'Evaluator feed RPC does not include uploader public post.');

const { data: followerPrepared, error: followerPrepareError } = await uploader.client.rpc('create_post_upload_with_visibility', {
  input_category: 'outfit',
  input_evaluation: 'binary',
  input_question: '팔로워 전용 공개 범위 확인',
  input_age_min: null,
  input_age_max: null,
  input_media: [{ type: 'image', mimeType: 'image/png', byteSize: image.size, durationMs: null }],
  input_visibility: 'followers',
  ...rights,
});
if (followerPrepareError || !followerPrepared?.length) throw followerPrepareError ?? new Error('Follower-only upload preparation returned no target.');
const followerTarget = followerPrepared[0];
const { error: followerStorageError } = await uploader.client.storage.from('facs-media').upload(followerTarget.storage_path, image, { contentType: 'image/png', upsert: false });
if (followerStorageError) throw followerStorageError;
const { data: followerPost, error: followerPublishError } = await uploader.client.rpc('publish_post_upload', { target_post_id: followerTarget.post_id });
if (followerPublishError || !followerPost?.id) throw followerPublishError ?? new Error('Follower-only post did not publish.');

const beforeFollow = await evaluator.client.from('posts').select('id').eq('id', followerPost.id).maybeSingle();
if (beforeFollow.error) throw beforeFollow.error;
assert.equal(beforeFollow.data, null, 'Follower-only post is visible before following.');
const beforeFollowFeedIds = await personalizedFeedPostIds(evaluator.client);
assert(!beforeFollowFeedIds.has(followerPost.id), 'Follower-only post appears in the evaluator feed before following.');
const { error: followError } = await evaluator.client.from('follows').insert({ follower_id: evaluator.user.id, followed_id: uploader.user.id });
if (followError) throw followError;
const afterFollow = await evaluator.client.from('posts').select('id').eq('id', followerPost.id).maybeSingle();
if (afterFollow.error) throw afterFollow.error;
assert.equal(afterFollow.data?.id, followerPost.id, 'Follower-only post is hidden after following.');
const afterFollowFeedIds = await personalizedFeedPostIds(evaluator.client);
assert(afterFollowFeedIds.has(followerPost.id), 'Follower-only post is absent from the evaluator feed after following.');
const { error: unfollowError } = await evaluator.client.from('follows').delete().eq('follower_id', evaluator.user.id).eq('followed_id', uploader.user.id);
if (unfollowError) throw unfollowError;
const afterUnfollow = await evaluator.client.from('posts').select('id').eq('id', followerPost.id).maybeSingle();
if (afterUnfollow.error) throw afterUnfollow.error;
assert.equal(afterUnfollow.data, null, 'Follower-only post remains visible after unfollowing.');
const afterUnfollowFeedIds = await personalizedFeedPostIds(evaluator.client);
assert(!afterUnfollowFeedIds.has(followerPost.id), 'Follower-only post remains in the evaluator feed after unfollowing.');

const { error: voteError } = await evaluator.client.from('votes').insert({ post_id: post.id, voter_id: evaluator.user.id, choice: 'yes' });
if (voteError) throw voteError;

const { data: aggregates, error: aggregateError } = await uploader.client.rpc('get_published_post_aggregates', { target_post_ids: [post.id] });
if (aggregateError) throw aggregateError;
assert.equal(Number(aggregates?.[0]?.yes_count), 1, 'Uploader did not receive evaluator aggregate.');

const duplicateVote = await evaluator.client.from('votes').insert({ post_id: post.id, voter_id: evaluator.user.id, choice: 'no' });
assert(duplicateVote.error, 'A second member vote must be rejected.');
const note = await evaluator.client.rpc('save_feedback_note', { target_post_id: post.id, input_note: 'natural' });
if (note.error) throw note.error;

const { data: agePrepared, error: agePrepareError } = await uploader.client.rpc('create_post_upload_with_visibility', {
  input_category: 'perceived_age', input_evaluation: 'numeric_age', input_question: 'Local age rating',
  input_age_min: 20, input_age_max: 65, input_media: [{ type: 'image', mimeType: 'image/png', byteSize: image.size, durationMs: null }],
  input_visibility: 'public', ...rights,
});
if (agePrepareError || !agePrepared?.length) throw agePrepareError ?? Error('Age upload was not prepared.');
const ageTarget = agePrepared[0];
const ageUpload = await uploader.client.storage.from('facs-media').upload(ageTarget.storage_path, image, { contentType: 'image/png' });
if (ageUpload.error) throw ageUpload.error;
const agePublish = await uploader.client.rpc('publish_post_upload', { target_post_id: ageTarget.post_id });
if (agePublish.error) throw agePublish.error;
const ageVote = await evaluator.client.from('votes').insert({ post_id: ageTarget.post_id, voter_id: evaluator.user.id, perceived_age: 34 });
if (ageVote.error) throw ageVote.error;
const ageAggregate = await uploader.client.rpc('get_published_post_aggregates', { target_post_ids: [ageTarget.post_id] });
if (ageAggregate.error) throw ageAggregate.error;
assert.equal(Number(ageAggregate.data?.[0]?.average_age), 34, 'Numeric vote aggregate did not reach the owner.');

const started = await uploader.client.rpc('manage_feedback_test', { target_post_id: post.id, operation: 'start' });
if (started.error) throw started.error;
const token = randomBytes(32).toString('hex');
const tokenDigest = createHash('sha256').update(token).digest('hex');
const invitation = await uploader.client.rpc('manage_feedback_test', { target_post_id: post.id, operation: 'invite', token_digest: tokenDigest });
if (invitation.error) throw invitation.error;
const requestInvite = (action, cookie, extra = {}) => guestFeedback(new Request('https://www.factsmack.com/api/feedback', {
  method: 'POST', headers: { origin: 'https://www.factsmack.com', 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify({ token, action, analyticsAudience:'external', ...extra }),
}));
const opened = await requestInvite('open');
assert.equal(opened.status, 200, 'Guest invite must open.');
const cookie = opened.headers.get('set-cookie')?.split(';')[0];
assert(cookie);
const openedBody=await opened.json();
assert.equal(openedBody.alreadySubmitted,false);
assert.equal(openedBody.analyticsEligible,true,'Classified external invitation open must be recorded.');
const media = await requestInvite('image', cookie);
assert.equal(media.status, 200, 'Guest must be able to view only the invited image.');
assert.deepEqual(Buffer.from(await media.arrayBuffer()), Buffer.from(await image.arrayBuffer()));
const response = await requestInvite('vote', cookie, { choice: 'yes', ageConfirmed: true });
assert.equal(response.status, 200, 'Guest choice must save.');
const savedResponse=await response.json();
assert.equal(savedResponse.analyticsEligible,true,'Verified guest vote must be classified.');
assert.match(savedResponse.referralClaim,/^[a-f0-9]{64}$/);
const referred=await createMember('referred');
const referredSession=(await referred.client.auth.getSession()).data.session;
const claimResponse=await growthPost(new Request('https://www.factsmack.com/api/growth',{method:'POST',headers:{origin:'https://www.factsmack.com','content-type':'application/json',authorization:`Bearer ${referredSession.access_token}`},body:JSON.stringify({action:'claim-viral-referral',claim:savedResponse.referralClaim})}));
assert.deepEqual(await claimResponse.json(),{ok:true,claimed:true},'New recipient account must claim only its verified referral.');
const referredVote=await referred.client.from('votes').insert({post_id:post.id,voter_id:referred.user.id,choice:'yes'});
if(referredVote.error)throw referredVote.error;
const beforeFive=await uploader.client.rpc('get_my_viral_result',{target_post_id:post.id});
if(beforeFive.error)throw beforeFive.error;
assert.equal(beforeFive.data.available,false,'A small sample must not generate a result card.');
const repeated = await requestInvite('vote', cookie, { choice: 'no', ageConfirmed: true });
assert.equal(repeated.status, 409, 'Duplicate guest submission must be blocked.');
assert.equal((await repeated.json()).code, 'ALREADY_VOTED');
const ownerResults = await uploader.client.rpc('list_my_feedback_tests', {});
if (ownerResults.error) throw ownerResults.error;
assert.equal(ownerResults.data?.posts?.find(item => item.id === post.id)?.inviteVotes,1);
for(let n=0;n<5;n++){
 const audience=n===4?'internal':'external';
 const open=await requestInvite('open',null,{analyticsAudience:audience});
 assert.equal(open.status,200);
 const nextCookie=open.headers.get('set-cookie')?.split(';')[0];
 const answer=await requestInvite('vote',nextCookie,{choice:'yes',ageConfirmed:true,analyticsAudience:audience});
 assert.equal(answer.status,200);
 const payload=await answer.json();
 assert.equal(payload.analyticsEligible,audience==='external');
}
const resultCard=await uploader.client.rpc('get_my_viral_result',{target_post_id:post.id});
if(resultCard.error)throw resultCard.error;
assert.deepEqual({available:resultCard.data.available,source:resultCard.data.source,total:resultCard.data.total,yes:resultCard.data.yes},{available:true,source:'invite',total:5,yes:5},'Result card must exclude the internal invitation answer.');
const nonOwnerResult=await evaluator.client.rpc('get_my_viral_result',{target_post_id:post.id});
assert.equal(nonOwnerResult.data?.available,false,'Only the photo owner can generate its export.');
const admin=await createMember('admin');
const promote=await service.from('profiles').update({role:'admin'}).eq('id',admin.user.id);
if(promote.error)throw promote.error;
const viral=await admin.client.rpc('get_viral_invite_metrics',{window_days:7});
if(viral.error)throw viral.error;
assert.equal(viral.data.policy,'classified-viral-v1');
assert(viral.data.respondedSessions>=5&&viral.data.activatedAccounts>=1,'Verified recipient response and first vote must reach aggregate.');
const forbiddenViral=await evaluator.client.rpc('get_viral_invite_metrics',{window_days:7});assert(forbiddenViral.error,'Ordinary members must not read administrative viral metrics.');
const revoked = await uploader.client.rpc('manage_feedback_test', { target_post_id: post.id, operation: 'revoke' });
if (revoked.error) throw revoked.error;
assert.equal((await requestInvite('open', cookie)).status, 404, 'Revoked invite must be unavailable.');
console.log('Isolated auth, public/followers uploads, binary/age votes, note and invitation lifecycle passed.');

const { data: submittedReport, error: reportError } = await evaluator.client.rpc('submit_post_report', {
  target_post_id: post.id,
  input_reason: 'spam',
});
if (reportError) throw reportError;
assert(submittedReport, 'Report intake RPC did not return a receipt.');
const { error: reportReadError } = await evaluator.client.from('reports').select('target_id,reason').eq('target_id', post.id);
assert.equal(reportReadError?.code, '42501', 'Member must not read the internal review table.');

const { error: blockError } = await evaluator.client.from('blocks').insert({ blocker_id: evaluator.user.id, blocked_id: uploader.user.id });
if (blockError) throw blockError;

const { data: hiddenPost, error: hiddenPostError } = await evaluator.client.from('posts').select('id').eq('id', post.id).maybeSingle();
if (hiddenPostError) throw hiddenPostError;
assert.equal(hiddenPost, null, 'A blocked author remains visible to the blocker.');
const blockedFeedIds = await personalizedFeedPostIds(evaluator.client);
assert(!blockedFeedIds.has(post.id), 'A blocked author remains in the evaluator feed.');

console.log(JSON.stringify({ ok: true, postId: post.id, publishedAt: post.published_at, uploader: uploader.handle, evaluator: evaluator.handle, followersOnly: true, reportAccepted: true, blockHidden: true }));
if (!process.env.CI) clearLocalE2eFixtures();
