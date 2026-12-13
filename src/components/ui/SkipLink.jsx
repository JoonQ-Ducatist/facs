import { uiText } from '../../services/uiText.js';

export default function SkipLink({ locale = 'ko' }) {
  return <a href="#main-content" className="skip-link">{uiText(locale, '본문으로 바로가기')}</a>;
}
