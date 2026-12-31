import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const featureRoot = dirname(fileURLToPath(import.meta.url));

test('preview authentication resumes an existing session unless authPreview explicitly forces the splash', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const previewMode = new URLSearchParams\(window\.location\.search\)\.has\('preview'\)/);
  assert.match(source, /const forceAuthPreview = authPreview/);
  assert.match(source, /forceAuthPreview \|\| previewMode \|\| !sharedPostId/);
  assert.match(source, /forceAuthPreview && !allowPreviewTransition/);
  assert.match(source, /const authTransitionPending = useRef\(false\)/);
  assert.match(source, /const authTransitionConsumed = useRef\(false\)/);
  assert.match(source, /allowPreviewTransition: event === 'SIGNED_IN' && authTransitionPending\.current/);
  assert.match(source, /allowPreviewTransition && !authTransitionConsumed\.current/);
  assert.match(source, /event\.key === 'facs_auth_completed_at'.*restoreOriginalTab\(true\)/s);
  assert.match(source, /event\.key\?\.startsWith\('sb-'\).*restoreOriginalTab\(\)/s);
  assert.match(source, /const onVisible = \(\) => \{ if \(document\.visibilityState === 'visible'\) void restoreOriginalTab\(\); \}/);
});

test('brand splash always precedes the resolved authentication or Feed destination', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /import BrandSplashView from '\.\/features\/auth\/BrandSplashView\.jsx'/);
  assert.match(source, /const \[brandSplashComplete, setBrandSplashComplete\] = useState\(false\)/);
  assert.match(source, /if \(!brandSplashComplete\) return <CanvasStage screenKey="splash"><BrandSplashView/);
  assert.match(source, /if \(!authReady\) return <CanvasStage screenKey="auth-loading"><StatePanel/);
  assert.match(source, /const mustEnterAuth = isGuest \|\| \(!authUser && \(!sharedPostId \|\| Boolean\(supabase\)\)\);/);
  assert.match(source, /if \(mustEnterAuth\) return <CanvasStage screenKey="auth-entry"><AuthEntryView/);
  assert.match(source, /if \(!session\) \{[\s\S]*?setAuthUser\(null\);[\s\S]*?if \(!sharedPostId\) setIsGuest\(true\);/);
  assert.match(source, /localQaEnabled=\{localQaEnabled\}[\s\S]*?allowPreviewBypass=\{false\}/);
});

test('brand surfaces use the static grin asset without color inversion', async () => {
  const splashSource = await readFile(resolve(featureRoot, 'BrandSplashView.jsx'), 'utf8');
  const markSource = await readFile(resolve(featureRoot, '../../components/brand/BrandMark.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.match(splashSource, /grin-surface\.png/);
  assert.match(markSource, /grin-surface\.png/);
  assert.doesNotMatch(styles, /\.brand-splash__mark[^}]*filter:/);
  assert.doesNotMatch(styles, /\.brand-mark[^}]*filter:/);
  assert.match(styles, /\.app-header__brand > img \{ width: (\d+)px; height: \1px;/);
});

test('the post-splash application shell has no removed landscape-navigation state reference', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.doesNotMatch(source, /isLandscapeNavExpanded|setIsLandscapeNavExpanded/);
});

test('brand entry never performs synchronous pixel conversion before its timed transition', async () => {
  const splashSource = await readFile(resolve(featureRoot, 'BrandSplashView.jsx'), 'utf8');
  const markSource = await readFile(resolve(featureRoot, '../../components/brand/BrandMark.jsx'), 'utf8');
  assert.doesNotMatch(splashSource, /getImageData|toDataURL|new Image\(/);
  assert.doesNotMatch(markSource, /getImageData|toDataURL|new Image\(/);
  assert.match(splashSource, /window\.setTimeout\(complete, BRAND_SPLASH_DURATION_MS\)/);
  assert.match(markSource, /src=\{marks\[variant\]\}/);
});

test('authentication restores the photo-backed login and opens rating practice in a bounded dialog', async () => {
  const appSource = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  const authSource = await readFile(resolve(featureRoot, 'AuthEntryView.jsx'), 'utf8');
  const demoSource = await readFile(resolve(featureRoot, 'RatingDemoCard.jsx'), 'utf8');
  const styles = await readFile(resolve(featureRoot, '../../styles/global.css'), 'utf8');
  assert.doesNotMatch(appSource, /listSupabaseAuthFeaturedPhotos/);
  assert.match(authSource, /auth-entry-backdrop[\s\S]*?Ready to be seen differently\?/);
  assert.match(authSource, /useState\(\(\) => autoOpenDemo && !entryIntent && !pendingEmailAuth\)/);
  assert.match(authSource, /<Dialog.Trigger[\s\S]*?<Dialog.Overlay[\s\S]*?<Dialog.Content[\s\S]*?<Dialog.Close[\s\S]*?<RatingDemoCard[\s\S]*?<\/Dialog.Content>/);
  assert.match(appSource, /autoOpenDemo=\{!policyOpen && !sharedPostId\}/);
  assert.match(styles, /\.auth-entry-backdrop \{[^}]*height: clamp\(11\.5rem, 40svh, 24rem\)/);
  assert.doesNotMatch(demoSource, /Skip example|예시 건너뛰기/);
  assert.match(demoSource, /photo=\{usePortrait \? agePhoto : datePractice \? datePhoto : outfitPhoto\}/);
  assert.match(authSource, /if \(demoOpen\) trackDemoMilestone\('guest_demo_opened', topic === 'age' \? 'age' : profilePractice \? 'profile' : 'outfit'\)/);
  assert.match(authSource, /if \(demoMilestones.current.has\(key\)\) return;/);
  assert.match(authSource, /profilePractice=\{profilePractice\} interviewPractice=\{interviewPractice\} datePractice=\{datePractice\} initialAge=\{topic === 'age'\} onPracticeOpened=\{[^}]+\} onPracticeCompleted=\{\(ratingType\) => trackDemoMilestone\('guest_demo_answered', ratingType\)\}/);
  assert.match(authSource, /onContinueRating=\{\(ratingType, sample\) => \{\s*trackDemoMilestone\('guest_demo_signin_clicked', ratingType\)/);
  const guide = await readFile(new URL('../../../guides/how-to-choose-a-profile-photo.html', import.meta.url), 'utf8');
  assert.match(guide, /href="\/\?demo=profile&amp;locale=en"/);
  assert.match(authSource, /topic === 'profile'/);
  assert.match(demoSource, /Would this work as a professional profile photo\?/);
  assert.match(demoSource, /onVote=\{submitPracticeAnswer\}/);
  assert.match(demoSource, /onClick=\{\(\) => submitPracticeAnswer\(value\)\}/);
  assert.match(styles, /\.auth-demo-dialog \{[^}]*max-height: min\(78dvh/);
  assert.match(styles, /\.auth-demo-dialog__body \{[^}]*overflow-y: auto/);
  assert.match(styles, /@media \(max-height: 680px\) and \(orientation: portrait\) \{[\s\S]*?max-height: 23dvh/);
  assert.match(styles, /rating-demo__photo\[data-expanded="true"\][^}]*59dvh/);
  assert.match(demoSource, /data-expanded=\{expanded\}/);
  assert.match(authSource, /Only public YES\/NO photos support invitation links/);
  assert.match(styles, /padding-bottom: calc\(1.5rem \+ env\(safe-area-inset-bottom\)\);/);
});

test('public MVP authentication exposes only enabled Google and email providers', async () => {
  const source = await readFile(resolve(featureRoot, 'AuthEntryView.jsx'), 'utf8');
  assert.match(source, /Continue with Google/);
  assert.match(source, /Continue with email/);
  assert.doesNotMatch(source, /Continue with Kakao|카카오로 계속하기|selectProvider\('kakao'\)/);
});

test('email and Google sign-in require an age confirmation without blocking a pending OTP', async () => {
  const source = await readFile(resolve(featureRoot, 'AuthEntryView.jsx'), 'utf8');
  assert.match(source, /const \[ageConfirmed, setAgeConfirmed\] = useState\(true\)/);
  assert.match(source, /I confirm that I am 14 years of age or older\./);
  assert.match(source, /만 14세 이상임을 확인합니다\./);
  assert.match(source, /if \(!ageConfirmed\) return;[\s\S]*?setEmailOpen\(true\)/);
  assert.match(source, /if \(!ageConfirmed \|\| isGoogleSigningIn\) return/);
  assert.match(source, /if \(!ageConfirmed \|\| isEmailSending \|\| emailSent\) return/);
  assert.match(source, /async function submitCode\(event\)[\s\S]*?!isCompleteEmailOtp\(verificationCode\)\) return/);
});

test('successful OTP unlock always lands on Feed and clears shared-guest state', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /async function confirmEmailCode\(email, code, remember\) \{[\s\S]*?authTransitionPending\.current = true;/);
  assert.match(source, /const session = result\.session \?\? \(await supabase\.auth\.getSession\(\)\)\.data\.session;[\s\S]*?setAuthUser\(session\.user \?\? null\);[\s\S]*?setIsGuest\(false\);[\s\S]*?setIsSharedGuest\(false\);[\s\S]*?setActiveTab\('feed'\);/);
  assert.match(source, /if \(allowPreviewTransition && !authTransitionConsumed\.current\) \{[\s\S]*?setIsSharedGuest\(false\);\s*setActiveTab\('feed'\);\s*\}/);
  assert.match(source, /event\.key === 'facs_auth_completed_at'.*restoreOriginalTab\(true\)/s);
});

test('verified OAuth callback leaves the temporary path before the next mobile reload', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /const returnUrl = getCompletedAuthReturnUrl\(window\.location\)/);
  assert.match(source, /const isAuthCallback = Boolean\(returnUrl\) \|\| hash\.has\('access_token'\)/);
  assert.match(source, /if \(returnUrl && !window\.opener\) \{\s*window\.location\.replace\(returnUrl\);\s*return;/);
});

test('passive session restoration cannot consume the explicit Feed transition', async () => {
  const source = await readFile(resolve(featureRoot, '../../App.jsx'), 'utf8');
  assert.match(source, /allowPreviewTransition: event === 'SIGNED_IN' && authTransitionPending\.current/);
  assert.match(source, /authTransitionConsumed\.current = true;[\s\S]*authTransitionPending\.current = false;/);
  assert.match(source, /onVisible = \(\) => \{ if \(document\.visibilityState === 'visible'\) void restoreOriginalTab\(\); \}/);
});
