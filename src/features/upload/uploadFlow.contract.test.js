import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const featureRoot = dirname(fileURLToPath(import.meta.url));

test('file selection is excluded from global tab-swipe tracking', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const target = event\.target instanceof Element \? event\.target : null/);
  assert.match(source, /target\.closest\('button, input, textarea, select, label, form, a, \[role="button"\], \[role="dialog"\], \.media-carousel'\)/);
  assert.match(source, /outside tab-swipe tracking[\s\S]*?tabGestureStart\.current = null/);
  assert.match(source, /pointerId: event\.pointerId/);
  assert.match(source, /event\.pointerId !== start\.pointerId/);
  assert.match(source, /function cancelTabGesture\(event\)/);
  assert.match(source, /onPointerDownCapture=\{startTabGesture\}/);
  assert.match(source, /window\.addEventListener\('blur', resetTabGesture\)/);
  assert.match(source, /document\.addEventListener\('visibilitychange', onVisible\)/);
  assert.match(source, /onPointerCancel=\{cancelTabGesture\}/);
  assert.match(source, /onLostPointerCapture=\{cancelTabGesture\}/);
  assert.match(source, /choosing media never changes the view/);
});

test('file-picker focus restoration keeps the current tab instead of forcing Feed', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /file\/camera picker[\s\S]*?restoreOriginalTab\(\)/);
  assert.match(source, /const onVisible = \(\) => \{ if \(document\.visibilityState === 'visible'\) void restoreOriginalTab\(\); \}/);
});

test('upload keeps its form on an upload failure and exposes a retryable error', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  assert.match(source, /const result = await onSubmit\(/);
  assert.match(source, /if \(!result\?\.ok\) \{\s*setError\(result\?\.message/s);
  assert.match(source, /catch \{\s*setError\(/s);
  assert.match(source, /disabled=\{isPublishing \|\| \(rightsConsentRequired && !rightsConfirmed\)\}/);
});

test('upload requests rights confirmation only until the current member has accepted the current version', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /import \{ getMyRightsConsentStatus, RIGHTS_CONSENT_DOCUMENT_VERSION \} from '\.\.\/\.\.\/services\/supabaseApi\.js';/);
  assert.match(source, /const \[rightsConfirmed, setRightsConfirmed\] = useState\(false\)/);
  assert.match(source, /const \[rightsConsentRequired, setRightsConsentRequired\] = useState\(true\)/);
  assert.match(source, /getMyRightsConsentStatus\(\)\.then/);
  assert.match(source, /if \(rightsConsentRequired && !rightsConfirmed\) nextFieldErrors\.rightsConsent = locale === 'en'/);
  assert.match(source, /I confirm I own the rights to this photo or video, or have the necessary permission\./);
  assert.match(source, /게시할 사진·영상에 대한 권리를 보유하거나 필요한 허가를 받았음을 확인합니다\./);
  assert.match(source, /Your rights confirmation for this notice version is saved\./);
  assert.match(source, /이 버전의 사진·영상 권리 확인이 저장되어 있습니다\./);
  assert.match(source, /rightsConsent: rightsConsentRequired \? \{ confirmed: true, documentVersion: RIGHTS_CONSENT_DOCUMENT_VERSION \} : undefined/);
  assert.match(source, /\{rightsConsentRequired\s*\? <fieldset/);
  assert.match(source, /disabled=\{isPublishing \|\| \(rightsConsentRequired && !rightsConfirmed\)\}/);
  assert.match(appSource, /media: card\.media,[\s\S]*?rightsConsent: card\.rightsConsent,/);
});

test('only a successful upload switches from Upload to Feed', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /if \(result\.error\) \{[\s\S]*?return \{ ok: false, message \};\s*\}/);
  assert.match(source, /setActiveTab\('feed'\);[\s\S]*?return \{ ok: true, data: publishedCard \}/);
});

test('upload draft and selected media stay mounted across navigation and are cleared after publish', async () => {
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  assert.match(appSource, /<div className=\{activeTab === 'upload' \? 'contents' : 'hidden'\}>\s*<UploadView isActive=\{activeTab === 'upload'\}/);
  assert.match(source, /function clearMedia\(\) \{[\s\S]*?URL\.revokeObjectURL\(url\)[\s\S]*?setMedia\(\[\]\);\s*\}/);
  assert.match(source, /if \(rightsConsentRequired\) setRightsConsentRequired\(false\);\s*clearMedia\(\);\s*setQuestion\(''\);/);
});

test('Upload controls isolate touch events from the root swipe gesture', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(source, /function isolateTouch\(event\)/);
  assert.match(source, /<form className="flex flex-col gap-3\.5" onSubmit=\{submit\} onPointerDown=\{isolateTouch\} onPointerUp=\{isolateTouch\} onPointerCancel=\{isolateTouch\}/);
  assert.match(source, /onPointerDown=\{isolateTouch\} onPointerUp=\{isolateTouch\} onPointerCancel=\{isolateTouch\} onClick=\{\(\) => \{setCategory\(id\);if\(item\.evaluationType==='NUMERIC_AGE'\)setComparisonMode\(null\);\}\}/);
  assert.match(source, /role="radio" aria-checked=\{selected\} onPointerDown=\{isolateTouch\} onPointerUp=\{isolateTouch\}/);
  assert.match(styles, /\.editorial-upload form,[\s\S]*?\.editorial-upload select,/);
  assert.match(styles, /\.editorial-profile input \{ touch-action: manipulation; \}/);
});

test('media preview controls remain visible and touch-safe over dark images', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(source, /function isolateMediaControlTouch\(event\)/);
  assert.match(source, /upload-media-control upload-media-control--move/);
  assert.match(source, /upload-media-control upload-media-control--remove/);
  assert.match(source, /onPointerDown=\{isolateMediaControlTouch\} onPointerUp=\{isolateMediaControlTouch\} onPointerCancel=\{isolateMediaControlTouch\}/);
  assert.match(source, /onClick=\{\(event\) => \{ event\.stopPropagation\(\); onMove\(-1\); \}\}/);
  assert.match(source, /onClick=\{\(event\) => \{ event\.stopPropagation\(\); onRemove\(\); \}\}/);
  assert.match(styles, /\.upload-media-control \{[\s\S]*?width: 32px; height: 32px;[\s\S]*?border: 1px solid rgba\(255,255,255,\.78\);[\s\S]*?backdrop-filter: blur\(8px\)/);
  assert.match(styles, /\.upload-media-control--move \{ background: rgba\(16,34,55,\.88\); \}/);
  assert.match(styles, /\.upload-media-control--remove \{ background: rgba\(224,48,83,\.94\); \}/);
  assert.match(source, /className="upload-media-order-controls"/);
  assert.match(styles, /\.upload-media-order-controls \{[^}]*left: 4px; bottom: 4px;[^}]*display: flex/);
  assert.match(styles, /\.upload-video-duration \{[^}]*left: 4px; top: 4px;/);
  assert.match(styles, /\.upload-media-control:focus-visible \{ outline: 2px solid #fff/);
});

test('image previews keep the photo surface clean while video duration stays visible', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  assert.match(source, /\{item\.type === 'video' && <time[^>]*>\{formatVideoDuration\(item\.duration\)\}<\/time>/);
  assert.match(source, /function formatVideoDuration\(seconds\)/);
  assert.doesNotMatch(source, /`IMAGE \$\{index \+ 1\}`/);
});

test('media previews support desktop drop and mobile long-press reordering', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(source, /const \[draggingMediaId, setDraggingMediaId\] = useState\(null\)/);
  assert.match(source, /function reorderMedia\(sourceId, targetId\)/);
  assert.match(source, /function beginMediaTouchDrag\(id, event\)/);
  assert.match(source, /window\.setTimeout\(\(\) => \{/);
  assert.match(source, /function moveMediaTouchDrag\(event\)/);
  assert.match(source, /function endMediaTouchDrag\(event\)/);
  assert.match(source, /data-upload-media-id=\{item\.id\} draggable/);
  assert.match(source, /onDragOver=\{\(event\) => onNativeDragOver\(item\.id, event\)\}/);
  assert.match(source, /onDrop=\{\(event\) => onNativeDrop\(item\.id, event\)\}/);
  assert.match(source, /onContextMenu=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.match(styles, /\.media-preview \{[\s\S]*?cursor: grab; touch-action: none/);
  assert.match(styles, /\.media-preview > img, \.media-preview > video \{ pointer-events: none; \}/);
  assert.match(styles, /\.upload-video-duration \{[\s\S]*?z-index: 40;[\s\S]*?display: inline-flex !important/);
  assert.match(styles, /\.media-preview--dragging \{/);
  assert.match(styles, /\.media-preview--drag-over \{/);
});

test('video upload input targets browser-compatible MP4 and iPhone MOV sources', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  assert.match(source, /video\/mp4,video\/quicktime/);
  assert.doesNotMatch(source, /video\/mp4,video\/webm,video\/quicktime/);
  assert.match(source, /function supportsVideoFile\(file\)/);
  assert.match(source, /canPlayType\(mime\)/);
  assert.match(source, /H\.264 MP4 또는 iPhone MOV/);
});

test('media limits keep accepted files and show a localized warning tooltip', async () => {
  const source = await readFile(resolve(featureRoot, 'UploadView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(source, /const \[limitNotice, setLimitNotice\] = useState\(null\)/);
  assert.match(source, /candidateTypes\.filter\(\(type\) => type === 'video'\)\.length > MAX_VIDEOS/);
  assert.match(source, /candidateTypes\.filter\(\(type\) => type === 'image'\)\.length > MAX_IMAGES/);
  assert.match(source, /You can select up to \$\{MAX_IMAGES\} photos\./);
  assert.match(source, /사진은 최대 \$\{MAX_IMAGES\}개까지만 선택할 수 있어요\./);
  assert.match(source, /locale === 'en' \? `You can select up to \$\{MAX_VIDEOS\} video\.`/);
  assert.match(source, /if \(accepted\.length\) \{\s*setMedia/);
  assert.match(source, /setError\(nextMessage\)/);
  assert.match(source, /key=\{limitNotice\.id\} role="alert" aria-live="assertive" className="upload-limit-tooltip"/);
  assert.match(styles, /\.upload-limit-tooltip \{[\s\S]*?position: fixed;[\s\S]*?background: rgba\(52,31,5,\.94\)/);
});

test('Upload content owns vertical scrolling between the fixed app bars', async () => {
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(appSource, /activeTab === 'feed' \? 'editorial-main--feed' : 'editorial-main--scroll'/);
  assert.match(styles, /\.editorial-main--scroll \{ overflow-y: auto;/);
  assert.match(styles, /\.editorial-upload, \.editorial-ranking \{ min-height: max-content; flex: 0 0 auto; \}/);
  assert.match(styles, /\.editorial-main--scroll \{\s*padding-bottom: calc\(76px \+ env\(safe-area-inset-bottom\) \+ var\(--upload-keyboard-inset, 0px\)\) !important;/);
  assert.doesNotMatch(styles, /\.editorial-app--header-hidden > \.editorial-main \{ inset: 0 !important; \}/);
});

test('a just-published card is retained and kept canonical during feed hydration', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const pendingPublishedCard = useRef\(null\)/);
  assert.match(source, /pendingPublishedCard\.current = publishedCard;/);
  assert.match(source, /const justPublished = pendingPublishedCard\.current/);
  assert.match(source, /card\.id !== justPublished\?\.id/);
  assert.match(source, /category: justPublished\.category/);
  assert.doesNotMatch(source, /serverIds\.has\(justPublished\.id\).*pendingPublishedCard\.current = null/);
});

test('profile hydration does not erase a post while server publication is settling', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const hydratedProfileCards = profileResult\.data \?\? \[\];/);
  assert.match(source, /justPublished && !hydratedProfileCards\.some\(\(card\) => card\.id === justPublished\.id\)/);
  assert.match(source, /\[justPublished, \.\.\.hydratedProfileCards\]/);
  assert.doesNotMatch(source, /hydratedProfileCards\.some\(\(card\) => card\.id === justPublished\.id\)\) pendingPublishedCard\.current = null/);
  assert.match(source, /setProfileRefreshKey\(\(key\) => key \+ 1\)/);
  assert.match(source, /setProfileCards\(\(items\) => \[publishedCard, \.\.\.\(Array\.isArray\(items\) \? items : \[\]\)/);
});

test('a new upload stays first in its category and Shuffle until deliberate category browsing', async () => {
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  const feedSource = await readFile(resolve(featureRoot, '../feed/FeedView.jsx'), 'utf8');
  assert.match(appSource, /setFeaturedPostId\(publishedCard\.id\)/);
  assert.match(appSource, /setActiveCategory\(publishedCard\.category\)/);
  assert.match(appSource, /pendingPublishedCard\.current\s*\?\?/);
  assert.match(appSource, /if \(featuredPostId\) \{[\s\S]*?setCurrentIndex\(0\)/);
  assert.match(appSource, /if \(category !== activeCategory\) \{[\s\S]*?pendingPublishedCard\.current = null/);
  assert.match(feedSource, /if \(!featuredPostId \|\| firstCardId !== featuredPostId\) return/);
  assert.match(feedSource, /feed\.scrollTop = 0/);
});

test('the post confirmation opens the published photo’s invite settings only for eligible photos', async () => {
  const feed = await readFile(new URL('../feed/FeedView.jsx', import.meta.url), 'utf8');
  const consoleView = await readFile(new URL('../feedback/FeedbackConsole.jsx', import.meta.url), 'utf8');
  assert.match(feed, /publishedPhoto\?\.visibility === 'public'\s*&& publishedPhoto.evaluationType === 'BINARY'\s*&& publishedPhoto.mediaType === 'image'/);
  assert.match(feed, /onOpenInvitations\(publishedConfirmation.id\)/);
  assert.match(consoleView, /open=\{p.id === targetPostId \|\| undefined\}/);
  assert.match(consoleView, /disabled=\{busy\|\|!consents\[p.id\]\}/);
});
