import { FeedPinDialog, feedPinText } from './FeedPinDialog.jsx';
import QuickInviteDialog from '../feedback/QuickInviteDialog.jsx';
import { trackGa4Event } from '../../services/ga4.js';
import { uiText } from '../../services/uiText.js';
import AgeVotePanel from './AgeVotePanel.jsx';
import {feedPositionScope,readFeedPosition,saveFeedPosition,clearFeedPosition,feedSessionStorage} from './feedPosition.js';
import {createVoteRequest,ratingCountPrompt} from './voteRequest.js';
import QuickNote from '../feedback/QuickNote.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { observeFeedImage, retainedImageSource } from './imageLoading.js';
import { renewMediaUrl } from './renewMediaUrl.js';
import { createPortal } from 'react-dom';
import { Bookmark, ChevronRight, CircleCheck, CircleX, Ellipsis, Maximize, Pencil, Share2, Trash2, UserCheck, UserPlus, X } from 'lucide-react';
import { getSampleStatus } from '../../services/mockApi.js';
import { enterNativeVideoFullscreen } from './videoFullscreen.js';
import { captureVideoPoster } from './videoPoster.js';
import { bindCommentViewport } from './commentViewport.js';
import BrandMark from '../../components/brand/BrandMark.jsx';
import { formatPublishedTime } from '../../services/publishedTime.js';
import ResultCard, { ResultActions } from './ResultCard.jsx';
import { Dialog, DialogContent, DialogClose } from '../../components/ui/Dialog.jsx';
import ComparisonMedia from '../growth/ComparisonMedia.jsx';
import { isComparison,binaryLabels } from '../growth/comparison.js';
import ParticipationFeedback from './ParticipationFeedback.jsx';
import RatingParticipation, { useRatingParticipation } from './RatingParticipation.jsx';
import { DEMO_POST_IDS, participationCount, nextVisibleCard } from './ratingParticipation.js';
import { scrollFeedCardIntoView } from './feedCardScroll.js';
import ShareResultCard from './ShareResultCard.jsx';
import { feedQuestionPresentation } from '../../services/exampleQuestion.js';

/** 정의: 카드 전환 제스처가 아닌, 사용자의 스크롤 거리를 그대로 반영하는 연속 피드다. */
export default function FeedView({ commentState, onCommentStateChange, locale = 'ko', feedMode = 'all', onFeedModeChange, categories, cards, activeCategory, featuredPostId = null, landingPostId = null, activePin, onPinChanged, hasMore = false, onLoadMore, onVisiblePostIdsChange, votedIds, boostCandidateIds, boostedPostIds, liveReactions = [], savedPostIds, followingIds, currentUserId, positionReady = false, ratingEligible = false, showParticipationPrompt = false, draftReminder = false, publishedConfirmation = null, onDismissPublishedConfirmation, onOpenInvitations, onCategoryChange, onShuffle, onVote, onShare, onToggleSave, onToggleFollow, onBlockAuthor, onReportPost, onBoost, onStartUpload, onAddComment, onThankComment, onEditComment, onDeleteComment, onLoadComments }) {
  const participation = useRatingParticipation({ cards, votedIds, userId: currentUserId, eligible: ratingEligible, onVote, hasMore, locale });
  const [localCommentState, setLocalCommentState] = useState(null);
  const context = commentState === undefined ? localCommentState : commentState;
  const updateContext = onCommentStateChange ?? setLocalCommentState;
  const expandedPost = context?.post ?? null;
  const draft = context?.body ?? '';
  const setExpandedPost = post => updateContext(state => ({ ...state, post }));
  const setDraft = body => updateContext(state => ({ ...state, body }));

  const [clockNow, setClockNow] = useState(() => Date.now());
  const categoryRailRef = useRef(null);
  const categoryDrag = useRef(null);
  const feedRef = useRef(null);
  const pageSentinelRef = useRef(null);
  const loadMoreRef = useRef(onLoadMore);
  const loadMoreInFlight = useRef(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [nextNavigation, setNextNavigation] = useState(null);
  const navigationScope = JSON.stringify([currentUserId, activeCategory, feedMode, featuredPostId]);
  const navigationScopeRef = useRef(navigationScope);
  navigationScopeRef.current = navigationScope;
  const firstCardId = cards[0]?.id ?? null;
  const cardIdsKey = cards.map((card) => card.id).join('|');
  loadMoreRef.current = onLoadMore;
  const positionScope=feedPositionScope(currentUserId,activeCategory,feedMode,featuredPostId);
  const [restoredPosition,setRestoredPosition]=useState(null);
  const latestCards=useRef(cards);latestCards.current=cards;
  useLayoutEffect(()=>{
    if(!positionReady)return;
    const storage=feedSessionStorage(),feed=feedRef.current;
    if(!positionScope){clearFeedPosition(storage);setRestoredPosition(null);return;}
    if(!feed)return;
    const entering = landingPostId && landingPostId === latestCards.current[0]?.id;
    if (entering) clearFeedPosition(storage);
    const saved=readFeedPosition(storage,positionScope,latestCards.current.map(c=>c.id));
    setRestoredPosition(saved);
    const root=/^(auto|scroll)$/.test(getComputedStyle(feed).overflowY)?feed:feed.closest('.editorial-main--feed');
    if(!root)return;
    let restoring=true;
    const frame=requestAnimationFrame(()=>{
      const article=[...feed.querySelectorAll('article[data-post-id]')].find(el=>el.dataset.postId===saved?.postId);
      if (entering) {
        root.scrollTop = 0;
      } else if(article)root.scrollTop+=article.getBoundingClientRect().top-root.getBoundingClientRect().top+saved.offset;
      restoring=false;
    });
    const capture=()=>{
      if(restoring)return;
      const bounds=root.getBoundingClientRect();
      const article=[...feed.querySelectorAll('article[data-post-id]')].find(el=>{const r=el.getBoundingClientRect();return r.bottom>bounds.top+1&&r.top<bounds.bottom;});
      if(article)saveFeedPosition(storage,positionScope,{postId:article.dataset.postId,offset:bounds.top-article.getBoundingClientRect().top,mediaIndex:Number(article.dataset.mediaIndex)||0});
    };
    let scrollFrame=null;
    const onScroll=()=>{if(scrollFrame===null)scrollFrame=requestAnimationFrame(()=>{scrollFrame=null;capture();});};
    root.addEventListener('scroll',onScroll,{passive:true});
    const onHidden=()=>{if(document.visibilityState==='hidden')capture();};
    window.addEventListener('pagehide',capture);document.addEventListener('visibilitychange',onHidden);
    return()=>{capture();cancelAnimationFrame(frame);if(scrollFrame!==null)cancelAnimationFrame(scrollFrame);root.removeEventListener('scroll',onScroll);window.removeEventListener('pagehide',capture);document.removeEventListener('visibilitychange',onHidden);};
  },[positionScope,positionReady,landingPostId,currentUserId]);
  useLayoutEffect(()=>{if(!positionReady||!positionScope)return;const saved=readFeedPosition(feedSessionStorage(),positionScope,cards.map(c=>c.id));if(!saved)setRestoredPosition(null);},[cardIdsKey,positionReady,positionScope]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useLayoutEffect(() => {
    if (!featuredPostId || firstCardId !== featuredPostId) return;
    const feed = feedRef.current;
    if (feed) {
      feed.scrollTop = 0;
      feed.scrollLeft = 0;
    }
    const main = feed?.closest('.editorial-main--feed');
    if (main) main.scrollTop = 0;
  }, [featuredPostId, activeCategory, firstCardId]);
  useEffect(() => {
    const sentinel = pageSentinelRef.current;
    if (!hasMore || !sentinel || !('IntersectionObserver' in window)) return undefined;
    const section = feedRef.current;
    const main = section?.closest('.editorial-main--feed');
    const sectionScrollable = section && /^(auto|scroll)$/.test(window.getComputedStyle(section).overflowY);
    const root = sectionScrollable ? section : main;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void requestNextPage();
    }, { root, rootMargin: '640px 0px', threshold: 0 });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cards.length, hasMore, navigationScope]);
  useLayoutEffect(() => {
    if (!nextNavigation) return;
    if (nextNavigation.scope !== navigationScope) {
      setNextNavigation(null);
      return;
    }
    if (nextNavigation.status !== 'loading') return;
    const target = nextVisibleCard(cards, nextNavigation.cardId);
    if (target) {
      const element = [...(feedRef.current?.querySelectorAll('article[data-post-id]') ?? [])]
        .find(node => node.dataset.postId === target.id);
      if (scrollFeedCardIntoView(element)) {
        setNextNavigation(null);
        return;
      }
    }
    if (nextNavigation.done) {
      setNextNavigation({ ...nextNavigation, status: !hasMore && nextNavigation.ok ? 'end' : 'retry' });
    }
  }, [nextNavigation, navigationScope, cards, hasMore]);

  /** Replay missed reactions only while the member can actually see this card. */
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed || !onVisiblePostIdsChange) return undefined;
    const articles = [...feed.querySelectorAll('article[data-post-id]')];
    if (!('IntersectionObserver' in window)) {
      onVisiblePostIdsChange(new Set(articles.map((article) => article.dataset.postId)));
      return () => onVisiblePostIdsChange(new Set());
    }
    const main = feed.closest('.editorial-main--feed');
    const feedScrollable = /^(auto|scroll)$/.test(window.getComputedStyle(feed).overflowY);
    const visibleIds = new Set();
    const report = () => onVisiblePostIdsChange((current) => current.size === visibleIds.size && [...visibleIds].every((id) => current.has(id)) ? current : new Set(visibleIds));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = entry.target.dataset.postId;
        if (!id) continue;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.2) visibleIds.add(id);
        else visibleIds.delete(id);
      }
      report();
    }, { root: feedScrollable ? feed : main, threshold: 0.2 });
    articles.forEach((article) => observer.observe(article));
    return () => {
      observer.disconnect();
      onVisiblePostIdsChange((current) => current.size ? new Set() : current);
    };
  }, [cardIdsKey, onVisiblePostIdsChange]);
  /** 정의: PC에서도 스크롤바 없이 카테고리 탭 띠를 잡아 좌우로 탐색한다. */
  function startCategoryDrag(event) {
    // A tap on a category button must remain a click; only the empty rail is draggable.
    if (event.target.closest('button')) { categoryDrag.current = null; return; }
    categoryDrag.current = { x: event.clientX, scrollLeft: categoryRailRef.current?.scrollLeft ?? 0 };
  }
  function moveCategoryDrag(event) { if (!categoryDrag.current || !categoryRailRef.current) return; categoryRailRef.current.scrollLeft = categoryDrag.current.scrollLeft - (event.clientX - categoryDrag.current.x); }
  function endCategoryDrag() { categoryDrag.current = null; }

  const [pinCard, setPinCard] = useState(null);
  const [quickInvitePostId,setQuickInvitePostId]=useState(null);
  const publishedPhoto = publishedConfirmation?.card;
  const canInviteForPublishedPhoto = publishedPhoto?.visibility === 'public'
    && publishedPhoto.evaluationType === 'BINARY'
    && publishedPhoto.mediaType === 'image' && !publishedPhoto.comparisonMode;
  const expandedCard = expandedPost ? cards.find((item) => item.id === expandedPost.card.id) : null;
  return <>
    <div ref={categoryRailRef} onPointerDown={startCategoryDrag} onPointerMove={moveCategoryDrag} onPointerUp={endCategoryDrag} onPointerCancel={endCategoryDrag} className="feed-category-rail relative z-40 mb-0 flex w-full shrink-0 cursor-grab items-center gap-1 overflow-x-auto px-4 py-0.5 no-scrollbar touch-pan-x active:cursor-grabbing">
      <CategoryButton label={locale === "zh" ? "随机" : locale === "es" ? "Aleatorio" : locale === "en" ? "Shuffle" : "셔플"} active={activeCategory === 'ALL' && feedMode === 'all'} color="#00f0ff" idleColor="#735c00" icon="shuffle" onClick={()=>{onFeedModeChange?.('all');onShuffle?.();}} />
      {Object.entries(categories).map(([id, category]) => <CategoryButton key={id} label={category.label} active={activeCategory === id} color={category.color} onClick={() => onCategoryChange(id)} />)}
    </div>
    {feedMode === 'rate' && cards.length > 0 && <aside data-no-translate className="mx-4 mb-1.5 text-sm">
      {{ ko: '아직 평가하지 않은 사진이에요. 마음에 드는 사진부터 골라 보세요.',
        en: 'Start with any photo you haven’t rated yet.',
        zh: '这些照片你还没评价过，选一张开始吧。',
        es: 'Elige una foto que aún no hayas valorado.' }[locale]}
    </aside>}
    {feedMode==='waiting'&&<aside data-no-translate className="mx-4 mb-1.5 rounded-lg border border-[#d9d4c9] bg-[#fbf9f4] px-3 py-2 text-[11px] text-[#1b1c19]">{(locale === 'es' ? "Aquí hay fotos con pocas valoraciones que aún no has valorado. Puedes elegir una u omitirla; no es necesario subir tu propia foto." : locale === 'zh' ? "这里是你尚未评价、且评价较少的照片。可以选一张，也可以跳过，无需上传自己的照片。" : locale==='en'?'Photos with fewer ratings, which you have not rated yet. Choose one, or skip any photo. You do not need to upload your own.':'평가가 적고 내가 아직 평가하지 않은 사진입니다. 한 장을 골라보세요. 언제든 건너뛸 수 있고, 내 사진을 올릴 필요는 없어요.')}</aside>}
    {ratingEligible && <RatingParticipation locale={locale} participation={participation} />}
    {publishedConfirmation ? <FeedUploadNudge locale={locale} kind="published" onAction={onDismissPublishedConfirmation} onShare={canInviteForPublishedPhoto && onOpenInvitations ? () => setQuickInvitePostId(publishedConfirmation.id) : undefined} /> : draftReminder ? <FeedUploadNudge locale={locale} kind="draft" onAction={onStartUpload} /> : showParticipationPrompt && votedIds?.size > 0 && feedMode === 'all' ? <FeedUploadNudge locale={locale} kind="prompt" onAction={onStartUpload} /> : null}

    {pinCard && onPinChanged && <FeedPinDialog card={pinCard} locale={locale} onClose={() => setPinCard(null)} onChanged={onPinChanged} />}
    {quickInvitePostId && <QuickInviteDialog postId={quickInvitePostId} locale={locale} onClose={()=>setQuickInvitePostId(null)} onManage={()=>{onOpenInvitations?.(quickInvitePostId);setQuickInvitePostId(null);}}/>}
    {ratingEligible && <div className="mx-4 mb-1.5 shrink-0 text-right"><ParticipationFeedback locale={locale} className="min-h-8 text-[10px] text-[#66686d] underline underline-offset-2" /></div>}
    {(cards.length || hasMore) ? <section ref={feedRef} className="editorial-feed editorial-feed--scroll relative flex w-full min-h-0 flex-col items-center">
      <div className="media-carousel media-carousel--scroll relative w-full">
        {cards.map((item) => <FeedPost key={item.id} initialMediaIndex={restoredPosition?.postId===item.id?restoredPosition.mediaIndex:0} card={item} locale={locale} categories={categories}
          pinned={activePin?.postId === item.id}
          onManagePin={onPinChanged && item.visibility === 'public' && item.authorId && !item.comparisonMode ? () => setPinCard(item) : undefined} clockNow={clockNow} hasVoted={votedIds?.has(item.id)} isOwnPost={Boolean(item.authorId === currentUserId || (item.isMyUpload && !item.authorId))} boostEligible={boostCandidateIds?.has(item.id)} boostRequested={boostedPostIds?.has(item.id) || item.boostStatus === 'active'} liveReactions={liveReactions.filter((reaction) => reaction.postId === item.id)} saved={savedPostIds?.has(item.id)} following={followingIds?.has(item.authorId ?? `sample:${String(item.author).trim().toLowerCase()}`)} currentUserId={currentUserId} onVote={participation.vote} hasFeedbackNext={votedIds?.has(item.id) && Boolean(participation.feedbackTarget(item))} onNext={handleNextPhoto} nextStatus={nextNavigation?.scope === navigationScope && nextNavigation.cardId === item.id ? nextNavigation.status : null} onShare={onShare} onInvite={item.authorId === currentUserId && item.visibility === 'public' && item.evaluationType === 'BINARY' && item.mediaType === 'image' && !item.comparisonMode ? () => setQuickInvitePostId(item.id) : undefined} onToggleSave={onToggleSave} onToggleFollow={onToggleFollow} onBlockAuthor={onBlockAuthor} onReportPost={onReportPost} onBoost={onBoost} onStartUpload={onStartUpload} onOpenComments={(post) => { updateContext(previous => ({ post, postId: post.card.id, body: previous?.postId === post.card.id ? previous.body : '' })); void onLoadComments?.(post.card.id); }} />)}
      </div>
      {hasMore && <div ref={pageSentinelRef} className="feed-page-sentinel" aria-live="polite">
        {!cards.length || loadMoreError || !('IntersectionObserver' in window) ? <button type="button" disabled={loadingMore} onClick={() => void requestNextPage()}>{loadingMore ? ((locale === 'es' ? "Cargando..." : locale === 'zh' ? "正在加载…" : locale === 'en' ? 'Loading…' : '불러오는 중…')) : ((locale === 'es' ? "Cargar más" : locale === 'zh' ? "加载更多" : locale === 'en' ? 'Load more' : '더 불러오기'))}</button> : null}
      </div>}
      {expandedPost && expandedCard && <CommentPanel locale={locale} card={expandedCard} timestamp={expandedPost.timestamp} media={expandedPost.media} comments={expandedCard.comments ?? []} currentUserId={currentUserId} draft={draft} onDraftChange={setDraft} onClose={() => setExpandedPost(null)} onSubmit={async () => { if (await onAddComment(expandedCard.id, draft)) setDraft(''); }} onThank={(commentId, thanked) => onThankComment?.(expandedCard.id, commentId, thanked)} onEdit={(commentId, body) => onEditComment?.(expandedCard.id, commentId, body)} onDelete={(commentId) => onDeleteComment?.(expandedCard.id, commentId)} />}
    </section> : feedMode !== 'all' ? <section className="feed-empty"><h1>{(locale === 'es' ? "No hay fotos pendientes de valoración por el momento." : locale === 'zh' ? "暂时没有待评价的照片。" : locale==='en'?'No photos waiting here right now.':'지금은 평가를 기다리는 사진이 없어요.')}</h1><button type="button" className="feed-empty__action" onClick={()=>onFeedModeChange?.('all')}>{(locale === 'es' ? "Ver todas las fotos" : locale === 'zh' ? "查看所有照片" : locale==='en'?'See all photos':'전체 피드 보기')}</button></section>: <EmptyFeed locale={locale} onStartUpload={onStartUpload} />}
  </>;

  function handleNextPhoto(card, skip) {
    if (participation.next(card, skip)) {
      setNextNavigation(null);
      return;
    }
    const pending = { cardId: card.id, scope: navigationScope, status: hasMore ? 'loading' : 'end' };
    setNextNavigation(pending);
    if (!hasMore) return;
    void requestNextPage().then(ok => {
      setNextNavigation(current => current === pending ? { ...pending, done: true, ok } : current);
    });
  }

  // Share the same in-flight page between the intersection observer and the explicit next button.
  function requestNextPage() {
    const scope = navigationScopeRef.current;
    if (loadMoreInFlight.current?.scope === scope) return loadMoreInFlight.current.promise;
    const load = loadMoreRef.current;
    if (!load) return Promise.resolve(false);
    setLoadingMore(true);
    setLoadMoreError(false);
    const request = { scope };
    request.promise = Promise.resolve()
      .then(() => load())
      .then(loaded => loaded !== false, () => false)
      .then(ok => {
        if (navigationScopeRef.current === scope) setLoadMoreError(!ok);
        return ok;
      })
      .finally(() => {
        if (loadMoreInFlight.current !== request) return;
        loadMoreInFlight.current = null;
        if (navigationScopeRef.current === scope) setLoadingMore(false);
      });
    loadMoreInFlight.current = request;
    return request.promise;
  }

}

const DAILY_UPLOAD_PROMPTS = [
  { category: 'SocialProfile', ko: '이 프로필 사진, 첫인상이 좋아 보이나요?', en: 'Does this profile photo make a good first impression?', zh: '这张头像给人的第一印象好吗？', es: '¿Esta foto de perfil da una buena primera impresión?' },
  { category: 'Outfit', ko: '오늘 이 룩, 잘 어울려 보이나요?', en: 'Does today’s look suit me?', zh: '今天这套穿搭适合我吗？', es: '¿Me queda bien el atuendo de hoy?' },
  { category: 'Work', ko: '이 업무용 사진, 신뢰감 있어 보이나요?', en: 'Does this work photo feel confident and trustworthy?', zh: '这张工作照片看起来有自信、值得信任吗？', es: '¿Esta foto profesional transmite seguridad y confianza?' },
  { category: 'Date', ko: '첫 만남에 이 사진, 호감이 가나요?', en: 'Would this photo make a good first-date impression?', zh: '这张照片适合给第一次见面的人看吗？', es: '¿Esta foto da buena impresión para una primera cita?' },
];

/** A compact, non-blocking prompt that never replaces or restricts the feed. */
function FeedUploadNudge({ locale, kind, onAction, onShare }) {
  const korean = locale === 'ko';
  const prompt = DAILY_UPLOAD_PROMPTS[Math.floor(Date.now() / 86_400_000) % DAILY_UPLOAD_PROMPTS.length];
  const content = kind === 'published'
    ? { icon: 'check_circle', title: (locale === 'es' ? "Publicación realizada" : locale === 'zh' ? "帖子已发布" : korean ? '게시 완료' : 'Post published'), body: onShare ? ((locale === 'es' ? "Los amigos pueden dejar su opinión sin registrarse." : locale === 'zh' ? "朋友无需注册即可反馈。" : korean ? '친구가 가입 없이 의견을 남길 수 있어요.' : 'Friends can respond without an account.')) : ((locale === 'es' ? "Las publicaciones se muestran según el alcance elegido. Puedes ver los resultados en tu perfil." : locale === 'zh' ? "帖子按你选择的范围展示。可在个人主页查看结果。" : korean ? '선택한 공개 범위로 등록됐어요. 평가는 프로필에서도 확인할 수 있어요.' : 'Your post uses the visibility you selected. You can follow results from your profile.')), action: (locale === 'es' ? "Entendido" : locale === 'zh' ? "知道了" : korean ? '확인' : 'Got it') }
    : kind === 'draft'
      ? { icon: 'edit_note', title: (locale === 'es' ? "Tienes una publicación sin terminar" : locale === 'zh' ? "你有一条未完成的帖子" : korean ? '작성 중인 게시물이 있어요' : 'You have an unfinished post'), body: (locale === 'es' ? "Los archivos multimedia seleccionados y la información introducida se conservarán durante esta visita." : locale === 'zh' ? "此次访问期间会保留所选媒体和已填信息。" : korean ? '선택한 사진과 작성 내용은 이번 방문 동안 그대로 유지돼요.' : 'Your selected media and details stay here for this visit.'), action: (locale === 'es' ? "Continuar" : locale === 'zh' ? "继续" : korean ? '계속 작성' : 'Continue') }
      : { icon: 'add_a_photo', title: (locale === 'es' ? "Una foto de hoy" : locale === 'zh' ? "今天的一张照片" : korean ? '오늘의 한 장' : 'One photo for today'), body: prompt[locale] ?? prompt.en, action: (locale === 'es' ? "Pedir opinión" : locale === 'zh' ? "征求意见" : korean ? '평가받기' : 'Get feedback') };
  const action = kind === 'prompt' ? () => onAction?.({ category: prompt.category, question: prompt[locale] ?? prompt.en }) : onAction;
  return <aside className="mx-4 mb-1.5 flex shrink-0 items-center gap-2 rounded-lg border border-[#d9d4c9] bg-[#fbf9f4] px-3 py-2 text-[#1b1c19] shadow-sm" aria-label={content.title}><span className="material-symbols-outlined text-[19px] text-[#d94c70]" aria-hidden="true">{content.icon}</span><div className="min-w-0 flex-1"><strong className="block text-[11px]">{content.title}</strong><p className="text-[10px] text-[#66686d]">{content.body}</p></div><div data-no-translate className="flex shrink-0 flex-col items-end gap-1">{onShare && <button type="button" onClick={onShare} className="min-h-11 max-w-[10rem] rounded-xl bg-[#735c00] px-2.5 py-1 text-center text-[11px] font-bold text-white">{(locale === 'es' ? "Crear enlace de invitación para amigos" : locale === 'zh' ? "创建好友邀请链接" : korean ? '친구에게 평가 링크 만들기' : 'Create a link for friends')}</button>}<button type="button" onClick={action} className="min-h-8 shrink-0 rounded-full border border-[#d94c70]/60 px-2.5 py-1 text-[10px] font-bold text-[#a22d50]">{content.action}</button></div></aside>;
}

function FeedPost({ initialMediaIndex=0, card, locale, pinned, onManagePin, categories, clockNow, hasVoted, isOwnPost, boostEligible, boostRequested, liveReactions, saved, following, currentUserId, onVote, hasFeedbackNext, onNext, nextStatus, onShare, onInvite, onToggleSave, onToggleFollow, onBlockAuthor, onReportPost, onBoost, onStartUpload, onOpenComments }) {
  const [mediaIndex, setMediaIndex] = useState(0);
  const [nearViewport, setNearViewport] = useState(false);
  const [imagePrepared, setImagePrepared] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [sharePreviewOpen, setSharePreviewOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const photoButtonRef = useRef(null);
  const voteGate=useRef(createVoteRequest());
  const [voteBusy,setVoteBusy]=useState(false),[voteFailed,setVoteFailed]=useState(false);
  const [noteReady, setNoteReady] = useState(false);
  const [firstSaved, setFirstSaved] = useState(false);
  const nextButtonRef = useRef(null);
  async function castVote(value) {
    if (voteGate.current.pending || hasVoted) return;
    setVoteBusy(true);
    setVoteFailed(false);
    try {
      const result = await voteGate.current.run(() => onVote(value, card));
      if (!result?.ok) setVoteFailed(true);
      else if (result.server) {
        setNoteReady(true);
        setFirstSaved(result.firstSaved === true);
      }
    } catch {
      setVoteFailed(true);
    } finally {
      setVoteBusy(false);
    }
  }
  useEffect(() => { if (!nearViewport) setNoteReady(false); }, [nearViewport]);
  const videoRef = useRef(null);
  const articleRef = useRef(null);
  const mediaTrackRef = useRef(null);
  const mediaSwipeStart = useRef(null);
  useEffect(() => { setMediaIndex(Math.min(initialMediaIndex,Math.max(0,(card.media?.length||1)-1))); setIsVideoPlaying(false); setSaveNotice(''); }, [card.id,initialMediaIndex]);
  useEffect(() => {
    setImagePrepared(false);
    if (!articleRef.current) return undefined;
    return observeFeedImage(articleRef.current, () => setImagePrepared(true));
  }, [card.id]);
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return undefined;
    if (!('IntersectionObserver' in window)) { setNearViewport(true); return undefined; }
    const feed = article.closest('.editorial-feed--scroll');
    const main = article.closest('.editorial-main--feed');
    const feedScrollable = feed && /^(auto|scroll)$/.test(window.getComputedStyle(feed).overflowY);
    const observer = new IntersectionObserver(([entry]) => setNearViewport(entry.isIntersecting), {
      root: feedScrollable ? feed : main,
      rootMargin: '480px 0px',
      threshold: 0,
    });
    observer.observe(article);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!nearViewport) {
      videoRef.current?.pause();
      setIsVideoPlaying(false);
    }
  }, [nearViewport]);
  const theme = categories[card.category];
  const media = card.media?.length ? card.media : [{ id: `${card.id}-main`, type: card.mediaType ?? 'image', url: card.imageUrl, objectPosition: card.objectPosition }];
  const activeMedia = media[mediaIndex];
  const isVideo = isVideoMedia(activeMedia);
  const comparison=isComparison(card);
  const [positiveLabel,negativeLabel]=binaryLabels(card, locale);
  const isAge = card.evaluationType === 'NUMERIC_AGE';
  const total = isAge ? card.ageVoteCount : card.yesVotes + card.noVotes;
  const yesPercent = isAge || total === 0 ? 0 : Math.round((card.yesVotes / total) * 100);
  const noPercent = total > 0 ? 100 - yesPercent : 0;
  const timestamp = formatPublishedTime(card.publishedAt, { locale, now: clockNow }) || card.timestamp;
  const authorKey = card.authorId ?? `sample:${String(card.author).trim().toLowerCase()}`;
  function selectMedia(nextIndex) {
    const boundedIndex = Math.max(0, Math.min(media.length - 1, nextIndex));
    if (boundedIndex !== mediaIndex) {
      videoRef.current?.pause();
      setIsVideoPlaying(false);
      setMediaIndex(boundedIndex);
    }
  }
  function startMediaSwipe(event) {
    if(comparison)return;
    const target = event.target instanceof Element ? event.target : null;
    if (media.length < 2 || event.touches.length !== 1 || target?.closest('button, a, input, textarea, select, [role="dialog"]')) {
      mediaSwipeStart.current = null;
      return;
    }
    const touch = event.touches[0];
    if (target instanceof HTMLVideoElement) {
      const bounds = target.getBoundingClientRect();
      if (touch.clientY >= bounds.bottom - 58) { mediaSwipeStart.current = null; return; }
    }
    mediaSwipeStart.current = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, width: event.currentTarget.getBoundingClientRect().width };
    mediaTrackRef.current?.classList.add('media-track--dragging');
  }
  function moveMediaSwipe(event) {
    const start = mediaSwipeStart.current;
    const touch = event.touches[0];
    if (!start || !touch || Math.abs(touch.clientX - start.x) <= Math.abs(touch.clientY - start.y)) return;
    const deltaX = touch.clientX - start.x;
    const atEdge = (mediaIndex === 0 && deltaX > 0) || (mediaIndex === media.length - 1 && deltaX < 0);
    const resistedDelta = atEdge ? deltaX * 0.28 : deltaX;
    mediaTrackRef.current?.style.setProperty('--media-drag-offset', `${resistedDelta}px`);
  }
  function finishMediaSwipe(event) {
    const start = mediaSwipeStart.current;
    mediaSwipeStart.current = null;
    mediaTrackRef.current?.classList.remove('media-track--dragging');
    const touch = event.changedTouches[0];
    if (!start || !touch || media.length < 2) { mediaTrackRef.current?.style.removeProperty('--media-drag-offset'); return; }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const velocity = Math.abs(deltaX) / Math.max(1, event.timeStamp - start.time);
    const shouldAdvance = Math.abs(deltaX) >= start.width * 0.2 || (Math.abs(deltaX) >= 28 && velocity >= 0.35);
    const horizontal = Math.abs(deltaX) > Math.abs(deltaY);
    const direction = deltaX < 0 ? 1 : -1;
    mediaTrackRef.current?.style.removeProperty('--media-drag-offset');
    if (!horizontal || !shouldAdvance) return;
    selectMedia(mediaIndex + direction);
  }
  async function toggleSaved() { const result = await onToggleSave(card.id); if (result?.ok) setSaveNotice(result.saved ? ((locale === 'es' ? "Guardado" : locale === 'zh' ? "已收藏" : locale === 'en' ? 'Saved to Scraps' : '스크랩에 저장됨')) : ((locale === 'es' ? "Eliminado de guardados" : locale === 'zh' ? "已取消收藏" : locale === 'en' ? 'Removed from Scraps' : '스크랩에서 제거됨'))); }
  const stopVideoControlGesture = (event) => event.stopPropagation();
  const toggleInlinePlayback = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) { video.pause(); return; }
    if (video.ended) video.currentTime = 0;
    void video.play().catch(() => setIsVideoPlaying(false));
  };
  const toggleInlinePlaybackFromClick = (event) => {
    if (event.detail === 0) toggleInlinePlayback(event);
    else event.stopPropagation();
  };
  const enterFullscreen = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (videoRef.current) enterNativeVideoFullscreen(videoRef.current);
  };
  const questionDisplay = feedQuestionPresentation(card.question, card.author, DEMO_POST_IDS.has(card.id));
  const photoLabel = { ko: '사진 크게 보기', en: 'View full photo', zh: '查看完整照片', es: 'Ver foto completa' }[locale];
  const closePhotoLabel = { ko: '사진 닫기', en: 'Close photo', zh: '关闭照片', es: 'Cerrar foto' }[locale];
  const resultVisible = hasVoted || isOwnPost;
  const firstActions = firstSaved && hasVoted && !isOwnPost;
  const nextLabel = firstActions
    ? { ko: '다음 사진 평가', en: 'Rate next photo', zh: '评价下一张', es: 'Valorar otra' }[locale]
    : resultVisible ? { ko: '다음 사진', en: 'Next photo', zh: '下一张', es: 'Siguiente' }[locale] : { ko: '사진 건너뛰기', en: 'Skip photo', zh: '跳过照片', es: 'Omitir foto' }[locale];
  const pinText = feedPinText(locale);
  const nextStatusText = nextStatus ? ({
    ko: { loading: '다음 사진을 불러오는 중…', retry: '다음 사진을 불러오지 못했어요. 다시 눌러 주세요.', end: '이 목록의 마지막 사진이에요. 다른 카테고리도 살펴보세요.' },
    en: { loading: 'Loading more photos…', retry: 'Could not load the next photo. Tap again to retry.', end: 'You reached the end of this list. Try another category.' },
    zh: { loading: '正在加载下一张照片…', retry: '未能加载下一张照片，请再次点击。', end: '已到此列表末尾，可以浏览其他分类。' },
    es: { loading: 'Cargando más fotos…', retry: 'No se pudo cargar la siguiente foto. Toca de nuevo.', end: 'Llegaste al final de esta lista. Explora otra categoría.' },
  }[locale] ?? {})[nextStatus] : null;
  const nextAccessibleLabel = hasVoted && hasFeedbackNext ? { ko: '평가를 기다리는 사진 보기', en: 'Rate a photo that needs feedback', zh: '评价一张征求意见的照片', es: 'Valorar una foto que solicita opinión' }[locale] : nextLabel;
  const uploadLabel = firstActions
    ? { ko: '내 사진도 의견 받기', en: 'Get feedback on mine', zh: '也请大家评价我的照片', es: 'Opinar sobre mi foto' }[locale]
    : isOwnPost ? { ko: '다른 모습 평가받기', en: 'Rate another look', zh: '评价另一套穿搭', es: 'Evaluar otro look' }[locale] : { ko: '나도 평가받기', en: 'Get feedback too', zh: '我也想征求意见', es: 'Pedir opinión' }[locale];
  const boostAction = isOwnPost && boostEligible && !boostRequested && onBoost ? () => onBoost(card) : undefined;
  const aiLabel = { ko: 'AI 생성 이미지', en: 'AI-generated image', zh: 'AI 生成图像', es: 'Imagen generada con IA' }[locale] ?? 'AI-generated image';
  return <article ref={articleRef} data-post-id={card.id} data-media-index={mediaIndex} onTouchStart={startMediaSwipe} onTouchMove={moveMediaSwipe} onTouchEnd={finishMediaSwipe} onTouchCancel={() => { mediaSwipeStart.current = null; mediaTrackRef.current?.classList.remove('media-track--dragging'); mediaTrackRef.current?.style.removeProperty('--media-drag-offset'); }} className="media-card feed-post-card relative z-10 w-full overflow-hidden rounded-xl border border-surface-container-high/60 bg-[#fbfaf7] shadow-2xl">
    <div className="feed-photo-stage">
    {comparison ? <ComparisonMedia locale={locale} media={media} className="comparison-media--feed absolute inset-0" /> : <div className="media-primary absolute overflow-hidden"><div ref={mediaTrackRef} className="media-primary__track" style={{ transform: `translate3d(calc(${-mediaIndex * 100}% + var(--media-drag-offset, 0px)), 0, 0)` }}>{media.map((slide, index) => <div key={slide.id ?? `${card.id}-media-${index}`} className="media-primary__slide"><CardMedia locale={locale} card={card} media={slide} className="h-full w-full object-contain object-center" showFullscreen={nearViewport && index === mediaIndex} videoControlRef={index === mediaIndex ? videoRef : undefined} onPlaybackChange={index === mediaIndex ? setIsVideoPlaying : undefined} loaded={(isVideoMedia(slide) ? nearViewport : imagePrepared) && Math.abs(index - mediaIndex) <= 1} interactive={nearViewport && index === mediaIndex} /></div>)}</div></div>}
    {!comparison && media.length > 1 && <div className="media-card-photo-nav" aria-label={locale === 'es' ? "Ver fotos" : locale === 'zh' ? "浏览照片" : uiText(locale, "사진 탐색")}><button type="button" onClick={() => selectMedia(mediaIndex - 1)} aria-label={locale === 'es' ? "Anterior" : locale === 'zh' ? "上一张" : uiText(locale, "이전 사진")} className={`media-card-photo-nav__button media-card-photo-nav__button--left ${mediaIndex === 0 ? 'invisible' : ''}`}><span className="material-symbols-outlined">chevron_left</span></button><button type="button" onClick={() => selectMedia(mediaIndex + 1)} aria-label={locale === 'es' ? "Siguiente" : locale === 'zh' ? "下一张" : uiText(locale, "다음 사진")} className={`media-card-photo-nav__button media-card-photo-nav__button--right ${mediaIndex === media.length - 1 ? 'invisible' : ''}`}><span className="material-symbols-outlined">chevron_right</span></button></div>}
    <div className="feed-top-overlay">
      <div className="feed-top-overlay__row">
        <div className="flex min-w-0 flex-col items-start gap-px">
          <div className="flex items-center gap-1 rounded-full border border-white/20 bg-black/35 px-2 py-0.5 shadow-lg backdrop-blur-sm"><span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ backgroundColor: theme.color, boxShadow: `0 0 8px ${theme.color}` }} /><span className="font-mono text-[8px] font-bold leading-none tracking-wide text-white">{isVideo ? ((locale === 'es' ? "Video" : locale === 'zh' ? "视频" : locale === 'en' ? 'VIDEO' : '영상')) : ((locale === 'es' ? "Foto" : locale === 'zh' ? "照片" : locale === 'en' ? 'PHOTO' : '사진'))}</span><time dateTime={card.publishedAt || undefined} className="font-mono text-[8px] leading-none text-white/75">{timestamp}</time></div>
          <div className="flex flex-wrap items-stretch gap-1"><CategoryBadge theme={theme} category={card.category} />{pinned && <span className="inline-flex items-center rounded-full bg-[#1b1c19]/85 px-2 text-[11px] font-bold text-white">{pinText.pinned}</span>}{questionDisplay.showAI && <span data-no-translate title={aiLabel} className="inline-flex items-center rounded-full border border-white/40 bg-[#061225]/85 px-2 py-0.5 text-[10px] font-semibold leading-none text-white"><span aria-hidden="true">AI</span><span className="sr-only">{aiLabel}</span></span>}</div>
        </div>
        <UserBadge locale={locale} author={card.author} canFollow={Boolean(card.author) && !isOwnPost && card.authorId !== currentUserId} canReport={Boolean(currentUserId && card.authorId) && card.authorId !== currentUserId} following={following} onToggleFollow={() => onToggleFollow?.(authorKey)} onBlock={() => onBlockAuthor?.(authorKey, card.author)} onReport={() => setReportOpen(true)} />
      </div>
    </div>
    {!comparison && media.length > 1 && <MediaProgress locale={locale} media={media} mediaIndex={mediaIndex} color={theme.color} onSelect={selectMedia} />}
    {!isVideo && <button ref={photoButtonRef} type="button" className="feed-photo-expand" onClick={() => setPhotoOpen(true)} aria-label={photoLabel} title={photoLabel}><Maximize size={20} aria-hidden="true" /></button>}
    <div className="card-details">
      <h2 className="feed-card__question whitespace-pre-line font-headline font-bold"><span>{questionDisplay.question}</span></h2>
      {!hasVoted && !isOwnPost && <p data-no-translate className="feed-card__subtext"><span>{ratingCountPrompt(participationCount(card),locale)}{!isAge && <> · {{ ko: '첫인상대로 선택', en: 'Go with your first impression', zh: '凭第一印象选', es: 'Elige según tu primera impresión' }[locale]}</>}</span></p>}
      {hasVoted || isOwnPost ? (isAge
        ? <AgeResult locale={locale} card={card} category={theme} boostRequested={boostRequested} onBoost={boostAction} />
        : <Result locale={locale} card={card} category={theme} yesPercent={yesPercent} noPercent={noPercent} total={total} boostRequested={boostRequested} onBoost={boostAction} />
      ) : isAge ? <AgeVotePanel key={card.id} locale={locale} card={card} color={theme.color} disabled={voteBusy} onVote={castVote} showQuestion={false} /> : <div data-no-translate className="feed-vote-choices">
        <button type="button" data-choice="yes" disabled={voteBusy} onClick={() => castVote(true)} className="feed-rating-choice">
          {positiveLabel}<CircleCheck size={16} aria-hidden="true" />
        </button>
        <button type="button" data-choice="no" disabled={voteBusy} onClick={() => castVote(false)} className="feed-rating-choice">
          {negativeLabel}<CircleX size={16} aria-hidden="true" />
        </button>
      </div>}
      {!hasVoted&&voteBusy&&<p data-no-translate role="status" className="text-[11px] text-white">{(locale === 'es' ? "Guardando valoración..." : locale === 'zh' ? "正在保存评价…" : locale==='en'?'Saving your rating…':'평가를 저장하고 있어요…')}</p>}
      {!hasVoted&&voteFailed&&!voteBusy&&<p data-no-translate role="alert" className="text-[11px] text-white">{(locale === 'es' ? "No se pudo guardar. Inténtalo de nuevo." : locale === 'zh' ? "未能确认保存，请重试。" : locale==='en'?'Could not confirm the save. Please try again.':'저장을 확인하지 못했어요. 다시 시도해 주세요.')}</p>}
      {liveReactions.length > 0 && <LiveReactionBalloons reactions={comparison?liveReactions.map(r=>({...r,value:['Y','YES','Yes'].includes(r.value)?'A':['N','NO','No'].includes(r.value)?'B':r.value})):liveReactions} />}
    </div>
    {isVideo && nearViewport && <div className="video-card-controls absolute inset-0 z-30 pointer-events-none"><button type="button" data-video-play-button aria-pressed={isVideoPlaying} aria-label={locale === 'en' ? (isVideoPlaying ? 'Pause video' : 'Play video') : (isVideoPlaying ? uiText(locale, "동영상 일시정지") : uiText(locale, "동영상 재생"))} title={locale === 'en' ? (isVideoPlaying ? 'Pause video' : 'Play video') : (isVideoPlaying ? uiText(locale, "동영상 일시정지") : uiText(locale, "동영상 재생"))} className="video-card-play-button" onPointerDown={stopVideoControlGesture} onPointerMove={stopVideoControlGesture} onPointerUp={toggleInlinePlayback} onClick={toggleInlinePlaybackFromClick}><span className="material-symbols-outlined" aria-hidden="true">{isVideoPlaying ? 'pause' : 'play_arrow'}</span></button><button type="button" data-video-fullscreen-button aria-label={(locale === 'es' ? "Reproducir video en pantalla completa" : locale === 'zh' ? "全屏播放视频" : locale === 'en' ? 'View video fullscreen' : '동영상 전체 화면')} title={(locale === 'es' ? "Pantalla completa" : locale === 'zh' ? "全屏" : locale === 'en' ? 'Fullscreen' : '전체 화면')} className="video-fullscreen-button" onPointerDown={stopVideoControlGesture} onPointerMove={stopVideoControlGesture} onPointerUp={stopVideoControlGesture} onClick={enterFullscreen}><span className="material-symbols-outlined" aria-hidden="true">fullscreen</span></button></div>}
    </div>
    <div data-no-translate className="feed-post-actions">
      {(hasVoted || isOwnPost) && <ResultActions locale={locale} onBoost={boostAction} onInvite={isOwnPost ? onInvite : undefined} onStartUpload={onInvite && isOwnPost ? undefined : firstActions && onStartUpload ? () => {
        trackGa4Event('first_rating_upload_clicked', { locale });
        onStartUpload();
      } : onStartUpload} uploadLabel={uploadLabel} />}
      {hasVoted && noteReady && !isOwnPost && <QuickNote postId={card.id} locale={locale} onDismiss={() => { setNoteReady(false); nextButtonRef.current?.focus({ preventScroll: true }); }} />}
      <button type="button" disabled={voteBusy || nextStatus === 'loading'} ref={nextButtonRef} onClick={() => {
        setNoteReady(false);
        if (firstActions) trackGa4Event('first_rating_next_clicked', { locale });
        onNext?.(card, !resultVisible);
      }} data-rated={resultVisible} aria-label={nextAccessibleLabel} className="feed-next-action">{nextLabel}<ChevronRight size={17} aria-hidden="true" /></button>
      {onManagePin && <button type="button" className="px-2 text-xs font-semibold text-[#88163b]" onClick={onManagePin}>
        {pinned ? pinText.manage : pinText.pin}
      </button>}
      {nextStatusText && <p role="status" className="feed-next-status">{nextStatusText}</p>}
    </div>
    {card.commentsAllowed && <CommentPreview locale={locale} comments={card.comments ?? []} saved={saved} color={theme.color} notice={saveNotice} onToggleSave={toggleSaved} onShare={() => setSharePreviewOpen(true)} onExpand={() => onOpenComments({ card, media: activeMedia, timestamp })} />}
    {photoOpen && !isVideo && <Dialog open={photoOpen} onOpenChange={setPhotoOpen}><DialogContent title={photoLabel} className="feed-photo-dialog" aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); photoButtonRef.current?.focus({ preventScroll: true }); }}>
      <DialogClose asChild><button type="button" className="feed-photo-dialog__close" aria-label={closePhotoLabel}><X size={22} aria-hidden="true" /></button></DialogClose>
      {comparison ? <ComparisonMedia locale={locale} media={media} className="feed-photo-dialog__comparison" /> : <div className="feed-photo-dialog__media"><CardMedia locale={locale} card={card} media={activeMedia} className="h-full w-full object-contain" loaded /></div>}
    </DialogContent></Dialog>}
    {reportOpen && <ReportDialog locale={locale} author={card.author} onClose={() => setReportOpen(false)} onSubmit={(reason) => onReportPost?.(card.id, reason)} />}
    {sharePreviewOpen && <ShareResultCard locale={locale} card={card} category={theme} color={theme.color} canViewResults={hasVoted || isOwnPost} isOwnPost={isOwnPost} onClose={() => setSharePreviewOpen(false)} onShare={() => onShare(card)} />}
  </article>;
}

/** First-use Feed state: explain the absence and offer one clear next action. */
function EmptyFeed({ locale, onStartUpload }) {
  const korean = locale !== 'en';
  return <section className="editorial-feed feed-empty" aria-labelledby="empty-feed-title">
    <BrandMark variant="accent" width="92" height="92" className="feed-empty__mark" alt="" />
    <p className="feed-empty__eyebrow">FACt.Smack</p>
    <h1 id="empty-feed-title">{(locale === 'es' ? "Comparte tu primer atuendo" : locale === 'zh' ? "分享第一套穿搭吧" : korean ? '첫 피드의 주인공이 되어 보세요.' : 'Be the first to share a look.')}</h1>
    <p>{(locale === 'es' ? "Comparte una foto para saber qué opinan los demás." : locale === 'zh' ? "分享一张照片，听听大家怎么想。" : korean ? '첫 번째 룩을 공유하고, 다양한 시선으로 평가를 받아보세요.' : 'Share your first look and receive thoughtful ratings from different perspectives.')}</p>
    <button type="button" onClick={onStartUpload} className="feed-empty__action"><span className="material-symbols-outlined" aria-hidden="true">add_a_photo</span>{(locale === 'es' ? "Crear tu primera publicación" : locale === 'zh' ? "发布第一条帖子" : korean ? '첫 피드 올리기' : 'Share the first post')}</button>
  </section>;
}

/** Displays only anonymous post-evaluation signals; each bubble fades while it drifts upward. */
function LiveReactionBalloons({ reactions }) {
  if (!reactions.length) return null;
  const replayingPairs = reactions.length > 8;
  return <div className="live-reaction-layer" aria-hidden="true">{reactions.map((reaction, index) => {
    const lane = index % (replayingPairs ? 2 : 8);
    return <span key={reaction.animationId ?? reaction.id} className={`live-reaction live-reaction--${reaction.kind} ${reaction.emphasis === 'new' ? 'live-reaction--new' : 'live-reaction--seen'}`} style={{ '--reaction-left': `${replayingPairs ? 26 + lane * 36 : 7 + lane * 11}%`, '--reaction-bottom': `${replayingPairs ? 5 + (Math.floor(index / 2) % 4) * 9 : 4 + (lane % 4) * 10}%`, '--reaction-delay': `${reaction.animationDelayMs ?? 0}ms` }}><span>{reaction.value}</span></span>;
  })}</div>;
}

/** 정의: 현재 선택된 카테고리 상태를 보여 주고 필터 변경을 요청하는 버튼이다. */
function CategoryButton({ label, active, color, idleColor, icon, onClick }) { return <button type="button" onClick={onClick} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] transition-all" style={active ? { color, borderColor: color, backgroundColor: `${color}1a`, fontWeight: 700 } : { color: idleColor ?? '#44474c', borderColor: idleColor ? `${idleColor}99` : '#c4c6cd', backgroundColor: '#ffffff', fontWeight: idleColor ? 700 : 400 }}>{icon && <span className="material-symbols-outlined text-[13px]">{icon}</span>}{label}</button>; }
/** 정의: 카드 위 카테고리 표기를 LIVE·사용자 표기와 같은 소형 밀도로 보여 주는 배지다. */
function CategoryBadge({ theme, category }) { return <div className="flex items-center gap-1 rounded-full border border-white/20 bg-black/35 px-2 py-0.5 shadow-lg backdrop-blur-sm"><span className="material-symbols-outlined text-[12px]" style={{ color: theme.color }}>{theme.icon}</span><span className="font-mono text-[8px] font-semibold leading-none uppercase tracking-wider text-white">{theme.feedLabel ?? category}</span></div>; }
/** 정의: 카드 위 작성자 핸들을 LIVE와 동일한 소형 반투명 배지로 보여 준다. */
function UserBadge({ locale, author, canFollow = false, canReport = false, following = false, onToggleFollow, onBlock, onReport }) { const [menuOpen, setMenuOpen] = useState(false); const block = () => { if (window.confirm(uiText(locale, "@{author} 계정을 차단할까요?\n서로의 피드와 팔로우 관계가 즉시 숨겨집니다.", { author }))) onBlock?.(); setMenuOpen(false); }; const report = () => { onReport?.(); setMenuOpen(false); }; const showMenu = canFollow || canReport; return <div className="feed-author-badge relative flex items-center gap-1 rounded-full border border-white/20 py-0.5 pl-2 pr-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-container/80"><span className="material-symbols-outlined text-[11px] text-white">person</span></span><span className="feed-author-handle font-mono font-semibold text-white" title={`@${author}`}>@{author}</span>{canFollow && <button type="button" onClick={onToggleFollow} aria-pressed={following} aria-label={following ? `@${author} ${uiText(locale, "팔로우 취소")}` : `@${author} ${uiText(locale, "팔로우")}`} title={following ? uiText(locale, "팔로우 취소") : uiText(locale, "팔로우")} className={`ml-0.5 flex h-4 w-4 items-center justify-center rounded-full border active:scale-90 ${following ? 'border-[#fff4bc] bg-black/50 text-[#fffde8] shadow-[0_0_7px_rgba(255,244,188,0.72)]' : 'border-white/55 bg-black/40 text-white shadow-[0_0_5px_rgba(255,255,255,0.35)]'}`}>{following ? <UserCheck size={10} strokeWidth={3} /> : <UserPlus size={10} strokeWidth={2.6} />}</button>}{showMenu && <><button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={`@${author} ${uiText(locale, "메뉴")}`} className="flex h-4 w-4 items-center justify-center text-white/90"><span className="material-symbols-outlined text-[13px]">more_horiz</span></button>{menuOpen && <div className="absolute right-0 top-6 z-50 min-w-28 rounded-md border border-white/20 bg-[#101b2b]/95 p-1 shadow-xl backdrop-blur">{canReport && <button type="button" onClick={report} className="w-full rounded px-2 py-1.5 text-left text-[10px] font-bold text-white hover:bg-white/10">{uiText(locale, "신고")}</button>}<button type="button" onClick={block} className="w-full rounded px-2 py-1.5 text-left text-[10px] font-bold text-[#ffb1c4] hover:bg-white/10">{uiText(locale, "차단")}</button></div>}</>}</div>; }

const REPORT_REASON_OPTIONS = [
  ['harassment', '괴롭힘 또는 위협', 'Harassment or threat'],
  ['sexual_content', '성적이거나 부적절한 콘텐츠', 'Sexual or inappropriate content'],
  ['privacy', '개인정보 노출', 'Privacy exposure'],
  ['spam', '스팸 또는 사기', 'Spam or scam'],
  ['hate', '혐오 또는 차별', 'Hate or discrimination'],
  ['defamation', '명예훼손 또는 허위 정보', 'Defamation or false information'],
  ['social_norm_violation', '사회 규범 위반', 'Violation of community norms'],
  ['other', '기타', 'Other'],
];

function ReportDialog({ locale, author, onClose, onSubmit }) {
  const korean = locale !== 'en';
  const [reason, setReason] = useState('harassment');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setNotice('');
    const result = await onSubmit(reason);
    setSubmitting(false);
    if (result?.ok) {
      setNotice((locale === 'es' ? "Reporte recibido." : locale === 'zh' ? "已收到举报。" : korean ? '신고가 접수됐어요.' : 'Your report was received.'));
      window.setTimeout(onClose, 750);
    } else {
      // The App toast carries the exact duplicate or retryable-error message.
      // Close this higher-layer dialog so that announcement is immediately visible.
      onClose();
    }
  }

  return <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 p-3 sm:items-center" role="presentation" onClick={submitting ? undefined : onClose}>
    <section role="dialog" aria-modal="true" aria-label={(locale === 'es' ? "Reportar publicación" : locale === 'zh' ? "举报帖子" : korean ? '게시물 신고' : 'Report post')} className="w-full max-w-sm rounded-xl bg-white p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
      <div className="mb-3 flex items-start justify-between gap-3"><div><h2 className="text-base font-bold text-[#1b1c19]">{(locale === 'es' ? "Reportar publicación" : locale === 'zh' ? "举报帖子" : korean ? '게시물 신고' : 'Report post')}</h2><p className="mt-1 text-xs leading-relaxed text-[#74777d]">{(locale === 'es' ? `@ ${author} no puede ver la identidad de quien reporta.` : locale === 'zh' ? `@${author} 无法看到举报者的身份。` : korean ? `@${author}에게 신고자 정보는 공개되지 않습니다.` : `@${author} cannot see who reported this post.`)}</p></div><button type="button" disabled={submitting} onClick={onClose} aria-label={(locale === 'es' ? "Cerrar reporte" : locale === 'zh' ? "关闭举报" : korean ? '신고 닫기' : 'Close report')} className="text-xl leading-none text-[#74777d] disabled:opacity-40">×</button></div>
      <div className="space-y-1.5">{REPORT_REASON_OPTIONS.map(([value, koreanLabel, englishLabel]) => <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${reason === value ? 'border-[#d94c70] bg-[#fff5f7] text-[#8e183c]' : 'border-[#e4e2dd] text-[#44474c]'}`}><input type="radio" name="report-reason" value={value} checked={reason === value} disabled={submitting} onChange={() => setReason(value)} />{korean ? koreanLabel : englishLabel}</label>)}</div>
      {notice && <p role="status" className="mt-3 rounded-md bg-[#edf9f1] px-3 py-2 text-xs font-semibold text-[#176b3a]">{notice}</p>}
      <div className="mt-4 flex justify-end gap-2"><button type="button" disabled={submitting} onClick={onClose} className="rounded-md px-3 py-2 text-xs font-semibold text-[#55575c] disabled:opacity-40">{(locale === 'es' ? "Cancelar" : locale === 'zh' ? "取消" : korean ? '취소' : 'Cancel')}</button><button type="button" disabled={submitting} onClick={submit} className="rounded-md bg-[#d94c70] px-3 py-2 text-xs font-bold text-white disabled:opacity-55">{submitting ? ((locale === 'es' ? "Enviando..." : locale === 'zh' ? "正在发送…" : korean ? '접수 중...' : 'Sending...')) : ((locale === 'es' ? "Enviar reporte" : locale === 'zh' ? "提交举报" : korean ? '신고 접수' : 'Send report'))}</button></div>
    </section>
  </div>;
}
/** 정의: LIVE·작성자 배지와 같은 상단 오버레이 행 중앙에 다중 사진 진행 표시기를 둔다. */
function MediaProgress({ locale, media, mediaIndex, color, onSelect }) { return <div className="media-progress absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-1" aria-label={(locale === 'es' ? `Se han subido ${media.length} fotos` : locale === 'zh' ? `已上传 ${media.length} 张照片` : locale === 'en' ? `${media.length} uploaded photos` : `등록된 사진 ${media.length}장`)}>{media.map((item, index) => <button key={item.id} type="button" aria-label={(locale === 'es' ? `Ver la foto ${index + 1}` : locale === 'zh' ? `查看第 ${index + 1} 张照片` : locale === 'en' ? `View photo ${index + 1}` : `${index + 1}번째 사진 보기`)} aria-current={mediaIndex === index ? 'true' : undefined} onClick={() => onSelect(index)} className="rounded-full p-0"><span className="block rounded-full transition-colors" style={{ backgroundColor: mediaIndex === index ? color : 'rgba(255,255,255,.52)' }} /></button>)}</div>; }
/** 정의: 사진 또는 동영상 카드 자산을 동일한 피드 미디어 규칙으로 렌더링한다. */
function isVideoMedia(media) {
  const type = media?.originalType ?? media?.type;
  return type === 'video' || String(type ?? '').startsWith('video/');
}

function CardMedia({ locale = 'en', card, media, className, muted = false, showFullscreen = false, videoControlRef, onPlaybackChange, interactive = true, loaded = interactive }) {
  const source = media ?? { type: card.mediaType ?? 'image', url: card.imageUrl, objectPosition: card.objectPosition };
  const isVideo = isVideoMedia(source);
  const mediaKey = source.storagePath ?? source.url;
  const [recovered, setRecovered] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);
  const [readyUrl, setReadyUrl] = useState(null);
  const [renewing, setRenewing] = useState(false);
  const pending = useRef(null);
  const attemptedUrl = useRef(null);
  const currentSource = useRef(source);
  currentSource.current = source;
  const effectiveUrl = recovered?.key === mediaKey && recovered.source === source.url ? recovered.url : source.unavailable ? undefined : source.url;
  const requestedImage = useRef(null);
  const imageSrc = retainedImageSource(requestedImage.current, effectiveUrl, loaded);
  const mediaSrc = isVideo ? (interactive ? effectiveUrl : undefined) : imageSrc;
  const hasFailed = failedUrl === mediaSrc && Boolean(mediaSrc) || !effectiveUrl;
  const { poster: videoPoster, capturePoster } = useVideoPoster(isVideo ? mediaKey : '');
  const localVideoRef = useRef(null);
  const videoRef = videoControlRef ?? localVideoRef;

  useEffect(() => { if (!isVideo && imageSrc) requestedImage.current = imageSrc; }, [isVideo, imageSrc]);
  useEffect(() => { setRenewing(false); }, [mediaKey, source.url]);

  async function retryMedia(manual = false) {
    if (pending.current?.key === mediaKey && pending.current?.source === source.url) return;
    if (!manual && attemptedUrl.current === source.url) return;
    attemptedUrl.current = source.url;
    const request = { key: mediaKey, source: source.url };
    pending.current = request;
    setRenewing(true);
    const renewedUrl = await renewMediaUrl(source.storagePath);
    if (pending.current !== request) return;
    pending.current = null;
    const latest = currentSource.current;
    if ((latest.storagePath ?? latest.url) !== mediaKey || latest.url !== source.url) return;
    setRenewing(false);
    if (renewedUrl && renewedUrl !== effectiveUrl) {
      setRecovered({ key: mediaKey, source: source.url, url: renewedUrl });
      setFailedUrl(null);
    } else if (manual && isVideo && mediaSrc) {
      setFailedUrl(null);
      videoRef.current?.load();
    }
  }

  function mediaFailed() {
    setFailedUrl(mediaSrc);
    void retryMedia();
  }

  const protectMedia = (event) => event.preventDefault();
  const isolateVideoTouch = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientY >= bounds.bottom - 58) event.stopPropagation();
  };
  const reportVideoEvent = (event) => {
    if (event.type === 'play') onPlaybackChange?.(true);
    if (['pause', 'ended', 'error'].includes(event.type)) onPlaybackChange?.(false);
    if (!import.meta.env.DEV) return;
    const video = event.currentTarget;
    const mediaError = video.error;
    console.debug('[FACS video]', event.type, {
      readyState: video.readyState,
      networkState: video.networkState,
      errorCode: mediaError?.code ?? null,
      source: String(video.currentSrc || source.url || '').split('?')[0],
    });
  };
  const retryLabel = isVideo
    ? ((locale === 'es' ? "Recargar video" : locale === 'zh' ? "重新加载视频" : locale === 'ko' ? '동영상 다시 불러오기' : 'Retry video'))
    : ((locale === 'es' ? "Recargar foto" : locale === 'zh' ? "重新加载照片" : locale === 'ko' ? '사진 다시 불러오기' : 'Retry photo'));
  const loadingLabel = (locale === 'es' ? "Cargando..." : locale === 'zh' ? "正在加载…" : locale === 'ko' ? '불러오는 중…' : 'Loading…');
  const video = <video ref={videoRef} className={className} style={{ objectPosition: source.objectPosition ?? card.objectPosition }} src={mediaSrc} crossOrigin="anonymous" poster={videoPoster || undefined} autoPlay={Boolean(muted)} loop={Boolean(muted)} muted={muted || undefined} playsInline preload={interactive ? (showFullscreen && !muted ? 'auto' : 'metadata') : 'none'} controls={interactive && !muted && !showFullscreen} draggable="false" onLoadedData={(event) => { setFailedUrl(null); capturePoster(event); }} onLoadedMetadata={reportVideoEvent} onCanPlay={reportVideoEvent} onPlay={reportVideoEvent} onPause={reportVideoEvent} onEnded={reportVideoEvent} onWaiting={reportVideoEvent} onStalled={reportVideoEvent} onError={(event) => { reportVideoEvent(event); if (mediaSrc) mediaFailed(); }} onPointerDown={isolateVideoTouch} onPointerMove={isolateVideoTouch} onPointerUp={isolateVideoTouch} onPointerCancel={isolateVideoTouch} onContextMenu={protectMedia} onDragStart={protectMedia} aria-label={uiText(locale, "{author}의 동영상", { author: card.author })} />;
  return <>
    {isVideo ? video : imageSrc && <img className={className}
      style={{ objectPosition: source.objectPosition ?? card.objectPosition, opacity: readyUrl === imageSrc && !hasFailed ? 1 : 0 }}
      src={imageSrc} loading="eager" decoding="async" alt={(locale === 'es' ? `Foto publicada por ${card.author}` : locale === 'zh' ? `${card.author} 发布的照片` : locale === 'ko' ? `${card.author}의 사진` : `Photo by ${card.author}`)}
      draggable="false" onError={mediaFailed} onLoad={() => { setReadyUrl(imageSrc); setFailedUrl(null); }}
      onContextMenu={protectMedia} onDragStart={protectMedia} />}
    {(interactive || (!isVideo && loaded)) && (hasFailed || renewing) && <button type="button" disabled={renewing}
      onClick={() => void retryMedia(true)} className="absolute left-1/2 top-1/3 z-30 -translate-x-1/2 rounded-full border border-white/60 bg-black/75 px-4 py-2 text-xs font-semibold text-white">
      {renewing ? loadingLabel : retryLabel}
    </button>}
    {interactive && !isVideo && !hasFailed && !renewing && readyUrl !== imageSrc && <span role="status"
      className="pointer-events-none absolute left-1/2 top-1/3 z-20 -translate-x-1/2 rounded-full bg-black/70 px-4 py-2 text-xs text-white">
      {loadingLabel}
    </span>}
  </>;
}
function useVideoPoster(url) {
  const [snapshot, setSnapshot] = useState(null);
  const capturePoster = (event) => {
    if (!url || snapshot?.url === url) return;
    const poster = captureVideoPoster(event.currentTarget);
    if (poster) setSnapshot({ url, poster });
  };
  return { poster: snapshot?.url === url ? snapshot.poster : '', capturePoster };
}
/** 정의: 카드 이동을 위한 접근성 레이블 포함 화살표 버튼이다. */
/** 정의: 투표 완료 뒤 Result를 표본 상태별로 정직하게 표시하고 적격 상태에서만 Boost를 제안한다. */
function Result({ locale, card, category, yesPercent, noPercent, total, boostRequested, onBoost }) {
  const sampleStatus = getSampleStatus(total);
  if (total === 0) return <ResultCard locale={locale} card={card} category={category} total={total} boostRequested={boostRequested}><p className="text-xs leading-snug text-white">{onBoost ? ((locale === 'es' ? "Aún no hay valoraciones. Puedes pedir la opinión de más personas." : locale === 'zh' ? "暂无评价，可以问问更多人的意见。" : locale === 'en' ? 'No ratings yet. Ask more people what they think.' : '아직 평가가 없어요. 더 많은 사람의 생각을 들어보세요.')) : ((locale === 'es' ? "Aún no hay valoraciones." : locale === 'zh' ? "暂无评价。" : locale === 'en' ? 'No ratings yet.' : '아직 평가가 모이지 않았어요.'))}</p></ResultCard>;
  return <ResultCard locale={locale} card={card} category={category} total={total} sampleStatus={sampleStatus} boostRequested={boostRequested}><div className="feed-result__values flex flex-wrap items-center justify-between gap-x-2 font-mono text-xs font-bold"><span className="feed-result__positive">{binaryLabels(card, locale)[0]} {yesPercent}%</span><span className="feed-result__negative">{binaryLabels(card, locale)[1]} {noPercent}%</span></div><div className="feed-result__bar">{yesPercent > 0 && <span className="result-bar--yes" style={{ width: `${yesPercent}%`, backgroundColor: "#ff9ab5" }} />}{noPercent > 0 && <span className="result-bar--no" style={{ width: `${noPercent}%`, backgroundColor: "#9be5dd" }} />}</div></ResultCard>;
}


/** 정의: 숫자 평가 결과도 표본이 충분할 때만 평균을 현재 결과로 표현하고 실제 나이는 비공개로 유지한다. */
function AgeResult({ locale, card, category, boostRequested, onBoost }) {
  const total = card.ageVoteCount ?? 0;
  const sampleStatus = getSampleStatus(total);
  if (total === 0) return <ResultCard locale={locale} card={card} category={category} total={total} boostRequested={boostRequested}><p className="text-xs leading-snug text-white">{onBoost ? ((locale === 'es' ? "Aún no hay valoraciones. Puedes pedir la opinión de más personas." : locale === 'zh' ? "暂无评价，可以问问更多人的意见。" : locale === 'en' ? 'No ratings yet. Ask more people what they think.' : '아직 평가가 없어요. 더 많은 사람의 생각을 들어보세요.')) : ((locale === 'es' ? "Aún no hay valoraciones." : locale === 'zh' ? "暂无评价。" : locale === 'en' ? 'No ratings yet.' : '아직 평가가 모이지 않았어요.'))}</p></ResultCard>;
  return <ResultCard locale={locale} card={card} category={category} total={total} sampleStatus={sampleStatus} boostRequested={boostRequested}><div className="feed-result__age"><strong className="feed-result__age-value">{card.ageEstimate.toFixed(1)}<small>{(locale === 'es' ? " años" : locale === 'zh' ? " 岁" : locale === 'en' ? ' years' : '세')}</small></strong><span className="feed-result__age-context">{{ ko: '평균 예상 나이 · 주관적 평가', en: 'Average perceived age · Subjective ratings', zh: '平均预估年龄 · 主观评价', es: 'Edad promedio estimada · Opiniones subjetivas' }[locale]}</span></div></ResultCard>;
}

/** 정의: 카드 위에 첫 댓글만 간결하게 보여 주고 전체 댓글 열기를 제공하는 요약 영역이다. */
function CommentPreview({ locale, comments, saved, color, notice, onToggleSave, onShare, onExpand }) {
  const comment = comments[0];
  return <div className="comment-preview" aria-label={locale === 'es' ? "Vista previa de comentarios" : locale === 'zh' ? "评论预览" : uiText(locale, "댓글 미리보기")}>
    <div className="order-2 z-10 flex shrink-0 items-center"><p role="status" aria-live="polite" className="sr-only">{notice}</p><button type="button" onClick={onToggleSave} aria-pressed={saved} aria-label={locale === 'en' ? (saved ? 'Remove from Scraps' : 'Save to Scraps') : (saved ? uiText(locale, "스크랩에서 제거") : uiText(locale, "스크랩에 저장"))} title={locale === 'en' ? (saved ? 'Remove from Scraps' : 'Save to Scraps') : (saved ? uiText(locale, "스크랩에서 제거") : uiText(locale, "스크랩에 저장"))} className="comment-preview__scrap"><Bookmark aria-hidden="true" size={16} strokeWidth={2.1} fill={saved ? 'currentColor' : 'none'}  /></button><button type="button" onClick={onShare} aria-label={(locale === 'es' ? "Compartir esta publicación" : locale === 'zh' ? "分享此帖子" : locale === 'en' ? 'Share this post' : '이 게시물 공유하기')} title={(locale === 'es' ? "Compartir" : locale === 'zh' ? "分享" : locale === 'en' ? 'Share' : '공유하기')} className="feed-footer-icon"><Share2 aria-hidden="true" size={16} strokeWidth={2.1} /></button><button type="button" onClick={onExpand} aria-label={locale === 'es' ? "Más comentarios" : locale === 'zh' ? "更多评论" : uiText(locale, "댓글 더 보기")} className="feed-footer-more"><span className="sr-only">{locale === 'es' ? "Más" : locale === 'zh' ? "更多" : uiText(locale, "더 보기")}</span><Ellipsis size={18} aria-hidden="true" /></button></div>
    {comment ? <button type="button" onClick={onExpand} className="comment-preview__text min-h-11 min-w-0 flex-1 truncate text-left"><strong className="comment-preview__author mr-1">@{comment.author}</strong>{comment.body}</button> : <button type="button" onClick={onExpand} className="comment-preview__empty min-h-11 min-w-0 flex-1 truncate text-left">{locale === 'es' ? "Escribe el primer comentario." : locale === 'zh' ? "来写第一条评论吧。" : uiText(locale, "첫 번째 댓글을 남겨 보세요.")}</button>}
  </div>;
}

/** 정의: PC에서는 사진과 댓글을 나란히 보여 주는 게시물 상세 모달, 모바일에서는 확장 댓글 영역을 제공한다. */
function CommentPanel({ locale = 'en', card, timestamp, media, comments, currentUserId, draft, onDraftChange, onClose, onSubmit, onThank, onEdit, onDelete }) {
  const panelRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(10);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingBody, setEditingBody] = useState('');
  const mediaItems = card.media?.length ? card.media : [media];
  const [mediaIndex, setMediaIndex] = useState(() => Math.max(0, mediaItems.findIndex((item) => item?.id === media?.id)));
  useEffect(() => { setVisibleCount(10); setEditingCommentId(null); }, [comments.length]);
  useEffect(() => setMediaIndex(Math.max(0, mediaItems.findIndex((item) => item?.id === media?.id))), [card.id, media?.id]);
  useLayoutEffect(() => bindCommentViewport(panelRef.current), []);
  const visibleComments = comments.slice(0, visibleCount);
  const hasMore = comments.length > visibleCount;
  return createPortal(<section ref={panelRef} className="comment-panel" role="dialog" aria-modal="true" aria-label={locale === 'es' ? "Comentarios de la publicación" : locale === 'zh' ? "帖子评论" : uiText(locale, "게시물 댓글 상세")}>
    <div className="comment-panel__dialog">
      <div className="comment-panel__sheet-heading"><span className="comment-panel__handle" aria-hidden="true" /><strong>{locale === 'es' ? "Comentarios" : locale === 'zh' ? "评论" : uiText(locale, "댓글")}</strong></div>
      <button type="button" onClick={onClose} className="comment-panel__close" aria-label={locale === 'es' ? "Cerrar comentarios" : locale === 'zh' ? "关闭评论" : uiText(locale, "댓글 상세 닫기")}><span className="material-symbols-outlined">close</span></button>
      <div className="comment-panel__media"><CardMedia locale={locale} card={card} media={mediaItems[mediaIndex]} className="h-full w-full object-contain" muted />{mediaItems.length > 1 && <>{mediaIndex > 0 && <button type="button" onClick={() => setMediaIndex((index) => index - 1)} aria-label={locale === 'es' ? "Anterior" : locale === 'zh' ? "上一张" : uiText(locale, "이전 사진")} className="comment-panel__media-nav comment-panel__media-nav--left"><span className="material-symbols-outlined">chevron_left</span></button>}{mediaIndex < mediaItems.length - 1 && <button type="button" onClick={() => setMediaIndex((index) => index + 1)} aria-label={locale === 'es' ? "Siguiente" : locale === 'zh' ? "下一张" : uiText(locale, "다음 사진")} className="comment-panel__media-nav comment-panel__media-nav--right"><span className="material-symbols-outlined">chevron_right</span></button>}<span className="comment-panel__media-count">{mediaIndex + 1} / {mediaItems.length}</span></>}</div>
      <div className="comment-panel__content">
        <header className="flex shrink-0 items-center gap-2 border-b border-[#e4e2dd] px-4 py-3"><Avatar author={card.author} /><div className="min-w-0 flex-1"><strong className="block truncate text-[13px] text-[#1b1c19]">@{card.author}</strong><span className="block truncate text-[10px] text-[#74777d]">{timestamp}</span></div><span className="material-symbols-outlined text-[19px] text-[#44474c]">more_horiz</span></header>
        <div className="comment-panel__comments">{visibleComments.length ? visibleComments.map((comment) => <div key={comment.id} className="mb-4"><div className="flex gap-2"><Avatar author={comment.author} /><div className="min-w-0 flex-1">{editingCommentId === comment.id ? <form className="flex items-center gap-1" onSubmit={async (event) => { event.preventDefault(); if (await onEdit?.(comment.id, editingBody)) setEditingCommentId(null); }}><input aria-label={locale === 'es' ? "Editar comentario" : locale === 'zh' ? "编辑评论" : uiText(locale, "댓글 수정")} value={editingBody} onChange={(event) => setEditingBody(event.target.value)} maxLength="500" className="min-w-0 flex-1 border-b border-[#735c00] bg-transparent py-0.5 text-xs text-[#1b1c19] focus:outline-none" autoFocus /><button type="submit" disabled={!editingBody.trim()} className="text-[11px] font-bold text-[#735c00] disabled:opacity-40">{locale === 'es' ? "Guardar" : locale === 'zh' ? "保存" : uiText(locale, "저장")}</button><button type="button" onClick={() => setEditingCommentId(null)} className="text-[11px] text-[#74777d]">{locale === 'es' ? "Cancelar" : locale === 'zh' ? "取消" : uiText(locale, "취소")}</button></form> : <div className="flex items-start gap-1"><p className="comment-panel__comment-text min-w-0 flex-1 text-[#44474c]"><strong className="comment-panel__author mr-1 text-[#1b1c19]">@{comment.author}</strong>{comment.body}<span className="ml-1.5 font-mono text-[10px] text-[#8d8d87]">{comment.createdAt}</span></p>{comment.authorId === currentUserId && <span className="flex shrink-0 items-center gap-0.5"><button type="button" onClick={() => { setEditingCommentId(comment.id); setEditingBody(comment.body); }} aria-label={locale === 'es' ? "Editar comentario" : locale === 'zh' ? "编辑评论" : uiText(locale, "댓글 수정")} title={locale === 'es' ? "Editar comentario" : locale === 'zh' ? "编辑评论" : uiText(locale, "댓글 수정")} className="flex h-6 w-6 items-center justify-center text-[#74777d] hover:text-[#735c00]"><Pencil size={13} /></button><button type="button" onClick={() => onDelete?.(comment.id)} aria-label={locale === 'es' ? "Eliminar comentario" : locale === 'zh' ? "删除评论" : uiText(locale, "댓글 삭제")} title={locale === 'es' ? "Eliminar comentario" : locale === 'zh' ? "删除评论" : uiText(locale, "댓글 삭제")} className="flex h-6 w-6 items-center justify-center text-[#74777d] hover:text-[#cb2b58]"><Trash2 size={13} /></button></span>}</div>}</div></div><CommentThanks locale={locale} comment={comment} canThank={Boolean(currentUserId && card.authorId === currentUserId && comment.authorId && comment.authorId !== currentUserId)} onThank={onThank} />{comment.replies.map((reply) => <div key={reply.id} className="ml-7 mt-2 flex gap-2 border-l border-[#e4e2dd] pl-2"><Avatar author={reply.author} small /><p className="comment-panel__comment-text text-[#55575c]"><strong className="comment-panel__author mr-1 text-[#1b1c19]">@{reply.author}</strong>{reply.body}<span className="ml-1.5 font-mono text-[10px] text-[#8d8d87]">{reply.createdAt}</span></p></div>)}</div>) : <p className="py-2 text-xs text-[#74777d]">{locale === 'es' ? "Comparte la primera opinión." : locale === 'zh' ? "来分享第一个意见吧。" : uiText(locale, "첫 번째 의견을 남겨 보세요.")}</p>}</div>
        {hasMore && <button type="button" onClick={() => setVisibleCount((count) => count + 10)} className="mx-4 flex w-[calc(100%-2rem)] items-center justify-center gap-1 border-t border-[#e4e2dd] py-3 text-xs font-bold text-[#735c00]"><span className="material-symbols-outlined text-base">expand_more</span>{locale === 'es' ? "Ver 10 comentarios más" : locale === 'zh' ? "再看 10 条评论" : uiText(locale, "댓글 10개 더 보기")}</button>}
        <p id="comment-visibility-note" data-no-translate className="shrink-0 px-4 py-2 text-[11px] text-[#66686d]">
          {(locale === 'es' ? "Tu nombre de usuario público se mostrará al publicar un comentario." : locale === 'zh' ? "发布评论时会显示你的公开用户名。" : locale === 'en' ? 'Your public ID is shown when you post a comment.' : '댓글을 게시하면 공개 아이디가 표시돼요.')}
        </p>
        <form data-no-translate className="comment-panel__form" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
          <label className="sr-only" htmlFor="comment-draft">{(locale === 'es' ? "Escribir comentario" : locale === 'zh' ? "写评论" : locale === 'en' ? 'Write a comment' : '댓글 작성')}</label>
          <span className="material-symbols-outlined text-[23px] text-[#44474c]" aria-hidden="true">sentiment_satisfied</span>
          <input id="comment-draft" aria-describedby="comment-visibility-note" value={draft}
            onChange={(event) => onDraftChange(event.target.value)} maxLength="500"
            placeholder={(locale === 'es' ? "Escribe un comentario..." : locale === 'zh' ? "写评论…" : locale === 'en' ? 'Write a comment…' : '댓글 달기...')}
            className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-xs text-[#1b1c19] placeholder:text-[#8d8d87] focus:outline-none" />
          <button type="submit" disabled={!draft.trim()} className="text-xs font-bold text-[#5865F2] disabled:cursor-not-allowed disabled:opacity-40">
            {(locale === 'es' ? "Publicar" : locale === 'zh' ? "发布" : locale === 'en' ? 'Post' : '게시')}
          </button>
        </form>
      </div>
    </div>
  </section>, document.body);
}

function CommentThanks({ locale, comment, canThank, onThank }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const en = locale === 'en';
  if (typeof comment.thanked !== 'boolean') return null;
  if (!canThank) return comment.thanked
    ? <span data-no-translate className="ml-7 text-[11px] text-[#735c00]">{(locale === 'es' ? "El autor lo agradeció" : locale === 'zh' ? "发布者已致谢" : en ? 'Thanked by the author' : '작성자가 고마워했어요')}</span>
    : null;

  async function toggleThanks() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try { await onThank(comment.id, !comment.thanked); }
    finally { pending.current = false; setBusy(false); }
  }

  return <button data-no-translate type="button" aria-pressed={comment.thanked}
    disabled={busy} onClick={toggleThanks}
    className="ml-7 min-h-8 text-[11px] font-semibold text-[#735c00] underline disabled:opacity-50">
    {(locale === 'es' ? "Agradecer" : locale === 'zh' ? "表示感谢" : en ? 'Say thanks' : '고마워요')}
  </button>;
}

/** 정의: 작성자 핸들의 첫 글자로 만드는 개인정보 비노출형 아바타다. */
function Avatar({ author, small = false }) { return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-primary-container/40 font-mono font-bold text-cyan-glow ${small ? 'h-4 w-4 text-[8px]' : 'h-5 w-5 text-[9px]'}`}>{author.slice(0, 1).toUpperCase()}</span>; }
