import { localeHome } from '../../services/locale.js';
import LanguageSelect from '../../components/ui/LanguageSelect.jsx';
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import BrandMark from '../../components/brand/BrandMark.jsx';
import { practiceTopic } from '../../services/practice.js';
import RatingDemoCard from './RatingDemoCard.jsx';
import { trackGa4Event } from '../../services/ga4.js';
import ParticipationFeedback from '../feed/ParticipationFeedback.jsx';
import { listSupabaseAuthFeaturedPhotos } from '../../services/supabaseApi.js';
import { AUTH_ACTION_ERROR } from '../../services/authService.js';
import googleLogoUrl from '../../assets/google-g-logo.svg';
import loginOutfit from '../../assets/auth-entry-outfit.webp';
import { EMAIL_OTP_LENGTH, isCompleteEmailOtp, sanitizeEmailOtp } from './emailOtp.js';
import LocalQaAccountSwitcher from '../../components/ui/LocalQaAccountSwitcher.jsx';
import { clearPendingEmailAuth, readPendingEmailAuth, savePendingEmailAuth } from './pendingEmailAuth.js';

const fallbackPhotos = [loginOutfit, '/guide-images/first-date-cafe-outfit.jpg', '/guide-images/interview-outfit-light-blazer.jpg'];
const unavailableNotice = {
  ko: '현재 로그인을 일시적으로 사용할 수 없어요. 잠시 후 다시 시도하거나 로그인 없이 평가를 체험해 보세요.',
  en: 'Sign-in is temporarily unavailable. Try again later or try a rating without signing in.',
  zh: '暂时无法登录。请稍后重试，或免登录体验评价。',
  es: 'El inicio de sesión no está disponible temporalmente. Inténtalo más tarde o prueba una valoración sin iniciar sesión.',
};

export default function AuthEntryView({ locale = 'ko', entryIntent, autoOpenDemo = true, onLocaleChange, onPreview, onRatingIntent, onInvitationIntent, onEmailAuth, onEmailCode, onGoogleAuth, onOpenPolicy, allowPreviewBypass = false, localQaEnabled = false, onQaAccountSelect }) {
  const [fallback] = useState(() => fallbackPhotos[Math.floor(Math.random() * fallbackPhotos.length)]);
  const [photo, setPhoto] = useState(null);
  const [authUnavailable, setAuthUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    // Fetch one randomized public photo and sign only the displayed object.
    listSupabaseAuthFeaturedPhotos({ limit: 1, candidatePoolSize: 20, cache: null })
      .then(({ data, meta }) => {
        if (active && meta?.source === 'supabase-auth-featured') setPhoto(data[0]?.imageUrl ?? null);
      })
      .catch(() => { if (active) setPhoto(null); });
    return () => { active = false; };
  }, []);

  const [pendingEmailAuth] = useState(readPendingEmailAuth);
  const [demoOpen, setDemoOpen] = useState(() => autoOpenDemo && !entryIntent && !pendingEmailAuth);
  const [topic] = useState(() => practiceTopic(window.location.search));
  const profilePractice = topic === 'profile';
  const interviewPractice = topic === 'interview';
  const datePractice = topic === 'date';
  const friendPractice = new URLSearchParams(window.location.search).get('via') === 'practice' && Boolean(topic);
  const demoExitAction = useRef(null);
  const demoMilestones = useRef(new Set());

  function trackDemoMilestone(name, ratingType) {
    const key = `${name}:${ratingType}`;
    if (demoMilestones.current.has(key)) return;
    if (trackGa4Event(name, { locale, ratingType })) {
      demoMilestones.current.add(key);
      if (friendPractice && name === 'guest_demo_opened') trackGa4Event('practice_friend_opened', { locale, ratingType });
      if (friendPractice && name === 'guest_demo_answered') trackGa4Event('practice_friend_answered', { locale, ratingType });
    }
  }

  useEffect(() => {
    if (demoOpen) trackDemoMilestone('guest_demo_opened', topic === 'age' ? 'age' : profilePractice ? 'profile' : 'outfit');
  }, [demoOpen, topic, profilePractice, locale]);
  const [emailOpen, setEmailOpen] = useState(Boolean(pendingEmailAuth));
  const [email, setEmail] = useState(pendingEmailAuth?.email ?? '');
  const [selectedProvider, setSelectedProvider] = useState('email');
  const [emailSent, setEmailSent] = useState(Boolean(pendingEmailAuth));
  const [isEmailSending, setIsEmailSending] = useState(false);
  const [emailNotice, setEmailNotice] = useState('');
  const [emailNoticeTone, setEmailNoticeTone] = useState('success');
  const [verificationCode, setVerificationCode] = useState('');
  const [isCodeVerifying, setIsCodeVerifying] = useState(false);
  const [verificationCompleted, setVerificationCompleted] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [providerNotice, setProviderNotice] = useState('');
  const [rememberMe, setRememberMe] = useState(pendingEmailAuth?.rememberMe ?? true);
  const [ageConfirmed, setAgeConfirmed] = useState(true);

  function openEmailSignIn() {
    if (!ageConfirmed) return;
    setProviderNotice('');
    setSelectedProvider('email');
    setEmailOpen(true);
  }

  async function startGoogleSignIn() {
    if (!ageConfirmed || isGoogleSigningIn) return;
    setSelectedProvider('google');
    setProviderNotice('');
    setAuthUnavailable(false);
    setIsGoogleSigningIn(true);
    const result = await onGoogleAuth?.(rememberMe);
    if (result?.ok) {
      clearPendingEmailAuth();
      return;
    }
    setIsGoogleSigningIn(false);
    if (result?.code === AUTH_ACTION_ERROR.UNAVAILABLE) {
      setAuthUnavailable(true);
      return;
    }
    setProviderNotice(result?.message ?? ((locale === 'es' ? "No se puede iniciar sesión con Google temporalmente, usa tu correo electrónico." : locale === 'zh' ? "暂时无法使用 Google 登录，请改用邮箱。" : locale === 'en' ? 'Google sign-in is not available yet. Please continue with email.' : 'Google 로그인을 아직 시작할 수 없어요. 이메일로 계속해 주세요.')));
    window.setTimeout(() => setProviderNotice(''), 3000);
  }

  async function submitEmail(event) {
    event.preventDefault();
    if (!ageConfirmed || isEmailSending || emailSent) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setAuthUnavailable(false);
    setIsEmailSending(true);
    setEmailNotice('');
    const result = await onEmailAuth(email.trim(), rememberMe);
    const sent = result?.ok;
    if (sent) savePendingEmailAuth(email.trim(), rememberMe);
    setIsEmailSending(false);
    setEmailSent(sent);
    if (result?.code === AUTH_ACTION_ERROR.UNAVAILABLE) {
      setAuthUnavailable(true);
      return;
    }
    setEmailNoticeTone(sent ? 'success' : 'error');
    setEmailNotice(sent
      ? ((locale === 'es' ? "Código de verificación enviado, revisa tu correo." : locale === 'zh' ? "验证码已发送，请查收邮件。" : locale === 'en' ? 'Code sent. Check your inbox.' : '인증 코드를 보냈어요. 받은편지함을 확인해 주세요.'))
      : (result?.message ?? ((locale === 'es' ? "No se pudo enviar el código de verificación, inténtalo de nuevo." : locale === 'zh' ? "未能发送验证码，请重试。" : locale === 'en' ? 'Could not send the code. Try again.' : '인증 코드를 보내지 못했어요. 다시 시도해 주세요.'))));
    if (sent) window.setTimeout(() => setEmailNotice(''), 2200);
  }

  async function submitCode(event) {
    event.preventDefault();
    if (isCodeVerifying || verificationCompleted || !isCompleteEmailOtp(verificationCode)) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setAuthUnavailable(false);
    setIsCodeVerifying(true);
    setEmailNotice('');
    const result = await onEmailCode(email.trim(), verificationCode.trim(), rememberMe);
    setIsCodeVerifying(false);
    if (result?.code === AUTH_ACTION_ERROR.UNAVAILABLE) {
      setAuthUnavailable(true);
      return;
    }
    if (result?.ok) {
      clearPendingEmailAuth();
      // Supabase consumes an OTP immediately. Keep this step locked while the
      // The auth-state listener moves this entry screen to Feed; a second click
      // would otherwise submit the already-consumed token and show "invalid".
      setVerificationCompleted(true);
      setEmailNoticeTone('success');
      setEmailNotice((locale === 'es' ? "Verificación exitosa, abriendo novedades..." : locale === 'zh' ? "验证成功，正在打开动态…" : locale === 'en' ? 'Verified. Opening your feed…' : '인증됐어요. 피드를 여는 중이에요…'));
      return;
    }
    setEmailNoticeTone('error');
    setEmailNotice(result?.message ?? ((locale === 'es' ? "Código de verificación inválido, solicítalo de nuevo." : locale === 'zh' ? "验证码无效，请重新获取。" : locale === 'en' ? 'That code is not valid. Request a new one.' : '인증 코드가 맞지 않아요. 새 코드를 요청해 주세요.')));
  }

  const demoLabel = (locale === 'es' ? "Probar sin iniciar sesión" : locale === 'zh' ? "免登录体验评价" : locale === 'en' ? 'Try a rating without signing in' : '로그인 없이 평가 체험');

  return (
    <main data-app-scroll-root className="auth-entry-screen relative mx-auto max-w-none bg-[#f9f7f2] text-[#1b1c19] shadow-2xl">
      <div className="auth-entry-backdrop" aria-hidden="true">
        <img className="auth-entry-photo" src={photo ?? fallback} onError={() => setPhoto(null)} width="640" height="800" alt="" />
      </div>

      <div className="auth-entry-screen__content relative z-10 flex min-h-full flex-col px-5 pb-6 pt-10">
        <LocalQaAccountSwitcher locale={locale} enabled={localQaEnabled} placement="splash" onSelect={onQaAccountSelect} />
        <LanguageSelect locale={locale} onChange={onLocaleChange} className="splash-language-toggle" />
        <header className="auth-entry-brand flex items-center justify-start text-left">
          {allowPreviewBypass ? <button type="button" onClick={onPreview} className="group flex items-center gap-2 rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#ecd8a8]" aria-label={(locale === 'es' ? "Vista previa de novedades sin iniciar sesión" : locale === 'zh' ? "免登录预览动态" : locale === 'en' ? 'Open feed preview without signing in' : '로그인 없이 피드 미리보기 열기')} title={(locale === 'es' ? "Vista previa de novedades" : locale === 'zh' ? "预览动态" : locale === 'en' ? 'Open feed preview' : '피드 미리보기 열기')}>
            <BrandMark variant="light" alt="" width="32" height="32" className="h-8 w-8 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-105" />
            <p lang="en" className="font-latin text-[18px] font-extrabold leading-none tracking-tight"><span className="brand-wordmark__facs">FAC</span>t.<span className="brand-wordmark__facs">S</span>mack</p>
          </button> : <div className="flex items-center gap-2 px-1 py-1">
            <BrandMark variant="light" alt="" width="32" height="32" className="h-8 w-8 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" />
            <p lang="en" className="font-latin text-[18px] font-extrabold leading-none tracking-tight"><span className="brand-wordmark__facs">FAC</span>t.<span className="brand-wordmark__facs">S</span>mack</p>
          </div>}
        </header>

        <div className="auth-entry-spacer flex-1" />

        <div className="auth-entry-actions">
        <section className="auth-entry-headline mb-4 text-center">
          <p className="font-mono text-[10px] font-bold tracking-[0.2em]">{locale === 'es' ? "Una foto, múltiples perspectivas" : locale === 'zh' ? '一张照片，多种视角' : 'YOUR LOOK, MORE VIEWS'}</p>
          <h1 id={entryIntent === 'tests' ? undefined : 'auth-sign-in-heading'} tabIndex={-1} className="mt-2 font-headline text-[28px] font-extrabold leading-tight tracking-tight">
            {(locale === 'es' ? "Mírate desde otro ángulo" : locale === 'zh' ? "从另一个角度看见自己" : locale === 'en' ? 'Ready to be seen differently?' : '오늘의 나를, 다른 시선으로 만나보세요.')}
          </h1>
        </section>

        <section id="auth-sign-in" className="splash-auth-card mx-auto w-[90%] max-w-[370px] rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 shadow-[0_14px_38px_rgba(0,0,0,0.08)] backdrop-blur-[1px]">
          {entryIntent === 'tests' && <h2 id="auth-sign-in-heading" tabIndex={-1} className="mb-2 text-center text-base font-bold text-[#1b1c19]">
            {(locale === 'es' ? "Iniciar sesión para crear un enlace de invitación" : locale === 'zh' ? "登录后创建邀请链接" : locale === 'en' ? 'Sign in to create an invitation link' : '로그인하고 초대 링크 만들기')}
          </h2>}
          {entryIntent === 'tests' && <p role="status" className="mb-3 rounded-lg bg-[#f0eee9] px-3 py-2 text-center text-xs leading-relaxed">
            {(locale === 'es' ? "Solo las fotos públicas de dos opciones admiten enlaces de invitación. Tus amigos pueden dar su opinión sin registrarse." : locale === 'zh' ? "只有公开的二选一照片支持邀请链接。朋友无需注册即可反馈。" : locale === 'en' ? 'Only public YES/NO photos support invitation links. Friends can respond without an account.' : '초대 링크는 전체 공개 YES/NO 사진에서만 만들 수 있어요. 친구는 가입 없이 의견을 남길 수 있어요.')}
          </p>}
          <p className="mb-3 text-center text-[11px] leading-relaxed text-white/75">
            {(locale === 'es' ? "Inicia sesión para valorar atuendos, sube una foto cuando quieras compartir." : locale === 'zh' ? "登录即可评价穿搭，想分享时再上传照片。" : locale === 'en' ? 'Sign in to rate a look. Share a photo when you’re ready.' : '로그인하고 먼저 평가해 보세요. 내 사진은 원할 때 올리면 돼요.')}
          </p>
          {entryIntent !== 'tests' && <div data-no-translate className="mb-2"><button type="button" onClick={onInvitationIntent} className="min-h-11 w-full px-1 text-center text-xs font-semibold text-[#735c00] underline underline-offset-2">
            {(locale === 'es' ? "Crear un enlace para recibir opiniones" : locale === 'zh' ? "创建好友可免注册评价的链接" : locale === 'en' ? 'Sign in to create a link friends can rate without an account' : '친구가 가입 없이 평가할 수 있는 링크 만들기')}
          </button><p className="text-center text-[11px] text-[#525650]">{(locale === 'es' ? "Solo fotos públicas con opciones «Sí» y «No»." : locale === 'zh' ? "仅适用于公开的二选一照片。" : locale === 'en' ? 'For public YES/NO photos only.' : '전체 공개 YES/NO 사진만 해당해요.')}</p></div>}
          <label className="mb-3 flex cursor-pointer items-start gap-2 text-left text-[10px] leading-relaxed text-white/75">
            <input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} className="mt-px h-3.5 w-3.5 shrink-0 accent-[#c52a52]" />
            <span>{(locale === 'es' ? "Confirmo que tengo al menos 14 años." : locale === 'zh' ? "我确认已年满 14 周岁。" : locale === 'en' ? 'I confirm that I am 14 years of age or older.' : '만 14세 이상임을 확인합니다.')}</span>
          </label>
          <div className="relative flex flex-col gap-2">
            <ProviderButton compact={selectedProvider !== 'google'} selected={selectedProvider === 'google'} label={isGoogleSigningIn ? ((locale === 'es' ? "Abriendo Google..." : locale === 'zh' ? "正在打开 Google…" : locale === 'en' ? 'Opening Google...' : 'Google 로그인으로 이동 중...')) : ((locale === 'es' ? "Continuar con Google" : locale === 'zh' ? "使用 Google 继续" : locale === 'en' ? 'Continue with Google' : 'Google로 계속하기'))} icon={<img src={googleLogoUrl} alt="" aria-hidden="true" className={compactIconClass(selectedProvider !== 'google')} />} onClick={startGoogleSignIn} disabled={!ageConfirmed || isGoogleSigningIn} />
            {selectedProvider === 'email' && emailOpen ? (
              <div className="relative mx-auto w-full rounded-xl border border-[#ecd8a8]/70 bg-white/[0.14] p-3 shadow-inner">
                {emailSent ? (
                  <form className="flex flex-col gap-2" onSubmit={submitCode} aria-busy={isCodeVerifying}>
                    <p className="w-full text-center text-[10px] leading-relaxed text-white/75">
                      {(locale === 'es' ? `Ingresa el código enviado a ${email} de ${EMAIL_OTP_LENGTH} dígitos.` : locale === 'zh' ? `请输入发送到 ${email} 的 ${EMAIL_OTP_LENGTH} 位验证码。` : locale === 'en' ? `Enter the ${EMAIL_OTP_LENGTH}-digit code sent to ${email}.` : `${email}로 보낸 ${EMAIL_OTP_LENGTH}자리 인증 코드를 입력해 주세요.`)}
                    </p>
                    <input required disabled={verificationCompleted} inputMode="numeric" autoComplete="one-time-code" maxLength={EMAIL_OTP_LENGTH} value={verificationCode} onChange={(event) => setVerificationCode(sanitizeEmailOtp(event.target.value))} placeholder={(locale === 'es' ? `Código de ${EMAIL_OTP_LENGTH} dígitos` : locale === 'zh' ? `${EMAIL_OTP_LENGTH} 位验证码` : locale === 'en' ? `${EMAIL_OTP_LENGTH}-digit code` : `${EMAIL_OTP_LENGTH}자리 인증 코드`)} className="h-11 w-full rounded-full border border-[#ecd8a8]/85 bg-black/15 px-4 text-center text-sm tracking-[0.2em] text-white placeholder:tracking-normal placeholder:text-white/45 outline-none focus:border-[#de3c65] disabled:cursor-not-allowed disabled:opacity-55" />
                    <button type="submit" disabled={isCodeVerifying || verificationCompleted || !isCompleteEmailOtp(verificationCode)} className="flex h-11 w-full items-center justify-center rounded-full bg-[#c52a52] px-4 text-[13px] font-extrabold text-white transition duration-150 hover:bg-[#de3c65] active:scale-95 disabled:cursor-not-allowed disabled:opacity-55">{isCodeVerifying ? ((locale === 'es' ? "Verificando..." : locale === 'zh' ? "正在验证…" : locale === 'en' ? 'Checking...' : '확인 중...')) : verificationCompleted ? ((locale === 'es' ? "Verificación exitosa" : locale === 'zh' ? "验证成功" : locale === 'en' ? 'Verified' : '인증 완료')) : ((locale === 'es' ? "Verificar código" : locale === 'zh' ? "验证验证码" : locale === 'en' ? 'Verify code' : '인증 코드 확인'))}</button>
                    <button type="button" disabled={verificationCompleted} onClick={() => { clearPendingEmailAuth(); setEmailSent(false); setVerificationCode(''); setVerificationCompleted(false); setEmailNotice(''); }} className="w-full text-center text-[10px] font-semibold text-white/80 underline underline-offset-2 disabled:pointer-events-none disabled:opacity-45">{(locale === 'es' ? "Usar otro correo electrónico" : locale === 'zh' ? "使用其他邮箱" : locale === 'en' ? 'Use another email address' : '다시 입력하기')}</button>
                  </form>
                ) : (
                  <form className="flex flex-col gap-2" onSubmit={submitEmail} aria-busy={isEmailSending}>
                    <input required disabled={isEmailSending} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={(locale === 'zh' ? "you@example.com" : locale === 'es' ? "correo@ejemplo.com" : locale === 'en' ? 'you@example.com' : '이메일 주소')} className="h-11 w-full rounded-full border border-[#ecd8a8]/85 bg-black/15 px-4 text-sm text-white placeholder:text-white/45 outline-none focus:border-[#de3c65] disabled:cursor-not-allowed disabled:opacity-55" />
                    <button type="submit" disabled={!ageConfirmed || isEmailSending} className="flex h-11 w-full items-center justify-center rounded-full bg-[#c52a52] px-4 text-[13px] font-extrabold text-white transition duration-150 hover:bg-[#de3c65] active:scale-95 active:bg-[#9f1f41] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ecd8a8] disabled:cursor-not-allowed disabled:opacity-55">{isEmailSending && <span className="material-symbols-outlined mr-1 animate-spin text-[14px]" aria-hidden="true">progress_activity</span>}{isEmailSending ? ((locale === 'es' ? "Enviando..." : locale === 'zh' ? "正在发送…" : locale === 'en' ? 'Sending...' : '인증 코드 보내는 중...')) : ((locale === 'es' ? "Enviar código de verificación" : locale === 'zh' ? "发送验证码" : locale === 'en' ? 'Send verification code' : '인증 코드 보내기'))}</button>
                  </form>
                )}
                {emailNotice && <p role={emailNoticeTone === 'error' ? 'alert' : 'status'} className={`mt-2 rounded-lg px-3 py-2 text-center text-sm font-semibold leading-relaxed ${emailNoticeTone === 'success' ? 'bg-[#e5f5ec] text-[#10462a]' : 'bg-[#fce9ee] text-[#861736]'}`}>{emailNotice}</p>}
              </div>
            ) : <ProviderButton compact={selectedProvider !== 'email'} selected={selectedProvider === 'email'} label={(locale === 'es' ? "Continuar con correo electrónico" : locale === 'zh' ? "使用邮箱继续" : locale === 'en' ? 'Continue with email' : '이메일로 계속하기')} icon="mail" onClick={openEmailSignIn} disabled={!ageConfirmed} />}
            {authUnavailable && <p role="alert" data-no-translate className="rounded-lg bg-[#fce9ee] px-3 py-2 text-center text-sm font-semibold leading-relaxed text-[#861736]">{unavailableNotice[locale] ?? unavailableNotice.en}</p>}
            {providerNotice && <p role="status" className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 w-max max-w-[94%] -translate-x-1/2 rounded-lg border border-[#ecd8a8]/65 bg-[#132438]/95 px-3 py-1.5 text-center text-[10px] font-semibold leading-relaxed text-white shadow-lg after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-x-[5px] after:border-t-[5px] after:border-x-transparent after:border-t-[#132438]/95">{providerNotice}</p>}
          </div>
          <Dialog.Root open={demoOpen} onOpenChange={(open) => {
            if (open) demoMilestones.current.clear();
            setDemoOpen(open);
          }}>
            <Dialog.Trigger type="button" className="auth-demo-trigger">{demoLabel}</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="auth-demo-overlay" />
              <Dialog.Content
                className="auth-demo-dialog"
                aria-describedby={undefined}
                onCloseAutoFocus={(event) => {
                  const action = demoExitAction.current;
                  if (!action) return;
                  event.preventDefault();
                  demoExitAction.current = null;
                  action();
                }}
              >
                <div className="auth-demo-dialog__header">
                  <Dialog.Title className="font-headline text-base font-extrabold leading-tight">
                    {(locale === 'es' ? "Probar valoración" : locale === 'zh' ? "体验评价" : locale === 'en' ? 'Try a rating' : '평가 체험')}
                  </Dialog.Title>
                  <Dialog.Close type="button" className="auth-demo-dialog__close" aria-label={(locale === 'es' ? "Cerrar prueba de valoración" : locale === 'zh' ? "关闭评价体验" : locale === 'en' ? 'Close rating practice' : '평가 체험 닫기')}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
                  </Dialog.Close>
                </div>
                <div className="auth-demo-dialog__body">
                  <RatingDemoCard locale={locale} profilePractice={profilePractice} interviewPractice={interviewPractice} datePractice={datePractice} initialAge={topic === 'age'} onPracticeOpened={(ratingType) => trackDemoMilestone('guest_demo_opened', ratingType)} onPracticeCompleted={(ratingType) => trackDemoMilestone('guest_demo_answered', ratingType)} onContinueRating={(ratingType, sample) => {
                    trackDemoMilestone('guest_demo_signin_clicked', ratingType);
                    demoExitAction.current = () => onRatingIntent(sample === 'work' ? 'work' : ratingType);
                    setDemoOpen(false);
                  }} onAskFriends={onInvitationIntent && (() => {
                    demoExitAction.current = onInvitationIntent;
                    setDemoOpen(false);
                  })} />
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <label className="mt-3 flex cursor-pointer items-start justify-center gap-1.5 text-center text-[9px] leading-relaxed text-white/60">
            <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="mt-px h-3 w-3 shrink-0 accent-[#c52a52]" />
            <span>{(locale === 'es' ? "Mantener sesión iniciada. No selecciones esto en dispositivos públicos." : locale === 'zh' ? "保持登录。请勿在公用设备上选择。" : locale === 'en' ? 'Keep me signed in. Do not use this on a shared device.' : '로그인 상태 유지 · 공용 기기에서는 선택하지 마세요.')}</span>
          </label>
          <div className="auth-entry-links mt-2 flex flex-col items-center gap-0.5 text-center text-[10px] font-medium leading-relaxed text-white/75" aria-label={(locale === 'es' ? "Enlace de la política" : locale === 'zh' ? "政策链接" : locale === 'en' ? 'Policy links' : '정책 안내 링크')}>
            <div className="flex w-full items-center justify-center gap-x-3 [&>a]:inline-flex [&>a]:min-h-6 [&>a]:items-center [&>a]:whitespace-nowrap">
            <a href={`${localeHome(locale)}?policy=terms`} onClick={(event) => { event.preventDefault(); onOpenPolicy?.('terms'); }} className="underline decoration-white/55 underline-offset-2 hover:text-white">{(locale === 'es' ? "Términos de uso" : locale === 'zh' ? "使用条款" : locale === 'en' ? 'Terms' : '이용약관')}</a>
            <a href={`${localeHome(locale)}?policy=privacy`} onClick={(event) => { event.preventDefault(); onOpenPolicy?.('privacy'); }} className="underline decoration-white/55 underline-offset-2 hover:text-white">{(locale === 'es' ? "Política de privacidad" : locale === 'zh' ? "隐私政策" : locale === 'en' ? 'Privacy' : '개인정보 처리방침')}</a>
            <a href={`${localeHome(locale)}?policy=safety`} onClick={(event) => { event.preventDefault(); onOpenPolicy?.('safety'); }} className="underline decoration-white/55 underline-offset-2 hover:text-white">{(locale === 'es' ? "Seguridad y denuncias" : locale === 'zh' ? "安全与举报" : locale === 'en' ? 'Safety & reports' : '안전·신고')}</a>
            </div>
            <div className="flex min-h-6 w-full items-center justify-center gap-x-3">
              <a href={`${localeHome(locale)}?policy=about`} onClick={(event) => { event.preventDefault(); onOpenPolicy?.('about'); }} className="inline-flex min-h-6 shrink-0 items-center whitespace-nowrap underline decoration-white/55 underline-offset-2 hover:text-white">{(locale === 'es' ? "Acerca de nosotros" : locale === 'zh' ? "关于我们" : locale === 'en' ? 'About Us' : '서비스 안내')}</a>
              <a href={`${localeHome(locale)}guides/how-to-choose-a-profile-photo`} className="inline-flex min-h-6 items-center whitespace-nowrap underline underline-offset-2">{locale === 'es' ? 'Fotos de perfil' : locale === 'zh' ? '头像指南' : locale === 'en' ? 'Photo tips' : '프사 가이드'}</a>
              <ParticipationFeedback locale={locale} className="min-w-0 min-h-6 whitespace-nowrap text-center text-[10px] leading-relaxed text-white/70 underline underline-offset-2" />
            </div>
          </div>
        </section>
        </div>
      </div>
    </main>
  );
}

/** 정의: 인증 제공자별 진입 행동을 일관된 크기·접근성으로 렌더링하는 버튼이다. */
function ProviderButton({ label, icon, onClick, compact = false, selected = false, disabled = false }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`mx-auto flex w-[92%] items-center justify-center gap-2 rounded-full border px-4 font-bold text-white shadow-sm backdrop-blur-[1px] transition-all duration-200 disabled:cursor-wait disabled:opacity-75 ${selected ? 'h-11 border-[#ecd8a8]/70 bg-white/[0.14] text-sm' : compact ? 'h-7 border-white/10 bg-white/[0.025] text-[10px] text-white/65 hover:bg-white/[0.08]' : 'h-10 border-white/15 bg-white/[0.055] text-sm hover:bg-white/[0.14]'}`}>
      {typeof icon === 'string' ? <span aria-hidden="true" className={`material-symbols-outlined text-[#ecd8a8] ${compact ? 'text-[13px]' : 'text-[17px]'}`}>{icon}</span> : icon}
      {label}
    </button>
  );
}

function compactIconClass(compact) { return `shrink-0 object-contain ${compact ? 'h-[13px] w-[13px]' : 'h-[17px] w-[17px]'}`; }
