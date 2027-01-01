import {recoverSavedVote} from './voteRecovery.js';
import { API_ERROR, apiFailure, apiSuccess } from './mockApi.js';
import { formatRelativePublishedTime } from './relativeTime.js';
import { supabase } from './supabaseClient.js';
import { signedMediaUrl } from './mediaUrls.js';
import { growthRequest } from './growthApi.js';
import { normalizeSharedPostId } from './share.js';

// In-memory only, scoped to the exact unchanged selection, account and client.
// Keep a completed upload's receipt when publication/URL responses fail so Retry cannot create a second public post.
const pendingPublications = new WeakMap();

const unavailableMediaUrl = new URL('../assets/media-unavailable.svg', import.meta.url).href;
const STAGING_SUPABASE_HOST = 'zvaheyfumpmzrolsbtrf.supabase.co';
const AUTH_FEATURED_CACHE_PREFIX = 'facs_auth_featured_v1';
const AUTH_FEATURED_CACHE_TTL_MS = 9 * 60 * 1000;
const STAGING_AUTH_FEATURED_CARDS = Object.freeze([
  ['#10243b', '#c52a52'],
  ['#1f2f45', '#c5a059'],
  ['#172b35', '#5d7a87'],
  ['#2c2438', '#b55b78'],
  ['#1d3140', '#8b7350'],
].map(([from, to], index) => ({
  id: `staging-auth-${index + 1}`,
  imageUrl: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="720" height="1280" fill="url(#g)"/><circle cx="570" cy="220" r="180" fill="white" opacity=".08"/><circle cx="120" cy="1040" r="240" fill="white" opacity=".05"/></svg>`)}`,
  participationCount: 0,
  objectPosition: 'center',
})));

export const RIGHTS_CONSENT_DOCUMENT_VERSION = 'photo-rights-v1';

function clientHostname(client) {
  try { return new URL(client?.supabaseUrl ?? '').hostname; } catch { return ''; }
}

function browserSessionStorage() {
  try { return globalThis.sessionStorage ?? null; } catch { return null; }
}

function readAuthFeaturedCache(cache, key, now) {
  if (!cache?.getItem) return null;
  try {
    const parsed = JSON.parse(cache.getItem(key) ?? 'null');
    if (!parsed || parsed.expiresAt <= now || !Array.isArray(parsed.cards)) return null;
    if (!parsed.cards.every((card) => card && typeof card.id === 'string' && typeof card.imageUrl === 'string')) return null;
    return parsed.cards;
  } catch {
    return null;
  }
}

function writeAuthFeaturedCache(cache, key, cards, now) {
  if (!cache?.setItem) return;
  try { cache.setItem(key, JSON.stringify({ expiresAt: now + AUTH_FEATURED_CACHE_TTL_MS, cards })); } catch { /* Private browsing and full storage must not break sign-in. */ }
}

/** Returns whether the signed-in member must accept the current rights notice before an upload. */
export async function getMyRightsConsentStatus(client = supabase) {
  if (!client?.rpc) return apiFailure(API_ERROR.AUTH_REQUIRED, '인증 연결이 설정되지 않았어요.');
  const { data, error } = await client.rpc('get_my_rights_consent_status');
  if (error) return normalizeSupabaseError(error, '권리 확인 상태를 불러오지 못했어요.');
  const record = Array.isArray(data) ? data[0] : data;
  return apiSuccess({ required: !record, documentVersion: record?.document_version ?? null, consentedAt: record?.consented_at ?? null });
}

/** Converts PostgREST errors into the API contract without exposing database internals to the UI. */
export function normalizeSupabaseError(error, fallback = '요청을 처리하지 못했어요.') {
  if (!error) return null;
  if (error.code === '23505') return apiFailure(API_ERROR.ALREADY_VOTED, '이미 의견을 남긴 게시물이에요.');
  if (error.code === '22023' && error.message === 'rights consent required') return apiFailure(API_ERROR.VALIDATION_FAILED, '사진 권리 보유 동의가 필요해요.');
  if (error.code === '42501') return apiFailure(API_ERROR.FORBIDDEN, '이 작업을 수행할 권한이 없어요.');
  if (error.code === 'PGRST116') return apiFailure(API_ERROR.NOT_FOUND, '게시물을 찾을 수 없어요.');
  if (error.code === 'PGRST202' || error.code === '42883') return apiFailure(API_ERROR.INTERNAL_ERROR, '업로드 기능이 아직 활성화되지 않았어요. 잠시 후 다시 시도해 주세요.');
  return apiFailure(API_ERROR.INTERNAL_ERROR, fallback);
}

/** Preserves the actual selected format when a mobile file provider omits MIME metadata. */
export function resolveUploadMimeType(file, mediaType) {
  const supplied = String(file?.type ?? '').trim().toLowerCase();
  if (supplied) return supplied;
  const extension = String(file?.name ?? '').trim().toLowerCase().split('.').pop();
  const byExtension = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
    heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', quicktime: 'video/quicktime',
  };
  return byExtension[extension] ?? (mediaType === 'video' ? 'video/mp4' : 'image/jpeg');
}

/** Returns an authenticated user without ever accepting a caller-supplied user id. */
async function requireUser(client = supabase) {
  if (!client) return { error: apiFailure(API_ERROR.AUTH_REQUIRED, '인증 연결이 설정되지 않았어요.') };
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { error: apiFailure(API_ERROR.AUTH_REQUIRED, '로그인 후 이용할 수 있어요.') };
  return { user: data.user };
}

function mapSupabaseComment(comment) {
  return {
    id: comment.id,
    authorId: comment.author_id,
    author: comment.author_handle ?? 'member',
    body: comment.body,
    createdAt: formatRelativePublishedTime(comment.created_at) ?? '방금 전',
    createdAtIso: comment.created_at,
    editedAt: comment.edited_at ?? null,
    replies: [],
  };
}

/** Reads one server-authorized comment page without exposing hidden or deleted records. */
export async function listSupabasePostComments(postId, { beforeCreatedAt = null, limit = 50, client = supabase } = {}) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  if (!postId) return apiFailure(API_ERROR.NOT_FOUND, '게시물을 찾을 수 없어요.');
  const { data, error } = await client.rpc('list_post_comments', {
    target_post_id: postId,
    page_size: Math.min(Math.max(limit, 1), 50),
    before_created_at: beforeCreatedAt,
  });
  if (error) return normalizeSupabaseError(error, '댓글을 불러오지 못했어요.');
  return apiSuccess((data ?? []).map(mapSupabaseComment));
}

/** Reads one current comment per visible feed post in a single RLS-authorized request. */
async function listSupabaseFeedCommentPreviews(postIds, client) {
  if (!postIds.length || typeof client.from !== 'function') return new Map();
  const { data, error } = await client
    .from('comments')
    .select('id,post_id,author_id,body,created_at,updated_at,edited_at,profiles!comments_author_id_fkey(handle)')
    .in('post_id', postIds)
    .eq('status', 'published')
    .order('created_at', { ascending: false });
  if (error) return new Map();
  return new Map((data ?? []).reduce((previews, comment) => {
    if (!previews.has(comment.post_id)) previews.set(comment.post_id, mapSupabaseComment({ ...comment, author_handle: comment.profiles?.handle }));
    return previews;
  }, new Map()));
}

/** Stores a comment through the database boundary, which checks visibility and blocks. */
export async function createSupabasePostComment(postId, body, client = supabase) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const trimmed = String(body ?? '').trim();
  if (!postId) return apiFailure(API_ERROR.NOT_FOUND, '게시물을 찾을 수 없어요.');
  if (!trimmed || trimmed.length > 500) return apiFailure(API_ERROR.VALIDATION_FAILED, '댓글은 1~500자로 작성해 주세요.');
  const { data, error } = await client.rpc('create_post_comment', { target_post_id: postId, input_body: trimmed });
  if (error) return normalizeSupabaseError(error, '댓글을 저장하지 못했어요.');
  const record = Array.isArray(data) ? data[0] : data;
  return record ? apiSuccess(mapSupabaseComment(record)) : apiFailure(API_ERROR.INTERNAL_ERROR, '댓글 저장 결과를 확인하지 못했어요.');
}

/** Updates an authenticated author's own published comment without a time limit. */
export async function editSupabasePostComment(commentId, body, client = supabase) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const trimmed = String(body ?? '').trim();
  if (!commentId) return apiFailure(API_ERROR.NOT_FOUND, '댓글을 찾을 수 없어요.');
  if (!trimmed || trimmed.length > 500) return apiFailure(API_ERROR.VALIDATION_FAILED, '댓글은 1~500자로 작성해 주세요.');
  const { data, error } = await client.rpc('edit_own_comment', { target_comment_id: commentId, input_body: trimmed });
  if (error) return normalizeSupabaseError(error, '댓글을 수정하지 못했어요.');
  const record = Array.isArray(data) ? data[0] : data;
  return record ? apiSuccess(record) : apiFailure(API_ERROR.INTERNAL_ERROR, '댓글 수정 결과를 확인하지 못했어요.');
}

/** Permanently deletes an authenticated author's own comment. */
export async function deleteSupabasePostComment(commentId, client = supabase) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  if (!commentId) return apiFailure(API_ERROR.NOT_FOUND, '댓글을 찾을 수 없어요.');
  const { error } = await client.rpc('delete_own_comment', { target_comment_id: commentId });
  if (error) return normalizeSupabaseError(error, '댓글을 삭제하지 못했어요.');
  return apiSuccess(null);
}

/** Fetches aggregate-only Result data. Raw vote rows are never selected by the browser. */
export async function getSupabaseAggregate(postId, client = supabase) {
  if (!client) return apiFailure(API_ERROR.AUTH_REQUIRED, '인증 연결이 설정되지 않았어요.');
  const { data, error } = await client.rpc('get_post_aggregate', { target_post_id: postId });
  if (error) return normalizeSupabaseError(error, '결과를 불러오지 못했어요.');
  const aggregate = Array.isArray(data) ? data[0] : data;
  if (!aggregate) return apiFailure(API_ERROR.NOT_FOUND, '게시물을 찾을 수 없어요.');
  const totalVotes = Number(aggregate.total_votes ?? 0);
  return apiSuccess({
    evaluationType: aggregate.evaluation === 'numeric_age' ? 'NUMERIC_AGE' : 'BINARY',
    yesCount: Number(aggregate.yes_count ?? 0),
    noCount: Number(aggregate.no_count ?? 0),
    averageAge: aggregate.average_age === null ? null : Number(aggregate.average_age),
    totalVotes,
    approvalRate: totalVotes ? Math.round((Number(aggregate.yes_count ?? 0) / totalVotes) * 100) : 0,
    sampleStatus: aggregate.sample_status,
  });
}

/** Retrieves aggregate-only results for one feed page with a single RPC call. */
export async function getSupabaseFeedAggregates(postIds, client = supabase) {
  const ids = [...new Set((postIds ?? []).filter(Boolean))];
  if (!ids.length || !client) return apiSuccess(new Map());
  const { data, error } = await client.rpc('get_published_post_aggregates', { target_post_ids: ids });
  if (error) return normalizeSupabaseError(error, '피드 결과를 불러오지 못했어요.');
  return apiSuccess(new Map((data ?? []).map((aggregate) => [aggregate.post_id, {
    yesCount: Number(aggregate.yes_count ?? 0),
    noCount: Number(aggregate.no_count ?? 0),
    averageAge: aggregate.average_age === null ? null : Number(aggregate.average_age),
    totalVotes: Number(aggregate.total_votes ?? 0),
    sampleStatus: aggregate.sample_status,
  }])));
}

/**
 * Reads only the current member's completed post IDs for the feed page. The
 * browser never receives another member's vote, identity, or vote value.
 */
export async function getSupabaseMyVotedPostIds(postIds, client = supabase) {
  const ids = [...new Set((postIds ?? []).filter(Boolean))];
  if (!ids.length || !client) return apiSuccess(new Set());
  const { data, error } = await client.rpc('get_my_voted_post_ids', { target_post_ids: ids });
  if (error) return normalizeSupabaseError(error, '내 평가 상태를 불러오지 못했어요.');
  return apiSuccess(new Set((data ?? []).map((vote) => vote.post_id).filter(Boolean)));
}

/**
 * Requests the server-side exposure Boost for the signed-in member's post.
 * Payment capture is intentionally not part of the public MVP. The server
 * validates ownership, publication, <=10 ratings, and one request per post.
 */
export async function requestSupabasePostBoost(postId, client = supabase) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  if (!postId) return apiFailure(API_ERROR.VALIDATION_FAILED, 'Boost할 게시물을 찾을 수 없어요.');
  let { data, error } = await client.rpc('request_post_boost', { target_post_id: postId });
  // A newly deployed Supabase function can briefly be absent from PostgREST's
  // schema cache even though the database function is ready. That response
  // cannot have created a Boost, so one short retry is safe.
  if (error?.code === 'PGRST202') {
    await new Promise((resolve) => globalThis.setTimeout(resolve, 250));
    ({ data, error } = await client.rpc('request_post_boost', { target_post_id: postId }));
  }
  if (error) {
    if (error.code === '23505') return apiFailure(API_ERROR.ALREADY_VOTED, '이 게시물은 이미 Boost가 요청됐어요.');
    if (error.code === '22023') return apiFailure(API_ERROR.VALIDATION_FAILED, '현재는 이 게시물을 Boost할 수 없어요.');
    if (error.code === '42501') return apiFailure(API_ERROR.FORBIDDEN, '이 게시물을 Boost할 권한이 없어요.');
    if (error.code === 'PGRST202' || error.code === '42883') return apiFailure(API_ERROR.INTERNAL_ERROR, 'Boost 기능을 준비하고 있어요. 잠시 후 다시 시도해 주세요.');
    return apiFailure(API_ERROR.INTERNAL_ERROR, 'Boost 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  const request = Array.isArray(data) ? data[0] : data;
  return request ? apiSuccess(request) : apiFailure(API_ERROR.INTERNAL_ERROR, 'Boost 요청 결과를 확인하지 못했어요.');
}

/** Reads only the current member's server-validated Boost candidates. */
export async function listSupabaseBoostCandidates({ limit = 20, client = supabase } = {}) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const pageSize = Math.min(Math.max(limit, 1), 50);
  let { data, error } = await client.rpc('get_my_boost_candidates', { page_size: pageSize });
  // Keep reload recovery consistent with the request path. PostgREST can
  // briefly miss a just-deployed RPC from its schema cache; an empty list
  // would otherwise incorrectly remove a valid Boost CTA after refresh.
  if (error?.code === 'PGRST202') {
    await new Promise((resolve) => globalThis.setTimeout(resolve, 250));
    ({ data, error } = await client.rpc('get_my_boost_candidates', { page_size: pageSize }));
  }
  // Do not turn a temporary RPC failure into an empty successful response.
  // The caller retains its still-valid local recovery state until the server
  // can answer authoritatively on the next refresh.
  if (error) return apiFailure(API_ERROR.INTERNAL_ERROR, 'Boost 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
  return apiSuccess((data ?? []).filter((candidate) => candidate?.post_id).map((candidate) => ({
    postId: candidate.post_id,
    category: fromDatabaseCategory(candidate.category),
    publishedAt: candidate.published_at,
    otherVoteCount: Number(candidate.other_vote_count ?? 0),
    targetVotes: Number(candidate.target_votes ?? 100),
  })), { source: 'supabase' });
}

/** Restores the current member's active exposure requests after a reload. */
export async function listSupabaseMyActiveBoostedPostIds({ limit = 50, client = supabase } = {}) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const pageSize = Math.min(Math.max(limit, 1), 100);
  let { data, error } = await client.rpc('get_my_active_boosted_post_ids', { page_size: pageSize });
  if (error?.code === 'PGRST202') {
    await new Promise((resolve) => globalThis.setTimeout(resolve, 250));
    ({ data, error } = await client.rpc('get_my_active_boosted_post_ids', { page_size: pageSize }));
  }
  if (error) return apiFailure(API_ERROR.INTERNAL_ERROR, '더 많은 사람에게 보여주는 상태를 확인하지 못했어요.');
  return apiSuccess(new Set((data ?? []).map((request) => request?.post_id).filter(Boolean)), { source: 'supabase' });
}

/** Writes a single immutable vote, then returns the server aggregate. */
export async function submitSupabaseVote({ postId, evaluationType, value, client = supabase }) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const isAge = evaluationType === 'NUMERIC_AGE';
  if (isAge && (!Number.isInteger(value) || value < 18 || value > 99)) return apiFailure(API_ERROR.VALIDATION_FAILED, '예상 나이를 확인해 주세요.', { value: 'invalid_age_vote' });
  if (!isAge && value !== 'yes' && value !== 'no') return apiFailure(API_ERROR.VALIDATION_FAILED, 'YES 또는 NO를 선택해 주세요.', { value: 'invalid_vote' });
  let error;
  try { ({error}=await client.from('votes').insert({
    post_id: postId, voter_id: identity.user.id,
    choice: isAge ? null : value, perceived_age: isAge ? value : null,
  })); } catch { error={message:'network unavailable'}; }
  let savedValue=value, recovered=false;
  if(error){
    const receipt=await recoverSavedVote(client,postId,identity.user.id,error);
    if(receipt===null)return normalizeSupabaseError(error,'의견을 저장하지 못했어요.');
    savedValue=receipt;recovered=true;
  }
  if(client===supabase&&!recovered)void growthRequest('notify-first-rating',{postId});
  const aggregate = await getSupabaseAggregate(postId, client);
  // The immutable vote is already stored at this point. A temporary aggregate
  // read failure must not make the UI offer a duplicate submission.
  if (aggregate.error) return apiSuccess({ vote: { postId, value: savedValue }, recovered, aggregate: null, aggregatePending: true });
  return apiSuccess({ vote: { postId, value: savedValue }, recovered, aggregate: aggregate.data, aggregatePending: false });
}

/** Creates a draft post. Publishing, review, and storage attachment remain separate server steps. */
export async function createSupabaseDraft({ category, evaluationType, question, visibility = 'public', commentsAllowed = true, ageMin = null, ageMax = null }) {
  const identity = await requireUser();
  if (identity.error) return identity.error;
  const { data, error } = await supabase.from('posts').insert({
    author_id: identity.user.id,
    category,
    evaluation: evaluationType === 'NUMERIC_AGE' ? 'numeric_age' : 'binary',
    question,
    visibility,
    comments_allowed: commentsAllowed,
    age_min: ageMin,
    age_max: ageMax,
    status: 'draft',
  }).select().single();
  if (error) return normalizeSupabaseError(error, '게시물 초안을 만들지 못했어요.');
  return apiSuccess(data);
}

/**
 * Uploads selected media through a server-created private path, then publishes
 * the post only after every object is present in Storage. The browser never
 * chooses an account-identifying storage path or writes a ready asset state.
 */
export async function createSupabasePublishedPost({ category, evaluationType, question, visibility = 'public', ageMin = null, ageMax = null, media, rightsConsent, comparisonMode = null, allowSharePreview = false, client = supabase }) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const submitsCurrentRightsConsent = rightsConsent?.confirmed === true && rightsConsent.documentVersion === RIGHTS_CONSENT_DOCUMENT_VERSION;
  if (rightsConsent && !submitsCurrentRightsConsent) {
    return apiFailure(API_ERROR.VALIDATION_FAILED, '사진 권리 보유 동의가 필요해요.');
  }
  if (!Array.isArray(media) || !media.length) return apiFailure(API_ERROR.VALIDATION_FAILED, '사진 또는 동영상을 선택해 주세요.');
  const signature = JSON.stringify([identity.user.id, category, evaluationType, question, visibility, ageMin, ageMax, comparisonMode, allowSharePreview]);
  let pending = pendingPublications.get(media);
  if (pending?.signature !== signature || pending?.client !== client) pending = null;
  if (!pending) {
    const inputMedia = media.map((item) => ({
      type: item.type,
      mimeType: resolveUploadMimeType(item.file, item.type),
      byteSize: item.file?.size,
      durationMs: item.type === 'video' ? Math.round(item.duration * 1000) : null,
    }));
    const { data: prepared, error: prepareError } = await client.rpc(comparisonMode || allowSharePreview ? 'create_post_upload_with_options' : 'create_post_upload_with_visibility', {
      ...(comparisonMode || allowSharePreview ? {input_comparison_mode:comparisonMode,input_allow_share_preview:allowSharePreview} : {}),
      input_category: toDatabaseCategory(category),
      input_evaluation: evaluationType === 'NUMERIC_AGE' ? 'numeric_age' : 'binary',
      input_question: question,
      input_age_min: evaluationType === 'NUMERIC_AGE' ? ageMin : null,
      input_age_max: evaluationType === 'NUMERIC_AGE' ? ageMax : null,
      input_media: inputMedia,
      input_visibility: visibility,
      input_rights_confirmed: submitsCurrentRightsConsent,
      input_rights_document_version: submitsCurrentRightsConsent ? rightsConsent.documentVersion : null,
    });
    if (prepareError || !prepared?.length) return normalizeSupabaseError(prepareError, '업로드를 준비하지 못했어요.');

    const uploads = [...prepared].sort((a, b) => a.media_position - b.media_position);
    for (const [index, target] of uploads.entries()) {
      const source = media[index]?.file;
      if (!source) return apiFailure(API_ERROR.VALIDATION_FAILED, '선택한 파일 정보를 찾지 못했어요.');
      const { error } = await client.storage.from('facs-media').upload(target.storage_path, source, {
        contentType: resolveUploadMimeType(source, media[index]?.type),
        upsert: false,
      });
      if (error) return normalizeSupabaseError(error, '사진을 안전하게 저장하지 못했어요.');
    }
    pending = { signature, client, uploads, post: null };
    pendingPublications.set(media, pending);
  } else if (!pending.post) {
    // A lost publish response may hide a successful transaction. Read its exact
    // owner-scoped ID before retrying the same draft; never prepare another one.
    const { data: existing, error: recoveryError } = await client.from('posts')
      .select('id,published_at,status').eq('id', pending.uploads[0].post_id).eq('author_id', identity.user.id).maybeSingle();
    if (recoveryError || !existing) return normalizeSupabaseError(recoveryError, '기존 게시 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
    if (existing.status === 'published') pending.post = existing;
    else if (existing.status !== 'draft') return apiFailure(API_ERROR.INTERNAL_ERROR, '기존 게시 상태를 확인하지 못했어요.');
  }
  const { uploads } = pending;
  if (!pending.post) {
    const { data: post, error: publishError } = await client.rpc('publish_post_upload', { target_post_id: uploads[0].post_id });
    if (publishError || !post) return normalizeSupabaseError(publishError, '게시물을 공개하지 못했어요.');
    pending.post = post;
  }
  const post = pending.post;
  const urlResults = await Promise.all(uploads.map(async (target) => {
    const url = await signedMediaUrl(client, target.storage_path);
    return !url ? null : { id: target.asset_id, url, storagePath: target.storage_path, type: media[target.media_position]?.type };
  }));
  if (urlResults.some((item) => !item)) return apiFailure(API_ERROR.INTERNAL_ERROR, '업로드는 완료됐지만 사진 주소를 만들지 못했어요.');
  pendingPublications.delete(media);
  return apiSuccess({ post, media: urlResults });
}

/** Removes owned media through Storage, then permanently deletes the post and its related rows. */
export async function deleteMySupabasePost(postId, client = supabase) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  if (!postId) return apiFailure(API_ERROR.NOT_FOUND, '게시물을 찾을 수 없어요.');
  const { data: assets, error: assetError } = await client.rpc('get_my_post_deletion_assets', { target_post_id: postId });
  if (assetError) return normalizeSupabaseError(assetError, '삭제할 게시물의 미디어를 확인하지 못했어요.');
  const paths = (assets ?? []).map((asset) => asset.storage_path).filter(Boolean);
  if (paths.length) {
    if (!client.storage?.from) return apiFailure(API_ERROR.INTERNAL_ERROR, '미디어 삭제 연결을 확인하지 못했어요.');
    const { error: storageError } = await client.storage.from('facs-media').remove(paths);
    if (storageError) return normalizeSupabaseError(storageError, '미디어를 삭제하지 못했어요. 다시 시도해 주세요.');
  }
  const { data, error } = await client.rpc('delete_my_post', { target_post_id: postId });
  if (error) return normalizeSupabaseError(error, '게시물을 삭제하지 못했어요. 다시 시도해 주세요.');
  if (!data) return apiFailure(API_ERROR.INTERNAL_ERROR, '게시물을 삭제하지 못했어요. 다시 시도해 주세요.');
  return apiSuccess({ id: postId });
}

/** Maps UI category IDs to the database enum-compatible category values. */
export function toDatabaseCategory(category) {
  return {
    PerceivedAge: 'perceived_age',
    Outfit: 'outfit',
    SocialProfile: 'profile',
    Date: 'date',
    Fitness: 'fitness',
    Work: 'work',
  }[category] ?? category;
}

/** Maps persisted category values back to the product's presentation category IDs. */
export function fromDatabaseCategory(category) {
  return {
    perceived_age: 'PerceivedAge',
    outfit: 'Outfit',
    profile: 'SocialProfile',
    date: 'Date',
    fitness: 'Fitness',
    work: 'Work',
  }[category] ?? category;
}

/**
 * Reads only published post data, public handles, and media that RLS has made
 * visible. Signed URLs are reused briefly within the active session.
 */
export async function listSupabasePublishedFeedCards({ category = null, limit = 10, cursor = null, mode = 'all', sharedPostId = null, includePin = false, client = supabase } = {}) {
  if (!client) return apiSuccess([], { source: 'unavailable' });
  if (typeof client.rpc !== 'function') return apiSuccess([], { source: 'degraded' });
  const pageSize = Math.min(Math.max(limit, 1), 20);
  const categoryFilter = category ? toDatabaseCategory(category) : null;
  const mainPage = !cursor && !categoryFilter && mode === 'all';
  const sharedId = mainPage ? normalizeSharedPostId(sharedPostId) : null;
  const [order, pin] = await Promise.all([
    client.rpc(mode === 'waiting' ? 'get_waiting_feed_post_page' : 'get_personalized_feed_post_page', {
      page_size: pageSize + 1,
      category_filter: categoryFilter,
      after_post_id: cursor,
    }),
    includePin && mainPage && !sharedId ? readFeedPin(client) : null,
  ]);
  const { data: orderedPosts, error: orderError } = order;
  const preferredId = sharedId ?? pin?.postId;
  // The pinned or shared card is extra. Pagination still follows the original RPC order.
  const includeSharedPost = (rows = []) => preferredId
    ? [{ post_id: preferredId, source: rows.find(row => row.post_id === preferredId)?.source }, ...rows.filter(row => row.post_id !== preferredId)]
    : rows;
  if (mode !== 'waiting' && (orderError?.code === 'PGRST202' || orderError?.code === '42883')) {
    const legacyPage = await client.rpc('get_personalized_feed_post_ids', { page_size: 20, category_filter: categoryFilter });
    if (legacyPage.error) return feedReadFailure('feed-order');
    const result = await listSupabaseCardsInServerOrder(includeSharedPost(legacyPage.data ?? []), { client, source: 'supabase-legacy-feed' });
    return { ...result, meta: { ...result.meta, hasMore: false, nextCursor: null } };
  }
  if (orderError) return feedReadFailure('feed-order');
  const page = orderedPosts ?? [];
  const hasMore = page.length > pageSize;
  const result = await listSupabaseCardsInServerOrder(includeSharedPost(page.slice(0, pageSize)), { client, source: 'supabase' });
  const activePin = pin && result.data?.[0]?.id === pin.postId ? pin : null;
  return { ...result, meta: { ...result.meta, activePin, hasMore, nextCursor: hasMore ? page.at(pageSize - 1)?.post_id ?? null : null } };
}

export async function readFeedPin(client = supabase) {
  try {
    const { data, error } = await client.rpc('get_active_feed_pin');
    return !error && normalizeSharedPostId(data?.postId) && Number.isFinite(Date.parse(data.expiresAt)) ? data : null;
  } catch {
    return null;
  }
}

export async function setFeedPin(postId, hours, client = supabase) {
  const { data, error } = await client.rpc('admin_set_feed_pin', { target_post_id: postId, duration_hours: hours });
  if (error || data?.postId !== postId) throw Error('Pin unavailable');
  return data;
}

function feedReadFailure(source) {
  const result = apiFailure(API_ERROR.INTERNAL_ERROR, '피드를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
  return { ...result, meta: { ...result.meta, source } };
}

/**
 * Reads the anonymous login hero's intentionally small public-photo contract.
 * This must never reuse the signed-in member's personalized feed RPC.
 */
export async function listSupabaseAuthFeaturedPhotos({ limit = 5, candidatePoolSize = 20, client = supabase, cache = browserSessionStorage(), now = Date.now() } = {}) {
  if (!client) return apiSuccess([], { source: 'unavailable' });
  const pageSize = Math.min(Math.max(limit, 1), 10);
  const poolSize = Math.min(Math.max(candidatePoolSize, pageSize), 30);
  // Local and preview QA use the staging project. Inline placeholders keep the
  // auth layout realistic without repeatedly downloading private test media.
  if (clientHostname(client) === STAGING_SUPABASE_HOST) {
    return apiSuccess(STAGING_AUTH_FEATURED_CARDS.slice(0, pageSize), { source: 'staging-lightweight' });
  }
  if (typeof client.rpc !== 'function' || !client.storage?.from) return apiSuccess([], { source: 'degraded' });
  const cacheKey = `${AUTH_FEATURED_CACHE_PREFIX}:${pageSize}:${poolSize}`;
  const cachedCards = readAuthFeaturedCache(cache, cacheKey, now);
  if (cachedCards) return apiSuccess(cachedCards, { source: 'browser-cache' });
  const { data, error } = await client.rpc('get_auth_featured_public_photos', {
    page_size: pageSize,
    candidate_pool_size: poolSize,
  });
  if (error) return apiSuccess([], { source: 'degraded' });

  const featured = await Promise.all((data ?? []).map(async (item) => {
    if (!item?.post_id || !item?.storage_path) return null;
    const { data: signed, error: signedError } = await client.storage
      .from('facs-media')
      .createSignedUrl(item.storage_path, 60 * 10);
    if (signedError || !signed?.signedUrl) return null;
    return {
      id: item.post_id,
      imageUrl: signed.signedUrl,
      participationCount: Number(item.participation_count ?? 0),
    };
  }));
  const cards = featured.filter(Boolean);
  // Do not preserve a transient Storage signing outage as a blank login hero.
  if (cards.length) writeAuthFeaturedCache(cache, cacheKey, cards, now);
  return apiSuccess(cards, { source: 'supabase-auth-featured' });
}

/** Converts an already-authorized ordered ID RPC response into protected Feed cards. */
async function listSupabaseCardsInServerOrder(orderedPosts, { client, source = 'supabase', isMyUpload = false, includeMedia = true } = {}) {
  const postIds = (orderedPosts ?? []).map((item) => item.post_id).filter(Boolean);
  if (!postIds.length) return apiSuccess([], { source });
  const { data, error } = await client
    .from('posts')
    .select('id,author_id,category,evaluation,question,visibility,comparison_mode,allow_share_preview,comments_allowed,age_min,age_max,published_at,profiles!posts_author_id_fkey(handle,avatar_path,bio,role),post_media(position,media_assets(id,storage_path,media_type))')
    .eq('status', 'published')
    .in('id', postIds);
  if (error) return feedReadFailure('feed-posts');

  const aggregateResult = await getSupabaseFeedAggregates((data ?? []).map((post) => post.id), client);
  // A temporary aggregate failure must not hide otherwise readable feed cards.
  const aggregates = aggregateResult.error ? new Map() : aggregateResult.data;
  const commentPreviews = includeMedia ? await listSupabaseFeedCommentPreviews((data ?? []).map((post) => post.id), client) : new Map();

  const orderById = new Map(postIds.map((id, index) => [id, index]));
  const sourceById = new Map((orderedPosts ?? []).map((item) => [item.post_id, item.source]));
  const orderedData = [...(data ?? [])].sort((left, right) => (orderById.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (orderById.get(right.id) ?? Number.MAX_SAFE_INTEGER));
  const cards = await Promise.all(orderedData.map(async (post) => {
    const assets = (post.post_media ?? [])
      .sort((left, right) => left.position - right.position)
      .map((link) => link.media_assets)
      .filter(Boolean);
    if (!assets.length) return null;
    const media = await Promise.all(assets.map(async (asset) => {
      const base = { id: asset.id, type: asset.media_type, storagePath: asset.storage_path, objectPosition: 'center 20%' };
      if (!includeMedia) return base;
      const url = await signedMediaUrl(client, asset.storage_path);
      return !url
        // Keep the post (including its owner's Delete action) readable even if
        // an earlier partial deletion or a Storage outage removed its media.
        ? { id: asset.id, type: 'image', originalType: asset.media_type, url: unavailableMediaUrl, storagePath: asset.storage_path, unavailable: true, objectPosition: 'center' }
        : { ...base, url };
    }));
    const evaluationType = post.evaluation === 'numeric_age' ? 'NUMERIC_AGE' : 'BINARY';
    const aggregate = aggregates.get(post.id);
    return {
      id: post.id,
      authorId: post.author_id,
      author: post.profiles?.handle ?? 'member',
      authorRole: post.profiles?.role,
      authorBio: post.profiles?.bio?.trim() || null,
      authorAvatarUrl: post.profiles?.avatar_path && typeof client.storage?.from?.('profile-assets')?.getPublicUrl === 'function'
        ? client.storage.from('profile-assets').getPublicUrl(post.profiles.avatar_path).data?.publicUrl ?? null
        : null,
      category: fromDatabaseCategory(post.category),
      evaluationType,
      question: post.question,
      visibility: post.visibility,
      comparisonMode: post.comparison_mode ?? null,
      allowSharePreview: post.allow_share_preview === true,
      subtext: evaluationType === 'NUMERIC_AGE' ? '참여자의 주관적인 평가를 모으고 있어요.' : '실시간 평가를 수집 중입니다',
      imageUrl: media[0].url,
      mediaType: media[0].type,
      media,
      objectPosition: 'center 20%',
      participationCount: aggregate ? aggregate.totalVotes : null,
      yesVotes: aggregate?.yesCount ?? 0,
      noVotes: aggregate?.noCount ?? 0,
      ageMin: post.age_min,
      ageMax: post.age_max,
      ageEstimate: aggregate?.averageAge ?? 0,
      ageVoteCount: aggregate?.totalVotes ?? 0,
      timestamp: formatRelativePublishedTime(post.published_at) ?? '방금 전',
      publishedAt: post.published_at,
      feedSource: sourceById.get(post.id) ?? 'discovery',
      isMyUpload,
      commentsAllowed: post.comments_allowed !== false,
      comments: commentPreviews.has(post.id) ? [commentPreviews.get(post.id)] : [],
    };
  }));
  return apiSuccess(cards.filter(Boolean), { source });
}

export async function loadRatingNoticeCard(postId, client = supabase) {
  const result = await listSupabaseCardsInServerOrder([{ post_id: postId }], { client, isMyUpload: true });
  return result.data?.[0] ?? null;
}

/** Reads every server-authorized profile post in stable newest-first order, independent of the Feed page limit. */
export async function listSupabaseMyPublishedProfileCards({ limit = 100, client = supabase, includeMedia = true } = {}) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const pageSize = Math.min(Math.max(limit, 1), 100);
  const { data, error } = await client.rpc('get_my_published_profile_post_ids', { page_size: pageSize });
  if (!error) return listSupabaseCardsInServerOrder(data, { client, source: 'supabase-profile', isMyUpload: true, includeMedia });

  // Keep the profile library usable while the owner-scoped RPC migration is
  // rolling out. RLS plus the explicit author filter preserve the same scope.
  const { data: ownedPosts, error: fallbackError } = await client
    .from('posts')
    .select('id,published_at')
    .eq('author_id', identity.user.id)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(pageSize);
  if (fallbackError) return apiFailure(API_ERROR.INTERNAL_ERROR, '내 업로드를 불러오지 못했어요.');
  return listSupabaseCardsInServerOrder((ownedPosts ?? []).map((post) => ({ post_id: post.id, published_at: post.published_at })), { client, source: 'supabase-profile-fallback', isMyUpload: true, includeMedia });
}

/** Reads the current member's still-accessible Scraps in saved-time order for a Feed-detail popup. */
export async function listSupabaseMyScrapFeedCards({ limit = 100, client = supabase } = {}) {
  const identity = await requireUser(client);
  if (identity.error) return identity.error;
  const pageSize = Math.min(Math.max(limit, 1), 100);
  const { data, error } = await client.rpc('get_my_scrap_post_ids', { page_size: pageSize });
  if (error) return apiFailure(API_ERROR.INTERNAL_ERROR, '스크랩을 불러오지 못했어요.');
  const cards = await listSupabaseCardsInServerOrder(data, { client, source: 'supabase-scraps' });
  if (cards.error) return cards;
  const savedAtById = new Map((data ?? []).map((item) => [item.post_id, item.saved_at]));
  return apiSuccess(cards.data.map((card) => ({ ...card, savedAt: savedAtById.get(card.id) ?? null })), cards.meta);
}

/** Maps the reduced deployed post schema without requiring profile, media, or vote-row reads. */
export function mapSupabaseFeedPost(post) {
  return {
    id: post.id,
    authorId: post.author_id,
    category: post.category,
    evaluationType: post.evaluation === 'numeric_age' ? 'NUMERIC_AGE' : 'BINARY',
    question: post.question,
    ageMin: post.age_min,
    ageMax: post.age_max,
    publishedAt: post.published_at,
  };
}

/**
 * Prepares the future server feed while keeping today's mock feed untouched.
 * Empty and unavailable states deliberately return an empty successful page.
 */
export async function listSupabasePublishedPosts({ category, limit = 20, client = supabase } = {}) {
  if (!client) return apiSuccess([], { source: 'unavailable', nextCursor: null });
  if (typeof client.rpc !== 'function') return apiSuccess([], { source: 'degraded', nextCursor: null });
  const pageSize = Math.min(Math.max(limit, 1), 50);
  const { data: orderedPosts, error: orderError } = await client.rpc('get_personalized_feed_post_ids', { page_size: pageSize, category_filter: category ?? null });
  if (orderError) return apiSuccess([], { source: 'degraded', nextCursor: null });
  const postIds = (orderedPosts ?? []).map((item) => item.post_id).filter(Boolean);
  if (!postIds.length) return apiSuccess([], { source: 'supabase', nextCursor: null });
  let query = client
    .from('posts')
    .select('id,author_id,category,evaluation,question,age_min,age_max,published_at')
    .eq('status', 'published')
    .in('id', postIds);
  const { data, error } = await query;
  if (error) return apiSuccess([], { source: 'degraded', nextCursor: null });
  const orderById = new Map(postIds.map((id, index) => [id, index]));
  return apiSuccess([...(data ?? [])]
    .sort((left, right) => (orderById.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (orderById.get(right.id) ?? Number.MAX_SAFE_INTEGER))
    .map(mapSupabaseFeedPost), { source: 'supabase', nextCursor: null });
}
