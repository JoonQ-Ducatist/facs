import { useState } from 'react';

export default function AgeVotePanel({ locale, card, color, onVote, disabled = false, showQuestion = true }) {
  const en = locale === 'en';
  const min = card.ageMin ?? 18;
  const max = card.ageMax ?? 99;
  const [selectedAge, setSelectedAge] = useState(null);
  const sliderAge = selectedAge ?? Math.round((min + max) / 2);
  const selectDisabled = disabled || selectedAge === null;
  const sliderProgress = selectedAge === null || max === min ? 0 : 100 * (selectedAge - min) / (max - min);

  function selectAge(value) {
    setSelectedAge(Math.min(max, Math.max(min, Number(value))));
  }

  return <div data-no-translate className="age-vote-panel rounded-xl border border-white/30 bg-[#061225]/60 px-2.5 py-1.5">
    {showQuestion && <p className="mb-1 text-center text-xs font-semibold text-white">{(locale === 'es' ? "¿Qué edad aparenta esta persona?" : locale === 'zh' ? "这位看起来几岁？" : en ? 'How old does this person look?' : '몇 살로 보이나요?')}</p>}
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={() => selectAge(sliderAge - 1)} disabled={disabled || sliderAge <= min} aria-label={(locale === 'es' ? "Disminuir un año" : locale === 'zh' ? "年龄减一岁" : en ? 'Decrease age by one' : '예상 나이 한 살 낮추기')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/35 text-white disabled:opacity-35">−</button>
      <input type="range" disabled={disabled} min={min} max={max} step="1" value={sliderAge} onChange={(event) => selectAge(event.target.value)} onPointerDown={(event) => event.stopPropagation()} onPointerMove={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()} aria-label={(locale === 'es' ? "Edad estimada" : locale === 'zh' ? "预估年龄" : en ? 'Estimated age' : '예상 나이 선택')} aria-valuetext={selectedAge === null ? ((locale === 'es' ? "Aún no se ha seleccionado la edad" : locale === 'zh' ? "尚未选择年龄" : en ? 'No age selected' : '아직 선택하지 않음')) : ((locale === 'es' ? `${selectedAge} años` : locale === 'zh' ? `${selectedAge} 岁` : en ? `${selectedAge} years` : `${selectedAge}세`))} className="age-vote-slider min-h-11 min-w-0 flex-1" style={{ accentColor: color, '--age-progress': `${sliderProgress}%` }} />
      <button type="button" onClick={() => selectAge(sliderAge + 1)} disabled={disabled || sliderAge >= max} aria-label={(locale === 'es' ? "Aumentar un año" : locale === 'zh' ? "年龄加一岁" : en ? 'Increase age by one' : '예상 나이 한 살 높이기')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/35 text-white disabled:opacity-35">+</button>
      <button
        type="button"
        disabled={selectDisabled}
        onClick={() => { if (!selectDisabled) onVote(selectedAge); }}
        className="min-h-11 shrink-0 rounded-lg border border-transparent px-2 text-xs font-bold text-[#051424] disabled:cursor-not-allowed disabled:border-outline disabled:bg-primary-container disabled:text-surface-container-highest"
        style={selectDisabled ? undefined : { backgroundColor: color }}
      >{(locale === 'es' ? "Confirmar" : locale === 'zh' ? "确认" : en ? 'Select' : '선택')}</button>
    </div>
    <output className="block text-center text-xs text-white">{selectedAge === null ? ((locale === 'es' ? "Arrastra el control deslizante o toca los botones de más y menos para seleccionar." : locale === 'zh' ? "拖动滑块或点按加减按钮选择。" : en ? 'Move the slider or tap + or − to choose.' : '막대를 움직이거나 +, −를 눌러 선택하세요.')) : ((locale === 'es' ? `${selectedAge} años` : locale === 'zh' ? `${selectedAge} 岁` : en ? `${selectedAge} years` : `${selectedAge}세`))}</output>
  </div>;
}
