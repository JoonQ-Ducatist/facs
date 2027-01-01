import { claimViralReferral } from './features/feedback/viralReferral.js';
import { uiText } from './services/uiText.js';
import LanguageSelect from './components/ui/LanguageSelect.jsx';
import {canOfferInstall} from './services/installEligibility.js';
import {rememberEntryIntent,clearEntryIntent,entryStorage} from './features/feedback/entryIntent.js';
import FeedViewMenu from './features/feed/FeedViewMenu.jsx';
import { isFeedPostAvailable } from './features/growth/availability.js';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { categories, initialCards } from './data/cards.js';
import { clearFeedPosition, feedSessionStorage } from './features/feed/feedPosition.js';
import { ratingEntryPage } from './features/feed/ratingEntry.js';
import FeedView from './features/feed/FeedView.jsx';
import MyRatingNotifications from './features/feed/MyRatingNotifications.jsx';
import { disablePush } from './services/growthApi.js';
import { useWideNavigation } from './services/navigationLayout.js';
import { isRatingMember } from './features/feed/ratingParticipation.js';
import UploadView from './features/upload/UploadView.jsx';
import RankingView from './features/ranking/RankingView.jsx';
import AdminProfileMenu from './features/profile/AdminProfileMenu.jsx';
import ProfileView from './features/profile/ProfileView.jsx';
import ModerationView, { canAccessModeration } from './features/moderation/ModerationView.jsx';
import BrandSplashView from './features/auth/BrandSplashView.jsx';
import AuthEntryView from './features/auth/AuthEntryView.jsx';
import BrandMark from './components/brand/BrandMark.jsx';
import StatePanel from './components/ui/StatePanel.jsx';
import SkipLink from './components/ui/SkipLink.jsx';
import LocalQaAccountSwitcher from './components/ui/LocalQaAccountSwitcher.jsx';
import LegalPolicyDialog from './features/legal/LegalPolicyDialog.jsx';
import TermsAcceptanceGate from './features/legal/TermsAcceptanceGate.jsx';
import PwaInstallSheet from './features/pwa/PwaInstallSheet.jsx';
import { setPwaLocale } from './services/pwaInstall.js';
import { applyAggregateToCard, isSupabasePost, submitCardVote } from './services/voteService.js';
import { readCommentAppreciation, setCommentAppreciation } from './services/commentAppreciation.js';
import { ANALYTICS_EVENT, trackEvent } from './services/analytics.js';
import { trackGa4Event } from './services/ga4.js';
import { isInternalAnalyticsProfile, setAnalyticsAudience } from './services/analyticsAudience.js';
import { initializeGa4 } from './services/ga4.js';
import { clearPendingAuthLocale, localeTag, localeUrl, rememberAuthLocale, rememberLocale, resolveLocale } from './services/locale.js';
import { localizeExampleQuestion } from './services/exampleQuestion.js';
import { applySeoMetadata } from './services/seo.js';
import { buildShareUrl, normalizeSharedPostId, rememberSharedPostForAuth } from './services/share.js';
import { supabase } from './services/supabaseClient.js';
import { readFeedPin, createSupabasePostComment, createSupabasePublishedPost, deleteMySupabasePost, deleteSupabasePostComment, editSupabasePostComment, getSupabaseAggregate, getSupabaseMyVotedPostIds, listSupabaseBoostCandidates, listSupabaseMyActiveBoostedPostIds, loadRatingNoticeCard, listSupabaseMyPublishedProfileCards, listSupabaseMyScrapFeedCards, listSupabasePostComments, listSupabasePublishedFeedCards, requestSupabasePostBoost } from './services/supabaseApi.js';
import { applyLiveReactionToCard, getRecentPostLiveReactions, selectLiveReactionReplay, subscribeToPostLiveReactions } from './services/liveReactionService.js';
import { clearSignedOutMemberCaches } from './services/browserAccountCache.js';
import { getMyScrapPostIds, toggleMyScrap } from './services/scrapsApi.js';
import { getFollowTargetKey, getMyFollowingIds, toggleMyFollow } from './services/followsApi.js';
import { blockMember, getMyBlockedMembers, unblockMember } from './services/blocksApi.js';
import { reportDeduplicationKey, submitPostReport } from './services/reportsApi.js';
import { getAuthCallbackCode, getAuthCallbackFailure, getCompletedAuthReturnUrl, getPublicAuthConfig } from './services/authConfig.js';
import { resetMediaUrls } from './services/mediaUrls.js';
import { AUTH_ACTION_ERROR, beginOAuthSignIn, requestEmailMagicLink, signOutCurrentSession, verifyEmailCode } from './services/authService.js';
import { checkHandleAvailability, getHandleSuggestionsWithAvailability, getMyProfile, getProfileAvatarUrl, getPublicHandle, isConfiguredHandle, mapHandleSaveResult, updateMyHandle, updateMyProfilePresentation, uploadMyProfileAvatar } from './services/profileService.js';
import { isLocalQaAccountMode, resetLocalQaAbRelationshipState, signInWithLocalQaAccount } from './services/localQaAccounts.js';
import { resolveFeedCardIndex } from './services/feedSelection.js';
import { acceptCurrentTerms, CURRENT_TERMS_VERSION, getMyTermsAcceptanceStatus } from './services/termsAcceptance.js';
import { selectUniqueAccountRecommendations } from './services/recommendationService.js';

/** 정의: 앱 전역 하단 탐색 메뉴의 식별자·아이콘·표시명·선택 색상 목록이다. */
const ActivityDashboard = lazy(() => import('./features/operations/ActivityDashboard.jsx'));
const OperationsDashboard = lazy(() => import('./features/operations/OperationsDashboard.jsx'));
const tabs = [
  ['feed', 'dynamic_feed', { ko: '피드', en: 'Feed', zh: '动态', es: 'Inicio' }, '#2BA8E8'],
  ['upload', 'add_circle', { ko: '업로드', en: 'Upload', zh: '上传', es: 'Subir' }, '#E65B7A'],
  ['ranking', 'emoji_events', { ko: '랭킹', en: 'Ranking', zh: '排行', es: 'Ranking' }, '#18B9B5'],
  ['profile', 'account_circle', { ko: '프로필', en: 'Profile', zh: '个人主页', es: 'Perfil' }, '#EAAF2D'],
];

const LIVE_REACTION_ANIMATION_MS = 2_450;
const LIVE_REACTION_STAGGER_MS = 180;

function liveReactionCheckpointKey(memberId, postId) { return `facs_live_reaction_seen_v1:${memberId}:${postId}`; }
function getLiveReactionCheckpoint(memberId, postId) {
  try { return window.localStorage.getItem(liveReactionCheckpointKey(memberId, postId)); } catch { return null; }
}
function markLiveReactionSeen(memberId, reaction) {
  if (!memberId || !reaction?.postId || !reaction.createdAt) return;
  const nextTimestamp = Date.parse(reaction.createdAt);
  if (!Number.isFinite(nextTimestamp)) return;
  try {
    const key = liveReactionCheckpointKey(memberId, reaction.postId);
    const previousTimestamp = Date.parse(window.localStorage.getItem(key) ?? '');
    if (!Number.isFinite(previousTimestamp) || nextTimestamp > previousTimestamp) window.localStorage.setItem(key, reaction.createdAt);
  } catch { /* Browser storage can be unavailable in private contexts. */ }
}

const BOOST_CANDIDATE_CACHE_PREFIX = 'facs_boost_candidates_v1:';
function boostCandidateCacheKey(memberId) { return `${BOOST_CANDIDATE_CACHE_PREFIX}${memberId}`; }
function readBoostCandidateCache(memberId) {
  if (!memberId) return new Set();
  try {
    const cached = JSON.parse(window.sessionStorage.getItem(boostCandidateCacheKey(memberId)) ?? '[]');
    return new Set((Array.isArray(cached) ? cached : [])
      .filter((candidate) => candidate?.postId)
      .map((candidate) => candidate.postId));
  } catch { return new Set(); }
}
function writeBoostCandidateCache(memberId, candidates) {
  if (!memberId) return;
  try { window.sessionStorage.setItem(boostCandidateCacheKey(memberId), JSON.stringify(candidates)); } catch { /* Storage can be unavailable in private browsing. */ }
}

/** 정의: 새 화면이 실제로 마운트된 뒤 브라우저가 복원한 문서·내부 스크롤을 시작점으로 되돌린다. */
function CanvasStage({ children, screenKey }) {
  const stageRef = useRef(null);

  useLayoutEffect(() => {
    const resetScreenOrigin = () => {
      window.scrollTo(0, 0);
      if (document.scrollingElement) {
        document.scrollingElement.scrollTop = 0;
        document.scrollingElement.scrollLeft = 0;
      }
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
      stageRef.current?.querySelectorAll('[data-app-scroll-root]').forEach((element) => {
        element.scrollTop = 0;
        element.scrollLeft = 0;
      });
    };
    let frame = 0;
    const syncViewport = () => {
      window.__syncFacsViewport?.(true);
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        window.__syncFacsViewport?.(true);
      }));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncViewport();
    };
    resetScreenOrigin();
    syncViewport();
    window.addEventListener('pageshow', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [screenKey]);

  return <div ref={stageRef} className="app-stage"><div className="app-canvas">{children}</div></div>;
}

/** 정의: 인증 진입, 탭 상태, 피드 목업 데이터와 사용자 상호작용을 조합하는 루트 화면 컴포넌트다. */
export default function App() {
  const wideNavigation = useWideNavigation();
  const [locale, setLocale] = useState(() => resolveLocale(undefined, window, { consumeAuth: false }));
  useEffect(() => { clearPendingAuthLocale(); }, []);
  const [policyOpen, setPolicyOpen] = useState(() => {
    const policy = new URLSearchParams(window.location.search).get('policy');
    return ['privacy', 'terms', 'safety', 'about'].includes(policy) ? policy : null;
  });
  const [brandSplashComplete, setBrandSplashComplete] = useState(false);
  const authConfig = useMemo(() => getPublicAuthConfig(import.meta.env ?? {}), []);
  const sharedPostId = new URLSearchParams(window.location.search).get('post');
  const sharedPostTarget = normalizeSharedPostId(sharedPostId);
  const sharedEntryHandled = useRef(null);
  const [sharedPostUnavailable, setSharedPostUnavailable] = useState(false);
  const authPreview = new URLSearchParams(window.location.search).get('authPreview') === '1';
  const splashPreview = new URLSearchParams(window.location.search).get('splashPreview') === '1';
  const localQaEnabled = isLocalQaAccountMode();
  const previewMode = new URLSearchParams(window.location.search).has('preview');
  // 정의: preview=1은 실제 Supabase 세션을 복구해 피드 점검을 이어가고,
  // authPreview=1일 때만 인증 화면을 강제로 유지한다.
  const forceAuthPreview = authPreview;
  const [isGuest, setIsGuest] = useState(() => forceAuthPreview || previewMode || !sharedPostId);
  const [authReady, setAuthReady] = useState(() => !supabase);
  const [authUser, setAuthUser] = useState(null);
  const voteOwnerRef=useRef(null);voteOwnerRef.current=authUser?.id;
  const [termsGate, setTermsGate] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isSharedGuest, setIsSharedGuest] = useState(() => Boolean(sharedPostId));
  const [resumeUploadAfterHandle, setResumeUploadAfterHandle] = useState(false);
  const pendingCommentReturn = useRef(null);
  const [commentState, setCommentState] = useState(null);
  useEffect(() => { setCommentState(null); pendingCommentReturn.current = null; setResumeUploadAfterHandle(false); setUploadStarter(null); }, [authUser?.id]);
  const [activeTab, setActiveTab] = useState('feed');
  const profileRatingEntry = useRef(null);
  const workRatingEntry = useRef(null);
  const [entryIntent,setEntryIntent]=useState(()=>rememberEntryIntent(window.location.search,entryStorage()));
  const [testsAutoOpen,setTestsAutoOpen]=useState(false);
  const [categoryRailVisible, setCategoryRailVisible] = useState(true);
  const [cards, setCards] = useState(initialCards);
  const [profileCards, setProfileCards] = useState(null);
  const [profileLibraryError, setProfileLibraryError] = useState(false);
  const [scrapCards, setScrapCards] = useState(null);
  const [feedHydrated, setFeedHydrated] = useState(() => !supabase);
  const [feedLoadError, setFeedLoadError] = useState(false);
  const [hasMoreFeed, setHasMoreFeed] = useState(false);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [feedMode,setFeedMode] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(() => Math.max(initialCards.findIndex((card) => card.id === sharedPostId), 0));
  const [featuredPostId, setFeaturedPostId] = useState(null);
  const [landingPostId, setLandingPostId] = useState(null);
  const [activePin, setActivePin] = useState(null);
  const [votedIds, setVotedIds] = useState(() => new Set());
  const [savedPostIds, setSavedPostIds] = useState(() => new Set());
  const [followingIds, setFollowingIds] = useState(() => new Set());
  const [blockedMembers, setBlockedMembers] = useState([]);
  const [boostCandidateIds, setBoostCandidateIds] = useState(() => new Set());
  const [boostedPostIds, setBoostedPostIds] = useState(() => new Set());
  const [feedRefreshKey, setFeedRefreshKey] = useState(0);
  const loadedProfileKey = useRef(null);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);
  const refreshMyRatings = useCallback(() => setProfileRefreshKey(value => value + 1), []);
  const [handleProfileRefreshKey, setHandleProfileRefreshKey] = useState(0);
  const [liveReactions, setLiveReactions] = useState([]);
  const [visibleFeedPostIds, setVisibleFeedPostIds] = useState(() => new Set());
  const [toast, setToast] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [hasUploadDraft, setHasUploadDraft] = useState(false);
  const [uploadStarter, setUploadStarter] = useState(null);
  const [publishedConfirmation, setPublishedConfirmation] = useState(null);

  const analyticsReady = authReady && !termsGate && (!authUser || (!profileLoading && profile?.id === authUser.id));
  useLayoutEffect(() => {
    setAnalyticsAudience({ ready: analyticsReady, profile: { ...profile, email: authUser?.email } });
    initializeGa4();
  }, [analyticsReady, profile?.id, profile?.role, profile?.handle, authUser?.email]);
  const [previewState, setPreviewState] = useState(() => new URLSearchParams(window.location.search).get('state') ?? 'ready');
  const tabGestureStart = useRef(null);
  const mainRef = useRef(null);
  const categoryScrollTop = useRef(0);
  const authCallbackHandled = useRef(false);
  const signupAnalyticsTracked = useRef(false);
  const socialLandingTracked = useRef(false);
  const internalAnalyticsMarked = useRef(false);
  const reportedPostReasons = useRef(new Set());
  const deletingPostIds = useRef(new Set());
  const authCallbackExchange = useRef(null);
  const feedPage = useRef({ cursor: null, hasMore: false, loading: false, userId: null });
  const termsStatusCache = useRef(new Map());
  const acceptedTermsUserId = useRef(null);
  const uploadOpenedTracked = useRef(false);

  async function readTermsStatus(memberId) {
    const cacheKey = `${memberId}:${CURRENT_TERMS_VERSION}`;
    let request = termsStatusCache.current.get(cacheKey);
    if (!request) {
      request = getMyTermsAcceptanceStatus();
      termsStatusCache.current.set(cacheKey, request);
    }
    const result = await request;
    if (!result.ok) termsStatusCache.current.delete(cacheKey);
    return result;
  }

  useEffect(() => {
    categoryScrollTop.current = 0;
    setCategoryRailVisible(true);
  }, [activeTab]);

  const authTransitionPending = useRef(false);
  const authTransitionConsumed = useRef(false);
  const pendingPublishedCard = useRef(null);
  const receivedLiveReactionIds = useRef(new Set());
  const activeLiveReactionPostIds = useRef(new Set());
  const liveReactionAnimationSequence = useRef(0);
  const liveReactionSeenTimers = useRef(new Set());
  useEffect(() => {
    receivedLiveReactionIds.current.clear();
    activeLiveReactionPostIds.current.clear();
    liveReactionSeenTimers.current.forEach((timer) => window.clearTimeout(timer));
    liveReactionSeenTimers.current.clear();
    setLiveReactions([]);
    return () => {
      liveReactionSeenTimers.current.forEach((timer) => window.clearTimeout(timer));
      liveReactionSeenTimers.current.clear();
    };
  }, [authUser?.id]);
  const displayCategories = useMemo(() => localizeCategories(categories, locale), [locale]);
  // Following changes are visual state for the current session. Reordering the
  // list here would replace the card under a member immediately after a tap.
  const orderedCards = useMemo(() => cards.filter((card) => !blockedMembers.some((member) => member.id === (card.authorId ?? `sample:${String(card.author).trim().toLowerCase()}`))), [cards, blockedMembers]);
  const displayCards = useMemo(() => orderedCards.map((card) => localizeCard(card, locale)), [orderedCards, locale]);
  const displayProfileCards = useMemo(() => profileCards?.map((card) => localizeCard(card, locale)) ?? null, [profileCards, locale]);
  const displayScrapCards = useMemo(() => scrapCards?.map((card) => localizeCard(card, locale)) ?? null, [scrapCards, locale]);
  const canModerate = canAccessModeration(profile?.role);
  const canViewOperations = Boolean(authUser && profile?.id === authUser.id && profile.role === 'admin');
  const [adminRoute, setAdminRoute] = useState(() => /^\/admin\/?$/.test(window.location.pathname));
  useEffect(() => {
    const restore = () => setAdminRoute(/^\/admin\/?$/.test(window.location.pathname));
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  function openAdmin(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, '', '/admin');
    setAdminRoute(true);
  }
  function leaveAdmin(tab) {
    window.history.replaceState(null, '', localeUrl(locale));
    setAdminRoute(false);
    setActiveTab(tab);
  }
  const supabaseCardIds = useMemo(() => cards.filter(isSupabasePost).map((card) => card.id).sort(), [cards]);
  const supabaseCardIdsKey = supabaseCardIds.join('|');
  const visibleLiveReactionPostIdsKey = useMemo(() => cards
    .filter((card) => visibleFeedPostIds.has(card.id) && isSupabasePost(card))
    .map((card) => card.id)
    .sort()
    .join('|'), [cards, visibleFeedPostIds]);

  const visibleCards = useMemo(() => displayCards.filter(card => isFeedPostAvailable(card) && (activeCategory === 'ALL' || card.category === activeCategory) && (feedMode === 'all' || (card.visibility === 'public' && card.authorId !== authUser?.id))), [activeCategory, displayCards,feedMode,authUser?.id]);
  function selectFeedView(mode) {
    if (mode !== 'rate') {
      profileRatingEntry.current = null;
      workRatingEntry.current = null;
    }
    setFeedMode(mode);
    setFeaturedPostId(null);
    setCurrentIndex(0);
    setActiveTab('feed');
  }

  const safeIndex = resolveFeedCardIndex(visibleCards, currentIndex, activeCategory, featuredPostId);
  const currentCard = visibleCards[safeIndex];
  const isCurrentUserPost = Boolean(currentCard && (currentCard.authorId === authUser?.id || (currentCard.isMyUpload && !currentCard.authorId)));

  /** 정의: 언어만 전환하고 인증·탭·피드 상태는 현재 화면에 그대로 유지한다. */
  function switchLocale(nextLocale) {
    rememberLocale(nextLocale);
    window.history.replaceState(null, '', localeUrl(nextLocale));
    setLocale(nextLocale);
  }

  useEffect(() => {
    const syncLocaleFromHistory = () => setLocale(resolveLocale());
    window.addEventListener('popstate', syncLocaleFromHistory);
    return () => window.removeEventListener('popstate', syncLocaleFromHistory);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /** Keeps the prototype UI in sync with an actual Supabase email session. */
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    const callbackCode = getAuthCallbackCode(window.location.search);

    const finishAuthenticatedEntry = async (session, { allowPreviewTransition = false } = {}) => {
      // `preview=1` is a QA entry point that should resume an existing session
      // after refresh. Only the explicit `authPreview=1` flag keeps the auth entry
      // locked until a fresh sign-in event (or cross-tab completion signal).
      if (!session || (forceAuthPreview && !allowPreviewTransition)) return;
      // Native pickers trigger focus/visibility events when they close. A
      // redundant gate here unmounts UploadView and destroys selected Files.
      if (!allowPreviewTransition && acceptedTermsUserId.current === session.user.id) return;
      setAnalyticsAudience({ ready: false });
      initializeGa4();
      setTermsGate({ user: session.user, status: 'checking' });
      const acceptance = await readTermsStatus(session.user.id);
      if (!active) return;
      if (!acceptance.ok) {
        setTermsGate({ user: session.user, status: 'error', error: acceptance.error, httpStatus: acceptance.status });
        return;
      }
      if (!acceptance.accepted) {
        acceptedTermsUserId.current = null;
        setTermsGate({ user: session.user, status: 'required' });
        return;
      }
      acceptedTermsUserId.current = session.user.id;
      setTermsGate(null);
      // The OTP field can remain focused while Supabase updates the session.
      // Dismiss its software keyboard before replacing Auth Entry with Feed; the
      // CSS viewport shell then resolves the next visible size without JS timing.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setAuthUser(session.user ?? null);
      setIsGuest(false);
      // Auth providers intentionally reveal no registration state here. For
      // the product funnel, count this browser session's first completed entry
      // once, without adding an account identifier to analytics.


      // A direct OTP verification does not carry a callback URL. Treat the
      // explicit unlock event as a complete sign-in once. Session restoration
      // can emit the same Supabase event while returning from a native picker;
      // it must never replace the member's current Upload view with Feed.
      if (allowPreviewTransition && !authTransitionConsumed.current) {
        authTransitionConsumed.current = true;
        authTransitionPending.current = false;
        setIsSharedGuest(false);
        setActiveTab('feed');
      }

      // Magic-link tokens belong only in the one-time callback URL. Once
      // Supabase has persisted the session, remove them and land on the feed.
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const returnUrl = getCompletedAuthReturnUrl(window.location);
      const isAuthCallback = Boolean(returnUrl) || hash.has('access_token') || new URLSearchParams(window.location.search).has('code');
      if (isAuthCallback && !authCallbackHandled.current) {
        authCallbackHandled.current = true;
        rememberSharedPostForAuth(null);
        setIsSharedGuest(false);
        setActiveTab('feed');
        const query = new URLSearchParams(window.location.search);
        query.delete('code');
        query.delete('facs_remember');
        if (!returnUrl || window.opener) {
          window.history.replaceState(null, '', returnUrl ?? `${window.location.pathname}${query.size ? `?${query}` : ''}`);
        }
        // Let the tab that requested the email know immediately. This keeps the
        // original sign-in screen as the place the member lands, even when a
        // mail client opens the verification link in another tab.
        try {
          window.localStorage.setItem('facs_auth_completed_at', String(Date.now()));
          window.opener?.postMessage({ type: 'facs-auth-complete' }, window.location.origin);
        } catch { /* Private browsing can deny browser storage. */ }
        // A same-tab OAuth return needs a fresh root document on iOS. The
        // verified session survives this one-time navigation; replace avoids
        // leaving /auth/callback as a reload/history destination.
        if (returnUrl && !window.opener) {
          window.location.replace(returnUrl);
          return;
        }
        // Mail clients sometimes force a verification link into a new browser
        // tab. When the browser permits it, dismiss that transient callback so
        // the member continues in the tab where they started signing in.
        window.setTimeout(() => window.close(), 300);
      }
    };

    const restoreOriginalTab = async (allowPreviewTransition = false) => {
      const { data } = await supabase.auth.getSession();
      if (data.session) await finishAuthenticatedEntry(data.session, { allowPreviewTransition });
    };

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        acceptedTermsUserId.current = null;
        setAuthUser(null);
        setTermsGate(null);
        // Feed is member-only. Preserve the separate shared-post route, but
        // return every ordinary local QA/session-loss path to authentication.
        if (!sharedPostId) setIsGuest(true);
        return;
      }
      void finishAuthenticatedEntry(session, {
        // SIGNED_IN is only a navigation event when this tab initiated an
        // explicit auth action. Passive session restoration stays in place.
        allowPreviewTransition: event === 'SIGNED_IN' && authTransitionPending.current,
      });
    });

    const onStorage = (event) => {
      if (event.key === 'facs_auth_completed_at') void restoreOriginalTab(true);
      // Supabase refreshes its browser storage when a native file/camera picker
      // returns. That restores the session only; it must not treat the return
      // as a completed sign-in and replace the current Upload view with Feed.
      else if (event.key?.startsWith('sb-')) void restoreOriginalTab();
    };
    const onMessage = (event) => {
      if (event.origin === window.location.origin && event.data?.type === 'facs-auth-complete') void restoreOriginalTab(true);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void restoreOriginalTab(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('message', onMessage);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    async function bootstrapAuth() {
      let session = null;

      // Magic-link callbacks can arrive as a PKCE `code`. Exchange it before
      // rendering the guest screen so successful authentication lands on Feed.
      if (callbackCode) {
        if (!authCallbackExchange.current) {
          authCallbackExchange.current = supabase.auth.exchangeCodeForSession(callbackCode);
        }
        const { data, error } = await authCallbackExchange.current;
        if (!error) session = data.session;
      }

      if (!session) {
        const { data } = await supabase.auth.getSession();
        session = data.session;
      }
      if (!active) return;
      await finishAuthenticatedEntry(session);
      setAuthReady(true);
    }

    bootstrapAuth();
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('message', onMessage);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [forceAuthPreview]);

  /** Clears a half-finished swipe when the browser hands control to another surface. */
  useEffect(() => {
    const resetTabGesture = () => { tabGestureStart.current = null; };
    const onVisible = () => { if (document.visibilityState === 'visible') resetTabGesture(); };
    window.addEventListener('blur', resetTabGesture);
    window.addEventListener('pageshow', resetTabGesture);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('blur', resetTabGesture);
      window.removeEventListener('pageshow', resetTabGesture);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  /** Loads private Scraps only after a real authenticated session exists. */
  useEffect(() => {
    let active = true;
    if (!authUser) { setSavedPostIds(new Set()); return undefined; }
    getMyScrapPostIds().then((result) => {
      if (active && result.data) setSavedPostIds(result.data);
    });
    return () => { active = false; };
  }, [authUser?.id]);

  /** Clears private libraries only when the signed-in account changes. */
  useEffect(() => {
    resetMediaUrls(supabase);
    loadedProfileKey.current = null;
    setProfileCards(null);
    setProfileLibraryError(false);
    setScrapCards(null);
    pendingPublishedCard.current = null;
    setFeaturedPostId(null);
    sharedEntryHandled.current = null;
    setLandingPostId(null);
    setActivePin(null);
    setSharedPostUnavailable(false);
  }, [authUser?.id]);

  // Ratings and first-upload prompts need counts, not media, before Profile opens.
  const profileOpen = activeTab === 'profile';
  useEffect(() => {
    let active = true;
    if (!authUser) return undefined;
    if (!profileOpen && profileRefreshKey === loadedProfileKey.current) return undefined;
    listSupabaseMyPublishedProfileCards({ includeMedia: profileOpen }).then(profileResult => {
      if (!active) return;
      setProfileLibraryError(Boolean(profileResult.error));
      if (!profileResult.error) {
        loadedProfileKey.current = profileRefreshKey;
        const hydratedProfileCards = profileResult.data ?? [];
        const justPublished = pendingPublishedCard.current;
        setProfileCards(justPublished && !hydratedProfileCards.some((card) => card.id === justPublished.id)
          ? [justPublished, ...hydratedProfileCards]
          : hydratedProfileCards);
      }
    });
    return () => { active = false; };
  }, [authUser?.id, profileRefreshKey, profileOpen]);

  useEffect(() => {
    if (!authUser || !profileOpen) return undefined;
    let active = true;
    listSupabaseMyScrapFeedCards().then(result => {
      if (active && !result.error) setScrapCards(result.data ?? []);
    });
    return () => { active = false; };
  }, [authUser?.id, profileOpen]);

  /** Restores only the signed-in member's own block list for immediate feed filtering. */
  useEffect(() => {
    let active = true;
    if (!authUser) { setBlockedMembers([]); return undefined; }
    getMyBlockedMembers().then((result) => { if (active && result.data) setBlockedMembers(result.data); });
    return () => { active = false; };
  }, [authUser?.id]);

  /** Keeps the free MVP Boost CTA aligned with the server-validated <=10-rating rule. */
  useEffect(() => {
    let active = true;
    if (!authUser) { setBoostCandidateIds(new Set()); setBoostedPostIds(new Set()); return undefined; }
    const cachedIds = readBoostCandidateCache(authUser.id);
    if (cachedIds.size) setBoostCandidateIds(cachedIds);
    listSupabaseBoostCandidates().then((result) => {
      if (!active || result.error) return;
      writeBoostCandidateCache(authUser.id, result.data);
      setBoostCandidateIds(new Set(result.data.map((candidate) => candidate.postId)));
    });
    listSupabaseMyActiveBoostedPostIds().then((result) => {
      if (active && result.data) setBoostedPostIds(result.data);
    });
    return () => { active = false; };
  }, [authUser?.id]);

  /** Loads only this member's explicit follow targets; other members' social graphs stay private. */
  useEffect(() => {
    let active = true;
    if (!authUser) { setFollowingIds(new Set()); return undefined; }
    getMyFollowingIds().then((result) => {
      if (active && result.data) setFollowingIds(result.data);
    });
    return () => { active = false; };
  }, [authUser?.id]);

  function loadRatingEntry(category, cursor) {
    return ratingEntryPage({
      userId: authUser.id, cursor,
      preferProfile: !category && profileRatingEntry.current === authUser.id,
      preferWork: !category && workRatingEntry.current === authUser.id,
      loadVotes: getSupabaseMyVotedPostIds,
      loadPage: options => listSupabasePublishedFeedCards({ category, limit: 10, ...options }),
    });
  }

  /** Hydrates the top of the feed from real published posts after authentication. */
  useEffect(() => {
    let active = true;
    const requestedCategory = activeCategory === 'ALL' ? null : activeCategory;
    const pageState = { cursor: null, hasMore: false, loading: false, userId: authUser?.id ?? null, category: requestedCategory, mode: feedMode };
    feedPage.current = pageState;
    setHasMoreFeed(false);
    if (!authUser) { setFeedHydrated(true); return undefined; }
    const useSharedEntry = Boolean(sharedPostId && sharedEntryHandled.current !== sharedPostId && !requestedCategory && feedMode === 'all');
    const landing = useSharedEntry ? sharedPostTarget : null;
    setFeedHydrated(false);
    setFeedLoadError(false);
    async function hydrateFeed() {
      try {
        const result = feedMode === 'rate' ? await loadRatingEntry(requestedCategory, null)
          : await listSupabasePublishedFeedCards({
          category: requestedCategory, limit: 10, cursor: null, mode: feedMode,
          sharedPostId: landing, includePin: !featuredPostId,
        });
        if (!active) return;
        if (result.error) {
          setFeedLoadError(true);
          return;
        }
        pageState.cursor = result.meta.nextCursor ?? null;
        pageState.hasMore = Boolean(result.meta.hasMore);
        setHasMoreFeed(pageState.hasMore);
        const serverCards = result.data ?? [];
        const pin = result.meta.activePin ?? null;
        setActivePin(pin);
        const target = landing ?? pin?.postId;
        setLandingPostId(target && serverCards[0]?.id === target && isFeedPostAvailable(serverCards[0]) ? target : null);
        if (useSharedEntry) {
          sharedEntryHandled.current = sharedPostId;
          setIsSharedGuest(false);
          setSharedPostUnavailable(!serverCards.some(card => card.id === sharedPostTarget && isFeedPostAvailable(card)));
        }
        const hydratedServerCards = serverCards.map((card) => ({ ...card, isMyUpload: card.authorId === authUser.id }));
        setCards((existing) => {
          const justPublished = pendingPublishedCard.current
            ?? existing.find((card) => card.id === featuredPostId)
            ?? null;
          const belongsInPage = feedMode === 'all' && justPublished && (!requestedCategory || justPublished.category === requestedCategory);
          const localOnly = existing.filter((card) => !isSupabasePost(card) && card.id !== justPublished?.id);
          const serverPublished = hydratedServerCards.find((card) => card.id === justPublished?.id);
          const featured = belongsInPage
            ? { ...justPublished, ...(serverPublished ?? {}), category: justPublished.category, isMyUpload: justPublished.authorId === authUser.id }
            : null;
          const remainingServerCards = featured
            ? hydratedServerCards.filter((card) => card.id !== justPublished.id)
            : hydratedServerCards;
          return [...(featured ? [featured] : []), ...remainingServerCards, ...localOnly];
        });
      } catch {
        if (active) setFeedLoadError(true);
      } finally {
        if (active) setFeedHydrated(true);
      }
    }
    void hydrateFeed();
    return () => { active = false; };
  }, [authUser?.id, feedRefreshKey, activeCategory, featuredPostId, feedMode, sharedPostId, sharedPostTarget]);

  // Refresh on expiry and when a mobile browser returns from the background.
  useEffect(() => {
    if (!authUser || !feedHydrated || feedMode !== 'all' || activeCategory !== 'ALL' || featuredPostId || (sharedPostId && landingPostId === sharedPostTarget && !activePin)) return;
    let active = true;
    const refresh = () => setFeedRefreshKey(value => value + 1);
    const timer = activePin ? window.setTimeout(refresh, Math.max(1000, Date.parse(activePin.expiresAt) - Date.now() + 1000)) : null;
    async function checkPin() {
      if (document.visibilityState !== 'visible') return;
      const current = await readFeedPin();
      if (active && (current?.postId !== activePin?.postId || current?.expiresAt !== activePin?.expiresAt)) refresh();
    }
    document.addEventListener('visibilitychange', checkPin);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkPin);
    };
  }, [authUser?.id, feedHydrated, feedMode, activeCategory, featuredPostId, sharedPostId, sharedPostTarget, landingPostId, activePin]);

  function refreshPinnedFeed() {
    clearFeedPosition(feedSessionStorage());
    setFeaturedPostId(null);
    setFeedMode('all');
    setActiveCategory('ALL');
    setCurrentIndex(0);
    setFeedRefreshKey(value => value + 1);
  }

  async function loadMoreFeed() {
    const pageState = feedPage.current;
    if (!authUser || pageState.userId !== authUser.id || !pageState.hasMore || pageState.loading) return false;
    pageState.loading = true;
    try {
      const result = pageState.mode === 'rate' ? await loadRatingEntry(pageState.category, pageState.cursor)
        : await listSupabasePublishedFeedCards({ category: pageState.category, limit: 10, cursor: pageState.cursor, mode:pageState.mode });
      if (feedPage.current !== pageState || result.error) return false;
      const nextCards = (result.data ?? []).map((card) => ({ ...card, isMyUpload: card.authorId === authUser.id }));
      if (nextCards.length) {
        setCards((existing) => {
          const existingIds = new Set(existing.map((card) => card.id));
          return [...existing, ...nextCards.filter((card) => !existingIds.has(card.id))];
        });
      }
      pageState.cursor = result.meta.nextCursor ?? pageState.cursor;
      pageState.hasMore = Boolean(result.meta.hasMore);
      setHasMoreFeed(pageState.hasMore);
      return true;
    } catch {
      return false;
    } finally {
      pageState.loading = false;
    }
  }

  /** Loads the public handle only for the authenticated member, never from email. */
  useEffect(() => {
    let active = true;
    if (!authUser) { setProfile(null); setProfileLoading(false); return undefined; }
    setProfileLoading(true);
    getMyProfile().then((result) => {
      if (!active) return;
      if (result.error) {
        setProfile(null);
        setProfileNotice(result.error.message);
      } else {
        setProfile(result.data);
        setProfileNotice('');
      }
      setProfileLoading(false);
    });
    return () => { active = false; };
  }, [authUser?.id, handleProfileRefreshKey]);

  /** Restores only this member's completed server evaluations on this device. */
  useEffect(() => {
    if (!authUser) { setVotedIds(new Set()); return; }
    try {
      const saved = JSON.parse(window.localStorage.getItem(`facs_voted_posts_${authUser.id}`) ?? '[]');
      setVotedIds(new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []));
    } catch {
      setVotedIds(new Set());
    }
  }, [authUser?.id]);

  /** The server is authoritative for real posts after a refresh or device change. */
  useEffect(() => {
    let active = true;
    if (!authUser || !supabaseCardIds.length) return undefined;
    getSupabaseMyVotedPostIds(supabaseCardIds).then((result) => {
      if (!active || result.error) return;
      const serverIds = new Set(supabaseCardIds);
      setVotedIds((existing) => {
        const next = new Set([...existing].filter((id) => !serverIds.has(id)));
        result.data.forEach((id) => next.add(id));
        window.localStorage.setItem(`facs_voted_posts_${authUser.id}`, JSON.stringify([...next]));
        return next;
      });
    });
    return () => { active = false; };
  }, [authUser?.id, supabaseCardIdsKey]);

  function showLiveReaction(reaction, { animationDelayMs = 0, emphasis = 'new', deduplicateRealtime = false } = {}) {
    if (!reaction) return;
    if (deduplicateRealtime && receivedLiveReactionIds.current.has(reaction.id)) return;
    receivedLiveReactionIds.current.add(reaction.id);
    const receivedAt = Date.now();
    const animationId = `${reaction.id}-${receivedAt}-${liveReactionAnimationSequence.current++}`;
    setCards((items) => items.map((item) => item.id === reaction.postId ? applyLiveReactionToCard(item, reaction) : item));
    setBoostCandidateIds((ids) => {
      if (!ids.has(reaction.postId)) return ids;
      const next = new Set(ids);
      next.delete(reaction.postId);
      return next;
    });
    setLiveReactions((items) => [...items, { ...reaction, animationId, emphasis, receivedAt, animationDelayMs, expiresAt: receivedAt + LIVE_REACTION_ANIMATION_MS + animationDelayMs }]);
    if (emphasis === 'new') {
      const timer = window.setTimeout(() => {
        liveReactionSeenTimers.current.delete(timer);
        if (activeLiveReactionPostIds.current.has(reaction.postId)) markLiveReactionSeen(authUser?.id, reaction);
      }, animationDelayMs);
      liveReactionSeenTimers.current.add(timer);
    }
  }

  /** Replays a bounded mix once whenever a server card enters the viewport. */
  useEffect(() => {
    if (!brandSplashComplete || !authReady || !feedHydrated || !authUser || activeTab !== 'feed') {
      activeLiveReactionPostIds.current.clear();
      return undefined;
    }
    const currentPostIds = new Set(visibleLiveReactionPostIdsKey ? visibleLiveReactionPostIdsKey.split('|') : []);
    const enteredPostIds = [...currentPostIds].filter((postId) => !activeLiveReactionPostIds.current.has(postId));
    activeLiveReactionPostIds.current = currentPostIds;
    let active = true;
    enteredPostIds.forEach((postId) => {
      setLiveReactions((items) => items.filter((reaction) => reaction.postId !== postId));
      void getRecentPostLiveReactions(postId).then((reactions) => {
        if (!active || !activeLiveReactionPostIds.current.has(postId)) return;
        const replay = selectLiveReactionReplay(reactions, getLiveReactionCheckpoint(authUser.id, postId));
        replay.forEach((reaction, index) => {
          receivedLiveReactionIds.current.add(reaction.id);
          showLiveReaction(reaction, { animationDelayMs: index * LIVE_REACTION_STAGGER_MS, emphasis: reaction.emphasis });
        });
      });
    });
    return () => { active = false; };
  }, [brandSplashComplete, authReady, feedHydrated, authUser?.id, activeTab, visibleLiveReactionPostIdsKey]);

  /** New ratings on a visible card bypass the replay sample and use emphasis. */
  useEffect(() => {
    if (!brandSplashComplete || !authReady || !feedHydrated || !authUser || activeTab !== 'feed') return undefined;
    const postIds = visibleLiveReactionPostIdsKey ? visibleLiveReactionPostIdsKey.split('|') : [];
    const unsubscribe = postIds.map((postId) => subscribeToPostLiveReactions(postId, (reaction) => showLiveReaction(reaction, { emphasis: 'new', deduplicateRealtime: true })));
    return () => { unsubscribe.forEach((close) => close()); };
  }, [brandSplashComplete, authReady, feedHydrated, authUser?.id, activeTab, visibleLiveReactionPostIdsKey]);

  useEffect(() => {
    if (!liveReactions.length) return undefined;
    const nextExpiry = Math.min(...liveReactions.map((reaction) => reaction.expiresAt ?? reaction.receivedAt + LIVE_REACTION_ANIMATION_MS));
    const timer = window.setTimeout(() => setLiveReactions((items) => items.filter((reaction) => (reaction.expiresAt ?? reaction.receivedAt + LIVE_REACTION_ANIMATION_MS) > Date.now())), Math.max(25, nextExpiry - Date.now() + 25));
    return () => window.clearTimeout(timer);
  }, [liveReactions]);

  /** Shows only a generic callback failure and removes provider-provided details from the URL. */
  useEffect(() => {
    if (!getAuthCallbackFailure(window.location.search)) return;
    const query = new URLSearchParams(window.location.search);
    ['error', 'error_code', 'error_description'].forEach((key) => query.delete(key));
    window.history.replaceState(null, '', `${window.location.pathname}${query.size ? `?${query}` : ''}${window.location.hash}`);
    setToast((locale === 'es' ? "No se pudo iniciar sesión. Vuelve a intentarlo." : locale === 'zh' ? "未能完成登录，请重试。" : locale === 'en' ? 'Sign-in could not be completed. Please try again.' : '로그인을 완료하지 못했습니다. 다시 시도해 주세요.'));
  }, [locale]);

  /** 정의: 동일 브라우저 세션의 첫 진입만 Visitor 이벤트로 남겨 새로고침에 따른 과대 계수를 막는다. */
  useEffect(() => {
    if (!analyticsReady) return;
    if (!socialLandingTracked.current && new URLSearchParams(window.location.search).has('utm_campaign')) {
      socialLandingTracked.current = trackGa4Event('social_landing', { locale });
    }
    const sessionKey = 'facs_visitor_tracked_v1';
    if (window.sessionStorage.getItem(sessionKey)) return;
    window.sessionStorage.setItem(sessionKey, '1');
    trackEvent(ANALYTICS_EVENT.VISITOR_OPENED, { locale, source: sharedPostId ? 'shared_post' : 'direct' });
  }, [analyticsReady, locale, sharedPostId]);

  useEffect(() => {
    if (!analyticsReady || !authUser || acceptedTermsUserId.current !== authUser.id) return;
    if (isInternalAnalyticsProfile(profile) && !internalAnalyticsMarked.current) {
      internalAnalyticsMarked.current = true;
      trackEvent(ANALYTICS_EVENT.VISITOR_OPENED, { locale });
    }
    if (signupAnalyticsTracked.current) return;
    signupAnalyticsTracked.current = true;
    trackEvent(ANALYTICS_EVENT.AUTHENTICATED_ENTRY, { locale });
    if(!isInternalAnalyticsProfile(profile))void claimViralReferral(locale);
  }, [analyticsReady, authUser?.id, termsGate, profile?.role, profile?.handle, locale]);

  useEnglishUi(locale);
  useEffect(() => { applySeoMetadata(locale); setPwaLocale(locale); }, [locale]);

  /** 정의: 피드 카테고리를 변경하고 새 목록의 첫 카드로 이동한다. @param {string} category 카테고리 식별자 */
  function changeCategory(category) {
    if (category !== activeCategory) {
      pendingPublishedCard.current = null;
      setFeaturedPostId(null);
    }
    profileRatingEntry.current = null;
    workRatingEntry.current = null;
    setActiveCategory(category);
    setCurrentIndex(0);
  }

  /** 정의: 모든 카테고리에서 임의의 카드를 선택하고 안내 토스트를 표시한다. */
  function shuffle() {
    setActiveCategory('ALL');
    // After publishing, the first Shuffle visit must show the uploader's new
    // card. Category/card browsing deliberately clears this focus elsewhere.
    if (featuredPostId) {
      setCurrentIndex(0);
      setToast((locale === 'es' ? "La nueva publicación se muestra en la parte superior del feed." : locale === 'zh' ? "新帖子已显示在动态顶部。" : locale === 'en' ? 'Your new post is first in the feed.' : '방금 올린 사진을 피드 첫 카드에 보여드릴게요.'));
      return;
    }
    setCurrentIndex(Math.floor(Math.random() * cards.length));
    setToast((locale === 'es' ? "Echa un vistazo a esta nueva foto." : locale === 'zh' ? "来看看这张新照片。" : locale === 'en' ? 'Here is a fresh photo.' : '새로운 사진을 보여드릴게요'));
  }

  /** 정의: 모바일은 시스템 공유 시트, 그 외 환경은 링크 복사를 우선해 설치된 SNS·메신저와 미래 앱 딥링크를 함께 지원한다. */
  async function shareCard(card) {
    trackEvent(ANALYTICS_EVENT.SHARE_REQUESTED, { category: card.category, evaluationType: card.evaluationType, locale });
    const url = buildShareUrl(card.id, locale,window.location.href,card.visibility === 'public' && card.allowSharePreview === true);
    const shareData = locale === 'en'
      ? { title: 'FACt.Smack Feedback', text: `Share your feedback on @${card.author}.`, url }
      : { title: 'FACt.Smack 평가', text: `@${card.author}의 평가에 참여해 보세요.`, url };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setToast((locale === 'es' ? "Enlace de valoración copiado." : locale === 'zh' ? "已复制评价链接。" : locale === 'en' ? 'Evaluation link copied.' : '평가 참여 링크를 복사했습니다.')); }
      else window.prompt((locale === 'es' ? "Copia el enlace de valoración." : locale === 'zh' ? "请复制评价链接。" : locale === 'en' ? 'Copy the evaluation link.' : '평가 참여 링크를 복사하세요.'), url);
    } catch (error) {
      if (error?.name !== 'AbortError' && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setToast((locale === 'es' ? "Enlace de valoración copiado." : locale === 'zh' ? "已复制评价链接。" : locale === 'en' ? 'Evaluation link copied.' : '평가 참여 링크를 복사했습니다.')); }
    }
  }

  /** 정의: 카테고리 평가 유형에 맞춰 BINARY 또는 NUMERIC_AGE 투표를 기록하고 카드 집계를 동기화한다. @param {boolean|number} value YES/NO 또는 예상 나이 */
  async function vote(value, targetCard = currentCard) {
    if (!targetCard) return;
    const isOwnTargetPost = Boolean(targetCard.authorId === authUser?.id || (targetCard.isMyUpload && !targetCard.authorId));
    if (isOwnTargetPost) {
      setToast((locale === 'es' ? "Tus propias publicaciones no cuentan para la valoración. Aquí puedes ver las opiniones de otros miembros." : locale === 'zh' ? "自己的帖子不计入评价。你可以在这里查看其他会员的意见。" : locale === 'en' ? 'Your own post is not included in its result. Review other members’ evaluations here.' : '내 게시물은 결과에 포함되지 않아요. 다른 사람의 평가를 여기에서 확인해 주세요.'));
      return;
    }
    const payload = targetCard.evaluationType === 'NUMERIC_AGE' ? { type: 'age', value } : value ? 'yes' : 'no';
    // 정의: 지원 기기에서 YES는 잔잔한 단일 진동, NO는 분명한 이중 진동을 제공하며 비지원 브라우저는 조용히 통과한다.
    if (targetCard.evaluationType !== 'NUMERIC_AGE' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(value ? 12 : [24, 34, 42]);
    const voteOwner=authUser?.id;
    const result = await submitCardVote(targetCard, payload, votedIds);
    if(voteOwnerRef.current!==voteOwner)return;
    if (result.error) {
      // A previously completed evaluation can surface only when two tabs vote
      // at the same time or an older page has not hydrated yet. Move straight
      // to the result state rather than leaving a dead voting control behind.
      if (result.error.code === 'ALREADY_VOTED' && isSupabasePost(targetCard)) {
        setVotedIds((ids) => {
          const next = new Set([...ids, targetCard.id]);
          if (authUser?.id) window.localStorage.setItem(`facs_voted_posts_${authUser.id}`, JSON.stringify([...next]));
          return next;
        });
        const aggregate = await getSupabaseAggregate(targetCard.id);
        if (aggregate.data) setCards((items) => items.map((card) => card.id === targetCard.id ? applyAggregateToCard(card, aggregate.data) : card));
        setToast((locale === 'es' ? "Tu valoración se ha incluido en los resultados." : locale === 'zh' ? "你的评价已计入结果。" : locale === 'en' ? 'Your evaluation is already reflected in this result.' : '이미 남긴 평가는 현재 결과에 반영되어 있어요.'));
        return;
      }
      setToast(result.error.message);
      return;
    }
    setCards((items) => items.map((card) => card.id === targetCard.id ? result.data.post : card));
    const confirmedValue=result.data.vote?.value ?? (targetCard.evaluationType === 'NUMERIC_AGE' ? value : value ? 'yes' : 'no');
    const kind = targetCard.evaluationType === 'NUMERIC_AGE' ? 'age' : confirmedValue;
    if (result.data.aggregate && !result.data.recovered) {
      const receivedAt = Date.now();
      setLiveReactions((items) => [...items, {
        id: `local-${targetCard.id}-${Date.now()}`,
        animationId: `local-${targetCard.id}-${Date.now()}`,
        postId: targetCard.id,
        kind,
        value: kind === 'age' ? Number(value) : kind === 'yes' ? 'Y' : 'N',
        aggregate: result.data.aggregate,
        emphasis: 'new',
        receivedAt,
        animationDelayMs: 0,
        expiresAt: receivedAt + LIVE_REACTION_ANIMATION_MS,
      }]);
    }
    setVotedIds((ids) => {
      const next = new Set([...ids, targetCard.id]);
      if (authUser?.id) window.localStorage.setItem(`facs_voted_posts_${authUser.id}`, JSON.stringify([...next]));
      return next;
    });
    if (!result.data.recovered && authUser && workRatingEntry.current === authUser.id && feedMode === 'rate') workRatingEntry.current = null;
    if (!result.data.recovered && authUser && profileRatingEntry.current === authUser.id && feedMode === 'rate') {
      profileRatingEntry.current = null;
      trackGa4Event('profile_practice_first_saved', { locale });
    }
    const firstSaved = votedIds.size === 0 && isSupabasePost(targetCard) && !result.data.recovered;
    if(!result.data.recovered)trackEvent(votedIds.size === 0 ? ANALYTICS_EVENT.FIRST_VOTE : ANALYTICS_EVENT.VOTE_COMPLETED, { postId: targetCard.id, category: targetCard.category, evaluationType: targetCard.evaluationType, locale });
    trackEvent(ANALYTICS_EVENT.RESULT_VIEWED, { postId: targetCard.id, category: targetCard.category, evaluationType: targetCard.evaluationType, locale });
    if (result.data.aggregatePending) {
      const aggregate = await getSupabaseAggregate(targetCard.id);
      if(voteOwnerRef.current!==voteOwner)return;
      if (aggregate.data) setCards((items) => items.map((card) => card.id === targetCard.id ? applyAggregateToCard(card, aggregate.data) : card));
      setToast((locale === 'es' ? "Valoración guardada, actualizando resultados." : locale === 'zh' ? "评价已保存，正在刷新结果。" : locale === 'en' ? 'Your evaluation was saved. Results are refreshing.' : '평가를 저장했어요. 결과를 새로 불러오는 중이에요.'));
      return { ok: true, server: isSupabasePost(targetCard) && !result.data.recovered, firstSaved };
    }
    if(result.data.recovered){setToast((locale === 'es' ? "La valoración guardada anteriormente se ha incluido en los resultados." : locale === 'zh' ? "之前保存的评价已计入结果。" : locale==='en'?'Your previously saved evaluation is reflected in this result.':'이미 저장된 평가를 확인했어요. 현재 결과에 반영되어 있습니다.'));return {ok:true,server:false};}
    setToast(locale === 'en'
      ? (targetCard.evaluationType === 'NUMERIC_AGE' ? `You chose age ${value}.` : value ? 'Your YES vote was recorded.' : 'Your NO vote was recorded.')
      : (targetCard.evaluationType === 'NUMERIC_AGE' ? uiText(locale, "{count}세로 평가를 남겼습니다.", { count: value }) : value ? uiText(locale, "YES 의견을 남겼습니다.") : uiText(locale, "NO 의견을 남겼습니다.")));
    return { ok: true, server: isSupabasePost(targetCard), firstSaved };
  }

  /** Writes real-post comments through Supabase and keeps mock-only cards local. */
  async function addComment(cardId, body) {
    if (!isConfiguredHandle(profile?.handle)) {
      pendingCommentReturn.current = cardId;
      setResumeUploadAfterHandle(false);
      setActiveTab('profile');
      setToast((locale === 'es' ? "Configura un nombre de usuario público antes de comentar." : locale === 'zh' ? "请先设置公开用户名再评论。" : locale === 'en' ? 'Set your public ID before commenting.' : '댓글을 남기기 전에 공개 아이디를 설정해 주세요.'));
      return false;
    }
    const trimmed = body.trim();
    if (!trimmed) return false;
    const targetCard = cards.find((item) => item.id === cardId);
    if (isSupabasePost(targetCard)) {
      const result = await createSupabasePostComment(cardId, trimmed);
      if (result.error) {
        setToast(result.error.message);
        return false;
      }
      setCards((items) => items.map((item) => item.id === cardId ? { ...item, comments: [result.data, ...(item.comments ?? [])] } : item));
      setToast((locale === 'es' ? "Comentario publicado." : locale === 'zh' ? "评论已发布。" : locale === 'en' ? 'Comment posted.' : '댓글을 남겼습니다.'));
      return true;
    }
    setCards((items) => items.map((item) => item.id === cardId ? {
      ...item,
      comments: [{ id: `local-${Date.now()}`, authorId: authUser?.id ?? 'local-user', author: profile?.handle ?? 'you', body: trimmed, createdAt: '방금', replies: [] }, ...(item.comments ?? [])],
    } : item));
    setToast((locale === 'es' ? "Comentario publicado." : locale === 'zh' ? "评论已发布。" : locale === 'en' ? 'Comment posted.' : '댓글을 남겼습니다.'));
    return true;
  }

  /** Refreshes only the opened post's comments, avoiding comment requests for every feed card. */
  async function loadComments(cardId) {
    const targetCard = cards.find((item) => item.id === cardId);
    if (!isSupabasePost(targetCard)) return;
    const result = await listSupabasePostComments(cardId);
    if (result.error) {
      setToast(result.error.message);
      return;
    }
    const comments = result.data;
    setCards(items => items.map(item => item.id === cardId ? { ...item, comments } : item));
    const thanked = await readCommentAppreciation(comments.map(comment => comment.id));
    if (thanked === null) return;
    setCards(items => items.map(item => item.id === cardId && item.comments === comments ? {
      ...item,
      comments: comments.map(comment => ({ ...comment, thanked: thanked.has(comment.id) })),
    } : item));
  }

  async function editComment(cardId, commentId, body) {
    const trimmed = body.trim();
    if (!trimmed) return false;
    const targetCard = cards.find((item) => item.id === cardId);
    if (isSupabasePost(targetCard)) {
      const result = await editSupabasePostComment(commentId, trimmed);
      if (result.error) { setToast(result.error.message); return false; }
    }
    setCards((items) => items.map((item) => item.id === cardId ? { ...item, comments: (item.comments ?? []).map((comment) => comment.id === commentId ? { ...comment, body: trimmed, editedAt: new Date().toISOString() } : comment) } : item));
    setToast((locale === 'es' ? "Comentario actualizado." : locale === 'zh' ? "评论已更新。" : locale === 'en' ? 'Comment updated.' : '댓글을 수정했습니다.'));
    return true;
  }

  async function thankComment(cardId, commentId, thanked) {
    const card = cards.find(item => item.id === cardId);
    const comment = card?.comments?.find(item => item.id === commentId);
    if (!authUser?.id || !isSupabasePost(card) || card.authorId !== authUser.id ||
        !comment?.authorId || comment.authorId === authUser.id || typeof comment.thanked !== 'boolean') return;
    if (!await setCommentAppreciation(commentId, thanked)) {
      setToast((locale === 'es' ? "No se pudo guardar el agradecimiento. Vuelve a intentarlo." : locale === 'zh' ? "未能保存感谢，请重试。" : locale === 'en' ? 'Could not save your thanks. Please try again.' : '감사 표시를 저장하지 못했어요. 다시 시도해 주세요.'));
      return;
    }
    setCards(items => items.map(item => item.id === cardId ? {
      ...item,
      comments: (item.comments ?? []).map(entry => entry.id === commentId ? { ...entry, thanked } : entry),
    } : item));
  }

  async function deleteComment(cardId, commentId) {
    const targetCard = cards.find((item) => item.id === cardId);
    if (isSupabasePost(targetCard)) {
      const result = await deleteSupabasePostComment(commentId);
      if (result.error) { setToast(result.error.message); return false; }
    }
    setCards((items) => items.map((item) => item.id === cardId ? { ...item, comments: (item.comments ?? []).filter((comment) => comment.id !== commentId) } : item));
    setToast((locale === 'es' ? "Comentario eliminado." : locale === 'zh' ? "评论已删除。" : locale === 'en' ? 'Comment deleted.' : '댓글을 삭제했습니다.'));
    return true;
  }

  /** Stores selected media privately, publishes only after storage confirms it, then shows the server-backed card. */
  async function addCard(card) {
    if (!isConfiguredHandle(profile?.handle)) {
      setActiveTab('profile');
      const message = (locale === 'es' ? "Configura un nombre de usuario público antes de publicar." : locale === 'zh' ? "请先设置公开用户名再发布。" : locale === 'en' ? 'Set your public ID before publishing.' : '게시 전에 공개 아이디를 설정해 주세요.');
      setToast(message);
      return { ok: false, message };
    }
    // An iPhone can keep the question field's software keyboard open while the
    // upload request is in flight. Close that transient viewport before the
    // request; only successful publication should reset the inner Upload scroll.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const previousScrollTop = mainRef.current?.scrollTop ?? window.scrollY;
    const result = await createSupabasePublishedPost({
      category: card.category,
      evaluationType: card.evaluationType,
      question: card.question,
      visibility: card.visibility,
      ageMin: card.ageMin ?? null,
      ageMax: card.ageMax ?? null,
      media: card.media,
      rightsConsent: card.rightsConsent,
      comparisonMode: card.comparisonMode ?? null,
      allowSharePreview: card.visibility === 'public' && card.allowSharePreview === true,
    });
    if (result.error) {
      trackEvent('publish_failed',{ locale });
      const message = (locale === 'es' ? "No se pudo subir la foto. Vuelve a intentarlo." : locale === 'zh' ? "未能上传照片，请重试。" : locale === 'en' ? 'Your photo could not be uploaded. Please try again.' : '사진을 업로드하지 못했어요. 다시 시도해 주세요.');
      setToast(message);
      window.requestAnimationFrame(() => {
        window.scrollTo(0, previousScrollTop);
        mainRef.current?.scrollTo({ top: previousScrollTop, left: 0, behavior: 'instant' });
      });
      return { ok: false, message };
    }
    const serverMedia = result.data.media;
    const publishedCard = {
      ...card,
      id: result.data.post.id,
      // Keep the just-created card connected to the uploader before the feed refreshes from Supabase.
      authorId: authUser?.id,
      author: profile.handle,
      imageUrl: serverMedia[0].url,
      mediaType: serverMedia[0].type,
      media: serverMedia.map((item) => ({ ...item, objectPosition: card.objectPosition })),
      publishedAt: result.data.post.published_at,
    };
    pendingPublishedCard.current = publishedCard;
    setCards((items) => [publishedCard, ...items]);
    // A newly published post necessarily starts inside the free MVP eligibility
    // boundary. The server revalidates the <=10-rating rule on request.
    setBoostCandidateIds((ids) => new Set([...ids, publishedCard.id]));
    setProfileCards((items) => [publishedCard, ...(Array.isArray(items) ? items : []).filter((item) => item.id !== publishedCard.id)]);
    setProfileRefreshKey((key) => key + 1);
    setFeaturedPostId(publishedCard.id);
    // Keep the uploaded category selected after returning to Feed so the
    // category rail reflects the card the member just published.
    setActiveCategory(publishedCard.category);
    setCurrentIndex(0);
    setActiveTab('feed');
    window.requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      mainRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
    trackEvent(ANALYTICS_EVENT.UPLOAD_COMPLETED, { postId: publishedCard.id, category: publishedCard.category, evaluationType: publishedCard.evaluationType, locale });
    setFeedMode('all');
    setPublishedConfirmation({ id: publishedCard.id, card: publishedCard });
    setToast((locale === 'es' ? "La nueva publicación se muestra en la parte superior del feed." : locale === 'zh' ? "新帖子已显示在动态顶部。" : locale === 'en' ? 'Your new post is now first in the feed.' : '새 사진이 피드 맨 앞에 등록되었습니다.'));
    return { ok: true, data: publishedCard };
  }

  /** Requests the server-validated exposure Boost for the current member's post. */
  async function requestBoostForCurrentCard(targetCard = currentCard) {
    const isOwnTargetPost = Boolean(targetCard && (targetCard.authorId === authUser?.id || (targetCard.isMyUpload && !targetCard.authorId)));
    if (!targetCard || !isOwnTargetPost) {
      setToast((locale === 'es' ? "Solo puedes aumentar la visibilidad de tus propias publicaciones." : locale === 'zh' ? "只能为自己的帖子增加曝光。" : locale === 'en' ? 'Boost is available for your own post.' : 'Boost는 내가 올린 게시물에만 요청할 수 있어요.'));
      return;
    }
    if (!isSupabasePost(targetCard)) {
      setToast((locale === 'es' ? "Solo puedes aumentar la visibilidad después de publicar." : locale === 'zh' ? "发布帖子后才能增加曝光。" : locale === 'en' ? 'Boost is available after this post is published.' : '게시가 완료된 후 Boost를 요청할 수 있어요.'));
      return;
    }
    const result = await requestSupabasePostBoost(targetCard.id);
    if (result.error) {
      setToast(result.error.message);
      return;
    }
    setBoostCandidateIds((ids) => {
      const next = new Set(ids);
      next.delete(targetCard.id);
      return next;
    });
    setBoostedPostIds((ids) => new Set([...ids, targetCard.id]));
    setCards((items) => items.map((item) => item.id === targetCard.id ? { ...item, boostStatus: result.data.status ?? 'active' } : item));
    trackEvent(ANALYTICS_EVENT.BOOST_REQUESTED, { category: targetCard.category, evaluationType: targetCard.evaluationType, locale });
    setToast((locale === 'es' ? "Esta publicación se mostrará a más personas, el resultado de la valoración no cambiará." : locale === 'zh' ? "这条帖子将展示给更多人，评价结果不会改变。" : locale === 'en' ? 'We will show this post to more people. Its result will not change.' : '더 많은 사람에게 이 게시물을 보여드릴게요. 결과에는 영향을 주지 않아요.'));
  }

  const enterUpload = useCallback(() => {
    if (!uploadOpenedTracked.current) {
      uploadOpenedTracked.current = true;
      trackEvent(ANALYTICS_EVENT.UPLOAD_OPENED, { locale });
    }
    setPublishedConfirmation(null);
    setActiveTab('upload');
  }, [locale]);

  const saveHandle = useCallback(async (handle) => {
    const result = await updateMyHandle(handle);
    const saved = mapHandleSaveResult(result, locale);
    if (!saved.ok) {
      // The server is authoritative for the one-month handle lock. Surface
      // that result immediately as a toast as well as in the edit form.
      setToast(saved.message);
      return saved;
    }
    setProfile(saved.data);
    setProfileNotice('');
    if (resumeUploadAfterHandle) {
      setResumeUploadAfterHandle(false);
      enterUpload();
      setToast((locale === 'es' ? "Nombre de usuario público guardado. Continúa subiendo." : locale === 'zh' ? "公开用户名已保存，请继续上传。" : locale === 'en' ? 'Your public ID is ready. Continue your upload.' : '공개 아이디를 저장했어요. 업로드를 계속해 주세요.'));
    } else if (pendingCommentReturn.current) {
      const postId = pendingCommentReturn.current;
      pendingCommentReturn.current = null;
      setFeedMode('all'); setActiveCategory('ALL'); setFeaturedPostId(postId); setCurrentIndex(0); setActiveTab('feed');
      setToast((locale === 'es' ? "Nombre de usuario público guardado. Continúa comentando." : locale === 'zh' ? "公开用户名已保存，请继续评论。" : locale === 'en' ? 'Your public ID is ready. Continue your comment.' : '공개 아이디를 저장했어요. 작성하던 댓글을 이어서 확인해 주세요.'));
    } else {
      setToast((locale === 'es' ? "Nombre de usuario público guardado." : locale === 'zh' ? "公开用户名已保存。" : locale === 'en' ? 'Your public ID is ready.' : '공개 아이디를 설정했어요.'));
    }
    return saved;
  }, [enterUpload, locale, resumeUploadAfterHandle]);

  const saveProfilePresentation = useCallback(async ({ bio, avatarFile }) => {
    let avatarPath = profile?.avatar_path ?? null;
    let avatarUploadFailed = false;
    if (avatarFile) {
      const uploaded = await uploadMyProfileAvatar(avatarFile);
      if (uploaded.error) avatarUploadFailed = true;
      else avatarPath = uploaded.data.path;
    }
    const saved = await updateMyProfilePresentation({ bio, avatarPath });
    if (saved.error) return { ok: false, message: saved.error.message };
    setProfile(saved.data);
    const message = avatarUploadFailed
      ? ((locale === 'es' ? "Biografía guardada, pero no se pudo subir la foto de perfil." : locale === 'zh' ? "简介已保存，但未能上传头像。" : locale === 'en' ? 'Your bio was saved, but the profile photo could not be uploaded.' : '소개 문구는 저장했지만 프로필 사진은 올리지 못했어요.'))
      : ((locale === 'es' ? "Perfil guardado." : locale === 'zh' ? "个人资料已保存。" : locale === 'en' ? 'Your profile was saved.' : '프로필을 저장했어요.'));
    setToast(message);
    return { ok: true, data: saved.data, warning: avatarUploadFailed ? 'avatar_upload_failed' : null };
  }, [locale, profile?.avatar_path]);

  const checkHandle = useCallback(async (handle) => {
    const result = await checkHandleAvailability(handle);
    return result.error ? { ok: false, message: result.error.message } : { ok: true, data: result.data };
  }, []);

  const loadHandleSuggestions = useCallback(async (profileId) => {
    const result = await getHandleSuggestionsWithAvailability(profileId);
    return result.error ? { ok: false, message: result.error.message } : { ok: true, data: result.data };
  }, []);

  function openUpload(starter = null) {
    pendingCommentReturn.current = null;
    if (starter?.category && starter?.question && !hasUploadDraft) setUploadStarter({ ...starter, id: starter.id ?? `${starter.category}:${Date.now()}` });
    if (isSharedGuest || !authUser) { setIsSharedGuest(false); setIsGuest(true); return; }
    if (profileLoading) {
      setToast((locale === 'es' ? "Confirmando nombre de usuario público..." : locale === 'zh' ? "正在确认公开用户名…" : locale === 'en' ? 'Checking your public ID before opening Upload.' : '업로드를 열기 전에 공개 아이디를 확인하고 있어요.'));
      return;
    }
    if (!profileLoading && !isConfiguredHandle(profile?.handle)) {
      setResumeUploadAfterHandle(true);
      setActiveTab('profile');
      setProfileNotice((locale === 'es' ? "Configura un nombre de usuario público primero; tras guardarlo podrás seleccionar una foto." : locale === 'zh' ? "请先设置公开用户名，保存后即可选择照片。" : locale === 'en'
        ? 'Choose a public ID first. You can select a photo after saving it.'
        : '공개 아이디를 먼저 설정해 주세요. 저장하면 사진을 선택할 수 있어요.'));
      setToast((locale === 'es' ? "Configura un nombre de usuario público antes de subir la foto." : locale === 'zh' ? "请先设置公开用户名再上传照片。" : locale === 'en' ? 'Choose your public ID before uploading a photo.' : '사진을 올리기 전에 공개 아이디를 먼저 설정해 주세요.'));
      return;
    }
    enterUpload();
  }

  useEffect(()=>{
    if(!entryIntent||!authUser||!profile||profileLoading||termsGate||isGuest||!feedHydrated)return;
    clearEntryIntent(entryStorage());setEntryIntent(null);
    const url=new URL(window.location.href);url.searchParams.delete('intent');window.history.replaceState(null,'',url);
    if (entryIntent === 'upload') {
      openUpload();
    } else if (entryIntent === 'rate' || entryIntent === 'rate-profile' || entryIntent === 'rate-work') {
      workRatingEntry.current = entryIntent === 'rate-work' ? authUser.id : null;
      profileRatingEntry.current = entryIntent === 'rate-profile' ? authUser.id : null;
      if (profileRatingEntry.current) trackGa4Event('profile_practice_authenticated', { locale });
      clearFeedPosition(feedSessionStorage());
      selectFeedView('rate');
      setActiveCategory('ALL');
      setFeedRefreshKey(value => value + 1);
    } else {
      setTestsAutoOpen(true);
      setActiveTab('profile');
    }
  },[entryIntent,authUser?.id,profile?.id,profileLoading,termsGate,isGuest,feedHydrated]);

  /** Ends the actual Supabase browser session and returns to the safe guest entry. */
  async function signOut() {
    if (!authUser && !termsGate?.user) {
      setIsSharedGuest(false);
      setActiveTab('feed');
      setIsGuest(true);
      return;
    }
    try { await disablePush(); } catch { /* Never block sign-out on an unavailable push provider. */ }
    const result = await signOutCurrentSession();
    if (!result.ok) {
      setToast((locale === 'es' ? "No se pudo cerrar sesión. Vuelve a intentarlo." : locale === 'zh' ? "未能退出登录，请重试。" : locale === 'en' ? 'We could not sign you out. Please try again.' : '로그아웃하지 못했어요. 다시 시도해 주세요.'));
      return;
    }
    clearSignedOutMemberCaches(authUser?.id ?? termsGate?.user?.id);
    setAuthUser(null);
    setProfile(null);
    setSavedPostIds(new Set());
    setVotedIds(new Set());
    setIsSharedGuest(false);
    setActiveCategory('ALL');
    setFeedMode('all');
    setCurrentIndex(0);
    setActiveTab('feed');
    setIsGuest(true);
    acceptedTermsUserId.current = null;
    setTermsGate(null);
  }

  async function acceptTermsAndContinue() {
    const result = await acceptCurrentTerms(locale);
    if (!result.ok) {
      const diagnostic = import.meta.env?.DEV && result.error?.code ? ` (${result.error.code})` : '';
      return { ok: false, message: `${(locale === 'es' ? "No se pudo guardar el registro de consentimiento. Vuelve a intentarlo." : locale === 'zh' ? "未能保存同意记录，请重试。" : locale === 'en' ? 'We could not save your agreement. Please try again.' : '동의 기록을 저장하지 못했어요. 다시 시도해 주세요.')}${diagnostic}` };
    }
    const user = termsGate?.user;
    if (!user) return { ok: false, message: (locale === 'es' ? "La sesión ha caducado. Vuelve a iniciar sesión." : locale === 'zh' ? "登录已过期，请重新登录。" : locale === 'en' ? 'Your sign-in session expired. Please sign in again.' : '로그인 세션이 만료됐어요. 다시 로그인해 주세요.') };
    termsStatusCache.current.set(`${user.id}:${CURRENT_TERMS_VERSION}`, Promise.resolve({ ok: true, accepted: true, record: result.record }));
    acceptedTermsUserId.current = user.id;
    const callbackHash = new URLSearchParams(window.location.hash.slice(1));
    const callbackReturnUrl = getCompletedAuthReturnUrl(window.location);
    const callbackQuery = new URLSearchParams(window.location.search);
    const isAuthCallback = Boolean(callbackReturnUrl) || callbackHash.has('access_token') || callbackQuery.has('code');
    if (isAuthCallback && !authCallbackHandled.current) {
      authCallbackHandled.current = true;
      rememberSharedPostForAuth(null);
      callbackQuery.delete('code');
      callbackQuery.delete('facs_remember');
      if (!callbackReturnUrl || window.opener) {
        window.history.replaceState(null, '', callbackReturnUrl ?? `${window.location.pathname}${callbackQuery.size ? `?${callbackQuery}` : ''}`);
      }
      if (callbackReturnUrl && !window.opener) {
        window.location.replace(callbackReturnUrl);
        return { ok: true };
      }
      window.setTimeout(() => window.close(), 300);
    }
    setTermsGate(null);
    setAuthUser(user);
    setIsGuest(false);
    setIsSharedGuest(false);
    setActiveTab('feed');

    return { ok: true };
  }

  async function retryTermsStatus() {
    const user = termsGate?.user;
    if (!user) return;
    termsStatusCache.current.delete(`${user.id}:${CURRENT_TERMS_VERSION}`);
    setTermsGate({ user, status: 'checking' });
    const result = await readTermsStatus(user.id);
    if (!result.ok) setTermsGate({ user, status: 'error', error: result.error, httpStatus: result.status });
    else if (result.accepted) {
      acceptedTermsUserId.current = user.id;
      setTermsGate(null);
      setAuthUser(user);
      setIsGuest(false);
    } else setTermsGate({ user, status: 'required' });
  }

  function openFeedback() {
    setTestsAutoOpen(true);
    openTab('profile');
  }

  function openTab(id) {
    if (id === 'upload') { openUpload(); return; }
    if (id !== 'profile') { setResumeUploadAfterHandle(false); pendingCommentReturn.current = null; }
    if (id !== 'profile') setProfileNotice('');
    setActiveTab(id);
  }

  async function requestEmailAuth(email, remember) {
    rememberAuthLocale(locale);
    const result = await requestEmailMagicLink(email, authConfig, remember);
    if (!result.ok) trackEvent('email_request_failed',{ locale });
    if (result.ok) rememberSharedPostForAuth(sharedPostTarget, locale);
    const message = result.ok
      ? ((locale === 'es' ? "Introduce aquí el código de verificación del correo electrónico." : locale === 'zh' ? "请在此输入邮件中的验证码。" : locale === 'en' ? 'Enter the verification code from your email here.' : '이메일로 받은 인증 코드를 이 화면에 입력해 주세요.'))
      : result.code === AUTH_ACTION_ERROR.EMAIL_RATE_LIMITED
        ? ((locale === 'es' ? "Por seguridad, espera aproximadamente un minuto antes de solicitar otro código de verificación." : locale === 'zh' ? "为了安全，请等待约一分钟再索取验证码。" : locale === 'en' ? 'For security, wait about a minute before requesting another email.' : '보안을 위해 약 1분 뒤에 다시 요청해 주세요.'))
        : result.code === AUTH_ACTION_ERROR.EMAIL_REDIRECT_REJECTED
          ? ((locale === 'es' ? "El inicio de sesión se está actualizando. Vuelve a intentarlo más tarde." : locale === 'zh' ? "登录正在更新，请稍后重试。" : locale === 'en' ? 'Sign-in is being updated. Please try again shortly.' : '인증 주소를 점검 중입니다. 잠시 후 다시 시도해 주세요.'))
          : ((locale === 'es' ? "No se pudo enviar el correo para iniciar sesión. Vuelve a intentarlo más tarde." : locale === 'zh' ? "未能发送登录邮件，请稍后重试。" : locale === 'en' ? 'We could not send the sign-in email. Please try again shortly.' : '인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'));
    setToast(message);
    return { ok: result.ok, code: result.code, message };
  }

  /** Completes email sign-in inside the original browser tab, without a link redirect. */
  async function confirmEmailCode(email, code, remember) {
    // The auth listener may fire before verifyEmailCode resolves. Mark this
    // attempt first so exactly one SIGNED_IN event may open Feed.
    authTransitionPending.current = true;
    authTransitionConsumed.current = false;
    const result = await verifyEmailCode(email, code, authConfig, remember);
    if (!result.ok) trackEvent('otp_failed',{ locale });
    if (result.ok) {
      // Use the session returned by verification itself. Mobile browsers can
      // delay both their storage update and the SIGNED_IN event, so neither is
      // allowed to decide whether a valid code opens the Feed.
      const session = result.session ?? (await supabase.auth.getSession()).data.session;
      if (session) {
        setAnalyticsAudience({ ready: false });
      initializeGa4();
      setTermsGate({ user: session.user, status: 'checking' });
        const acceptance = await readTermsStatus(session.user.id);
        if (!acceptance.ok) {
          authTransitionPending.current = false;
          setTermsGate({ user: session.user, status: 'error', error: acceptance.error, httpStatus: acceptance.status });
          return result;
        }
        if (!acceptance.accepted) {
          authTransitionPending.current = false;
          setTermsGate({ user: session.user, status: 'required' });
          return result;
        }
        acceptedTermsUserId.current = session.user.id;
      }
      setTermsGate(null);
      if (session && !authTransitionConsumed.current) {
        authTransitionConsumed.current = true;
        authTransitionPending.current = false;
        setAuthUser(session.user ?? null);
        setIsGuest(false);
        setIsSharedGuest(false);
        setActiveTab('feed');
      }
      return result;
    }
    authTransitionPending.current = false;
    return {
      ...result,
      message: result.code === AUTH_ACTION_ERROR.EMAIL_RATE_LIMITED
        ? ((locale === 'es' ? "Espera un momento antes de volver a intentarlo." : locale === 'zh' ? "请稍等片刻再试。" : locale === 'en' ? 'Please wait a moment before trying again.' : '잠시 후 다시 시도해 주세요.'))
        : ((locale === 'es' ? "El código de verificación no es válido o ha caducado. Vuelve a solicitarlo." : locale === 'zh' ? "验证码无效或已过期，请重新获取。" : locale === 'en' ? 'That code is invalid or has expired. Request a new code.' : '인증 코드가 맞지 않거나 만료되었어요. 새 코드를 요청해 주세요.')),
    };
  }

  /** Starts Google in the current tab after Supabase returns its HTTPS handoff URL. */
  async function startGoogleAuth(remember) {
    rememberAuthLocale(locale);
    authTransitionPending.current = true;
    authTransitionConsumed.current = false;
    const result = await beginOAuthSignIn('google', authConfig, remember);
    if (!result.ok) trackEvent('oauth_start_failed',{ locale });
    if (!result.ok) {
      authTransitionPending.current = false;
      return {
        ...result,
        message: (locale === 'es' ? "Podrás iniciar sesión con Google tras configurar el proveedor de autenticación del entorno de prueba." : locale === 'zh' ? "配置测试环境的身份验证提供方后即可使用 Google 登录。" : locale === 'en'
          ? 'Google sign-in is available after the staging authentication provider is configured.'
          : 'Google 로그인은 스테이징 인증 제공자 설정 후 사용할 수 있습니다.'),
      };
    }
    rememberSharedPostForAuth(sharedPostTarget, locale);
    window.location.assign(result.url);
    return result;
  }

  async function switchLocalQaAccount(accountId) {
    authTransitionPending.current = true;
    authTransitionConsumed.current = false;
    const result = await signInWithLocalQaAccount(accountId);
    if (result.ok) {
      authTransitionPending.current = false;
      authTransitionConsumed.current = true;
      setIsSharedGuest(false);
      setIsGuest(false);
      // `setSession` has completed, so make the new identity visible before
      // profile-only routes can request their staff-gated data.
      setAuthUser(result.user);
      // Supabase emits SIGNED_IN before the local QA helper finishes repairing
      // an older placeholder handle. Use the server-confirmed profile returned
      // by that helper so Upload never sees the stale placeholder snapshot.
      setProfile(result.profile);
      setProfileLoading(false);
      setProfileNotice('');
      setHandleProfileRefreshKey((key) => key + 1);
      // A QA account has its own feed context. Do not carry the uploader's
      // category focus or just-published card into the evaluator's session.
      setFeaturedPostId(null);
      setActiveCategory('ALL');
      setCurrentIndex(0);
      setActiveTab('feed');
      setToast(`${result.account.displayName} ${uiText(locale, "QA 계정으로 전환했어요.")}`);
    } else {
      authTransitionPending.current = false;
    }
    return result;
  }

  async function resetLocalQaRelationships() {
    const result = await resetLocalQaAbRelationshipState();
    if (!result.ok) return result;
    setBlockedMembers([]);
    setFollowingIds(new Set());
    setFeaturedPostId(null);
    setActiveCategory('ALL');
    setCurrentIndex(0);
    setFeedRefreshKey((version) => version + 1);
    return result;
  }

  /** 정의: 랭킹에서 선택한 카드의 피드 위치로 이동한다. @param {{ id: string }} target 대상 카드 */
  function openRankingCard(target) {
    const card=cards.find(item=>item.id===target?.id);
    if(!card||!isFeedPostAvailable(card))return;
    setFeedMode('all');
    setActiveCategory('ALL');
    setFeaturedPostId(card.id);
    setCurrentIndex(0);
    setActiveTab('feed');
  }

  async function openRatingNotice(card) {
    const owner = authUser?.id;
    const target = card.imageUrl ? card : await loadRatingNoticeCard(card.id).catch(() => null);
    if (owner !== voteOwnerRef.current) return;
    if (target?.authorId === owner) openScrapCard(target);
    else setProfileLibraryError(true);
  }

  /** Returns a saved post to Feed so the profile can hand it to the feed preview layer. */
  function openScrapCard(card) {
    if (!card) return;
    if (!isFeedPostAvailable(card)) {
      setToast((locale === 'es' ? "La comparación A/B se ha ocultado temporalmente en el feed." : locale === 'zh' ? "动态中暂时隐藏了 A/B 对比。" : locale === 'en' ? 'A/B comparisons are temporarily hidden from the feed.' : 'A/B 비교는 피드에서 잠시 숨겨져 있어요.'));
      return;
    }
    setCards((items) => items.some((item) => item.id === card.id)
      ? items.map((item) => item.id === card.id ? { ...item, ...card } : item)
      : [card, ...items]);
    setActiveCategory('ALL');
    setFeaturedPostId(card.id);
    setCurrentIndex(0);
    setActiveTab('feed');
  }

  /** Deletes the current member's post after the server confirms ownership. */
  async function deleteCard(id) {
    if (deletingPostIds.current.has(id)) return { ok: false };
    const target = profileCards?.find((item) => item.id === id) ?? cards.find((item) => item.id === id);
    const isOwner = Boolean(target && (target.authorId === authUser?.id || (target.isMyUpload && !target.authorId)));
    if (!isOwner) {
      setToast((locale === 'es' ? "Solo el autor puede eliminar la publicación." : locale === 'zh' ? "只有发布者可以删除帖子。" : locale === 'en' ? 'Only the person who posted this can delete it.' : '게시물을 올린 본인만 삭제할 수 있어요.'));
      return { ok: false };
    }
    const confirmed = window.confirm((locale === 'es' ? "¿Deseas eliminar permanentemente esta publicación y sus fotos, vídeos, valoraciones y comentarios? Esta acción no se puede deshacer." : locale === 'zh' ? "要永久删除这条帖子及相关照片、视频、评价和评论吗？此操作无法撤销。" : locale === 'en'
      ? 'Permanently delete this post, its photos or videos, ratings, and comments? This cannot be undone.'
      : '게시물과 사진·동영상, 평가, 댓글을 완전히 삭제할까요? 되돌릴 수 없습니다.'));
    if (!confirmed) return { ok: false };
    deletingPostIds.current.add(id);
    try {
      if (isSupabasePost(target)) {
        const result = await deleteMySupabasePost(id);
        if (result.error) {
          setToast((locale === 'es' ? "No se pudo eliminar la publicación. Vuelve a intentarlo." : locale === 'zh' ? "未能删除帖子，请重试。" : locale === 'en' ? 'We could not delete this post. Please try again.' : '게시물을 삭제하지 못했어요. 다시 시도해 주세요.'));
          return { ok: false };
        }
      }
      setCards((items) => items.filter((item) => item.id !== id));
      setProfileCards((items) => Array.isArray(items) ? items.filter((item) => item.id !== id) : items);
      setScrapCards((items) => Array.isArray(items) ? items.filter((item) => item.id !== id) : items);
      setSavedPostIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      setLiveReactions((items) => items.filter((reaction) => reaction.postId !== id));
      setToast((locale === 'es' ? "Publicación eliminada." : locale === 'zh' ? "帖子已删除。" : locale === 'en' ? 'Post deleted.' : '게시물을 삭제했습니다.'));
      return { ok: true };
    } finally {
      deletingPostIds.current.delete(id);
    }
  }

  /** Sends guests to the existing sign-in screen; signed-in users persist a private Scrap. */
  async function toggleSavedPost(postId) {
    if (!authUser) {
      setIsSharedGuest(false);
      setIsGuest(true);
      setToast((locale === 'es' ? "Inicia sesión para guardar la publicación." : locale === 'zh' ? "登录后即可收藏帖子。" : locale === 'en' ? 'Sign in to save this post to Scraps.' : '스크랩에 저장하려면 로그인해 주세요.'));
      return { ok: false, authRequired: true };
    }
    const wasSaved = savedPostIds.has(postId);
    const result = await toggleMyScrap(postId, wasSaved);
    if (result.error) {
      setToast((locale === 'es' ? "No se pudo actualizar el elemento guardado. Vuelve a intentarlo." : locale === 'zh' ? "未能更新收藏，请重试。" : locale === 'en' ? 'Scraps could not be updated. Please try again.' : '스크랩을 변경하지 못했습니다. 다시 시도해 주세요.'));
      return { ok: false };
    }
    setSavedPostIds((current) => {
      const next = new Set(current);
      if (result.data.saved) next.add(postId); else next.delete(postId);
      return next;
    });
    setScrapCards((items) => {
      if (!Array.isArray(items)) return items;
      if (!result.data.saved) return items.filter((item) => item.id !== postId);
      const target = cards.find((item) => item.id === postId);
      return target ? [{ ...target, savedAt: new Date().toISOString() }, ...items.filter((item) => item.id !== postId)] : items;
    });
    return { ok: true, saved: result.data.saved };
  }

  /** Updates one follow in place; it must never replace the visible Feed card. */
  async function toggleFollowing(authorId) {
    if (!authUser) {
      setIsGuest(true);
      setToast((locale === 'es' ? "Inicia sesión para seguir a este miembro." : locale === 'zh' ? "登录后即可关注此会员。" : locale === 'en' ? 'Sign in to follow this member.' : '팔로우하려면 로그인해 주세요.'));
      return { ok: false };
    }
    const wasFollowing = followingIds.has(authorId);
    // Reflect the tap immediately. If persistence fails, restore exactly the
    // previous state without replacing the current Feed card.
    setFollowingIds((ids) => {
      const next = new Set(ids);
      if (wasFollowing) next.delete(authorId); else next.add(authorId);
      return next;
    });
    const result = await toggleMyFollow(authorId, wasFollowing);
    if (result.error) {
      setFollowingIds((ids) => {
        const next = new Set(ids);
        if (wasFollowing) next.add(authorId); else next.delete(authorId);
        return next;
      });
      setToast((locale === 'es' ? "No se pudo actualizar el estado de seguimiento. Vuelve a intentarlo." : locale === 'zh' ? "未能更新关注状态，请重试。" : locale === 'en' ? 'Follow could not be updated. Please try again.' : '팔로우를 변경하지 못했어요. 다시 시도해 주세요.'));
      return { ok: false };
    }
    setFollowingIds((ids) => {
      const next = new Set(ids);
      if (result.data.following) next.add(authorId); else next.delete(authorId);
      return next;
    });
    setToast(result.data.following
      ? ((locale === 'es' ? "Siguiendo. Las nuevas publicaciones se mostrarán con prioridad." : locale === 'zh' ? "已关注，新帖子将优先显示。" : locale === 'en' ? 'Following. New posts will appear first.' : '팔로우했어요. 새 게시물이 피드에 먼저 보여요.'))
      : ((locale === 'es' ? "Se ha dejado de seguir." : locale === 'zh' ? "已取消关注。" : locale === 'en' ? 'Unfollowed.' : '팔로우를 취소했어요.')));
    return { ok: true, following: result.data.following };
  }

  /** Blocks a visible author, removes their cards immediately, and never exposes vote identities. */
  async function blockAuthor(authorId, author) {
    if (!authUser) { setIsGuest(true); setToast((locale === 'es' ? "Inicia sesión para bloquear a este miembro." : locale === 'zh' ? "登录后即可屏蔽此会员。" : locale === 'en' ? 'Sign in to block this member.' : '차단하려면 로그인해 주세요.')); return { ok: false }; }
    const result = await blockMember(authorId, author);
    if (result.error) { setToast((locale === 'es' ? "No se pudo bloquear a este miembro. Vuelve a intentarlo." : locale === 'zh' ? "未能屏蔽此会员，请重试。" : locale === 'en' ? 'This member could not be blocked. Please try again.' : '이 계정을 차단하지 못했어요. 다시 시도해 주세요.')); return { ok: false }; }
    setBlockedMembers((items) => [...items.filter((item) => item.id !== authorId), result.data]);
    setFollowingIds((ids) => { const next = new Set(ids); next.delete(authorId); return next; });
    setToast((locale === 'es' ? "Bloqueado. Las publicaciones de este miembro están ocultas." : locale === 'zh' ? "已屏蔽，对方的帖子已隐藏。" : locale === 'en' ? 'Blocked. Their posts are now hidden.' : '차단했어요. 이 계정의 게시물은 더 이상 보이지 않아요.'));
    return { ok: true };
  }

  /** Keeps reports private while giving the member a clear, retryable result. */
  async function reportPost(postId, reason) {
    if (!authUser) { setIsGuest(true); setToast((locale === 'es' ? "Inicia sesión para denunciar esta publicación." : locale === 'zh' ? "登录后即可举报此帖子。" : locale === 'en' ? 'Sign in to report this post.' : '신고하려면 로그인해 주세요.')); return { ok: false }; }
    const reportKey = reportDeduplicationKey(authUser.id, postId, reason);
    if (!reportKey) { setToast((locale === 'es' ? "No se pudo enviar la denuncia. Vuelve a intentarlo." : locale === 'zh' ? "未能提交举报，请重试。" : locale === 'en' ? 'Your report could not be sent. Please try again.' : '신고를 접수하지 못했어요. 다시 시도해 주세요.')); return { ok: false }; }
    if (reportedPostReasons.current.has(reportKey)) {
      setToast((locale === 'es' ? "Ya has denunciado esta publicación por el mismo motivo." : locale === 'zh' ? "你已用相同理由举报过此帖子。" : locale === 'en' ? 'You have already reported this post for that reason.' : '이미 같은 사유로 신고한 게시물이에요.'));
      return { ok: false };
    }
    const result = await submitPostReport(postId, reason);
    if (result.error === 'ALREADY_REPORTED') {
      reportedPostReasons.current.add(reportKey);
      setToast((locale === 'es' ? "Ya has denunciado esta publicación por el mismo motivo." : locale === 'zh' ? "你已用相同理由举报过此帖子。" : locale === 'en' ? 'You have already reported this post for that reason.' : '이미 같은 사유로 신고한 게시물이에요.'));
      return { ok: false };
    }
    if (result.error) { setToast((locale === 'es' ? "No se pudo enviar la denuncia. Vuelve a intentarlo." : locale === 'zh' ? "未能提交举报，请重试。" : locale === 'en' ? 'Your report could not be sent. Please try again.' : '신고를 접수하지 못했어요. 다시 시도해 주세요.')); return { ok: false }; }
    trackEvent('safety_report_submit',{ locale });
    reportedPostReasons.current.add(reportKey);
    setToast((locale === 'es' ? "Denuncia recibida, gracias." : locale === 'zh' ? "已收到举报，谢谢。" : locale === 'en' ? 'Your report was received. Thank you.' : '신고가 접수되었어요. 알려주셔서 감사합니다.'));
    return { ok: true };
  }

  async function unblockAuthor(authorId) {
    const result = await unblockMember(authorId);
    if (result.error) { setToast((locale === 'es' ? "No se pudo desbloquear. Vuelve a intentarlo." : locale === 'zh' ? "未能取消屏蔽，请重试。" : locale === 'en' ? 'This member could not be unblocked. Please try again.' : '차단을 해제하지 못했어요. 다시 시도해 주세요.')); return; }
    setBlockedMembers((items) => items.filter((item) => item.id !== authorId));
    setToast((locale === 'es' ? "Desbloqueado." : locale === 'zh' ? "已取消屏蔽。" : locale === 'en' ? 'Block removed.' : '차단을 해제했어요.'));
  }

  /** 정의: 본문에서의 가로 터치를 기록하되 카드 앨범·입력·버튼과 같은 자체 제스처 영역은 탭 이동 대상에서 제외한다. @param {PointerEvent} event 포인터 시작 이벤트 */
  function startTabGesture(event) {
    // Native file pickers can resume with a pointer-up far from the original
    // touch target. Keep every form control (including the upload drop zone)
    // outside tab-swipe tracking so choosing media never changes the view.
    const target = event.target instanceof Element ? event.target : null;
    if (event.pointerType !== 'touch' || !target || target.closest('button, input, textarea, select, label, form, a, [role="button"], [role="dialog"], .media-carousel')) {
      // A control pointerdown can be the first event after a native picker
      // returns, so clear any gesture that never received pointerup.
      tabGestureStart.current = null;
      return;
    }
    tabGestureStart.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  }

  /** 정의: 가로 터치가 세로 스크롤보다 충분히 클 때 Feed·Upload·Ranking·Profile을 인접 순서로 이동한다. @param {PointerEvent} event 포인터 종료 이벤트 */
  function finishTabGesture(event) {
    const start = tabGestureStart.current;
    if (!start || event.pointerType !== 'touch' || event.pointerId !== start.pointerId) return;
    tabGestureStart.current = null;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 72 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return;
    const currentTabIndex = tabs.findIndex(([id]) => id === activeTab);
    const nextIndex = Math.min(Math.max(currentTabIndex + (deltaX < 0 ? 1 : -1), 0), tabs.length - 1);
    if (nextIndex !== currentTabIndex) setActiveTab(tabs[nextIndex][0]);
  }

  function cancelTabGesture(event) {
    const start = tabGestureStart.current;
    if (!start || event?.pointerId === undefined || event.pointerId === start.pointerId) tabGestureStart.current = null;
  }

  function handleMainScroll() {
    if (activeTab !== 'feed' || !window.matchMedia('(max-width: 1023px) and (orientation: portrait)').matches) return;
    const top = Math.max(0, mainRef.current?.scrollTop ?? 0);
    const delta = top - categoryScrollTop.current;
    if (top <= 8) setCategoryRailVisible(true);
    else if (Math.abs(delta) >= 4) setCategoryRailVisible(delta < 0);
    else return;
    categoryScrollTop.current = top;
  }

  if (!brandSplashComplete) return <CanvasStage screenKey="splash"><BrandSplashView locale={locale} staticPreview={splashPreview} onComplete={() => setBrandSplashComplete(true)} /></CanvasStage>;
  if (!authReady) return <CanvasStage screenKey="auth-loading"><StatePanel locale={locale} state="loading" pageName="FACt.Smack" /></CanvasStage>;
  if (termsGate) return <CanvasStage screenKey="terms-acceptance"><TermsAcceptanceGate locale={locale} status={termsGate.status} errorCode={termsGate.error?.code ?? termsGate.httpStatus} onAccept={acceptTermsAndContinue} onRetry={retryTermsStatus} onSignOut={signOut} onOpenPolicy={setPolicyOpen} />{policyOpen && <LegalPolicyDialog type={policyOpen} locale={locale} onClose={() => setPolicyOpen(null)} />}</CanvasStage>;
  if (adminRoute) {
    if (authUser && (profileLoading || (!profile && !profileNotice))) {
      return <StatePanel locale={locale} state="loading" pageName="FACt.Smack" />;
    }
    if (!canViewOperations) {
      return <main className="p-6"><a href={localeUrl(locale)}>{authUser ? '403' : '401'} · FACt.Smack</a></main>;
    }
    return <main className="h-[100dvh] overflow-y-auto bg-[#f8f6f1]">
      <Suspense fallback={<StatePanel locale={locale} state="loading" pageName="FACt.Smack" />}>
      <ActivityDashboard key={authUser.id} locale={locale} sessionKey={authUser.id}
        onBack={()=>leaveAdmin('profile')} onModerate={()=>leaveAdmin('moderation')}
        fallback={<OperationsDashboard locale={locale} sessionKey={authUser.id} onBack={()=>leaveAdmin('profile')} />} />
      </Suspense>
    </main>;
  }
  const mustEnterAuth = isGuest || (!authUser && (!sharedPostId || Boolean(supabase)));
  function focusAuthFor(intent) {
    setEntryIntent(rememberEntryIntent(`?intent=${intent}`, entryStorage()));
    window.requestAnimationFrame(() => document.getElementById('auth-sign-in-heading')?.focus());
  }
  if (mustEnterAuth) return <CanvasStage screenKey="auth-entry"><AuthEntryView locale={locale} entryIntent={entryIntent} autoOpenDemo={!policyOpen && !sharedPostId} onLocaleChange={switchLocale} onRatingIntent={type => focusAuthFor(type === 'profile' ? 'rate-profile' : type === 'work' ? 'rate-work' : 'rate')} onInvitationIntent={() => focusAuthFor('tests')} onEmailAuth={requestEmailAuth} onEmailCode={confirmEmailCode} onGoogleAuth={startGoogleAuth} onOpenPolicy={setPolicyOpen} localQaEnabled={localQaEnabled} onQaAccountSelect={switchLocalQaAccount} allowPreviewBypass={false} />{policyOpen && <LegalPolicyDialog type={policyOpen} locale={locale} onClose={() => setPolicyOpen(null)} />}</CanvasStage>;
  if (!feedHydrated) return <CanvasStage screenKey="feed-loading"><StatePanel locale={locale} state="loading" pageName={(locale === 'es' ? "Cargando feed" : locale === 'zh' ? "正在加载动态" : locale === 'en' ? 'Loading your feed' : '피드를 불러오는 중')} /></CanvasStage>;
  if (feedLoadError) return <CanvasStage screenKey="feed-error"><StatePanel locale={locale} state="error" pageName={(locale === 'es' ? "Feed" : locale === 'zh' ? "动态" : locale === 'en' ? 'Your feed' : '피드')} onAction={() => setFeedRefreshKey((value) => value + 1)} /></CanvasStage>;

  return <CanvasStage screenKey={`app:${activeTab}:${activeCategory}:${feedMode}`}><div className={`editorial-app h-full bg-background text-on-background font-body${categoryRailVisible ? '' : ' editorial-app--categories-hidden'}${activeTab === 'operations' ? ' editorial-app--operations' : ''}`}>
    <SkipLink locale={locale} />
    <PwaInstallSheet locale={locale} enabled={canOfferInstall({tab:activeTab,authenticated:Boolean(authUser),voteCount:votedIds.size,policyOpen,ready:previewState==='ready'})} />
    <header className="fixed top-0 z-50 w-full border-b border-[#e4e2dd] bg-[#fbf9f4]/95 backdrop-blur-xl">
      <div className="app-header__inner mx-auto flex h-[44px] max-w-none items-center justify-between gap-2 px-4">
        <button type="button" onClick={() => setActiveTab('feed')} className="app-header__brand flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left" aria-label={locale === 'es' ? "Abrir el feed de FACt.Smack" : locale === 'zh' ? "打开 FACt.Smack 动态" : uiText(locale, "FACt.Smack 피드로 이동")}>
          <BrandMark width="32" height="32" className="h-8 w-8 shrink-0 object-contain" alt={locale === 'es' ? "Logotipo de FACt.Smack" : locale === 'zh' ? "FACt.Smack 标志" : uiText(locale, "FACt.Smack 로고")} />
          <span className="app-header__wordmark flex min-w-0 items-center gap-1.5">
            <BrandWordmark compact />
            <span aria-label="AI" className="brand-ai-mark hidden shrink-0 md:inline-flex">AI</span>
          </span>
          <span lang="en" className="hidden whitespace-nowrap font-mono text-[8px] leading-none tracking-wide text-[#735c00] lg:inline">MORE VIEWS, MORE YOU</span>
        </button>
        <div className="app-header__actions flex shrink-0 items-center gap-1.5">
          <LocalQaAccountSwitcher locale={locale} enabled={localQaEnabled} currentUserEmail={authUser?.email} onSelect={switchLocalQaAccount} onResetRelationships={resetLocalQaRelationships} />
          <LanguageSelect locale={locale} onChange={switchLocale} className="header-language-toggle" />
          {!wideNavigation && <MyRatingNotifications canTestPush={canViewOperations} locale={locale} memberId={authUser?.id} cards={displayProfileCards} error={profileLibraryError} onRefresh={refreshMyRatings} onOpenCard={openRatingNotice} />}
          <AdminProfileMenu locale={locale} wide={false}
            onProfile={() => openTab('profile')}
            onFeedback={openFeedback}
            onAdmin={canViewOperations ? openAdmin : undefined}
            onModeration={canModerate ? () => openTab('moderation') : undefined}>
            <button type="button" className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#c5a059]/60 p-0.5" aria-label={locale === 'es' ? "Página de perfil" : locale === 'zh' ? "个人主页" : uiText(locale, "프로필")}>{profile?.avatar_path ? <img className="h-full w-full rounded-full object-cover" src={getProfileAvatarUrl(profile.avatar_path)} alt={locale === 'es' ? "Mi perfil" : locale === 'zh' ? "我的主页" : uiText(locale, "내 프로필")} /> : <span className="material-symbols-outlined text-[22px] text-[#8d8d87]" aria-hidden="true">account_circle</span>}<span aria-hidden="true" className="absolute -bottom-1 -right-1 rounded-full bg-white px-1 text-xs text-[#735c00]">⌄</span></button>
          </AdminProfileMenu>
        </div>
      </div>
    </header>

    <main ref={mainRef} data-app-scroll-root id="main-content" tabIndex="-1" onScroll={handleMainScroll} onPointerDownCapture={startTabGesture} onPointerUp={finishTabGesture} onPointerCancel={cancelTabGesture} onPointerLeave={cancelTabGesture} onLostPointerCapture={cancelTabGesture} className={`editorial-main mx-auto flex h-full w-full max-w-none flex-col px-4 pb-11 pt-[52px] sm:px-5 ${activeTab === 'feed' ? 'editorial-main--feed' : 'editorial-main--scroll'}`}>
      {activeTab === 'feed' && sharedPostUnavailable && <div className="flex shrink-0 items-center justify-between gap-2 rounded-lg border border-[#e4e2dd] bg-[#fbf9f4] px-3 py-2 text-xs text-[#1b1c19]">
        <p role="status">{(locale === 'es' ? "No se puede ver esta foto compartida." : locale === 'zh' ? "此共享照片无法查看。" : locale === 'en' ? 'This shared photo is unavailable.' : '공유된 사진을 볼 수 없어요.')}</p>
        <button type="button" className="min-h-8 font-semibold underline" onClick={() => setSharedPostUnavailable(false)}>{(locale === 'es' ? "Continuar explorando el feed" : locale === 'zh' ? "继续浏览动态" : locale === 'en' ? 'Continue to feed' : '피드 계속 보기')}</button>
      </div>}
      {previewState !== 'ready' ? <StatePanel locale={locale} state={previewState} pageName={tabs.find(([id]) => id === activeTab)?.[2]?.[locale] ?? 'FACt.Smack'} onAction={() => { if (previewState === 'permission') setIsGuest(true); else if (previewState === 'review') setActiveTab('profile'); setPreviewState('ready'); }} /> : <>
        {activeTab === 'feed' && <FeedView onThankComment={thankComment} commentState={commentState} onCommentStateChange={setCommentState} feedMode={feedMode} onFeedModeChange={(mode) => {setFeedMode(mode);setFeaturedPostId(null);setCurrentIndex(0);}} onVisiblePostIdsChange={setVisibleFeedPostIds} locale={locale} categories={displayCategories} cards={visibleCards} activeCategory={activeCategory} featuredPostId={featuredPostId} landingPostId={landingPostId} activePin={activePin} onPinChanged={canViewOperations ? refreshPinnedFeed : undefined} hasMore={hasMoreFeed} onLoadMore={loadMoreFeed} votedIds={votedIds} boostCandidateIds={boostCandidateIds} boostedPostIds={boostedPostIds} liveReactions={liveReactions} savedPostIds={savedPostIds} followingIds={followingIds} currentUserId={authUser?.id} positionReady={feedHydrated} ratingEligible={Boolean(authUser && feedHydrated && isRatingMember(profile))} showParticipationPrompt={Array.isArray(displayProfileCards) && displayProfileCards.length === 0 && !hasUploadDraft && !publishedConfirmation} draftReminder={hasUploadDraft} publishedConfirmation={publishedConfirmation} onDismissPublishedConfirmation={() => setPublishedConfirmation(null)} onOpenInvitations={(postId) => {setTestsAutoOpen(postId);setActiveTab('profile');}} onCategoryChange={changeCategory} onShuffle={shuffle} onVote={vote} onShare={shareCard} onToggleSave={toggleSavedPost} onToggleFollow={toggleFollowing} onBlockAuthor={blockAuthor} onReportPost={reportPost} onBoost={requestBoostForCurrentCard} onStartUpload={openUpload} onAddComment={addComment} onEditComment={editComment} onDeleteComment={deleteComment} onLoadComments={loadComments} />}
        <div className={activeTab === 'upload' ? 'contents' : 'hidden'}>
          <UploadView isActive={activeTab === 'upload'} categories={displayCategories} locale={locale} publicHandle={profile?.handle ?? ''} isFirstUpload={Array.isArray(displayProfileCards) && displayProfileCards.length === 0} starter={uploadStarter} onDraftStateChange={setHasUploadDraft} onSubmit={addCard} onMessage={setToast} onOpenProfile={() => setActiveTab('profile')} onOpenInvitations={() => {setTestsAutoOpen(true);setActiveTab('profile');}} />
        </div>
        {activeTab === 'ranking' && <RankingView locale={locale} cards={displayCards.filter(card=>!card.comparisonMode)} categories={displayCategories} onOpen={openRankingCard} onRateWaiting={() => { setActiveCategory('ALL'); selectFeedView('waiting'); }} />}
        {activeTab === 'profile' && <ProfileView initialTestsOpen={Boolean(testsAutoOpen)} initialTestsPostId={typeof testsAutoOpen === 'string' ? testsAutoOpen : null} onTestsOpened={()=>setTestsAutoOpen(false)} locale={locale} cards={displayCards} profileCards={displayProfileCards} scrapCards={displayScrapCards} categories={displayCategories} savedPostIds={savedPostIds} profile={profile} profileLoading={profileLoading} profileNotice={profileNotice} resumeUploadAfterHandle={resumeUploadAfterHandle} isAuthenticated={Boolean(authUser)} canModerate={canModerate} canViewOperations={canViewOperations} blockedMembers={blockedMembers} onCheckHandle={checkHandle} onLoadHandleSuggestions={loadHandleSuggestions} onSaveHandle={saveHandle} onSavePresentation={saveProfilePresentation} onDelete={deleteCard} onRemoveScrap={toggleSavedPost} onOpenScrap={openScrapCard} onUpload={openUpload} onOpenModeration={() => setActiveTab('moderation')} onOpenPolicy={setPolicyOpen} onUnblock={unblockAuthor} onSignOut={signOut} />}
        {activeTab === 'moderation' && canModerate && <ModerationView locale={locale} sessionKey={authUser?.id ?? ''} onBack={() => setActiveTab('profile')} />}
      </>}
    </main>

    <DesktopRecommendationAside locale={locale} cards={displayCards} profile={profile} onProfile={() => setActiveTab('profile')} followingIds={followingIds} currentUserId={authUser?.id} onToggleFollow={toggleFollowing} onOpenPolicy={setPolicyOpen} />

    {policyOpen && <LegalPolicyDialog type={policyOpen} locale={locale} onClose={() => setPolicyOpen(null)} />}

    {toast && <div role="status" className="app-toast fixed left-1/2 z-[100] w-full max-w-xs -translate-x-1/2 px-4"><div className="flex items-start gap-2 rounded-lg border border-[#e4e2dd] bg-white/95 px-3.5 py-2.5 text-xs leading-relaxed text-[#1b1c19] shadow-lg backdrop-blur"><span className="material-symbols-outlined mt-px shrink-0 text-base text-cyan-glow">check_circle</span><span className="min-w-0">{toast}</span></div></div>}

    <nav className="fixed bottom-0 z-50 w-full border-t border-[#e4e2dd] bg-[#fbf9f4]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.03)] backdrop-blur-xl" aria-label={(locale === 'es' ? "Navegación principal" : locale === 'zh' ? "主导航" : locale === 'en' ? 'Primary navigation' : '주요 메뉴')}>
      <button type="button" onClick={() => setActiveTab('feed')} className="desktop-nav-brand" aria-label={locale === 'es' ? "Abrir el feed de FACt.Smack" : locale === 'zh' ? "打开 FACt.Smack 动态" : uiText(locale, "FACt.Smack 피드로 이동")}><BrandMark width="28" height="28" className="h-7 w-7 object-contain" alt="" /><BrandWordmark /></button>
      {wideNavigation && <MyRatingNotifications canTestPush={canViewOperations} locale={locale} memberId={authUser?.id} cards={displayProfileCards} error={profileLibraryError} onRefresh={refreshMyRatings} onOpenCard={openRatingNotice} showLabel />}
      <LanguageSelect locale={locale} onChange={switchLocale} className="desktop-nav-language" />
      <div className="desktop-nav-items mx-auto flex h-[44px] max-w-none items-center justify-around px-2">
        {tabs.map(([id, icon, labels, color]) => {
          const profileMenu = id === 'profile' && wideNavigation;
          const button = <button key={id} type="button"
            onClick={profileMenu ? undefined : () => openTab(id)}
            onPointerUp={event => {
              if (!profileMenu && event.pointerType === 'touch') {
                event.preventDefault();
                openTab(id);
              }
            }}
            aria-label={labels[locale]} aria-current={activeTab === id ? 'page' : undefined}
            style={activeTab === id ? { color } : undefined}
            className={`relative flex h-[38px] w-16 flex-col items-center justify-center transition-all ${activeTab === id ? 'scale-[1.03]' : 'text-slate-400 hover:text-[#1b1c19]'}`}>
            <span className="material-symbols-outlined text-[20px]">{icon}</span>
            {id === 'upload' && hasUploadDraft && <span className="absolute right-4 top-1 h-2 w-2 rounded-full bg-[#E65B7A] ring-2 ring-white" aria-hidden="true" />}
            <span className="mobile-nav-label">{labels[locale]}{profileMenu && <span aria-hidden="true"> ⌄</span>}</span>
          </button>;
          if (profileMenu) {
            return <AdminProfileMenu key={id} locale={locale} wide
              onProfile={() => openTab('profile')}
              onFeedback={openFeedback}
              onAdmin={canViewOperations ? openAdmin : undefined}
              onModeration={canModerate ? () => openTab('moderation') : undefined}>
              {button}
            </AdminProfileMenu>;
          }
          return id === 'feed' ? <div key={id} className="feed-nav-entry">
            {button}<FeedViewMenu locale={locale} mode={feedMode} wide={wideNavigation} onSelect={selectFeedView} />
          </div> : button;
        })}
      </div>
      <div className="desktop-policy-links" aria-label={(locale === 'es' ? "Información de políticas" : locale === 'zh' ? "政策信息" : locale === 'ko' ? '정책 안내' : 'Policy information')}>
        <button type="button" onClick={() => setPolicyOpen('safety')}>{(locale === 'es' ? "Seguridad" : locale === 'zh' ? "安全" : locale === 'ko' ? '안전·신고' : 'Safety')}</button>
        <button type="button" onClick={() => setPolicyOpen('privacy')}>{(locale === 'es' ? "Política de privacidad" : locale === 'zh' ? "隐私政策" : locale === 'ko' ? '개인정보' : 'Privacy')}</button>
        <button type="button" onClick={() => setPolicyOpen('terms')}>{(locale === 'es' ? "Términos de uso" : locale === 'zh' ? "使用条款" : locale === 'ko' ? '약관' : 'Terms')}</button>
      </div>
    </nav>
  </div></CanvasStage>;
}

/** 정의: 이전 심볼에 의존하지 않고 공식 서비스명 FACt.Smack을 일관되게 표기하는 접근 가능한 워드마크다. */
function BrandWordmark({ compact = false }) {
  return <span lang="en" aria-label="FACt.Smack" className={`shrink-0 whitespace-nowrap font-latin font-extrabold leading-none tracking-tight text-[#1b1c19] ${compact ? 'text-[15px] sm:text-[17px] md:text-xl' : 'text-[15px]'}`}><span className="brand-wordmark__facs">FAC</span>t.<span className="brand-wordmark__facs">S</span>mack</span>;
}

/** 정의: 넓은 PC 화면에서 본인 프로필과 중복 없는 계정 추천을 표시한다. */
function DesktopRecommendationAside({ locale, cards, profile, onProfile, followingIds, currentUserId, onToggleFollow, onOpenPolicy }) {
  const suggestions = selectUniqueAccountRecommendations(cards, currentUserId);
  const profileHandle = getPublicHandle(profile);
  const profileAvatarUrl = getProfileAvatarUrl(profile?.avatar_path);
  return <aside className="desktop-recommendations" aria-label={(locale === 'es' ? "Usuarios recomendados" : locale === 'zh' ? "推荐用户" : locale === 'en' ? 'Suggested accounts' : '추천 계정')}>
    <button type="button" onClick={onProfile} className="mb-7 flex w-full items-center gap-3 text-left">
      {profileAvatarUrl ? <img className="h-11 w-11 rounded-full border border-[#c5a059]/60 object-cover p-0.5" src={profileAvatarUrl} alt="" /> : <span className="material-symbols-outlined flex h-11 w-11 items-center justify-center rounded-full border border-[#c5a059]/60 text-[32px] text-[#8d8d87]" aria-hidden="true">account_circle</span>}
      <span className="min-w-0 flex-1"><strong className="block truncate text-[13px] text-[#1b1c19]">{profileHandle ? `@${profileHandle}` : ((locale === 'es' ? "Configurar nombre de usuario público" : locale === 'zh' ? "设置公开用户名" : locale === 'en' ? 'Set your public ID' : '공개 아이디 설정 필요'))}</strong><span className="block truncate text-[12px] text-[#74777d]">{profile?.bio || ((locale === 'es' ? "Mi perfil" : locale === 'zh' ? "我的主页" : locale === 'en' ? 'My profile' : '내 프로필'))}</span></span>
      <span className="font-mono text-[11px] font-bold text-[#5865F2]">{(locale === 'es' ? "Ver" : locale === 'zh' ? "查看" : locale === 'en' ? 'View' : '보기')}</span>
    </button>
    <div className="mb-3"><h2 className="text-[13px] font-bold text-[#44474c]">{(locale === 'es' ? "Usuarios recomendados" : locale === 'zh' ? "推荐用户" : locale === 'en' ? 'Suggested accounts' : '추천 계정')}</h2></div>
    <div className="space-y-3">{suggestions.map((item) => { const target = getFollowTargetKey(item.authorId, item.author); const following = followingIds?.has(target); return <div key={target} className="flex items-center gap-2.5">{item.authorAvatarUrl ? <img className="h-8 w-8 rounded-full object-cover" src={item.authorAvatarUrl} alt="" /> : <span className="material-symbols-outlined flex h-8 w-8 items-center justify-center rounded-full bg-[#f0eee9] text-[23px] text-[#8d8d87]" aria-hidden="true">account_circle</span>}<div className="min-w-0 flex-1"><strong className="block truncate text-[12px] text-[#1b1c19]">@{item.author}</strong>{item.authorBio && <span className="block truncate text-[10px] text-[#74777d]">{item.authorBio}</span>}</div><button type="button" onClick={() => onToggleFollow(target)} className="text-[11px] font-bold text-[#5865F2]">{following ? ((locale === 'es' ? "Siguiendo" : locale === 'zh' ? "已关注" : locale === 'en' ? 'Following' : '팔로잉')) : ((locale === 'es' ? "Seguir" : locale === 'zh' ? "关注" : locale === 'en' ? 'Follow' : '팔로우'))}</button></div>; })}</div>
    <p className="mt-8 flex flex-wrap gap-x-2 text-[10px] leading-relaxed text-[#9a9a95]"><span>{locale === 'es' ? "Acerca de nosotros" : locale === 'zh' ? "关于我们" : uiText(locale, "소개")}</span><span>·</span><button type="button" onClick={() => onOpenPolicy?.('safety')} className="underline underline-offset-2">{locale === 'es' ? "Seguridad y denuncias" : locale === 'zh' ? "安全与举报" : uiText(locale, "안전·신고")}</button><span>·</span><button type="button" onClick={() => onOpenPolicy?.('privacy')} className="underline underline-offset-2">{locale === 'es' ? "Política de privacidad" : locale === 'zh' ? "隐私政策" : uiText(locale, "개인정보처리방침")}</button><span>·</span><button type="button" onClick={() => onOpenPolicy?.('terms')} className="underline underline-offset-2">{locale === 'es' ? "Términos de uso" : locale === 'zh' ? "使用条款" : uiText(locale, "약관")}</button></p>
    <p className="mt-3 font-mono text-[10px] text-[#9a9a95]">© 2026 FACt.Smack</p>
  </aside>;
}

/** 정의: 영어권 미리보기와 실제 로케일 전환에서 카테고리의 표시명을 원본 데이터와 분리한다. */
function localizeCategories(source, locale) {
  if (locale === 'ko') return source;
  const labels = locale === 'es' ? { PerceivedAge: '¿Qué edad aparento?', Outfit: 'Atuendo del día', Date: 'Cita', Fitness: 'Ejercicio', Work: 'Trabajo', SocialProfile: 'Perfil' } : locale === 'zh' ? { PerceivedAge: '我看起来几岁？', Outfit: '今日穿搭', Date: '约会', Fitness: '运动', Work: '通勤', SocialProfile: '头像' } : { PerceivedAge: 'How Old Do I Look?', Outfit: "Today's Look", Date: 'Date', Fitness: 'Fitness', Work: 'Work', SocialProfile: 'Profile' };
  return Object.fromEntries(Object.entries(source).map(([id, category]) => [id, { ...category, label: labels[id] ?? category.label, feedLabel: ['zh', 'es'].includes(locale) ? labels[id] ?? category.feedLabel : id === 'PerceivedAge' ? 'AGE CHECK' : category.feedLabel }]));
}

/** 정의: 영어권 사용자는 원본 피드 데이터는 바꾸지 않고, 한국어 샘플 문구의 영어 표시 사본만 본다. */
function localizeCard(card, locale) {
  const question = localizeExampleQuestion(card.question, locale, card.author);
  if (locale !== 'en') return question === card.question ? card : { ...card, question };
  return { ...card, question: translateKorean(question), subtext: translateKorean(card.subtext), timestamp: translateKorean(card.timestamp), comments: (card.comments ?? []).map((comment) => ({ ...comment, body: translateKorean(comment.body), createdAt: translateKorean(comment.createdAt), replies: (comment.replies ?? []).map((reply) => ({ ...reply, body: translateKorean(reply.body), createdAt: translateKorean(reply.createdAt) })) })) };
}

const EN_COPY = {
  '이 사진에서 제 분위기가 잘 드러나나요?': 'Does this photo show my personality well?',
  '오늘 이 스타일,\n괜찮아 보여요?': 'Does this look\nwork for today?',
  '오늘의 스타일을 평가해 주세요.': 'Rate today’s look.',
  '사람들은 저를\n몇 살로 볼까요?': 'How old do I look\nto people?',
  '사진을 보고 예상 나이를 평가해 주세요.': 'Rate the age you would expect from this photo.',
  '자전거 라이딩 후의 저는\n몇 살로 보여요?': 'How old do I look\nafter this bike ride?',
  '활동적인 분위기를 평가해 주세요.': 'Rate this active mood.',
  '일하다 잠깐 찍은 이 사진,\n몇 살로 보여요?': 'How old do I look\nin this workday photo?',
  '일하는 모습의 분위기를 평가해 주세요.': 'Rate this workday mood.',
  '첫 만남이라면\n호감이 가나요?': 'Would you rate this\nfavorably for a first date?',
  '첫 만남에서 느껴지는 인상이에요.': 'Rate this date setting.',
  '건강하고 매력적인 인상을\n주나요?': 'Does this look feel\nhealthy and confident?',
  '건강하고 자신감 있는 모습으로 보이나요?': 'Does this look healthy and confident?',
  '직장에서 좋은 평가를\n받을 것 같나요?': 'Would this be rated well\nat work?',
  '직장에서의 모습을 평가해 주세요.': 'Rate this workday look.',
  '이 사진, SNS 프로필로\n매력적으로 보이나요?': 'Does this work as an\nappealing profile photo?',
  '프로필 사진을 평가해 주세요.': 'Rate this profile photo.',
  '서울 거리의 자연광과 룩이 잘 어울려요.': 'The Seoul street light works beautifully with this look.',
  '수영장에서도 생기 있어 보여요.': 'You look lively even by the pool.',
  '건강하고 밝은 에너지가 느껴져요.': 'It gives off healthy, bright energy.',
  '차분하고 자신감 있는 분위기예요.': 'It feels calm and confident.',
  '밝고 다정한 인상이 느껴져요.': 'It feels bright and warm.',
  '활동적인 에너지가 잘 보여요.': 'Your active energy comes through well.',
  '차분하고 믿음직한 분위기입니다.': 'It feels calm and trustworthy.',
  '의견 감사합니다!': 'Thanks for your thoughts!',
  '8분 전': '8 min ago', '9분 전': '9 min ago', '12분 전': '12 min ago', '14분 전': '14 min ago', '18분 전': '18 min ago', '20분 전': '20 min ago', '45분 전': '45 min ago', '1시간 전': '1 hr ago', '6분 전': '6 min ago',
};

function translateKorean(value) {
  if (EN_COPY[value] !== undefined) return EN_COPY[value];
  const minutes = typeof value === 'string' && value.match(/^(\d+)분 전$/);
  if (minutes) return `${minutes[1]} min ago`;
  return value;
}

/** 정의: 컴포넌트에 분산된 고정 메뉴·버튼 카피를 영어권 화면에서 일관되게 치환하고, 이후 렌더도 감시한다. */
function useEnglishUi(locale) {
  useEffect(() => {
    document.documentElement.lang = localeTag(locale);
    if (locale !== 'en') return undefined;
    const replacements = {
      '셔플': 'Shuffle', '몇 살로 보여?': 'How Old Do I Look?', '오늘의 룩': "Today's Look", '데이트': 'Date', '운동': 'Fitness', '출근': 'Work', 'SNS 프로필': 'Profile',
      '더 보기': 'More', '다음 사진': 'Next photo', '이전 사진': 'Previous photo', '이전 카드': 'Previous post', '다음 카드': 'Next post', '사진 탐색': 'Photo navigation', '등록된 사진': 'Photos', '유효 평가': 'Valid ratings', '명': '', '평균 예상': 'Average perceived', '평균 예상 나이': 'Average perceived age', '평균 호감도': 'Average approval', '호감도': 'Approval', '호감': 'YES', '비호감': 'NO', '세': ' years', '주관적 평가': 'Subjective evaluation', '참여자의 주관적': 'Participants’ subjective', '평가예요': 'evaluation', '몇 살로 보이나요?': 'How old do I look?', '선택': 'Select',
      '초기 경향': 'Early signal', '현재 결과': 'Current result', '확장 표본': 'Expanded sample', '표본 수집 중': 'Collecting ratings', '100명까지 Boost · ₩1,000': 'Boost to 100 · $1', '나도 평가받기': 'Get feedback too', '아직 평가에 참여한 사람이 없어요. 평가가 시작되면 결과를 알려드릴게요.': 'No one has rated this yet. We’ll show the result when ratings begin.',
      '회원님을 위한 추천': 'Suggested for you', '모두 보기': 'See all', '팔로우': 'Follow', '전환': 'Switch', '나의 Look Book': 'My Look Book', '소개 · 도움말 · 안전 · 개인정보처리방침 · 약관 · 위치 · 언어': 'About · Help · Safety · Privacy · Terms · Location · Language',
      '오늘의 룩과 일상의 순간을 기록하고 있어요.': 'Documenting today’s looks and everyday moments.', '내 업로드': 'My uploads', '받은 투표': 'Ratings received', '내가 업로드한 사진 분석': 'My uploaded photo insights', '새로 업로드': 'New upload', '삭제': 'Delete',
      '가장 많은 공감을 받은 오늘의 룩을 살펴보세요.': 'Explore today’s most appreciated looks.', '전체 TOP': 'Top picks', '이전 10위': 'Previous 10', '다음 10위': 'Next 10', '랭킹 페이지': 'Ranking pages',
      '댓글 더 보기': 'More comments', '댓글 달기...': 'Add a comment…', '댓글': 'Comments', '게시': 'Post', '첫 번째 의견을 남겨 보세요.': 'Leave the first thought.', '첫 번째 댓글을 남겨 보세요.': 'Leave the first comment.', '댓글 10개 더 보기': 'View 10 more comments', '공유하기': 'Share', '이 피드 공유하기': 'Share this post',
      '새로운 룩 공유하기': 'Share a new look', '사진 최대 5개와 10초 이하 동영상 1개를 함께 선택할 수 있습니다.': 'Choose up to 5 photos and one video under 10 seconds.', '사진 또는 짧은 동영상 선택': 'Choose photos or a short video', '이미지 5개 + 동영상 1개 · 동영상 최대 10초 · 파일당 15MB': 'Up to 5 photos + 1 video · 10 seconds max · 15 MB per file', '로컬 디바이스에서 파일 찾기': 'Browse files', '파일을 이 영역에 끌어다 놓아도 바로 추가할 수 있어요': 'Or drag files here to add them.', '이미지': 'Photos', '동영상': 'Video', '클릭 또는 드롭하여 추가': 'Click or drop to add', '최대 선택 완료': 'Maximum selected', '1. 카테고리 선택': '1. Choose a category', '2. 어떤 점을 평가받고 싶나요?': '2. What would you like feedback on?', '사진을 올리면 상황에 맞게 다듬어지는 추천 질문': 'Suggested questions tailored to your photo', '선택한 사진·영상에 맞춰 제안하는 질문': 'Suggested questions for your selected media', '예: 오늘 이 룩, 저와 잘 어울리나요?': 'Example: Does this look suit me today?', '지우고 다시 작성': 'Clear and rewrite', '3. 평가 나이 범위': '3. Rating age range', '평가자는 이 범위 안에서 슬라이더와 ± 버튼으로 예상 나이를 선택합니다.': 'Raters choose an age within this range using the slider or ± buttons.', '최소 나이': 'Minimum age', '최대 나이': 'Maximum age', '4. 실제 나이 비교 (선택)': '4. Compare actual age (optional)', '결과에서만 실제 나이와 비교하기': 'Compare with my actual age in results only', '실제 나이는 평가자·프로필·피드에 공개되지 않으며, 본인 결과 비교에만 사용됩니다.': 'Your actual age stays private and is used only for your own result comparison.', '실제 나이 (18~99)': 'Actual age (18–99)', '닉네임 / 핸들': 'Username / handle', '피드에 업로드하기': 'Share to feed', '사진을 추가해 주세요.': 'Add a photo to continue.',
      '현재는 브라우저 목업입니다. 실서비스에서는 권리 동의·검토·안전한 미디어 저장 절차가 적용됩니다.': 'This is a browser mockup. The live service will require rights consent, review, and secure media storage.',
      '이미지 또는 동영상 파일만 선택할 수 있습니다.': 'Choose an image or video file.', '각 파일은 15MB 이하만 선택할 수 있습니다.': 'Each file must be 15 MB or smaller.', '동영상은 1개만 선택할 수 있습니다.': 'Choose no more than one video.', '동영상은 10초 이하만 업로드할 수 있습니다.': 'Videos must be 10 seconds or shorter.', '카메라 촬영은 모바일 환경에서 사용할 수 있는 기능이에요.': 'Camera capture is available on mobile devices.', '닉네임은 2~30자의 한글·영문·숫자·밑줄만 사용할 수 있어요.': 'Use 2–30 letters, numbers, or underscores for the username.', '질문은 4자 이상으로 작성하거나 추천 질문을 선택해 주세요.': 'Write at least 4 characters or choose a suggested question.', '최소·최대 나이는 18~99세 사이며 최소가 최대보다 작아야 해요.': 'The age range must be 18–99 and the minimum must be below the maximum.', '사진 또는 동영상을 선택해 주세요.': 'Choose a photo or video.',
      '룩을 준비하고 있어요.': 'Preparing your looks.', '잠시만 기다리면 새로운 콘텐츠를 보여드릴게요.': 'Fresh content will be ready in a moment.', '아직 보여드릴 룩이 없어요.': 'Nothing to show yet.', '조금 뒤 다시 확인하거나, 오늘의 첫 룩을 직접 공유해 보세요.': 'Check back soon or share today’s first look.', '새로고침': 'Refresh', '화면을 불러오지 못했어요.': 'Could not load this screen.', '연결 상태를 확인한 뒤 다시 시도해 주세요.': 'Check your connection and try again.', '다시 시도': 'Try again', '로그인 후 이용할 수 있어요.': 'Sign in to continue.', 'FACt.Smack에 가입하고 더 많은 시선으로 오늘의 룩을 확인해 보세요.': 'Join FACt.Smack and see today’s look through more perspectives.', '로그인하기': 'Sign in', '게시물을 검토하고 있어요.': 'Your post is under review.', '안전한 커뮤니티를 위해 확인이 끝나면 피드에 공개됩니다.': 'It will appear in the feed after our safety review.', '내 프로필 보기': 'View my profile', '상태 안내': 'status',
      '본문으로 바로가기': 'Skip to main content', 'FACt.Smack 피드로 이동': 'Go to the FACt.Smack feed', 'FACt.Smack 로고': 'FACt.Smack logo', '알림': 'Notifications', '프로필': 'Profile', '내 프로필': 'My profile', '주요 메뉴': 'Main navigation', '카메라로 촬영하기': 'Take a photo', '미디어 추가': 'Add media', '랭킹 카드 미리보기': 'Ranking post preview', '미리보기 닫기': 'Close preview', '대화 상자': 'Dialog', '호감도 높은 순으로 정렬': 'Sort by highest approval', '호감도 낮은 순으로 정렬': 'Sort by lowest approval', '호감도 높은 순': 'Highest approval first', '호감도 낮은 순': 'Lowest approval first', '댓글 미리보기': 'Comment preview', '게시물 댓글 상세': 'Post comments', '댓글 상세 닫기': 'Close comments', '댓글 작성': 'Write a comment', '이전 사진 미리보기': 'Previous photo preview', '다음 사진 미리보기': 'Next photo preview',
    };
    replacements['3. 어떤 점을 평가받고 싶나요?'] = '3. What would you like feedback on?';
    const translateText = (text) => {
      const leading = text.match(/^\s*/)?.[0] ?? '';
      const trailing = text.match(/\s*$/)?.[0] ?? '';
      const core = text.trim();
      let replacement = replacements[core];
      if (replacement === undefined) {
        if (/^이미지는 최대 \d+개까지 선택할 수 있습니다\.$/.test(core)) replacement = core.replace(/^이미지는 최대 (\d+)개까지 선택할 수 있습니다\.$/, 'Choose no more than $1 images.');
        else if (/^평균 예상 [\d.]+세$/.test(core)) replacement = core.replace(/^평균 예상 ([\d.]+)세$/, 'Average perceived age $1 years');
        else if (/^호감도 \d+%$/.test(core)) replacement = core.replace(/^호감도 (\d+)%$/, 'Approval $1%');
        else if (/^유효 평가 [\d,]+명$/.test(core)) replacement = core.replace(/^유효 평가 ([\d,]+)명$/, 'Valid ratings $1');
        else if (/^호감 \d+%$/.test(core)) replacement = core.replace(/^호감 (\d+)%$/, 'YES $1%');
        else if (/^비호감 \d+%$/.test(core)) replacement = core.replace(/^비호감 (\d+)%$/, 'NO $1%');
        else if (/^\d+분 전$/.test(core)) replacement = core.replace('분 전', ' min ago');
        else if (/^\d+시간 전$/.test(core)) replacement = core.replace('시간 전', ' hr ago');
      }
      return replacement === undefined ? text : `${leading}${replacement}${trailing}`;
    };
    const translateAttribute = (value) => {
      if (!value) return value;
      if (replacements[value] !== undefined) return replacements[value];
      let match = value.match(/^등록된 사진 (\d+)장$/);
      if (match) return `${match[1]} uploaded photos`;
      match = value.match(/^(\d+)번째 사진 보기$/);
      if (match) return `View photo ${match[1]}`;
      match = value.match(/^(.+)의 (\d+)번째 사진$/);
      if (match) return `${match[1]}'s photo ${match[2]}`;
      match = value.match(/^(.+)의 (.+) 사진$/);
      if (match) return `${match[1]}'s ${match[2]} photo`;
      match = value.match(/^(.+) 순서 (앞으로|뒤로)$/);
      if (match) return `Move ${match[1]} ${match[2] === '앞으로' ? 'earlier' : 'later'}`;
      match = value.match(/^(.+) 제거$/);
      if (match) return `Remove ${match[1]}`;
      match = value.match(/^(\d+)번째 선택 이미지$/);
      if (match) return `Selected image ${match[1]}`;
      match = value.match(/^(.+) 상태 안내$/);
      if (match) return `${match[1]} status`;
      return value;
    };
    const originalText = new Map();
    const translatedText = new Map();
    const originalAttributes = new Map();
    const translateNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const current = node.nodeValue;
        const replacement = translateText(current);
        if (replacement !== current) {
          if (!translatedText.has(node) || translatedText.get(node) !== current) originalText.set(node, current);
          translatedText.set(node, replacement);
          node.nodeValue = replacement;
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || node.closest('[data-no-translate]')) return;
      ['aria-label', 'title', 'placeholder', 'alt'].forEach((attribute) => {
        const value = node.getAttribute(attribute);
        const replacement = translateAttribute(value);
        if (replacement !== value) {
          let originals = originalAttributes.get(node);
          if (!originals) { originals = new Map(); originalAttributes.set(node, originals); }
          const previous = originals.get(attribute);
          originals.set(attribute, { original: previous?.translated === value ? previous.original : value, translated: replacement });
          node.setAttribute(attribute, replacement);
        }
      });
      node.childNodes.forEach(translateNode);
    };
    translateNode(document.body);
    const observer = new MutationObserver((mutations) => mutations.forEach((mutation) => {
      if (mutation.type === 'characterData' || mutation.type === 'attributes') translateNode(mutation.target);
      else mutation.addedNodes.forEach(translateNode);
    }));
    observer.observe(document.body, { childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'placeholder', 'alt'], subtree: true });
    return () => {
      observer.disconnect();
      originalText.forEach((original, node) => {
        if (node.isConnected && node.nodeValue === translatedText.get(node)) node.nodeValue = original;
      });
      originalAttributes.forEach((attributes, node) => {
        if (!node.isConnected) return;
        attributes.forEach(({ original, translated }, attribute) => {
          if (node.getAttribute(attribute) === translated) node.setAttribute(attribute, original);
        });
      });
    };
  }, [locale]);
}
