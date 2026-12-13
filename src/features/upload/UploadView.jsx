import { uiText } from '../../services/uiText.js';
import { OPTIONAL_UPLOAD_ENABLED } from '../growth/availability.js';
import { defaultQuestion } from './defaultQuestion.js';
import { validateComparison } from '../growth/comparison.js';
import { useEffect, useRef, useState } from 'react';
import PageHeading from '../../components/ui/PageHeading.jsx';
import UploadPostPreview from './UploadPostPreview.jsx';
import { ANALYTICS_EVENT, trackEvent } from '../../services/analytics.js';
import { getMyRightsConsentStatus, RIGHTS_CONSENT_DOCUMENT_VERSION } from '../../services/supabaseApi.js';
import { prepareImageForUpload } from './imagePreparation.js';

/** 정의: 게시물 하나에 허용하는 이미지·동영상·파일 크기의 클라이언트 사전 검증 한도다. */
const MAX_IMAGES = 5;
const MAX_VIDEOS = 1;
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const questionSuggestions = {
  Outfit: ['오늘 이 스타일, 괜찮아 보여요?', '새로 산 이 옷, 저와 잘 어울리나요?', '이 룩에서 제 분위기가 잘 느껴지나요?', '오늘의 룩이 전체적으로 잘 어울리나요?'],
  PerceivedAge: ['사람들이 보는 저는 몇 살쯤일까요?', '이 사진에서 저는 몇 살쯤으로 보이나요?', '이 헤어스타일을 보면 제 나이를 몇 살로 예상하나요?', '이 사진을 보면 사람들은 제 나이를 어떻게 추측할까요?'],
  Date: ['첫 만남이라면 호감이 가나요?', '데이트에서 편안하고 매력적인 인상이 들까요?', '이 스타일이 저와 잘 어울려 보이나요?', '상대가 기억할 만한 분위기로 보이나요?'],
  Fitness: ['건강하고 매력적인 인상을 주나요?', '운동하기에 편안하면서도 스타일 있어 보이나요?', '오늘의 운동 스타일, 자신감 있어 보이나요?', '활기찬 에너지가 사진에서 느껴지나요?'],
  Work: ['직장에서 좋은 평가를 받을 것 같나요?', '오늘의 출근 룩, 깔끔하고 센스 있어 보이나요?', '이 룩에서 신뢰감이 느껴지나요?', '전문적이면서도 친근한 인상인가요?'],
  SocialProfile: ['이 사진, SNS 프로필로 매력적으로 보이나요?', '이 사진에서 제 분위기가 잘 드러나나요?', '처음 보는 사람에게 좋은 인상을 줄 것 같나요?', '프로필 첫 화면에서 시선이 머무를 사진인가요?'],
};
const englishQuestionSuggestions = {
  Outfit: ['Does this look work for today?', 'Does this new outfit suit me?', 'Does this look express my vibe?', 'Does this look feel put together?'],
  PerceivedAge: ['How old do I look to people?', 'How old would you guess I am here?', 'How old do I look with this hairstyle?', 'What age would people guess from this photo?'],
  Date: ['Would this make a lovely first-date look?', 'Do I look comfortable and appealing for a date?', 'Does this style suit me?', 'Would this be a memorable look?'],
  Fitness: ['Does this look feel healthy and confident?', 'Does this workout look feel comfortable and stylish?', 'Does today’s workout look feel confident?', 'Can you feel the active energy in this photo?'],
  Work: ['Would this make a strong work look?', 'Does today’s work look feel polished?', 'Does this look feel trustworthy?', 'Does it feel professional and approachable?'],
  SocialProfile: ['Does this work as an appealing profile photo?', 'Does this photo express my vibe?', 'Would this make a good profile impression?', 'Would this photo stand out on a profile?'],
};

/** 정의: 카테고리와 선택한 미디어 유형·수에 따라 첫 추천 질문을 조정한다. @param {string} category 카테고리 ID @param {Array<object>} media 선택 미디어 */
function getQuestionSuggestions(category, media, locale) {
  if (locale === 'es') {
    const hasVideo = media.some(item => item.type === 'video');
    if (category === 'PerceivedAge') {
      const prompt = hasVideo ? '¿Qué edad aparento en este video?'
        : media.length > 1 ? '¿Qué edad aparento en estas fotos?' : '¿Qué edad aparento?';
      return [prompt, '¿Qué edad dirías que tengo a primera vista?'];
    }
    const questions = {
      Work: ['¿Es un atuendo apropiado para el trabajo?', '¿Sirve como foto de perfil profesional?'],
      Outfit: ['¿Me queda bien este atuendo?', '¿Me pondría esto para salir el fin de semana?'],
      Date: ['¿Es un buen atuendo para una primera cita?', '¿Da una buena primera impresión esta foto?'],
      Fitness: ['¿Te parece adecuado para hacer ejercicio?', '¿Combinan estas prendas deportivas?'],
      SocialProfile: ['¿Sirve como foto de perfil?', '¿Mi expresión se ve natural?'],
    };
    const prompts = questions[category] ?? questions.Outfit;
    if (hasVideo) return ['¿Me queda bien el atuendo de este video?', ...prompts];
    if (media.length > 1) return ['¿Me quedan bien los atuendos de estas fotos?', ...prompts];
    return prompts;
  }
  if (locale === 'zh') {
    const hasVideo = media.some(item => item.type === 'video');
    if (category === 'PerceivedAge') {
      const prompt = hasVideo ? '在这段短视频里，我看起来几岁？'
        : media.length > 1 ? '看过这几张照片，你觉得我几岁？' : '我看起来几岁？';
      return [prompt, '按第一印象猜猜我的年龄？'];
    }
    const questions = {
      Work: ['这套适合上班吗？', '这张照片适合做工作头像吗？'],
      Outfit: ['今天这套搭配适合我吗？', '这身适合周末出门吗？'],
      Date: ['这套适合第一次约会吗？', '这张照片给人的第一印象好吗？'],
      Fitness: ['这身适合去健身房吗？', '这套运动搭配看起来协调吗？'],
      SocialProfile: ['这张适合做头像吗？', '这张照片里的表情自然吗？'],
    };
    const prompts = questions[category] ?? questions.Outfit;
    if (hasVideo) return ['这段短视频里的穿搭适合我吗？', ...prompts];
    if (media.length > 1) return ['这几张照片里的穿搭适合我吗？', ...prompts];
    return prompts;
  }
  const source = locale === 'en' ? englishQuestionSuggestions : questionSuggestions;
  const base = source[category] ?? source.Outfit;
  if (!media.length) return base;
  if (category === 'PerceivedAge') {
    const context = media.some((item) => item.type === 'video') ? 2 : Number(media.length > 1);
    const ageQuestions = locale === 'en'
      ? ['How old do I look in this photo?', 'How old do I look across these photos?', 'How old do I look in this short video?']
      : ['이 사진에서 저는 몇 살쯤으로 보이나요?', '이 사진들을 보면 저는 몇 살쯤으로 보이나요?', '이 짧은 영상에서 저는 몇 살쯤으로 보이나요?'];
    return [ageQuestions[context], ...base.slice(1)];
  }
  if (locale === 'en') {
    const mediaHint = media.some((item) => item.type === 'video') ? 'Does my vibe in this short video' : media.length > 1 ? 'Does my vibe across these photos' : 'Does my vibe in this photo';
    const endings = { Outfit: 'feel fresh and well styled?', Date: 'feel right for a date?', Fitness: 'feel healthy and confident?', Work: 'feel professional and trustworthy?', SocialProfile: 'work for a profile?' };
    return [`${mediaHint} ${endings[category] ?? endings.Outfit}`, ...base.slice(1)];
  }
  const mediaHint = media.some((item) => item.type === 'video') ? '짧은 영상에서 보이는 제 분위기는' : media.length > 1 ? '여러 장의 사진에서 보이는 제 분위기는' : '이 사진에서 보이는 제 분위기는';
  const visualLead = {
    Outfit: `${mediaHint} 산뜻하고 잘 어울려 보이나요?`,
    Date: `${mediaHint} 첫 만남에 호감을 줄 것 같나요?`,
    Fitness: `${mediaHint} 건강하고 자신감 있어 보이나요?`,
    Work: `${mediaHint} 신뢰감 있는 모습으로 보이나요?`,
    SocialProfile: `${mediaHint} 프로필 첫 화면에 어울리나요?`,
  };
  return [visualLead[category] ?? visualLead.Outfit, ...base.slice(1)];
}

/** Keeps Upload controls out of the root tab-swipe gesture on touch devices. */
function isolateTouch(event) {
  if (event.pointerType === 'touch') event.stopPropagation();
}

/** 정의: 복수 미디어 선택·정렬·질문 입력·사전 검증을 제공하는 개발용 업로드 화면이다. 실제 저장·검토는 백엔드 단계에서 처리한다. */
export default function UploadView({ isActive = true, categories, locale = 'ko', publicHandle = '', isFirstUpload = false, starter = null, onDraftStateChange, onSubmit, onMessage, onOpenProfile, onOpenInvitations }) {
  const inputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const questionRef = useRef(null);
  const previewUrls = useRef(new Set());
  const [media, setMedia] = useState([]);
  const [category, setCategory] = useState('Outfit');
  const [visibility, setVisibility] = useState('public');
  const [comparisonMode,setComparisonMode]=useState(null);
  const [allowSharePreview,setAllowSharePreview]=useState(false);
  const [question, setQuestion] = useState('');
  const [shareActualAge, setShareActualAge] = useState(false);
  const [actualAge, setActualAge] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [rightsConsentRequired, setRightsConsentRequired] = useState(true);
  const [ageMin, setAgeMin] = useState('25');
  const [ageMax, setAgeMax] = useState('45');
  const [error, setError] = useState('');
  const [mediaAlert, setMediaAlert] = useState('');
  const [limitNotice, setLimitNotice] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isDragActive, setIsDragActive] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [draggingMediaId, setDraggingMediaId] = useState(null);
  const [dragOverMediaId, setDragOverMediaId] = useState(null);
  const mediaDragRef = useRef(null);
  const appliedStarterId = useRef(null);
  const mediaSelectedTracked = useRef(false);
  const publishAttemptTracked = useRef(false);

  const imageCount = media.filter((item) => item.type === 'image').length;
  const videoCount = media.filter((item) => item.type === 'video').length;
  const selectedTheme = categories[category];
  const activeComparisonMode = OPTIONAL_UPLOAD_ENABLED ? comparisonMode : null;
  const fallbackQuestion = defaultQuestion(locale, selectedTheme.evaluationType, activeComparisonMode);
  const suggestions = getQuestionSuggestions(category, media, locale);
  const canAddImage = imageCount < MAX_IMAGES;
  const canAddVideo = videoCount < MAX_VIDEOS;
  const canAddMedia = canAddImage || canAddVideo;
  const canOpenDropzone = !media.length && canAddMedia;
  const showDetails = !isFirstUpload || media.length > 0;
  const acceptedTypes = [canAddImage && 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif', canAddVideo && 'video/mp4,video/quicktime'].filter(Boolean).join(',');
  const limitNoticeMessage = limitNotice?.kind === 'image'
    ? ((locale === 'es' ? `Puedes seleccionar hasta ${MAX_IMAGES} fotos.` : locale === 'zh' ? `最多可选 ${MAX_IMAGES} 张照片。` : locale === 'en' ? `You can select up to ${MAX_IMAGES} photos.` : `사진은 최대 ${MAX_IMAGES}개까지만 선택할 수 있어요.`))
    : limitNotice?.kind === 'video'
      ? ((locale === 'es' ? `Puedes seleccionar hasta ${MAX_VIDEOS} videos.` : locale === 'zh' ? `最多可选 ${MAX_VIDEOS} 段视频。` : locale === 'en' ? `You can select up to ${MAX_VIDEOS} video.` : '동영상은 최대 1개까지만 선택할 수 있어요.'))
      : '';

  useEffect(() => {
    if (!limitNotice) return undefined;
    const timer = window.setTimeout(() => setLimitNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [limitNotice]);

  useEffect(() => {
    if (!isActive) { setPreviewOpen(false); return undefined; }
    let active = true;
    void getMyRightsConsentStatus().then((result) => {
      if (active && result.data) setRightsConsentRequired(result.data.required);
    });
    return () => { active = false; };
  }, [isActive]);

  useEffect(() => {
    onDraftStateChange?.(Boolean(media.length || question.trim()));
  }, [media.length, onDraftStateChange, question]);

  useEffect(() => {
    if (!isActive || !starter?.id || appliedStarterId.current === starter.id || media.length || question.trim()) return;
    if (categories[starter.category]) setCategory(starter.category);
    setQuestion(starter.question ?? '');
    appliedStarterId.current = starter.id;
  }, [categories, isActive, media.length, question, starter]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  useEffect(() => {
    if (!isActive || !window.visualViewport) return undefined;
    const input = questionRef.current;
    const scrollArea = input?.closest('.editorial-main--scroll');
    const onViewportChange = () => revealQuestionInput();
    const onQuestionBlur = () => scrollArea?.style.removeProperty('--upload-keyboard-inset');
    window.visualViewport.addEventListener('resize', onViewportChange);
    window.visualViewport.addEventListener('scroll', onViewportChange);
    input?.addEventListener('blur', onQuestionBlur);
    return () => {
      window.visualViewport.removeEventListener('resize', onViewportChange);
      window.visualViewport.removeEventListener('scroll', onViewportChange);
      input?.removeEventListener('blur', onQuestionBlur);
      scrollArea?.style.removeProperty('--upload-keyboard-inset');
    };
  }, [isActive]);

  /** 정의: 파일 형식·용량·개수·영상 길이를 확인해 미리보기 가능한 미디어 목록에 추가한다. @param {FileList|File[]} fileList 선택 또는 드롭된 파일 */
  async function addFiles(fileList) {
    const candidates = Array.from(fileList ?? []);
    if (!candidates.length) return;
    const accepted = [];
    let nextImages = imageCount;
    let nextVideos = videoCount;
    let rejectedMessage = '';
    const candidateTypes = candidates.map((file) => detectMediaType(file) ?? (file.size > 0 ? 'image' : null));
    let limitWarningKind = videoCount + candidateTypes.filter((type) => type === 'video').length > MAX_VIDEOS
      ? 'video'
      : imageCount + candidateTypes.filter((type) => type === 'image').length > MAX_IMAGES
        ? 'image'
        : '';
    for (const file of candidates) {
      // Some mobile file providers omit both MIME and an extension. The input
      // is already constrained by `accept`, so keep a non-empty file as an
      // image candidate instead of silently dropping the user's selection.
      const type = detectMediaType(file) ?? (file.size > 0 ? 'image' : null);
      if (!type) { rejectedMessage = (locale === 'es' ? "Selecciona un archivo de imagen o video." : locale === 'zh' ? "请选择图片或视频文件。" : locale === 'en' ? 'Select image or video files only.' : '이미지 또는 동영상 파일만 선택할 수 있습니다.'); continue; }
      if (file.size > MAX_FILE_SIZE) { rejectedMessage = (locale === 'es' ? "Cada archivo no debe superar los 15 MB." : locale === 'zh' ? "每个文件不得超过 15 MB。" : locale === 'en' ? 'Each file must be 15 MB or smaller.' : '각 파일은 15MB 이하만 선택할 수 있습니다.'); continue; }
      if (type === 'image' && nextImages >= MAX_IMAGES) { limitWarningKind ||= 'image'; continue; }
      if (type === 'video' && nextVideos >= MAX_VIDEOS) { limitWarningKind = 'video'; continue; }
      if (type === 'video' && !supportsVideoFile(file)) { rejectedMessage = (locale === 'es' ? "Este navegador no puede reproducir el video. Selecciona un archivo MP4 con formato H.264 o MOV de iPhone." : locale === 'zh' ? "此浏览器无法播放该视频。请选择 H.264 格式的 MP4 或 iPhone 的 MOV 文件。" : locale === 'en' ? 'This browser cannot play that video. Choose an H.264 MP4 or iPhone MOV.' : '이 동영상 형식은 현재 브라우저에서 재생할 수 없어요. H.264 MP4 또는 iPhone MOV를 선택해 주세요.'); continue; }
      const uploadFile = type === 'image' ? await prepareImageForUpload(file) : file;
      const url = URL.createObjectURL(type === 'image' ? uploadFile : file);
      previewUrls.current.add(url);
      if (!url) { rejectedMessage = `${file.name || '선택한 이미지'}를 미리보기로 읽지 못했어요. 다른 형식으로 다시 선택해 주세요.`; continue; }
      if (type === 'video') {
        const duration = await getVideoDuration(url);
        if (!Number.isFinite(duration) || duration > 10) { URL.revokeObjectURL(url); previewUrls.current.delete(url); rejectedMessage = (locale === 'es' ? "El video debe durar máximo 10 segundos." : locale === 'zh' ? "视频最长 10 秒。" : locale === 'en' ? 'Videos must be 10 seconds or shorter.' : '동영상은 10초 이하만 업로드할 수 있습니다.'); continue; }
        nextVideos += 1;
        accepted.push(makeItem(file, url, type, duration));
      } else {
        nextImages += 1;
        accepted.push(makeItem(uploadFile, url, type));
      }
    }
    if (accepted.length) {
      setMedia((items) => [...items, ...accepted]);
      if (!mediaSelectedTracked.current) {
        mediaSelectedTracked.current = true;
        trackEvent(ANALYTICS_EVENT.MEDIA_SELECTED, { locale });
      }
    }
    const limitMessage = limitWarningKind === 'video'
      ? ((locale === 'es' ? `Puedes seleccionar hasta ${MAX_VIDEOS} videos.` : locale === 'zh' ? `最多可选 ${MAX_VIDEOS} 段视频。` : locale === 'en' ? `You can select up to ${MAX_VIDEOS} video.` : '동영상은 최대 1개까지만 선택할 수 있어요.'))
      : limitWarningKind === 'image'
        ? ((locale === 'es' ? `Puedes seleccionar hasta ${MAX_IMAGES} fotos.` : locale === 'zh' ? `最多可选 ${MAX_IMAGES} 张照片。` : locale === 'en' ? `You can select up to ${MAX_IMAGES} photos.` : `사진은 최대 ${MAX_IMAGES}개까지만 선택할 수 있어요.`))
        : '';
    const nextMessage = limitMessage || rejectedMessage || (!accepted.length && candidates.length ? ((locale === 'es' ? "No se pudo leer el archivo. Prueba con JPG, PNG, GIF, HEIC, MP4 o MOV." : locale === 'zh' ? "未能读取文件。请尝试 JPG、PNG、GIF、HEIC、MP4 或 MOV。" : locale === 'en' ? 'Those files could not be read. Try JPG, PNG, GIF, HEIC, MP4, or MOV.' : '선택한 파일을 읽지 못했어요. JPG, PNG, GIF, HEIC 또는 동영상 파일을 다시 선택해 주세요.')) : '');
    setError(nextMessage);
    setMediaAlert(nextMessage);
    if (limitWarningKind) setLimitNotice({ kind: limitWarningKind, id: Date.now() });
    if (inputRef.current) inputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  }

  /** 정의: 파일 입력 이벤트를 한 곳에서 처리해 브라우저 파일 선택기 복귀 시에도 오류를 화면에 남긴다. */
  function handleFileChange(event) {
    void addFiles(event.currentTarget.files).catch(() => {
      const message = (locale === 'es' ? "No se pudo leer el archivo, selecciónalo de nuevo." : locale === 'zh' ? "未能读取文件，请重新选择。" : locale === 'en' ? 'We could not read that file. Please choose it again.' : '파일을 읽는 중 문제가 생겼어요. 다시 선택해 주세요.');
      setError(message);
      setMediaAlert(message);
    });
  }

  /** 정의: 미디어 제거 시 생성한 object URL도 해제한다. @param {string} id 미디어 ID */
  function removeMedia(id) { setMedia((items) => { const target = items.find((item) => item.id === id); if (target) { URL.revokeObjectURL(target.url); previewUrls.current.delete(target.url); } return items.filter((item) => item.id !== id); }); }
  function clearMedia() {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
    setMedia([]);
  }
  /** 정의: 선택한 미디어의 대표 노출 순서를 한 칸 이동한다. @param {number} index 현재 순서 @param {-1|1} direction 이동 방향 */
  function moveMedia(index, direction) { setMedia((items) => { const destination = index + direction; if (destination < 0 || destination >= items.length) return items; const next = [...items]; [next[index], next[destination]] = [next[destination], next[index]]; return next; }); }
  /** 정의: 드래그 완료 시 선택 미디어를 목표 썸네일 앞에 배치한다. */
  function reorderMedia(sourceId, targetId) {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setMedia((items) => {
      const sourceIndex = items.findIndex((item) => item.id === sourceId);
      const targetIndex = items.findIndex((item) => item.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return items;
      const next = [...items];
      const [moved] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }
  function mediaTargetAtPoint(event) {
    const point = event.touches?.[0] ?? event.changedTouches?.[0] ?? event;
    const element = document.elementFromPoint(point.clientX, point.clientY);
    return element?.closest?.('[data-upload-media-id]')?.dataset.uploadMediaId ?? null;
  }
  function clearMediaTouchDrag() {
    const drag = mediaDragRef.current;
    if (drag?.timer) window.clearTimeout(drag.timer);
    mediaDragRef.current = null;
    setDraggingMediaId(null);
    setDragOverMediaId(null);
  }
  /** 정의: 모바일은 180ms 길게 누른 뒤에만 드래그를 시작해 일반적인 스크롤을 보존한다. */
  function beginMediaTouchDrag(id, event) {
    const isTouch = event.type === 'touchstart' || event.pointerType === 'touch';
    if (!isTouch || mediaDragRef.current) return;
    event.stopPropagation();
    event.preventDefault();
    const target = event.currentTarget;
    const point = event.touches?.[0] ?? event;
    const drag = { id, pointerId: event.pointerId, startX: point.clientX, startY: point.clientY, target, active: false, timer: null, pointerType: 'touch' };
    try { if (event.pointerId != null) target.setPointerCapture?.(event.pointerId); } catch { /* iOS Chrome may reject capture after a native gesture starts. */ }
    drag.timer = window.setTimeout(() => {
      if (mediaDragRef.current !== drag) return;
      drag.active = true;
      setDraggingMediaId(id);
      target.setPointerCapture?.(event.pointerId);
    }, 180);
    mediaDragRef.current = drag;
  }
  function moveMediaTouchDrag(event) {
    const drag = mediaDragRef.current;
    if (!drag || (event.type.startsWith('touch') ? drag.pointerType !== 'touch' : event.pointerId !== drag.pointerId)) return;
    event.stopPropagation();
    const point = event.touches?.[0] ?? event.changedTouches?.[0] ?? event;
    const movedDistance = Math.hypot(point.clientX - drag.startX, point.clientY - drag.startY);
    if (!drag.active && movedDistance > 8) {
      clearMediaTouchDrag();
      return;
    }
    if (!drag.active) return;
    event.preventDefault();
    setDragOverMediaId(mediaTargetAtPoint(event));
  }
  function endMediaTouchDrag(event) {
    const drag = mediaDragRef.current;
    if (!drag || (event.type.startsWith('touch') ? drag.pointerType !== 'touch' : event.pointerId !== drag.pointerId)) return;
    event.stopPropagation();
    if (drag.active) {
      event.preventDefault();
      reorderMedia(drag.id, mediaTargetAtPoint(event));
    }
    clearMediaTouchDrag();
  }
  function startNativeMediaDrag(id, event) {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    setDraggingMediaId(id);
  }
  function overNativeMediaDrag(id, event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverMediaId(id);
  }
  function dropNativeMedia(id, event) {
    event.preventDefault();
    reorderMedia(event.dataTransfer.getData('text/plain') || draggingMediaId, id);
    setDraggingMediaId(null);
    setDragOverMediaId(null);
  }
  function endNativeMediaDrag() {
    setDraggingMediaId(null);
    setDragOverMediaId(null);
  }
  /** 정의: 추천 문장을 비우고 직접 작성할 수 있도록 질문 입력창에 포커스한다. */
  function clearQuestion() { setQuestion(''); setFieldErrors((errors) => ({ ...errors, question: undefined })); window.requestAnimationFrame(() => questionRef.current?.focus()); }
  /** 추천 선택은 모바일 키보드를 자동으로 열지 않아 선택한 문장이 가려지지 않게 한다. */
  function chooseQuestionSuggestion(suggestion) {
    setQuestion(suggestion);
    setFieldErrors((errors) => ({ ...errors, question: undefined }));
    const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isTouchDevice) window.requestAnimationFrame(() => questionRef.current?.focus());
  }
  /** Keeps the focused question field above a mobile software keyboard without moving the page canvas. */
  function revealQuestionInput(waitForKeyboard = false) {
    const reveal = () => {
      const input = questionRef.current;
      const scrollArea = input?.closest('.editorial-main--scroll');
      if (!input || !scrollArea || document.activeElement !== input) return;
      const viewportBottom = (window.visualViewport?.offsetTop ?? 0) + (window.visualViewport?.height ?? window.innerHeight) - 16;
      // The shell deliberately stays full-height with a keyboard open. Add
      // the covered portion to the scroll range before trying to reveal the input.
      const coveredHeight = Math.max(0, scrollArea.getBoundingClientRect().bottom - viewportBottom);
      scrollArea.style.setProperty('--upload-keyboard-inset', `${coveredHeight}px`);
      const safeTop = 58;
      const bounds = input.getBoundingClientRect();
      const delta = bounds.bottom > viewportBottom ? bounds.bottom - viewportBottom : bounds.top < safeTop ? bounds.top - safeTop : 0;
      if (Math.abs(delta) > 1) scrollArea.scrollBy({ top: delta, behavior: 'auto' });
    };
    window.requestAnimationFrame(reveal);
    if (waitForKeyboard) {
      window.setTimeout(reveal, 120);
      window.setTimeout(reveal, 280);
    }
  }
  /** 정의: 모바일은 capture 입력을 열고, PC는 촬영 기능 안내 토스트를 표시한다. */
  function openCamera() {
    const isMobile = window.matchMedia?.('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobile) { onMessage?.('카메라 촬영은 모바일 환경에서 사용할 수 있는 기능이에요.'); return; }
    cameraInputRef.current?.click();
  }
  /** 정의: 닉네임·질문·미디어 조건을 검사한 뒤 UI용 새 카드 데이터를 부모에 전달한다. @param {SubmitEvent} event 폼 제출 이벤트 */
  async function submit(event) {
    event.preventDefault();
    if (publishingRef.current) return;
    if (!publishAttemptTracked.current) {
      publishAttemptTracked.current = true;
      trackEvent(ANALYTICS_EVENT.PUBLISH_ATTEMPTED, { locale });
    }
    const nextFieldErrors = {};
    if (question.trim() && question.trim().length < 4) nextFieldErrors.question = '질문은 4자 이상으로 작성하거나 추천 질문을 선택해 주세요.';
    const isAgeEvaluation = selectedTheme.evaluationType === 'NUMERIC_AGE';
    const parsedAgeMin = Number(ageMin);
    const parsedAgeMax = Number(ageMax);
    if (isAgeEvaluation && (!Number.isInteger(parsedAgeMin) || !Number.isInteger(parsedAgeMax) || parsedAgeMin < 18 || parsedAgeMax > 99 || parsedAgeMin >= parsedAgeMax)) nextFieldErrors.ageRange = '최소·최대 나이는 18~99세 사이이며 최소가 최대보다 작아야 해요.';
    if (rightsConsentRequired && !rightsConfirmed) nextFieldErrors.rightsConsent = (locale === 'es' ? "Antes de subirlo, confirma que tienes los derechos de uso o la autorización necesaria." : locale === 'zh' ? "上传前，请确认拥有使用权或已获得授权。" : locale === 'en' ? 'Confirm you have the rights or permission before uploading.' : '업로드 전에 사진·영상 권리 보유 확인이 필요해요.');
    if(!validateComparison(activeComparisonMode,media,selectedTheme.evaluationType)){setError((locale === 'es' ? "La comparación A/B requiere dos fotos y seleccionar la categoría de dos opciones." : locale === 'zh' ? "A/B 对比需要两张照片并选择二选一类别。" : locale==='en'?'A/B comparison needs exactly two photos and a YES/NO category.':'A/B 비교는 YES/NO 카테고리와 사진 두 장이 필요해요.'));return;}
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length) return;
    if (!media.length) { setError(uiText(locale, "사진 또는 동영상을 선택해 주세요.")); inputRef.current?.click(); return; }
    const primary = media[0];
    const actualAgeProvided = shareActualAge && Number.isInteger(Number(actualAge));
    publishingRef.current = true;
    setIsPublishing(true);
    try {
      const result = await onSubmit({ comparisonMode: activeComparisonMode,allowSharePreview:OPTIONAL_UPLOAD_ENABLED&&visibility==='public'&&allowSharePreview,author: publicHandle, category, evaluationType: selectedTheme.evaluationType ?? 'BINARY', visibility, question: question.trim() || fallbackQuestion, subtext: isAgeEvaluation ? '참여자의 주관적인 평가를 모으고 있어요.' : '실시간 평가를 수집 중입니다', imageUrl: primary.url, mediaType: primary.type, media, objectPosition: 'center 20%', yesVotes: 0, noVotes: 0, ageMin: isAgeEvaluation ? parsedAgeMin : undefined, ageMax: isAgeEvaluation ? parsedAgeMax : undefined, ageEstimate: isAgeEvaluation ? 0 : undefined, ageVoteCount: isAgeEvaluation ? 0 : undefined, actualAgeProvided, rightsConsent: rightsConsentRequired ? { confirmed: true, documentVersion: RIGHTS_CONSENT_DOCUMENT_VERSION } : undefined, timestamp: '방금 전', isMyUpload: true, commentsAllowed: true, comments: [], categoryIcon: selectedTheme.icon });
      if (!result?.ok) {
        setError(result?.message ?? ((locale === 'es' ? "No se pudo subir la foto. Vuelve a intentarlo." : locale === 'zh' ? "未能上传照片，请重试。" : locale === 'en' ? 'Your photo could not be uploaded. Please try again.' : '사진을 업로드하지 못했어요. 다시 시도해 주세요.')));
        return;
      }
      if (rightsConsentRequired) setRightsConsentRequired(false);
      clearMedia();
      setQuestion('');
      setComparisonMode(null);
      setAllowSharePreview(false);
      setRightsConfirmed(false);
      setError('');
      setMediaAlert('');
      mediaSelectedTracked.current = false;
      publishAttemptTracked.current = false;
    } catch {
      setError((locale === 'es' ? "No se pudo subir la foto. Vuelve a intentarlo." : locale === 'zh' ? "未能上传照片，请重试。" : locale === 'en' ? 'Your photo could not be uploaded. Please try again.' : '사진을 업로드하지 못했어요. 다시 시도해 주세요.'));
    } finally {
      publishingRef.current = false;
      setIsPublishing(false);
    }
  }

  return <section className="editorial-upload w-full pb-3 pt-1">

    {limitNotice && <div key={limitNotice.id} role="alert" aria-live="assertive" className="upload-limit-tooltip"><span className="material-symbols-outlined" aria-hidden="true">warning</span><span>{limitNoticeMessage}</span></div>}
    <PageHeading eyebrow={locale === 'es' ? "Álbum de atuendos" : locale === 'zh' ? '穿搭相册' : 'CREATE A LOOKBOOK'} title={(locale === 'es' ? "Compartir un nuevo atuendo" : locale === 'zh' ? "分享一套新穿搭" : locale === 'en' ? 'Share a new look' : '새로운 룩 공유하기')} description={isFirstUpload ? ((locale === 'es' ? "Empieza con una foto, puedes añadir más si es necesario." : locale === 'zh' ? "从一张照片开始，也可按需添加。" : locale === 'en' ? 'Start with one photo. You can add more if you want.' : '사진 한 장이면 충분해요. 원하면 더 추가할 수 있어요.')) : ((locale === 'es' ? "Selecciona un máximo de 5 fotos y 1 video de no más de 10 segundos." : locale === 'zh' ? "最多选择 5 张照片和 1 段不超过 10 秒的视频。" : locale === 'en' ? 'Choose up to 5 photos and one video up to 10 seconds.' : '사진 최대 5개와 10초 이하 동영상 1개를 함께 선택할 수 있습니다.'))} action={<button type="button" onClick={openCamera} aria-label={(locale === 'es' ? "Tomar foto" : locale === 'zh' ? "拍照" : locale === 'en' ? 'Take a photo' : '카메라로 촬영하기')} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#c5a059]/50 bg-[#fbf9f4] text-cyan-glow"><span className="material-symbols-outlined text-lg">add_a_photo</span></button>} />
    {onOpenInvitations && <div data-no-translate className="mb-3"><button type="button" onClick={onOpenInvitations} className="min-h-11 text-left text-xs font-semibold text-[#735c00] underline underline-offset-2">
      {(locale === 'es' ? "Pide la opinión de tus amigos con un enlace de invitación · No necesitan registrarse" : locale === 'zh' ? "用邀请链接征求好友意见 · 好友无需注册" : locale === 'en' ? 'Ask friends for feedback with an invite link · no account needed for friends' : '친구에게 초대 링크로 의견 받기 · 친구는 가입 없이 평가할 수 있어요')}
    </button><p className="text-xs text-[#525650]">{(locale === 'es' ? "Solo aplicable a fotos públicas de dos opciones." : locale === 'zh' ? "仅适用于公开的二选一照片。" : locale === 'en' ? 'For public YES/NO photos only.' : '초대 링크는 전체 공개 YES/NO 사진에서만 만들 수 있어요.')}</p></div>}
    <form className="flex flex-col gap-3.5" onSubmit={submit} onPointerDown={isolateTouch} onPointerUp={isolateTouch} onPointerCancel={isolateTouch}>
      <div role={canOpenDropzone ? 'button' : undefined} tabIndex={canOpenDropzone ? 0 : undefined} onClick={() => canOpenDropzone && inputRef.current?.click()} onKeyDown={(event) => { if (canOpenDropzone && (event.key === 'Enter' || event.key === ' ')) inputRef.current?.click(); }} onDragEnter={(event) => { if (canAddMedia) { event.preventDefault(); setIsDragActive(true); } }} onDragOver={(event) => canAddMedia && event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragActive(false); }} onDrop={(event) => { event.preventDefault(); setIsDragActive(false); if (canAddMedia) addFiles(event.dataTransfer.files); }} className={`relative min-h-[190px] w-full overflow-hidden rounded-lg border border-dashed p-4 transition-colors ${isDragActive ? 'border-[#5f9f9a] bg-[#eaf5f2]' : 'border-[#c5a059]/60 bg-white'} ${canOpenDropzone ? 'cursor-pointer hover:bg-[#f5f3ee]' : 'cursor-default'}`}>
        <input id="upload-media-input" ref={inputRef} type="file" multiple accept={acceptedTypes} className="sr-only" onChange={handleFileChange} />
        <input id="upload-camera-input" ref={cameraInputRef} type="file" accept="image/*,video/*" capture="environment" className="sr-only" onChange={handleFileChange} />
        {mediaAlert && <div role="alert" aria-live="assertive" className="upload-media-alert mb-3 flex items-start gap-2 rounded-md border border-[#b45309]/45 bg-[#fff7ed] px-3 py-2 text-left text-xs leading-relaxed text-[#92400e]"><span className="material-symbols-outlined mt-px text-base" aria-hidden="true">warning</span><span>{mediaAlert}</span></div>}
        {!media.length ? <div className="flex min-h-[164px] flex-col items-center justify-center text-center"><span className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[#c5a059]/50 bg-[#f9f7f2] text-cyan-glow"><span className="material-symbols-outlined text-2xl">upload_file</span></span><p className="font-headline text-sm font-bold text-white">{locale === 'es' ? "Seleccionar fotos o videos cortos" : locale === 'zh' ? "选择照片或短视频" : uiText(locale, "사진 또는 짧은 동영상 선택")}</p><p className="mt-1 font-mono text-[11px] text-slate-400">{locale === 'es' ? "Máximo 5 fotos y 1 video · El video no debe superar los 10 segundos · Máximo 15 MB por archivo" : locale === 'zh' ? "最多 5 张照片和 1 段视频 · 视频最长 10 秒 · 每个文件不超过 15 MB" : uiText(locale, "이미지 5개 + 동영상 1개 · 동영상 최대 10초 · 파일당 15MB")}</p><label htmlFor="upload-media-input" onClick={(event) => event.stopPropagation()} className="mt-3 cursor-pointer rounded-full border border-[#c4c6cd] bg-white px-3 py-1.5 text-[12px] font-medium text-cyan-glow">{locale === 'es' ? "Seleccionar archivo del dispositivo" : locale === 'zh' ? "从设备选择文件" : uiText(locale, "로컬 디바이스에서 파일 찾기")}</label><span className="mt-2 hidden text-[11px] text-[#5f9f9a] sm:block">{locale === 'es' ? "O arrastra y suelta el archivo aquí" : locale === 'zh' ? "也可将文件拖放到这里" : uiText(locale, "파일을 이 영역에 끌어다 놓아도 바로 추가할 수 있어요")}</span></div> : <><div className="mb-2 flex items-center justify-between text-[11px] font-mono"><span className="text-slate-300">{locale === 'es' ? "Fotos " : locale === 'zh' ? "照片 " : uiText(locale, "이미지")}<strong style={{ color: selectedTheme.color }}>{imageCount}/{MAX_IMAGES}</strong>{locale === 'es' ? " · Videos " : locale === 'zh' ? " · 视频 " : uiText(locale, "· 동영상")}<strong style={{ color: selectedTheme.color }}>{videoCount}/{MAX_VIDEOS}</strong></span><span className="text-slate-500">{canAddImage ? uiText(locale, "사진 또는 동영상을 추가할 수 있어요") : canAddVideo ? uiText(locale, "동영상 1개를 더 추가할 수 있어요") : uiText(locale, "최대 선택 완료")}</span></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{media.map((item, index) => <MediaPreview locale={locale} key={item.id} item={item} index={index} color={selectedTheme.color} onRemove={() => removeMedia(item.id)} onMove={(direction) => moveMedia(index, direction)} canMovePrevious={index > 0} canMoveNext={index < media.length - 1} isDragging={draggingMediaId === item.id} isDragOver={dragOverMediaId === item.id} onTouchStart={beginMediaTouchDrag} onTouchMove={moveMediaTouchDrag} onTouchEnd={endMediaTouchDrag} onTouchCancel={clearMediaTouchDrag} onNativeDragStart={startNativeMediaDrag} onNativeDragOver={overNativeMediaDrag} onNativeDrop={dropNativeMedia} onNativeDragEnd={endNativeMediaDrag} />)}{canAddImage && <button type="button" onClick={(event) => { event.stopPropagation(); inputRef.current?.click(); }} aria-label={locale === 'es' ? "Añadir foto" : locale === 'zh' ? "添加照片" : uiText(locale, "사진 추가")} className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-[#c5a059]/60 bg-[#f9f7f2] text-cyan-glow"><span className="material-symbols-outlined text-xl">add</span></button>}{canAddVideo && <button type="button" onClick={(event) => { event.stopPropagation(); inputRef.current?.click(); }} aria-label={locale === 'es' ? "Añadir video" : locale === 'zh' ? "添加视频" : uiText(locale, "동영상 추가")} className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-[#c5a059]/60 bg-[#f9f7f2] text-cyan-glow"><span className="material-symbols-outlined text-xl">videocam</span></button>}</div></>}
      </div>
      <p className="rounded-md border border-[#d7e7de] bg-[#f3f8f5] px-3 py-2 text-[11px] leading-relaxed text-[#426653]"><span className="font-bold">{(locale === 'es' ? "Tú tienes el control" : locale === 'zh' ? "由你掌控" : locale === 'en' ? 'You stay in control.' : '공개 여부는 직접 결정해요.')}</span> {(locale === 'es' ? "No se publicará hasta que hagas clic en subir. Puedes elegir quién lo ve y eliminar la publicación permanentemente en cualquier momento." : locale === 'zh' ? "点击上传前不会发布。你可选择谁能看到，也可随时永久删除帖子。" : locale === 'en' ? 'Nothing is posted until you tap Upload. Choose who can see it, and permanently delete your post anytime.' : '업로드 버튼을 누르기 전에는 공개되지 않으며, 공개 범위를 선택하고 게시물을 언제든 영구 삭제할 수 있어요.')}</p>
      {isFirstUpload && media.length > 0 && <p role="status" aria-live="polite" data-no-translate className="text-xs leading-relaxed text-[#5b5e63]">{(locale === 'es' ? "Elige una categoría y la visibilidad, luego selecciona una pregunta sugerida o escribe la tuya." : locale === 'zh' ? "选择类别和可见范围，再选一个推荐问题或自己写一个。" : locale === 'en' ? 'Choose a category and who can see your post. Pick a suggested question or write your own.' : '카테고리와 공개 범위를 선택하세요. 추천 질문을 고르거나 직접 쓸 수 있어요.')}</p>}
      {showDetails && <>
    {OPTIONAL_UPLOAD_ENABLED && <fieldset data-no-translate className="mb-3 rounded-lg border border-[#d7d1c5] bg-white p-3"><legend className="px-1 text-xs font-bold">{(locale === 'es' ? "Opcional" : locale === 'zh' ? "可选" : locale==='en'?'Optional':'선택 사항')}</legend><label className="flex min-h-10 items-center gap-2 text-xs"><input type="checkbox" checked={comparisonMode==='A_B'} disabled={selectedTheme.evaluationType==='NUMERIC_AGE'} onChange={e=>setComparisonMode(e.target.checked?'A_B':null)}/>{(locale === 'es' ? "Comparar dos fotos: ¿A o B?" : locale === 'zh' ? "对比两张照片：A 还是 B？" : locale==='en'?'Compare two photos: A or B?':'사진 두 장 비교: A와 B 중 어떤 쪽?')}</label>{comparisonMode==='A_B'&&<p className="mb-2 text-[11px] text-[#66686d]">{(locale === 'es' ? "Selecciona dos fotos en la categoría de dos opciones. La primera es A y la segunda es B." : locale === 'zh' ? "在二选一类别中选择两张照片。第一张是 A，第二张是 B。" : locale==='en'?'Choose exactly two photos in a YES/NO category. Your first photo is A and second is B.':'YES/NO 카테고리에서 사진 두 장을 선택하세요. 첫 사진은 A, 두 번째는 B예요.')}</p>}<label className="flex min-h-10 items-center gap-2 text-xs"><input type="checkbox" checked={allowSharePreview} disabled={visibility!=='public'} onChange={e=>setAllowSharePreview(e.target.checked)}/>{(locale === 'es' ? "Permitir vista previa pública al compartir" : locale === 'zh' ? "分享时允许公开预览" : locale==='en'?'Allow a public preview when this post is shared':'이 글을 공유할 때 공개 미리보기 허용')}</label><p className="mt-1 text-[11px] text-[#66686d]">{(locale === 'es' ? "Solo disponible para publicaciones públicas. Cualquiera podrá ver la pregunta y la foto de vista previa, y los servicios externos podrían guardar copias. Los resultados de la valoración no se harán públicos con la vista previa." : locale === 'zh' ? "仅公开帖子可选。任何人都可能看到问题和预览照片，外部服务可能保留副本。评价结果不会随预览公开。" : locale==='en'?'Optional for public posts only. Anyone may see the question and preview photo, and external services may keep a copy. Rating results are never included.':'전체 공개 글만 선택할 수 있어요. 누구나 질문·미리보기 사진을 볼 수 있으며 외부 서비스가 복사본을 보관할 수 있어요. 평가 결과는 포함하지 않습니다.')}</p></fieldset>}
      <fieldset><legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">{locale === 'es' ? "1. Elegir categoría" : locale === 'zh' ? "1. 选择类别" : uiText(locale, "1. 카테고리 선택")}</legend><div className="upload-category-grid grid grid-cols-3 gap-2">{Object.entries(categories).map(([id, item]) => <button key={id} type="button" onPointerDown={isolateTouch} onPointerUp={isolateTouch} onPointerCancel={isolateTouch} onClick={() => {setCategory(id);if(item.evaluationType==='NUMERIC_AGE')setComparisonMode(null);}} className="flex min-w-0 items-center justify-center gap-1 rounded-md border px-2 py-2 font-body text-xs transition-all" style={category === id ? { borderColor: item.color, color: item.color, backgroundColor: `${item.color}14`, fontWeight: 700 } : { borderColor: '#c4c6cd', color: '#44474c', backgroundColor: '#ffffff' }}><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border" style={{ borderColor: item.color, color: item.color }}><span className="material-symbols-outlined text-[13px]">{item.icon}</span></span><span>{item.label}</span></button>)}</div></fieldset>
      <fieldset className="rounded-lg border border-[#ddd8cd] bg-[#f5f3ee] p-3"><legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#74777d]">{(locale === 'es' ? "2. Visibilidad" : locale === 'zh' ? "2. 可见范围" : locale === 'en' ? '2. Visibility' : '2. 공개 범위')}</legend><div role="radiogroup" aria-label={(locale === 'es' ? "Visibilidad" : locale === 'zh' ? "可见范围" : locale === 'en' ? 'Visibility' : '공개 범위')} className="grid grid-cols-2 gap-2"><VisibilityChoice selected={visibility === 'public'} icon="public" label={(locale === 'es' ? "Público" : locale === 'zh' ? "公开" : locale === 'en' ? 'Public' : '전체 공개')} description={(locale === 'es' ? "Cualquiera puede ver esta publicación en el feed." : locale === 'zh' ? "任何人都能在动态中看到这条帖子。" : locale === 'en' ? 'Anyone can see this post in the feed.' : '피드에서 누구나 볼 수 있어요.')} onSelect={() => setVisibility('public')} /><VisibilityChoice selected={visibility === 'followers'} icon="group" label={(locale === 'es' ? "Solo seguidores" : locale === 'zh' ? "仅关注者可见" : locale === 'en' ? 'Followers only' : '팔로워만')} description={(locale === 'es' ? "Solo visible para ti y tus seguidores." : locale === 'zh' ? "仅你和关注你的人可见。" : locale === 'en' ? 'Only you and your followers can see this post.' : '나와 나를 팔로우한 사람만 볼 수 있어요.')} onSelect={() => setVisibility('followers')} /></div></fieldset>
      <div><label htmlFor="question-input" className="mb-1 block text-[12px] font-bold uppercase tracking-wider text-slate-300">{locale === 'es' ? "3. ¿Sobre qué quieres pedir opinión?" : locale === 'zh' ? "3. 想征求哪方面的意见？" : uiText(locale, "3. 어떤 점을 평가받고 싶나요?")}</label><div className="mb-2 rounded-lg bg-[#f5f3ee] p-2.5"><p className="mb-1.5 font-mono text-[11px] text-slate-400">{selectedTheme.label} · {media.length ? uiText(locale, "선택한 사진·영상에 맞춰 제안하는 질문") : uiText(locale, "사진을 올리면 상황에 맞게 다듬어지는 추천 질문")}</p><div className="upload-question-suggestions flex flex-wrap gap-1.5">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => chooseQuestionSuggestion(suggestion)} style={{ borderColor: question === suggestion ? selectedTheme.color : '#c4c6cd', color: question === suggestion ? selectedTheme.color : '#44474c', backgroundColor: question === suggestion ? `${selectedTheme.color}12` : '#ffffff' }} className="rounded-md border px-2 py-1.5 text-left text-[12px] transition-colors">{suggestion}</button>)}</div></div><div className="relative"><textarea ref={questionRef} id="question-input" rows="2" value={question} maxLength="140" onPointerDown={(event) => event.stopPropagation()} onClick={() => questionRef.current?.focus()} onFocus={() => revealQuestionInput(true)} onChange={(event) => { setQuestion(event.target.value); setFieldErrors((errors) => ({ ...errors, question: undefined })); }} aria-invalid={Boolean(fieldErrors.question)} aria-describedby={fieldErrors.question ? 'question-error' : undefined} placeholder={locale === 'es' ? "Ejemplo: ¿Me queda bien este atuendo hoy?" : locale === 'zh' ? "例如：今天这套穿搭适合我吗？" : uiText(locale, "예: 오늘 이 룩, 저와 잘 어울리나요?")} className="upload-question-input w-full resize-none rounded-md border border-surface-container-high bg-white p-2.5 pr-32 text-sm text-white placeholder:text-slate-500 focus:border-cyan-glow focus:outline-none" />{question && <button type="button" onClick={clearQuestion} className="absolute right-2 top-2 rounded-full px-2 py-1 text-[12px] text-slate-500 transition-colors hover:bg-[#f5f3ee] hover:text-[#1b1c19]">{locale === 'es' ? "Borrar y volver a rellenar" : locale === 'zh' ? "清除后重新填写" : uiText(locale, "지우고 다시 작성")}</button>}</div>{fieldErrors.question && <p id="question-error" role="alert" className="mt-1 text-xs text-[#9b5c55]">{fieldErrors.question}</p>}</div>
      {isFirstUpload && !question.trim() && <p data-no-translate className="-mt-2 text-xs leading-relaxed text-[#5b5e63]">
        {(locale === 'es' ? "Si no escribes una pregunta, se usará:" : locale === 'zh' ? "不填问题则使用：" : locale === 'en' ? 'Leave the question blank to use: ' : '질문을 비워두면 이 질문으로 등록돼요. ')}
        <span className="font-semibold">{fallbackQuestion}</span>
      </p>}
      {selectedTheme.evaluationType === 'NUMERIC_AGE' && <><fieldset className="rounded-lg border border-[#ff0050]/25 bg-[#ff0050]/[0.04] p-3"><legend className="px-1 text-[11px] font-bold text-[#d90043]">{locale === 'es' ? "4. Rango de edad estimado" : locale === 'zh' ? "4. 估计年龄范围" : uiText(locale, "4. 평가 나이 범위")}</legend><p className="mb-2 text-[10px] text-slate-500">{locale === 'es' ? "Quienes den una valoración pueden usar el control deslizante y los botones para seleccionar una edad estimada en este rango." : locale === 'zh' ? "评价者可用滑块和加减按钮在此范围内选择预估年龄。" : uiText(locale, "평가자는 이 범위 안에서 슬라이더와 ± 버튼으로 예상 나이를 선택합니다.")}</p><div className="grid grid-cols-2 gap-2"><label className="text-[11px] font-semibold text-[#44474c]">{locale === 'es' ? "Edad mínima" : locale === 'zh' ? "最小年龄" : uiText(locale, "최소 나이")}<input type="number" min="18" max="98" value={ageMin} onChange={(event) => { setAgeMin(event.target.value); setFieldErrors((errors) => ({ ...errors, ageRange: undefined })); }} className="mt-1 w-full rounded-md border border-[#c4c6cd] bg-white px-3 py-2 text-sm text-[#1b1c19] focus:border-[#ff0050] focus:outline-none" /></label><label className="text-[11px] font-semibold text-[#44474c]">{locale === 'es' ? "Edad máxima" : locale === 'zh' ? "最大年龄" : uiText(locale, "최대 나이")}<input type="number" min="19" max="99" value={ageMax} onChange={(event) => { setAgeMax(event.target.value); setFieldErrors((errors) => ({ ...errors, ageRange: undefined })); }} className="mt-1 w-full rounded-md border border-[#c4c6cd] bg-white px-3 py-2 text-sm text-[#1b1c19] focus:border-[#ff0050] focus:outline-none" /></label></div>{fieldErrors.ageRange && <p role="alert" className="mt-1 text-xs text-[#9b5c55]">{fieldErrors.ageRange}</p>}</fieldset><fieldset className="rounded-lg border border-[#ff0050]/25 bg-[#ff0050]/[0.04] p-3"><legend className="px-1 text-[11px] font-bold text-[#d90043]">{locale === 'es' ? "5. Comparar con edad real (opcional)" : locale === 'zh' ? "5. 对照实际年龄（可选）" : uiText(locale, "5. 실제 나이 비교 (선택)")}</legend><label className="flex items-start gap-2 text-xs text-[#44474c]"><input type="checkbox" checked={shareActualAge} onChange={(event) => setShareActualAge(event.target.checked)} className="mt-0.5 accent-[#ff0050]" />{locale === 'es' ? "Comparar con la edad real solo en los resultados" : locale === 'zh' ? "仅在结果中对照实际年龄" : uiText(locale, "결과에서만 실제 나이와 비교하기")}</label><p className="mt-1 text-[10px] leading-relaxed text-slate-500">{locale === 'es' ? "Tu edad real es solo para que la compares al ver los resultados. No se muestra a quienes den su valoración ni aparece en el feed o en tu perfil." : locale === 'zh' ? "实际年龄仅供自己查看结果时对照，不向评价者公开，也不会显示在动态或个人主页。" : uiText(locale, "실제 나이는 평가자·프로필·피드에 공개되지 않으며, 본인 결과 비교에만 사용됩니다.")}</p>{shareActualAge && <input type="number" min="18" max="99" value={actualAge} onChange={(event) => setActualAge(event.target.value)} placeholder={locale === 'es' ? "Edad real (18–99 años)" : locale === 'zh' ? "实际年龄（18–99 岁）" : uiText(locale, "실제 나이 (18~99)")} className="mt-2 w-full rounded-md border border-[#c4c6cd] bg-white px-3 py-2 text-sm text-[#1b1c19] focus:border-[#ff0050] focus:outline-none" />}</fieldset></>}
      {rightsConsentRequired
        ? <fieldset className="rounded-lg border border-[#ddd8cd] bg-[#f5f3ee] p-3"><legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#74777d]">{(locale === 'es' ? "Confirmación de derechos de uso" : locale === 'zh' ? "使用权确认" : locale === 'en' ? 'Rights confirmation' : '사진·영상 권리 확인')}</legend><label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-[#44474c]"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => { setRightsConfirmed(event.target.checked); setFieldErrors((errors) => ({ ...errors, rightsConsent: undefined })); }} className="mt-0.5 accent-[#e94670]" />{(locale === 'es' ? "Confirmo que tengo los derechos de uso de esta foto o video, o que he obtenido la autorización necesaria." : locale === 'zh' ? "我确认拥有该照片或视频的使用权，或已取得必要授权。" : locale === 'en' ? 'I confirm I own the rights to this photo or video, or have the necessary permission.' : '게시할 사진·영상에 대한 권리를 보유하거나 필요한 허가를 받았음을 확인합니다.')}</label><p id="rights-consent-hint" className="mt-1 pl-6 text-[10px] leading-relaxed text-slate-500">{(locale === 'es' ? "Debes confirmar antes de subir." : locale === 'zh' ? "上传前必须确认。" : locale === 'en' ? 'This confirmation is required to upload.' : '업로드를 시작하려면 이 확인이 필요합니다.')}</p>{fieldErrors.rightsConsent && <p role="alert" className="mt-1 text-xs text-[#9b5c55]">{fieldErrors.rightsConsent}</p>}</fieldset>
        : <p role="status" className="rounded-md border border-[#d7e7de] bg-[#f3f8f5] px-3 py-2 text-[11px] leading-relaxed text-[#426653]">{(locale === 'es' ? "Se ha guardado tu confirmación para esta versión de la declaración." : locale === 'zh' ? "已保存你对此版本声明的确认。" : locale === 'en' ? 'Your rights confirmation for this notice version is saved.' : '이 버전의 사진·영상 권리 확인이 저장되어 있습니다.')}</p>}
      <div><p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-300">{selectedTheme.evaluationType === 'NUMERIC_AGE' ? '6.' : '4.'} {(locale === 'es' ? "Nombre de usuario de la publicación" : locale === 'zh' ? "发布用户名" : locale === 'en' ? 'Posting ID' : '게시 아이디')}</p><div className="flex items-center gap-2 rounded-xl border border-surface-container-high bg-surface-container px-3 py-2 text-xs text-white sm:text-sm"><span className="material-symbols-outlined text-[16px] text-cyan-glow">person</span><span className="font-semibold">@{publicHandle}</span><button type="button" onClick={onOpenProfile} className="ml-auto shrink-0 text-[10px] font-semibold text-cyan-glow underline underline-offset-2 hover:text-white">{(locale === 'es' ? "Cambiar en el perfil" : locale === 'zh' ? "在个人主页更改" : locale === 'en' ? 'Change in Profile' : '프로필에서 변경')}</button></div></div>
      {error && <p role="alert" aria-live="assertive" className="text-xs text-[#9b5c55]">{error}</p>}
      {error && media.length > 0 && <p data-no-translate className="text-[11px] leading-relaxed text-[#5b5e63]">{(locale === 'es' ? "Los archivos y la pregunta seleccionados se han conservado. Puedes modificarlos y volver a subirlos." : locale === 'zh' ? "已保留所选文件和问题。你可以修改后重新上传。" : locale === 'en' ? 'Your selected files and question are still here. You can edit them or try Upload to feed again.' : '선택한 파일과 질문은 그대로 있어요. 내용을 수정하거나 피드에 업로드하기를 다시 눌러 주세요.')}</p>}
      <button data-no-translate type="button" disabled={!media.length || isPublishing} onClick={() => setPreviewOpen(true)} className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#c5a059]/60 bg-white px-3 py-2 text-sm font-bold text-[#735c00] disabled:opacity-50"><span className="material-symbols-outlined text-base" aria-hidden="true">visibility</span>{(locale === 'es' ? "Vista previa antes de publicar" : locale === 'zh' ? "发布前预览" : locale === 'en' ? 'Preview before posting' : '등록 전 미리보기')}</button>
      <button type="submit" disabled={isPublishing || (rightsConsentRequired && !rightsConfirmed)} aria-describedby={rightsConsentRequired && !rightsConfirmed ? 'rights-consent-hint' : undefined} className="ui-primary-action mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0e1c2d] bg-primary-container py-2 font-body text-sm font-bold text-white shadow-[0_4px_20px_rgba(0,0,0,.08)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-65"><span className="material-symbols-outlined text-base">{isPublishing ? 'progress_activity' : 'arrow_upward'}</span>{isPublishing ? ((locale === 'es' ? "Guardando publicación..." : locale === 'zh' ? "正在保存帖子…" : locale === 'en' ? 'Saving your post...' : '사진을 저장하고 있어요...')) : ((locale === 'es' ? "Subir al feed" : locale === 'zh' ? "上传到动态" : locale === 'en' ? 'Upload to feed' : '피드에 업로드하기'))}</button>
      <p data-no-translate className="text-center text-[11px] leading-relaxed text-[#5b5e63]">
        {visibility === 'public'
          ? ((locale === 'es' ? "Una vez subida, cualquiera podrá ver la publicación en el feed." : locale === 'zh' ? "上传完成后，任何人都能在动态中看到帖子。" : locale === 'en' ? 'Once the upload finishes, anyone can see your post in the feed.' : '업로드가 끝나면 피드에서 누구나 게시물을 볼 수 있어요.'))
          : ((locale === 'es' ? "Una vez subida, solo será visible para ti y tus seguidores." : locale === 'zh' ? "上传完成后，仅你与关注你的人可见。" : locale === 'en' ? 'Once the upload finishes, only you and your followers can see your post.' : '업로드가 끝나면 나와 내 팔로워만 게시물을 볼 수 있어요.'))}
      </p>
      </>}
    </form>
    {previewOpen && isActive && media.length > 0 && <UploadPostPreview locale={locale} media={media} publicHandle={publicHandle} comparisonMode={activeComparisonMode} theme={selectedTheme} visibility={visibility} question={question.trim() || fallbackQuestion} ageMin={ageMin} ageMax={ageMax} onClose={() => setPreviewOpen(false)} />}
  </section>;
}

/** 정의: File 객체를 화면 미리보기·정렬에 필요한 표준 미디어 항목으로 변환한다. */
function makeItem(file, url, type, duration = 0) {
  return { id: `${file.name}-${file.lastModified}-${Math.random()}`, file, url, type, duration, name: file.name, size: `${(file.size / (1024 * 1024)).toFixed(2)} MB` };
}
/** Makes the full visibility card a reliable touch target instead of relying on a hidden input label. */
function VisibilityChoice({ selected, icon, label, description, onSelect }) {
  return <button type="button" role="radio" aria-checked={selected} onPointerDown={isolateTouch} onPointerUp={isolateTouch} onPointerCancel={isolateTouch} onClick={onSelect} className={`min-h-[76px] rounded-md border p-2.5 text-left transition-colors ${selected ? 'border-[#c5a059] bg-[#fbf9f4] shadow-[0_2px_8px_rgba(0,0,0,.05)]' : 'border-[#d4d0c8] bg-[#e8e8e6] hover:bg-[#eeeeec]'}`}><span className={`flex items-center gap-1.5 text-xs font-bold ${selected ? 'text-[#1b1c19]' : 'text-[#5d6065]'}`}><span className={`material-symbols-outlined text-[16px] ${selected ? 'text-cyan-glow' : 'text-[#74777d]'}`}>{icon}</span>{label}</span><span className={`mt-1 block text-[10px] leading-relaxed ${selected ? 'text-[#5b5e63]' : 'text-[#777a7f]'}`}>{description}</span></button>;
}
function detectMediaType(file) {
  const mime = (file.type ?? '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  const extension = (file.name ?? '').toLowerCase().split('.').pop();
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'].includes(extension)) return 'image';
  if (['mp4', 'webm', 'mov', 'quicktime'].includes(extension)) return 'video';
  return null;
}
function resolveClientVideoMime(file) {
  const supplied = String(file?.type ?? '').trim().toLowerCase();
  if (supplied) return supplied;
  const extension = String(file?.name ?? '').trim().toLowerCase().split('.').pop();
  return { mp4: 'video/mp4', mov: 'video/quicktime', quicktime: 'video/quicktime' }[extension] ?? 'video/mp4';
}
function supportsVideoFile(file) {
  const mime = resolveClientVideoMime(file);
  if (!['video/mp4', 'video/quicktime'].includes(mime)) return false;
  const probe = document.createElement('video');
  return Boolean(probe.canPlayType(mime));
}
/** 정의: 미디어 썸네일, 순서 변경, 제거를 한 단위로 제공하는 선택 항목이다. */
function MediaPreview({ locale, item, index, color, onRemove, onMove, canMovePrevious, canMoveNext, isDragging, isDragOver, onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, onNativeDragStart, onNativeDragOver, onNativeDrop, onNativeDragEnd }) {
  const [previewError, setPreviewError] = useState(false);
  const [videoPoster, setVideoPoster] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (item.type !== 'video') return undefined;
    createVideoPoster(item.url).then((poster) => {
      if (!cancelled && poster) setVideoPoster(poster);
    });
    return () => { cancelled = true; };
  }, [item.type, item.url]);
  function isolateMediaControlTouch(event) {
    if (event.pointerType === 'touch') event.stopPropagation();
  }
  return <div data-upload-media-id={item.id} draggable onPointerDown={(event) => onTouchStart(item.id, event)} onPointerMove={onTouchMove} onPointerUp={onTouchEnd} onPointerCancel={onTouchCancel} onTouchStart={(event) => onTouchStart(item.id, event)} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchCancel} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => onNativeDragStart(item.id, event)} onDragOver={(event) => onNativeDragOver(item.id, event)} onDrop={(event) => onNativeDrop(item.id, event)} onDragEnd={onNativeDragEnd} className={`media-preview relative aspect-square overflow-hidden rounded-xl border bg-black/30${isDragging ? ' media-preview--dragging' : ''}${isDragOver ? ' media-preview--drag-over' : ''}`} style={{ borderColor: `${color}66` }}>
    {previewError && item.type === 'image' ? <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#f5f3ee] px-2 text-center text-[#74777d]"><span className="material-symbols-outlined text-2xl">insert_photo</span><span className="max-w-full truncate text-[9px]">{item.name}</span></div> : item.type === 'video' ? <video className="h-full w-full object-cover" src={item.url} poster={videoPoster || undefined} muted playsInline preload="metadata" draggable="false" onError={() => {}} /> : <img className="h-full w-full object-cover" src={item.url} alt={uiText(locale, "{index}번째 선택 이미지", { index: index + 1 })} draggable="false" onError={() => setPreviewError(true)} />}
    {item.type === 'video' && <time dateTime={`PT${Math.max(0, Number(item.duration) || 0).toFixed(1)}S`} className="upload-video-duration">{formatVideoDuration(item.duration)}</time>}<div className="upload-media-order-controls"><button type="button" disabled={!canMovePrevious} onPointerDown={isolateMediaControlTouch} onPointerUp={isolateMediaControlTouch} onPointerCancel={isolateMediaControlTouch} onClick={(event) => { event.stopPropagation(); onMove(-1); }} aria-label={`${item.name} ${uiText(locale, "순서 앞으로")}`} className="upload-media-control upload-media-control--move disabled:opacity-25"><span className="material-symbols-outlined text-[17px]">chevron_left</span></button><button type="button" disabled={!canMoveNext} onPointerDown={isolateMediaControlTouch} onPointerUp={isolateMediaControlTouch} onPointerCancel={isolateMediaControlTouch} onClick={(event) => { event.stopPropagation(); onMove(1); }} aria-label={`${item.name} ${uiText(locale, "순서 뒤로")}`} className="upload-media-control upload-media-control--move disabled:opacity-25"><span className="material-symbols-outlined text-[17px]">chevron_right</span></button></div><button type="button" onPointerDown={isolateMediaControlTouch} onPointerUp={isolateMediaControlTouch} onPointerCancel={isolateMediaControlTouch} onClick={(event) => { event.stopPropagation(); onRemove(); }} aria-label={`${item.name} ${uiText(locale, "제거")}`} className="upload-media-control upload-media-control--remove absolute right-1 top-1 z-20"><span className="material-symbols-outlined text-[17px]">close</span></button></div>;
}
/** 정의: 비디오 메타데이터를 비동기로 읽어 10초 제한 검증에 사용할 재생 시간을 반환한다. @param {string} url object URL */
function getVideoDuration(url) { return new Promise((resolve) => { const video = document.createElement('video'); let settled = false; const finish = (duration) => { if (settled) return; settled = true; window.clearTimeout(timeout); video.removeAttribute('src'); video.load(); resolve(duration); }; const timeout = window.setTimeout(() => finish(Number.NaN), 6000); video.preload = 'metadata'; video.onloadedmetadata = () => finish(Number.isFinite(video.duration) ? video.duration : Number.NaN); video.onerror = () => finish(Number.NaN); video.src = url; video.load(); }); }
function createVideoPoster(url) { return new Promise((resolve) => { const video = document.createElement('video'); const canvas = document.createElement('canvas'); let settled = false; const finish = (poster = '') => { if (settled) return; settled = true; window.clearTimeout(timeout); video.removeAttribute('src'); video.load(); resolve(poster); }; const capture = () => { try { if (!video.videoWidth || !video.videoHeight) return finish(''); canvas.width = video.videoWidth; canvas.height = video.videoHeight; const context = canvas.getContext('2d'); context?.drawImage(video, 0, 0, canvas.width, canvas.height); finish(canvas.toDataURL('image/jpeg', .82)); } catch { finish(''); } }; const timeout = window.setTimeout(() => finish(''), 6000); video.preload = 'auto'; video.muted = true; video.playsInline = true; video.onloadeddata = capture; video.onerror = () => finish(''); video.src = url; video.load(); }); }
function formatVideoDuration(seconds) { const total = Math.max(0, Math.round(Number(seconds) || 0)); const minutes = Math.floor(total / 60); return `${minutes}:${String(total % 60).padStart(2, '0')}`; }
