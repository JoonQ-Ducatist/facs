import { entryUrl } from '../features/feedback/entryIntent.js';
import { trackGa4Event } from './ga4.js';

const copy = {
  ko: ['이 사진, 업무용 프로필에 어울리나요?', '어울려요', '다른 사진이 좋아요', '체험 답변은 저장되지 않아요.', '로그인하고 다음 사진 평가하기'],
  en: ['Would this work as a professional profile photo?', 'It works', 'I’d choose another', 'Practice answers aren’t saved.', 'Sign in to rate another photo'],
  zh: ['这张照片适合做工作头像吗？', '适合', '换一张更好', '体验答案不会保存。', '登录后评价下一张'],
  es: ['¿Usarías esta foto para tu perfil profesional?', 'Sí', 'Elegiría otra', 'La respuesta de prueba no se guarda.', 'Inicia sesión para valorar otra foto'],
};

export function showGuidePractice(figure, locale, link, ready) {
  const [question, yes, no, notice, continueLabel] = copy[locale] ?? copy.en;
  const panel = document.createElement('section');
  panel.className = 'guide-practice';
  const title = document.createElement('h2');
  title.textContent = question;
  const options = document.createElement('div');
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', question);
  const info = document.createElement('p');
  info.textContent = notice;
  info.setAttribute('role', 'status');
  const next = document.createElement('a');
  next.className = 'cta';
  next.textContent = continueLabel;
  const destination = new URL(entryUrl('rate-profile', locale), window.location.origin);
  const source = new URL(link.href);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'locale']) {
    if (source.searchParams.has(key)) destination.searchParams.set(key, source.searchParams.get(key));
  }
  next.href = destination.href;
  next.hidden = true;
  let answered = false;
  const record = name => ready.then(() => trackGa4Event(name, { locale, ratingType: 'profile' })).catch(() => {});
  for (const label of [yes, no]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      for (const choice of options.children) choice.setAttribute('aria-pressed', String(choice === button));
      info.textContent = label + ' · ' + notice;
      next.hidden = false;
      if (!answered) record('guide_practice_answered');
      answered = true;
    });
    options.append(button);
  }
  next.addEventListener('click', () => record('guide_practice_signin'));
  panel.append(title, options, info, next);
  figure.after(panel);
}
