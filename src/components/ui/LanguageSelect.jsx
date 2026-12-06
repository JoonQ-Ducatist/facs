import { AVAILABLE_LOCALES, localeTag } from '../../services/locale.js';

const labels = { ko: '한국어', en: 'English', zh: '简体中文', es: 'Español' };
const markers = { ko: '가', en: 'EN', zh: '中', es: 'ES' };
const accessibleLabels = { ko: '표시 언어', en: 'Display language', zh: '显示语言', es: 'Idioma de la interfaz' };

export default function LanguageSelect({ locale, onChange, className = '' }) {
  return <label className={`locale-picker ${className}`}>
    <span className="locale-picker__face" aria-hidden="true">
      {markers[locale]}<span className="locale-picker__arrow" />
    </span>
    <select aria-label={accessibleLabels[locale]} value={locale} onChange={event => onChange(event.target.value)}>
      {AVAILABLE_LOCALES.map(code => <option key={code} value={code} lang={localeTag(code)}>{labels[code]}</option>)}
    </select>
  </label>;
}
