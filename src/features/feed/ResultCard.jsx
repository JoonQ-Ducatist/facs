import { getSampleStatus, SAMPLE_STATUS } from '../../services/mockApi.js';

/** Compact result context shared by binary and numeric evaluations. */
export default function ResultCard({ locale = 'ko', card, category, total = 0, color, sampleStatus, boostRequested = false, onBoost, onStartUpload, uploadLabel, children }) {
  const korean = locale !== 'en';
  const status = sampleStatus ?? getSampleStatus(total);
  const statusLabel = (statusLabels[locale] ?? statusLabels.en)[status];
  const boostLabel = (locale === 'es' ? "Solicitar más opiniones" : locale === 'zh' ? "征求更多意见" : korean ? '더 많은 사람에게 물어보기' : 'Ask more people');
  const boostStatusLabel = (locale === 'es' ? "Mostrando a más personas" : locale === 'zh' ? "正在展示给更多人" : korean ? '더 많은 사람에게 보여주고 있어요' : 'Showing this to more people');
  const categoryLabel = category?.label ?? card?.category ?? ((locale === 'es' ? "Resultados" : locale === 'zh' ? "结果" : korean ? '결과' : 'Result'));
  const cardLabel = (locale === 'es' ? `${categoryLabel} resultados de valoración` : locale === 'zh' ? `${categoryLabel}评价结果` : korean ? `${categoryLabel} 평가 결과` : `${categoryLabel} result`);
  const sampleCount = (locale === 'es' ? `( ${total.toLocaleString()} valoraciones)` : locale === 'zh' ? `（${total.toLocaleString()} 次评价）` : korean ? `(${total.toLocaleString()}명)` : `(${total.toLocaleString()} ${total === 1 ? 'rating' : 'ratings'})`);
  const hasMedia = Boolean(card?.media?.[0]?.url || card?.imageUrl);

  return <article className="feed-result mb-2.5 rounded-xl border border-white/30 bg-[#061225]/80 p-2.5 shadow-[0_8px_24px_rgba(0,0,0,.18)] backdrop-blur-[1px]" aria-label={cardLabel} data-result-card>
    <div className="feed-result__meta mb-1.5"><span className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold text-white"><strong className="text-sm font-extrabold text-[#fff4bc]">{sampleCount}</strong><span>{statusLabel}</span></span><span className="sr-only">{cardLabel}{hasMedia ? ((locale === 'es' ? " · Contenido multimedia disponible" : locale === 'zh' ? " · 可查看照片或视频" : korean ? ' 사진 포함' : ' media available')) : ''}</span></div>
    {children}
    {total > 0 && status === SAMPLE_STATUS.INSUFFICIENT && <p className="mt-1 text-[11px] leading-snug text-white/90">{{ ko: "적은 표본의 초기 의견이에요.", en: "Early feedback from a small sample.", zh: "样本较少，仅供参考。", es: "Opinión inicial con una muestra pequeña." }[locale]}</p>}
    {boostRequested && <p className="feed-result__boost-status mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-white/85"><span className="material-symbols-outlined text-[13px]" aria-hidden="true">check_circle</span>{boostStatusLabel}</p>}
    {(onBoost || onStartUpload) && <div className="feed-result__actions mt-1.5 flex items-center"><div className="feed-result__secondary flex items-center gap-2">{onBoost && <button type="button" onClick={onBoost} className="feed-result__boost rounded-md border px-1.5 py-0.5 text-[10px] font-bold" style={{ color, borderColor: `${color}aa`, backgroundColor: `${color}20` }}>{boostLabel}</button>}{onStartUpload && <button type="button" onClick={onStartUpload} className="feed-result__self inline-flex items-center gap-1 rounded-full border border-white/35 bg-white/10 px-2 py-1 text-[10px] font-bold text-white"><span className="material-symbols-outlined text-[12px]" aria-hidden="true">add_a_photo</span>{uploadLabel ?? ((locale === 'es' ? "También quiero pedir una opinión" : locale === 'zh' ? "我也想征求意见" : korean ? '나도 평가받기' : 'Get feedback too'))}</button>}</div></div>}
  </article>;
}

const statusLabels = {
  ko: { [SAMPLE_STATUS.INSUFFICIENT]: '표본 수집 중', [SAMPLE_STATUS.EARLY_SIGNAL]: '초기 경향', [SAMPLE_STATUS.BASE_RESULT]: '현재 결과', [SAMPLE_STATUS.EXPANDED_SAMPLE]: '확장 표본' },
  en: { [SAMPLE_STATUS.INSUFFICIENT]: 'Collecting ratings', [SAMPLE_STATUS.EARLY_SIGNAL]: 'Early signal', [SAMPLE_STATUS.BASE_RESULT]: 'Current result', [SAMPLE_STATUS.EXPANDED_SAMPLE]: 'Expanded sample' },
  zh: { [SAMPLE_STATUS.INSUFFICIENT]: '正在收集评价', [SAMPLE_STATUS.EARLY_SIGNAL]: '初步趋势', [SAMPLE_STATUS.BASE_RESULT]: '当前结果', [SAMPLE_STATUS.EXPANDED_SAMPLE]: '扩大样本' },
  es: { [SAMPLE_STATUS.INSUFFICIENT]: 'Recopilando valoraciones', [SAMPLE_STATUS.EARLY_SIGNAL]: 'Tendencia inicial', [SAMPLE_STATUS.BASE_RESULT]: 'Resultado actual', [SAMPLE_STATUS.EXPANDED_SAMPLE]: 'Muestra ampliada' },
};
