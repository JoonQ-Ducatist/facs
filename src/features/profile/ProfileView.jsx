import FeedbackConsole from '../feedback/FeedbackConsole.jsx';
import { isComparison } from '../growth/comparison.js';
import { useEffect, useRef, useState } from 'react';
import SurfaceCard from '../../components/ui/SurfaceCard.jsx';
import { canSubmitHandle, getProfileAvatarUrl, getPublicHandle, normalizeHandle, PROFILE_BIO_MAX_LENGTH, PUBLIC_HANDLE_MAX_LENGTH, validateProfileAvatar } from '../../services/profileService.js';
import { sortPostsNewestFirst } from './profileOrdering.js';

/** 정의: 개인 업로드 요약, 투표 지표, 내 게시물 관리 행동을 제공하는 프로필 화면이다. */
export default function ProfileView({ initialTestsOpen=false,initialTestsPostId=null,onTestsOpened,locale = 'ko', cards, profileCards, scrapCards, categories, savedPostIds, profile, profileLoading, profileNotice, resumeUploadAfterHandle, isAuthenticated, canModerate = false, canViewOperations = false, blockedMembers = [], onCheckHandle, onLoadHandleSuggestions, onSaveHandle, onSavePresentation, onDelete, onRemoveScrap, onOpenScrap, onUpload, onOpenModeration, onOpenOperations, onOpenPolicy, onUnblock, onSignOut }) {
  const [editingHandle, setEditingHandle] = useState(false);
  const [testsOpen, setTestsOpen] = useState(initialTestsOpen);
  const [testsPostId, setTestsPostId] = useState(initialTestsPostId);
  useEffect(() => {
    if (!initialTestsOpen) return;
    setTestsOpen(true);
    setTestsPostId(initialTestsPostId);
    onTestsOpened?.();
  }, [initialTestsOpen, initialTestsPostId, onTestsOpened]);

  function toggleTests() {
    setTestsPostId(null);
    setTestsOpen(open => !open);
  }
  // An authenticated profile must never fall back to feed fixtures. The private
  // server library is the only authority for what its owner may manage here.
  const profileLibrary = profileCards ?? (isAuthenticated ? [] : cards);
  const mine = sortPostsNewestFirst(profileLibrary.filter((card) => card.isMyUpload));
  const scraps = scrapCards ?? cards.filter((card) => savedPostIds?.has(card.id));
  const votes = mine.reduce((sum, card) => sum + (card.evaluationType === 'NUMERIC_AGE' ? card.ageVoteCount ?? 0 : (card.yesVotes ?? 0) + (card.noVotes ?? 0)), 0);
  const approvalCards=mine.filter(card=>!isComparison(card)&&card.evaluationType!=='NUMERIC_AGE');
  const yes = approvalCards.reduce((sum, card) => sum + (card.yesVotes ?? 0), 0);
  const approvalTotal=approvalCards.reduce((sum,card)=>sum+(card.yesVotes??0)+(card.noVotes??0),0);
  const approval = approvalTotal ? Math.round((yes / approvalTotal) * 100) : 0;
  const displayHandle = getPublicHandle(profile);
  const handleReady = Boolean(displayHandle);
  const continuingUpload = resumeUploadAfterHandle && !handleReady;
  const [editingPresentation, setEditingPresentation] = useState(false);
  const profileDescription = profile?.bio || ((locale === 'es' ? "Registra tu atuendo y tu día a día." : locale === 'zh' ? "记录今天的穿搭与日常。" : locale === 'en'
    ? "Documenting today's looks and everyday moments."
    : '오늘의 룩과 일상의 순간을 기록하고 있어요.'));
  const avatarUrl = getProfileAvatarUrl(profile?.avatar_path);
  function isolateProfileTouch(event) {
    if (event.pointerType === 'touch') event.stopPropagation();
  }
  function beginHandleEdit(event) {
    event?.stopPropagation();
    setEditingHandle(true);
  }
  function beginHandleEditFromTouch(event) {
    if (event.pointerType !== 'touch') return;
    event.preventDefault();
    beginHandleEdit(event);
  }
  async function saveHandle(handle) {
    const result = await onSaveHandle(handle);
    if (result.ok) setEditingHandle(false);
    return result;
  }
  return <section className="editorial-profile w-full pb-3 pt-1">
    {(canViewOperations || canModerate) && <div className="mb-3 flex flex-wrap gap-2" data-no-translate>
      {canViewOperations && <button type="button" onClick={onOpenOperations} className="ui-primary-action min-h-11 rounded-lg bg-[#735c00] px-4 text-sm font-bold text-white">{{ko:'사용자 분석',en:'Analytics',zh:'数据分析',es:'Análisis de datos'}[locale]}</button>}
      {canModerate && <button type="button" onClick={onOpenModeration} className="min-h-11 rounded-lg border border-[#a91e49] px-4 text-sm font-bold text-[#a91e49]">{{ko:'신고 검토',en:'Review reports',zh:'查看举报',es:'Ver reportes'}[locale]}</button>}
    </div>}
    {isAuthenticated && <><button data-no-translate type="button" className="mb-3 min-h-10 rounded-lg border border-[#c5a059] px-3 text-[#735c00]" onClick={toggleTests}>{(locale === 'es' ? "Valoración de foto · Enlace de invitación" : locale === 'zh' ? "照片评价 · 邀请链接" : locale==='ko'?'내 사진 평가 관리 · 초대 링크':'Photo tests · invitation links')}</button>{testsOpen&&<FeedbackConsole locale={locale} canModerate={canModerate} targetPostId={testsPostId}/>}</>}
    {profileNotice && <div role="status" className="mb-3 flex items-start gap-2 rounded-lg border border-[#c52a52]/45 bg-[#c52a52]/10 p-3 text-[11px] leading-relaxed text-slate-200"><span className="material-symbols-outlined mt-0.5 text-base text-[#e06b89]" aria-hidden="true">info</span><p>{profileNotice}</p></div>}
    {isAuthenticated && !profileLoading && (!handleReady || editingHandle) && <HandleSetup locale={locale} profileId={profile?.id} initialHandle={displayHandle ?? ''} isEditing={handleReady} continuingUpload={continuingUpload} onCheck={onCheckHandle} onLoadSuggestions={onLoadHandleSuggestions} onSave={saveHandle} onCancel={() => setEditingHandle(false)} />}
    <SurfaceCard as="article" className="profile-summary mb-4 p-4"><div className="profile-summary__head"><div className="profile-summary__avatar relative"><span className="profile-summary__avatar-fallback material-symbols-outlined" aria-hidden="true">person</span>{avatarUrl && <img src={avatarUrl} alt="" className="media-protected h-14 w-14 rounded-full border-2 border-[#c5a059] object-cover" draggable="false" onError={(event) => { event.currentTarget.hidden = true; }} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} />}<span className="absolute bottom-0 right-0 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-background bg-[#c5a059]"><span className="material-symbols-outlined text-[8px] font-bold text-white">check</span></span></div><div className="profile-summary__content"><div className="profile-summary__identity"><h1 className="min-w-0 flex-1 font-headline text-lg font-bold text-white" title={displayHandle ? `@${displayHandle}` : undefined}><span className="profile-summary__handle">{displayHandle ? `@${displayHandle}` : ((locale === 'es' ? "Configurar nombre de usuario público" : locale === 'zh' ? "设置公开用户名" : locale === 'en' ? 'Set your public ID' : '공개 아이디 설정 필요'))}</span></h1>{isAuthenticated && handleReady && !editingHandle && <button type="button" onPointerDown={isolateProfileTouch} onPointerUp={beginHandleEditFromTouch} onPointerCancel={isolateProfileTouch} onClick={beginHandleEdit} className="profile-summary__change min-h-9 shrink-0 rounded-md border border-[#c52a52]/55 px-3 text-xs font-bold text-[#c52a52] hover:bg-[#c52a52]/10">{(locale === 'es' ? "Cambiar" : locale === 'zh' ? "更改" : locale === 'en' ? 'Change' : '변경')}</button>}</div><p className="profile-summary__description text-[11px] text-slate-400">{profileDescription}</p></div></div>{isAuthenticated && <button type="button" onClick={() => setEditingPresentation((editing) => !editing)} className="mt-3 text-[10px] font-bold text-cyan-glow underline underline-offset-2">{editingPresentation ? ((locale === 'es' ? "Cerrar edición de perfil" : locale === 'zh' ? "关闭资料编辑" : locale === 'en' ? 'Close profile edit' : '프로필 편집 닫기')) : ((locale === 'es' ? "Editar presentación y foto de perfil" : locale === 'zh' ? "编辑简介和头像" : locale === 'en' ? 'Edit bio and photo' : '소개 문구·사진 수정'))}</button>}{editingPresentation && <ProfilePresentationForm locale={locale} profile={profile} onSave={async (data) => { const result = await onSavePresentation?.(data); if (result?.ok) setEditingPresentation(false); return result; }} />}<div className="mt-3 grid grid-cols-3 gap-2 border-t border-surface-container-high pt-3"><Metric value={mine.length} label={(locale === 'es' ? "Mis subidas" : locale === 'zh' ? "我的上传" : locale === 'en' ? 'My uploads' : '내 업로드')} /><Metric value={votes.toLocaleString()} label={(locale === 'es' ? "Valoraciones recibidas" : locale === 'zh' ? "收到的评价" : locale === 'en' ? 'Ratings received' : '받은 투표')} color="text-cyan-glow" /><Metric value={`${approval}%`} label={(locale === 'es' ? "Tasa promedio de valoraciones positivas" : locale === 'zh' ? "平均好评率" : locale === 'en' ? 'Average approval' : '평균 호감도')} color="text-[#735c00]" /></div></SurfaceCard>
    <div className="mb-2.5 flex items-center justify-between"><h2 data-no-translate className="font-headline text-sm font-bold text-white">{(locale === 'es' ? "Análisis de mis fotos" : locale === 'zh' ? "我的照片分析" : locale === 'en' ? 'My uploaded photo insights' : '내가 업로드한 사진 분석')}</h2>{!continuingUpload && <button data-no-translate type="button" onClick={onUpload} className="flex items-center gap-0.5 text-sm font-bold text-cyan-glow"><span className="material-symbols-outlined text-base" aria-hidden="true">add</span>{(locale === 'es' ? "Subir nueva foto" : locale === 'zh' ? "上传新照片" : locale === 'en' ? 'New upload' : '새로 업로드')}</button>}</div>
    <div className="flex flex-col gap-2.5">{mine.length ? mine.map((card) => <PostRow key={card.id} locale={locale} card={card} category={categories[card.category]} onDelete={() => onDelete(card.id)} />) : <div data-no-translate className="rounded-xl border border-surface-container-high bg-surface-container-low p-5 text-center"><p className="text-xs text-slate-400">{(locale === 'es' ? "Aún no se han publicado fotos." : locale === 'zh' ? "尚未发布照片。" : locale === 'en' ? 'No photos posted yet.' : '아직 업로드한 사진이 없어요.')}</p><p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{(locale === 'es' ? "Empieza con una foto y una pregunta. Puedes previsualizar antes de publicar." : locale === 'zh' ? "从一张照片和一个问题开始。发布前可预览。" : locale === 'en' ? 'Start with one photo and a question. Preview it before you post.' : '사진 한 장과 궁금한 점 하나로 시작해 보세요. 등록 전 미리볼 수 있어요.')}</p>{!continuingUpload && <button type="button" onClick={onUpload} className="mt-3 min-h-10 rounded-lg border border-[#c5a059]/60 bg-white px-4 py-2 text-xs font-bold text-cyan-glow">{(locale === 'es' ? "Subir la primera foto" : locale === 'zh' ? "上传第一张照片" : locale === 'en' ? 'Upload your first photo' : '첫 사진 올리기')}</button>}</div>}</div>
    <section className="mt-6" aria-labelledby="scraps-heading"><div className="mb-2.5 flex items-center justify-between"><h2 id="scraps-heading" className="font-headline text-sm font-bold text-white">{(locale === 'es' ? "Favoritos" : locale === 'zh' ? "收藏" : locale === 'en' ? 'Scraps' : '스크랩')}</h2><span className="font-mono text-[10px] text-slate-400">{(locale === 'es' ? `Solo visible para mí · ${scraps.length}` : locale === 'zh' ? `仅自己可见 · ${scraps.length}` : locale === 'en' ? `Private · ${scraps.length}` : `비공개 · ${scraps.length}`)}</span></div><div className="flex flex-col gap-2.5">{scraps.length ? scraps.map((card) => <ScrapRow key={card.id} locale={locale} card={card} category={categories[card.category]} onRemove={() => onRemoveScrap(card.id)} onOpen={onOpenScrap} />) : <p className="rounded-xl border border-surface-container-high bg-surface-container-low p-5 text-center text-xs text-slate-400">{(locale === 'es' ? "No hay favoritos aún." : locale === 'zh' ? "暂无收藏。" : locale === 'en' ? 'No saved posts yet.' : '저장한 게시물이 없습니다.')}</p>}</div></section>
    {isAuthenticated && <section className="profile-account-actions mt-7 border-t border-surface-container-high pt-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0">{blockedMembers.length ? <details><summary className="cursor-pointer list-none text-[10px] text-slate-400"><span className="material-symbols-outlined mr-1 align-[-2px] text-[12px]">person_off</span>{(locale === 'es' ? `Cuentas bloqueadas ${blockedMembers.length}` : locale === 'zh' ? `已屏蔽账号 ${blockedMembers.length}` : locale === 'en' ? `Blocked accounts ${blockedMembers.length}` : `차단한 계정 ${blockedMembers.length}`)}</summary><div className="mt-2 flex flex-col gap-1.5">{blockedMembers.map((member) => <div key={member.id} className="flex min-w-0 items-center gap-2"><span className="min-w-0 flex-1 truncate text-[10px] text-slate-300">{member.author ? `@${member.author}` : ((locale === 'es' ? "Cuentas bloqueadas" : locale === 'zh' ? "已屏蔽账号" : locale === 'en' ? 'Blocked account' : '차단한 계정'))}</span><button type="button" onClick={() => onUnblock(member.id)} className="shrink-0 text-[10px] font-bold text-cyan-glow underline underline-offset-2">{(locale === 'es' ? "Desbloquear" : locale === 'zh' ? "取消屏蔽" : locale === 'en' ? 'Unblock' : '차단 해제')}</button></div>)}</div></details> : <p className="text-[10px] text-slate-500">{(locale === 'es' ? "No hay cuentas bloqueadas aún" : locale === 'zh' ? "暂无屏蔽的账号" : locale === 'en' ? 'No blocked accounts' : '차단한 계정 없음')}</p>}</div><div className="flex shrink-0 flex-wrap justify-end gap-2"><button type="button" onClick={onSignOut} className="profile-account-actions__sign-out">{(locale === 'es' ? "Cerrar sesión" : locale === 'zh' ? "退出登录" : locale === 'en' ? 'Sign out' : '로그아웃')}</button></div></div></section>}
    {isAuthenticated && <nav className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[9px] leading-relaxed text-slate-500 lg:hidden" aria-label={(locale === 'es' ? "Información de políticas" : locale === 'zh' ? "政策信息" : locale === 'en' ? 'Policy information' : '정책 안내')}>
      <button type="button" onClick={() => onOpenPolicy?.('safety')} className="underline underline-offset-2">{(locale === 'es' ? "Seguridad y denuncias" : locale === 'zh' ? "安全与举报" : locale === 'en' ? 'Safety & reports' : '안전·신고')}</button>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={() => onOpenPolicy?.('privacy')} className="underline underline-offset-2">{(locale === 'es' ? "Declaración de privacidad" : locale === 'zh' ? "隐私声明" : locale === 'en' ? 'Privacy Notice' : '개인정보처리방침')}</button>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={() => onOpenPolicy?.('terms')} className="underline underline-offset-2">{(locale === 'es' ? "Términos de uso" : locale === 'zh' ? "使用条款" : locale === 'en' ? 'Terms' : '약관')}</button>
    </nav>}
  </section>;
}

function ProfilePresentationForm({ locale, profile, onSave }) {
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);
  function selectAvatar(event) {
    const file = event.target.files?.[0] ?? null;
    const error = validateProfileAvatar(file);
    if (error) { setAvatarFile(null); setNotice(error); return; }
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(file ? URL.createObjectURL(file) : null);
    setNotice('');
  }
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    const result = await onSave({ bio, avatarFile });
    setSaving(false);
    if (!result?.ok) setNotice(result?.message ?? ((locale === 'es' ? "No se pudo guardar el perfil." : locale === 'zh' ? "未能保存个人资料。" : locale === 'en' ? 'Your profile could not be saved.' : '프로필을 저장하지 못했어요.')));
  }
  return <form onSubmit={submit} className="mt-3 border-t border-surface-container-high pt-3"><label className="block text-[10px] font-semibold text-slate-300">{(locale === 'es' ? "Foto de perfil" : locale === 'zh' ? "头像" : locale === 'en' ? 'Profile photo' : '프로필 사진')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectAvatar} className="mt-1 block w-full text-[10px] text-slate-400 file:mr-2 file:rounded file:border-0 file:bg-surface-container-high file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-white" /></label>{avatarPreview && <img src={avatarPreview} alt="" className="mt-2 h-12 w-12 rounded-full object-cover" />}<label className="mt-3 block text-[10px] font-semibold text-slate-300">{(locale === 'es' ? "Sobre mí" : locale === 'zh' ? "关于我" : locale === 'en' ? 'About me' : '소개 문구')}<textarea value={bio} onChange={(event) => { setBio(event.target.value); setNotice(''); }} maxLength={PROFILE_BIO_MAX_LENGTH} rows={2} className="mt-1 w-full resize-none rounded-md border border-surface-container-high bg-surface-container px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-glow" placeholder={(locale === 'es' ? "Presenta brevemente tu álbum de atuendos." : locale === 'zh' ? "简单介绍一下你的穿搭相册。" : locale === 'en' ? 'Tell people a little about your lookbook.' : '나를 소개하는 짧은 문구를 적어 주세요.')} /></label><p className="mt-1 text-right text-[9px] text-slate-500">{bio.length}/{PROFILE_BIO_MAX_LENGTH}</p>{notice && <p role="alert" className="mt-1 text-[10px] text-[#e06b89]">{notice}</p>}<button type="submit" disabled={saving} className="mt-2 rounded-md border border-cyan-glow/60 px-2.5 py-1.5 text-[10px] font-bold text-cyan-glow disabled:opacity-50">{saving ? ((locale === 'es' ? "Guardando..." : locale === 'zh' ? "正在保存…" : locale === 'en' ? 'Saving...' : '저장 중...')) : ((locale === 'es' ? "Guardar perfil" : locale === 'zh' ? "保存资料" : locale === 'en' ? 'Save profile' : '프로필 저장'))}</button></form>;
}

/** Captures the one public identifier required before a member can publish. */
function HandleSetup({ locale, profileId, initialHandle = '', isEditing = false, continuingUpload = false, onCheck, onLoadSuggestions, onSave, onCancel }) {
  const inputRef = useRef(null);
  const [handle, setHandle] = useState(initialHandle);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const saveLabel = continuingUpload
    ? ((locale === 'es' ? "Guardar y continuar" : locale === 'zh' ? "保存并继续" : locale === 'en' ? 'Save and continue' : '저장하고 계속'))
    : ((locale === 'es' ? "Guardar" : locale === 'zh' ? "保存" : locale === 'en' ? 'Save' : '저장'));

  useEffect(() => {
    let active = true;
    onLoadSuggestions?.(profileId).then((result) => { if (active && result?.ok) setSuggestions(result.data.filter((item) => item.available)); });
    return () => { active = false; };
  }, [profileId, onLoadSuggestions]);

  useEffect(() => {
    if (!handle) { setAvailable(null); return undefined; }
    let active = true;
    const timer = window.setTimeout(async () => {
      setChecking(true);
      const result = await onCheck(handle);
      if (active) { setAvailable(result.ok ? result.data.available : null); setChecking(false); }
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [handle, onCheck]);

  function chooseSuggestion(value) { setHandle(normalizeHandle(value)); setNotice(''); }
  function focusHandleInput() {
    // Let the native input receive its own touch sequence. Deferring the focus
    // covers iOS browsers that drop the first focus after a profile redirect.
    window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }
  async function submit(event) {
    event.preventDefault();
    if (!canSubmitHandle({ handle, saving, checking, available })) {
      if (available === false) setNotice((locale === 'es' ? "Selecciona un nombre de usuario público disponible." : locale === 'zh' ? "请选择可用的公开用户名。" : locale === 'en' ? 'Choose an available public ID.' : '사용 가능한 공개 아이디를 선택해 주세요.'));
      return;
    }
    setSaving(true);
    try {
      const result = await onSave(handle);
      if (!result?.ok) setNotice(result?.message ?? ((locale === 'es' ? "No se pudo guardar el nombre de usuario público, inténtalo de nuevo." : locale === 'zh' ? "未能保存公开用户名，请重试。" : locale === 'en' ? 'Your public ID could not be saved. Please try again.' : '공개 아이디를 저장하지 못했어요. 다시 시도해 주세요.')));
    } catch {
      setNotice((locale === 'es' ? "No se pudo guardar el nombre de usuario público, inténtalo de nuevo." : locale === 'zh' ? "未能保存公开用户名，请重试。" : locale === 'en' ? 'Your public ID could not be saved. Please try again.' : '공개 아이디를 저장하지 못했어요. 다시 시도해 주세요.'));
    } finally {
      setSaving(false);
    }
  }
  return <SurfaceCard as="form" onSubmit={submit} className="mb-4 border-[#c52a52]/45 p-3.5"><div className="flex items-start justify-between gap-2"><div className="flex items-start gap-2"><span className="material-symbols-outlined mt-0.5 text-lg text-[#c52a52]">alternate_email</span><div><h2 className="font-headline text-sm font-bold text-white">{isEditing ? ((locale === 'es' ? "Cambiar nombre de usuario público" : locale === 'zh' ? "更改公开用户名" : locale === 'en' ? 'Change your public ID' : '공개 아이디 변경')) : ((locale === 'es' ? "Configurar nombre de usuario público" : locale === 'zh' ? "设置公开用户名" : locale === 'en' ? 'Set your public ID' : '공개 아이디를 설정해 주세요'))}</h2><p className="mt-0.5 text-[10px] leading-relaxed text-slate-400">{(locale === 'es' ? "El correo electrónico no será público. Las publicaciones mostrarán este nombre de usuario." : locale === 'zh' ? "邮箱不会公开。帖子会显示此用户名。" : locale === 'en' ? 'Your email stays private. This ID is shown on your posts.' : '이메일은 공개되지 않으며, 이 아이디가 게시물에 표시됩니다.')}</p></div></div>{isEditing && <button type="button" onClick={onCancel} className="shrink-0 text-[10px] font-semibold text-slate-400 underline underline-offset-2">{(locale === 'es' ? "Cancelar" : locale === 'zh' ? "取消" : locale === 'en' ? 'Cancel' : '취소')}</button>}</div>{suggestions.length > 0 && <div className="mt-3"><p className="mb-1.5 text-[10px] font-semibold text-slate-400">{(locale === 'es' ? "Elige un nombre de usuario recomendado" : locale === 'zh' ? "选一个推荐用户名" : locale === 'en' ? 'Pick a starter ID' : '추천 아이디에서 골라 보세요')}</p><div className="flex flex-wrap gap-1.5">{suggestions.map((item) => <button key={item.handle} type="button" onClick={() => chooseSuggestion(item.handle)} className={`rounded-full border px-2 py-1 font-mono text-[10px] transition-colors ${handle === item.handle ? 'border-[#c52a52] bg-[#c52a52]/15 text-[#f487a3]' : 'border-surface-container-high text-slate-300 hover:border-[#c52a52]/70'}`}>@{item.handle}</button>)}</div></div>}<div className={`mt-3 flex gap-2 ${continuingUpload ? 'flex-col' : ''}`}><label className={`flex min-w-0 flex-1 items-center rounded-md border bg-surface-container px-2.5 ${available === true ? 'border-[#4ca878]' : available === false ? 'border-[#e06b89]' : 'border-surface-container-high'}`}><span className="text-sm text-slate-500">@</span><input ref={inputRef} autoFocus={isEditing} required value={handle} onPointerDown={focusHandleInput} onClick={focusHandleInput} onChange={(event) => { setHandle(normalizeHandle(event.target.value)); setAvailable(null); setNotice(''); }} maxLength={PUBLIC_HANDLE_MAX_LENGTH} placeholder="my_look" className="profile-handle-input min-w-0 flex-1 bg-transparent py-2 text-xs text-white outline-none placeholder:text-slate-500" aria-describedby={notice ? 'handle-notice' : undefined} /></label>
      <button type="submit" disabled={!canSubmitHandle({ handle, saving, checking, available })} className={`shrink-0 rounded-md bg-[#c52a52] px-3 text-xs font-bold text-white disabled:opacity-55 ${continuingUpload ? 'min-h-10' : ''}`}>
        {saving ? ((locale === 'es' ? "Guardando..." : locale === 'zh' ? "正在保存…" : locale === 'en' ? 'Saving...' : '저장 중...')) : saveLabel}
      </button>
    </div><p className={`mt-1.5 text-[9px] ${available === true ? 'text-[#69c593]' : available === false ? 'text-[#e06b89]' : 'text-slate-500'}`}>{checking ? ((locale === 'es' ? "Comprobando disponibilidad..." : locale === 'zh' ? "正在检查可用性…" : locale === 'en' ? 'Checking availability...' : '사용 가능 여부 확인 중...')) : available === true ? ((locale === 'es' ? "Este nombre de usuario está disponible." : locale === 'zh' ? "此用户名可使用。" : locale === 'en' ? 'This ID is available.' : '사용 가능한 아이디예요.')) : available === false ? ((locale === 'es' ? "Este nombre de usuario no está disponible o el formato no es válido." : locale === 'zh' ? "此用户名不可用或格式无效。" : locale === 'en' ? 'This ID is unavailable or invalid.' : '이미 사용 중이거나 사용할 수 없는 아이디예요.')) : ((locale === 'es' ? "Introduce entre 3 y 12 letras minúsculas en inglés, números o guiones bajos." : locale === 'zh' ? "请输入 3–12 位小写英文字母、数字或下划线。" : locale === 'en' ? '3–12 lower-case letters, numbers, or underscores.' : '영문 소문자·숫자·밑줄 3~12자'))}</p>{notice && <p id="handle-notice" role="alert" className="mt-1.5 text-[10px] text-[#e06b89]">{notice}</p>}</SurfaceCard>;
}

/** 정의: 프로필 요약에 표시되는 하나의 수치와 레이블 단위다. */
function Metric({ value, label, color = 'text-white' }) { return <div className="profile-summary__metric rounded-md bg-[#f5f3ee] text-center"><strong className={`profile-summary__metric-value font-headline font-bold ${color}`}>{value}</strong><span className="profile-summary__metric-label font-mono uppercase text-slate-400">{label}</span></div>; }
/** 정의: 내 게시물의 카테고리별 평가 요약과 삭제 행동을 보여 주며 실제 나이는 어떤 목록에도 노출하지 않는다. */
function PostRow({ locale, card, category, onDelete }) {
  const isAge = card.evaluationType === 'NUMERIC_AGE';
  const total = isAge ? (card.ageVoteCount ?? 0) : (card.yesVotes ?? 0) + (card.noVotes ?? 0);
  const yesRate = total > 0 && !isAge ? Math.round(((card.yesVotes ?? 0) / total) * 100) : 0;
  const noRate = total > 0 && !isAge ? 100 - yesRate : 0;
  const waitingLabel = (locale === 'es' ? "Esperando la primera valoración" : locale === 'zh' ? "等待第一条评价" : locale === 'en' ? 'Waiting for the first rating' : '첫 평가를 기다리고 있어요');
  return <SurfaceCard as="article" className="flex items-center gap-3 p-2.5"><Media card={card} /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2 text-[10px]"><span style={{ color: category.color }}>{category.label}</span><span className="truncate text-slate-400">@{card.author}</span></div><strong className="mt-1 block truncate font-headline text-sm text-white">{card.question.replace('\n', ' ')}</strong>{total === 0 ? <p className="mt-1.5 text-[10px] text-slate-400">{waitingLabel}</p> : isAge ? <div className="mt-1.5 flex items-center justify-between"><span className="font-mono text-[10px]" style={{ color: category.color }}>{(locale === 'es' ? `Edad promedio estimada ${card.ageEstimate.toFixed(1)} años` : locale === 'zh' ? `平均预估年龄 ${card.ageEstimate.toFixed(1)} 岁` : locale === 'en' ? `Average perceived age ${card.ageEstimate.toFixed(1)}` : `평균 예상 ${card.ageEstimate.toFixed(1)}세`)}</span><span className="text-[9px] text-slate-500">{(locale === 'es' ? "Valoración subjetiva" : locale === 'zh' ? "主观评价" : locale === 'en' ? 'Subjective rating' : '주관적 평가')}</span></div> : <div className="mt-1.5"><div className="mb-1 flex items-center justify-between font-mono text-[9px]"><span style={{ color: category.color }}>{isComparison(card)?'A':(locale === 'es' ? "Sí" : locale === 'zh' ? "是" : locale === 'en' ? 'YES' : '호감')} {yesRate}%</span><span className="text-[#9b5c55]">{isComparison(card)?'B':(locale === 'es' ? "No" : locale === 'zh' ? "否" : locale === 'en' ? 'NO' : '비호감')} {noRate}%</span></div><div className="flex h-1 overflow-hidden rounded-full bg-slate-800"><span style={{ width: `${yesRate}%`, backgroundColor: category.color }} /><span className="bg-[#b6847c]" style={{ width: `${noRate}%` }} /></div></div>}<small className="mt-1 block text-[10px] text-slate-500">{(locale === 'es' ? `Valoraciones válidas: ${total.toLocaleString()}` : locale === 'zh' ? `有效评价 ${total.toLocaleString()} 次` : locale === 'en' ? `Valid ratings ${total.toLocaleString()}` : `유효 평가 ${total.toLocaleString()}명`)}</small></div><button type="button" onClick={onDelete} className="text-sm font-bold text-[#9b5c55]">{(locale === 'es' ? "Eliminar" : locale === 'zh' ? "删除" : locale === 'en' ? 'Delete' : '삭제')}</button></SurfaceCard>;
}
/** 정의: 계정 본인에게만 보이는 Scraps 목록 항목이며, 접근 불가 게시물은 서버 RLS·삭제 cascade로 제외된다. */
function ScrapRow({ locale, card, category, onRemove, onOpen }) {
  const open = () => onOpen?.(card);
  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    open();
  };
  return <SurfaceCard as="article" role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen ? open : undefined} onKeyDown={onOpen ? handleKeyDown : undefined} className={`flex items-center gap-3 p-2.5 ${onOpen ? 'cursor-pointer text-left' : ''}`}><Media card={card} /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2 text-[10px]"><span style={{ color: category.color }}>{category.label}</span><span className="truncate text-slate-400">@{card.author}</span></div><strong className="mt-1 block truncate font-headline text-sm text-white">{card.question.replace('\n', ' ')}</strong><small className="mt-1 block text-[10px] text-slate-500">{(locale === 'es' ? "Solo visible para mí" : locale === 'zh' ? "仅自己可见" : locale === 'en' ? 'Only visible to you' : '나만 볼 수 있는 스크랩')}</small></div><button type="button" onClick={(event) => { event.stopPropagation(); onRemove(); }} onKeyDown={(event) => event.stopPropagation()} aria-label={(locale === 'es' ? "Eliminar de favoritos" : locale === 'zh' ? "取消收藏" : locale === 'en' ? 'Remove from Scraps' : '스크랩에서 제거')} className="rounded-md border border-[#c4c6cd] px-2 py-1 text-[11px] font-bold text-[#74777d]">{(locale === 'es' ? "Quitar" : locale === 'zh' ? "移除" : locale === 'en' ? 'Remove' : '제거')}</button></SurfaceCard>;
}
/** 정의: 프로필 목록에서 사진·동영상 미디어를 공통 썸네일로 렌더링한다. */
function Media({ card }) { const protectMedia = (event) => event.preventDefault(); return card.mediaType === 'video' ? <video className="media-protected h-14 w-14 shrink-0 rounded-md object-cover" src={card.imageUrl} muted playsInline draggable="false" onContextMenu={protectMedia} onDragStart={protectMedia} /> : <img className="media-protected h-14 w-14 shrink-0 rounded-md object-cover" src={card.imageUrl} alt="" draggable="false" onContextMenu={protectMedia} onDragStart={protectMedia} />; }
