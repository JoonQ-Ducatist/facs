import { isAnalyticsQaSession } from '../../services/analyticsAudience.js';

export function referralSample(search, type) {
  const query = new URLSearchParams(search);
  const source = query.get('utm_source');
  const campaign = query.get('utm_campaign');
  const medium = query.get('utm_medium');
  if (type === 'outfit' && source === 'free5' && medium === 'banner'
    && campaign === 'guest_outfit_20261220' && query.get('demo') === 'outfit') {
    return { source, sample: 'work' };
  }
  if (type === 'profile' && ['ignlab', 'freenosignup'].includes(source)
    && medium === 'directory' && campaign === 'profile_tools_20261230' && query.get('demo') === 'profile') {
    const crop = query.get('crop');
    return { source, sample: 'profile-' + (['close','wide'].includes(crop) ? crop : 'default') };
  }
  return null;
}

export async function recordSample(referral, choice) {
  const preview = isAnalyticsQaSession() || window.__facsAnalyticsBlocked !== false
    || new URLSearchParams(window.location.search).get('authPreview') === '1';
  const key = 'facs_sample_' + referral.sample;
  const visitor = preview ? crypto.randomUUID() : localStorage.getItem(key) || crypto.randomUUID();
  if (!preview) localStorage.setItem(key, visitor);
  const response = await fetch('/api/growth', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'referral-sample', ...referral, visitor, choice, preview }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw Error('Sample unavailable');
  return data;
}

export function sampleMessage(locale, result, labels) {
  const messages = {
    ko: ['익명 투표 · 이 브라우저에서 예시별 첫 답변만 집계해요.', '집계 중…', '저장을 확인하지 못했어요. 다시 시도해 주세요.', '체험용 답변은 집계하지 않아요.', '예시 투표', '건'],
    en: ['Anonymous poll. Only your first answer per sample on this browser counts.', 'Counting…', 'Not saved. Please try again.', 'Practice only. Not counted.', 'Sample votes', ''],
    zh: ['匿名投票。每张示例照片只统计本浏览器的首次选择。', '统计中…', '未保存，请重试。', '体验答案不计入统计。', '示例投票', '票'],
    es: ['Voto anónimo. Solo cuenta la primera respuesta por ejemplo en este navegador.', 'Contando…', 'No se guardó. Vuelve a intentarlo.', 'Esta respuesta no se cuenta.', 'Votos de prueba', ''],
  };
  const copy = messages[locale] || messages.en;
  if (!result) return copy[0];
  if (result.pending) return copy[1];
  if (result.failed) return copy[2];
  if (result.preview) return copy[3];
  const total = copy[4] + ' · ' + result.total + copy[5];
  return result.total < 5 ? total : total + ' · ' + labels.yes + ' ' + result.yes + ' / ' + labels.no + ' ' + (result.total - result.yes);
}
