import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const featureRoot = dirname(fileURLToPath(import.meta.url));

test('profile exposes an explicit change flow for an existing public ID', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  assert.match(source, /editingHandle/);
  assert.match(source, /function beginHandleEditFromTouch\(event\)/);
  assert.match(source, /onPointerUp=\{beginHandleEditFromTouch\}.*onClick=\{beginHandleEdit\}/s);
  assert.match(source, /min-h-9 shrink-0 rounded-md/);
  assert.match(source, /function beginHandleEdit\(event\)/);
  assert.match(source, /initialHandle=\{displayHandle \?\? ''\}/);
  assert.match(source, /onCancel=\{\(\) => setEditingHandle\(false\)\}/);
});

test('profile presentation action explicitly identifies bio and photo editing', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  assert.match(source, /locale === 'en' \? 'Edit bio and photo' : '소개 문구·사진 수정'/);
  assert.match(source, /function ProfilePresentationForm\([\s\S]*?locale === 'en' \? 'Profile photo' : '프로필 사진'/);
  assert.match(source, /locale === 'en' \? 'About me' : '소개 문구'/);
});

test('profile bio persists even when the optional avatar upload fails', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /let avatarUploadFailed = false;[\s\S]*?if \(uploaded\.error\) avatarUploadFailed = true;[\s\S]*?const saved = await updateMyProfilePresentation\(\{ bio, avatarPath \}\);/);
  assert.match(source, /Your bio was saved, but the profile photo could not be uploaded\./);
  assert.match(source, /소개 문구는 저장했지만 프로필 사진은 올리지 못했어요\./);
});

test('header avatar uses the saved profile photo instead of a recent post photo', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /getProfileAvatarUrl\(profile\.avatar_path\)/);
  assert.doesNotMatch(source, /profileCards\?\.\[0\]\?\.imageUrl/);
});

test('profile handle typography and uploaded-photo actions stay consistent across locale changes', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /ko:'내 사진 분석', en:'My photos', zh:'我的照片', es:'Mis fotos'/);
  assert.match(source, /ko:'업로드', en:'Upload', zh:'上传', es:'Subir'/);
  assert.match(source, /onClick=\{onUpload\}/);
  assert.match(source, /aria-expanded=\{testsOpen\}[^>]*onClick=\{toggleTests\}/);
  assert.ok(source.indexOf('className="profile-summary mb-4') < source.indexOf('onClick={toggleTests}'));
  assert.doesNotMatch(source, /AdminDashboardLink|onOpenAdmin/);
  assert.match(appSource, /const profileMenu = id === 'profile' && wideNavigation/);
  assert.match(appSource, /<header [\s\S]*<AdminProfileMenu locale=\{locale\} wide=\{false\}/);
  assert.match(appSource, /onAdmin=\{canViewOperations \? openAdmin : undefined\}/);
  assert.match(appSource, /<nav [\s\S]*<AdminProfileMenu[\s\S]*onAdmin=\{canViewOperations \? openAdmin : undefined\}/);
  assert.match(styles, /\.profile-summary__handle\s*\{[^}]*font-family: 'Pretendard Variable', Pretendard, sans-serif !important;[^}]*font-size: 14px !important;/);
  assert.match(source, /function focusHandleInput\(\) \{[\s\S]*?inputRef\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(source, /className="profile-handle-input min-w-0 flex-1/);
  assert.doesNotMatch(source, /onTouchStart=\{focusHandleInput\}/);
  assert.match(appSource, /const originalText = new Map\(\);[\s\S]*const originalAttributes = new Map\(\);/);
  assert.match(appSource, /originalText\.forEach\(\(original, node\) => \{\s*if \(node\.isConnected && node\.nodeValue === translatedText\.get\(node\)\) node\.nodeValue = original;/);
  assert.match(appSource, /originalAttributes\.forEach\(\(attributes, node\) => \{[\s\S]*if \(node\.getAttribute\(attribute\) === translated\) node\.setAttribute\(attribute, original\);/);
});

test('a server-rejected public-ID change remains actionable and surfaces its reason', async () => {
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  const profileSource = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  assert.match(appSource, /if \(!saved\.ok\) \{[\s\S]*?setToast\(saved\.message\);[\s\S]*?return saved;/);
  assert.match(profileSource, /autoFocus=\{isEditing\}/);
  assert.match(profileSource, /if \(!result\?\.ok\) setNotice\(result\?\.message/);
});

test('upload posting ID links to profile instead of showing a dead hint', async () => {
  const source = await readFile(resolve(featureRoot, '../upload/UploadView.jsx'), 'utf8');
  assert.match(source, /onOpenProfile/);
  assert.match(source, /onClick=\{onOpenProfile\}/);
  assert.match(source, /Change in Profile.*프로필에서 변경/);
});

test('the app wires the upload ID CTA to the profile tab', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /activeTab === 'upload'.*onOpenProfile=\{\(\) => setActiveTab\('profile'\)\}/s);
});

test('QA account switch installs the confirmed public profile before Upload guard runs', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const result = await signInWithLocalQaAccount\(accountId\)/);
  assert.match(source, /if \(result\.ok\) \{[\s\S]*?setProfile\(result\.profile\);[\s\S]*?setProfileLoading\(false\);[\s\S]*?setProfileNotice\(''\);[\s\S]*?setHandleProfileRefreshKey\(\(key\) => key \+ 1\)/);
  assert.match(source, /\[authUser\?\.id, handleProfileRefreshKey\]/);
  assert.match(source, /if \(profileLoading\) \{[\s\S]*?return;[\s\S]*?if \(!profileLoading && !isConfiguredHandle\(profile\?\.handle\)\)/);
});

test('public ID input can focus on touch and keeps save errors in the profile form', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(source, /const inputRef = useRef\(null\)/);
  assert.match(source, /ref=\{inputRef\}.*onPointerDown=\{focusHandleInput\} onClick=\{focusHandleInput\}/s);
  assert.match(source, /requestAnimationFrame\(\(\) => inputRef\.current\?\.focus\(\{ preventScroll: true \}\)\)/);
  assert.doesNotMatch(source, /onPointerDown=\{isolateTouch\} onPointerUp=\{isolateTouch\} onPointerCancel=\{isolateTouch\}/);
  assert.match(source, /catch \{\s*setNotice\(/s);
  assert.match(styles, /\.editorial-profile input \{ touch-action: manipulation; \}/);
});

test('saving the required public ID resumes the pending Upload flow only on success', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const \[resumeUploadAfterHandle, setResumeUploadAfterHandle\] = useState\(false\)/);
  assert.match(source, /setResumeUploadAfterHandle\(true\);\s*setActiveTab\('profile'\)/s);
  const enterUpload = source.slice(source.indexOf('const enterUpload'), source.indexOf('const saveHandle'));
  const saveHandle = source.slice(source.indexOf('const saveHandle'), source.indexOf('const saveProfilePresentation'));
  const openUpload = source.slice(source.indexOf('function openUpload'), source.indexOf('async function signOut'));
  assert.match(enterUpload, /if \(!uploadOpenedTracked\.current\) \{\s*uploadOpenedTracked\.current = true;\s*trackEvent\(ANALYTICS_EVENT\.UPLOAD_OPENED, \{ locale \}\);\s*\}[\s\S]*?setActiveTab\('upload'\);/);
  assert.match(saveHandle, /if \(!saved\.ok\) \{[^}]*return saved;\s*\}[\s\S]*?if \(resumeUploadAfterHandle\) \{\s*setResumeUploadAfterHandle\(false\);\s*enterUpload\(\);/);
  assert.match(openUpload, /setResumeUploadAfterHandle\(true\);[\s\S]*?return;\s*\}\s*enterUpload\(\);/);
  assert.equal(source.match(/trackEvent\(ANALYTICS_EVENT\.UPLOAD_OPENED/g)?.length, 1);
});

test('profile orders own posts and exposes a keyboard-safe scrap open callback', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  assert.match(source, /const profileLibrary = profileCards \?\? \(isAuthenticated \? \[\] : cards\);/);
  assert.match(source, /sortPostsNewestFirst\(profileLibrary\.filter\(\(card\) => card\.isMyUpload\)\)/);
  assert.match(source, /onOpenScrap/);
  assert.match(source, /event\.key !== 'Enter' && event\.key !== ' '/);
  assert.match(source, /event\.stopPropagation\(\); onRemove\(\)/);
  assert.match(source, /onKeyDown=\{\(event\) => event\.stopPropagation\(\)\}/);
});

test('profile does not fabricate a negative rating when a post has no valid ratings', async () => {
  const source = await readFile(resolve(featureRoot, 'ProfileView.jsx'), 'utf8');
  assert.match(source, /const yesRate = total > 0 && !isAge/);
  assert.match(source, /const noRate = total > 0 && !isAge \? 100 - yesRate : 0/);
  assert.match(source, /total === 0 \? <p[^>]*>\{waitingLabel\}<\/p>/);
  assert.match(source, /locale === 'en' \? 'Waiting for the first rating' : '첫 평가를 기다리고 있어요'/);
});

test('the app hydrates private profile libraries and passes scrap open targets to Feed', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /listSupabaseMyPublishedProfileCards/);
  assert.match(source, /listSupabaseMyScrapFeedCards/);
  assert.match(source, /const profileOpen = activeTab === 'profile';/);
  assert.match(source, /listSupabaseMyPublishedProfileCards\(\{ includeMedia: profileOpen \}\)/);
  assert.match(source, /if \(!authUser \|\| !profileOpen\) return undefined;[\s\S]*?listSupabaseMyScrapFeedCards\(\)/);
  assert.match(source, /onOpenCard=\{openRatingNotice\}/);
  assert.match(source, /\[authUser\?\.id, profileRefreshKey, profileOpen\]/);
  assert.match(source, /if \(!profileResult\.error\) \{/);
  assert.match(source, /profileCards=\{displayProfileCards\} scrapCards=\{displayScrapCards\}/);
  assert.match(source, /onOpenScrap=\{openScrapCard\}/);
  assert.match(source, /setCards\(\(items\) => items\.some\(\(item\) => item\.id === card\.id\)/);
});
