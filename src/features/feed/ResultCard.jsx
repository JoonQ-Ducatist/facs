import { Camera } from 'lucide-react';
import { getSampleStatus, SAMPLE_STATUS } from '../../services/mockApi.js';

/** Compact result context shared by binary and numeric evaluations. */
export default function ResultCard({ locale = 'ko', card, category, total = 0, sampleStatus, boostRequested = false, children }) {
  const korean = locale !== 'en';
  const status = sampleStatus ?? getSampleStatus(total);
  const statusLabel = total === 0 ? ({ ko: "표본 수집 중", en: "Collecting ratings", zh: "正在收集评价", es: "Recopilando valoraciones" }[locale] ?? "Collecting ratings") : (statusLabels[locale] ?? statusLabels.en)[status];
  const boostStatusLabel = (locale === 'es' ? "Mostrando a más personas" : locale === 'zh' ? "正在展示给更多人" : korean ? '더 많은 사람에게 보여주고 있어요' : 'Showing this to more people');
  const categoryLabel = category?.label ?? card?.category ?? ((locale === 'es' ? "Resultados" : locale === 'zh' ? "结果" : korean ? '결과' : 'Result'));
  const cardLabel = (locale === 'es' ? `${categoryLabel} resultados de valoración` : locale === 'zh' ? `${categoryLabel}评价结果` : korean ? `${categoryLabel} 평가 결과` : `${categoryLabel} result`);
  const sampleCount = (locale === 'es' ? `${total.toLocaleString(locale)} valoraciones` : locale === 'zh' ? `${total.toLocaleString(locale)} 次评价` : korean ? `${total.toLocaleString(locale)}명` : `${total.toLocaleString(locale)} ${total === 1 ? 'rating' : 'ratings'}`);
  const hasMedia = Boolean(card?.media?.[0]?.url || card?.imageUrl);

  return <section data-no-translate className="feed-result" aria-label={cardLabel} data-result-card>
    <div className="feed-result__meta"><span><strong>{sampleCount}</strong> · {statusLabel}</span><span className="sr-only">{cardLabel}{hasMedia ? ((locale === 'es' ? " · Contenido multimedia disponible" : locale === 'zh' ? " · 可查看照片或视频" : korean ? ' 사진 포함' : ' media available')) : ''}</span></div>
    {children}
    {boostRequested && <p className="feed-result__boost-status mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-white/85"><span className="material-symbols-outlined text-[13px]" aria-hidden="true">check_circle</span>{boostStatusLabel}</p>}
  </section>;
}

/** Rated actions live beneath the photo, retaining the server-provided capabilities. */
export function ResultActions({ locale, onBoost, onStartUpload, onInvite, uploadLabel }) {
  const boostLabel = { ko: '더 많은 사람에게 물어보기', en: 'Ask more people', zh: '征求更多意见', es: 'Solicitar más opiniones' }[locale];
  return <>
    {onBoost && <button type="button" onClick={onBoost} className="feed-result__boost">{boostLabel}</button>}
    {onInvite && <button type="button" onClick={onInvite} className="feed-result__self"><span className="material-symbols-outlined text-[17px]" aria-hidden="true">link</span>{{ko:'친구에게 물어보기',en:'Ask friends',zh:'请朋友评价',es:'Pedir opinión a amigos'}[locale]}</button>}
    {onStartUpload && <button type="button" onClick={onStartUpload} className="feed-result__self"><Camera size={17} aria-hidden="true" />{uploadLabel}</button>}
  </>;
}

const statusLabels = {
  ko: { [SAMPLE_STATUS.INSUFFICIENT]: '초기 의견 · 표본 부족', [SAMPLE_STATUS.EARLY_SIGNAL]: '초기 경향', [SAMPLE_STATUS.BASE_RESULT]: '현재 결과', [SAMPLE_STATUS.EXPANDED_SAMPLE]: '확장 표본' },
  en: { [SAMPLE_STATUS.INSUFFICIENT]: 'Early feedback · Small sample', [SAMPLE_STATUS.EARLY_SIGNAL]: 'Early signal', [SAMPLE_STATUS.BASE_RESULT]: 'Current result', [SAMPLE_STATUS.EXPANDED_SAMPLE]: 'Expanded sample' },
  zh: { [SAMPLE_STATUS.INSUFFICIENT]: '初期意见 · 样本较少', [SAMPLE_STATUS.EARLY_SIGNAL]: '初步趋势', [SAMPLE_STATUS.BASE_RESULT]: '当前结果', [SAMPLE_STATUS.EXPANDED_SAMPLE]: '扩大样本' },
  es: { [SAMPLE_STATUS.INSUFFICIENT]: 'Opinión inicial · Muestra pequeña', [SAMPLE_STATUS.EARLY_SIGNAL]: 'Tendencia inicial', [SAMPLE_STATUS.BASE_RESULT]: 'Resultado actual', [SAMPLE_STATUS.EXPANDED_SAMPLE]: 'Muestra ampliada' },
};
