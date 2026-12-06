export function isComparison(card){return card?.comparisonMode==='A_B';}
export const CHINESE_RATING_CHOICES = {
  general: ['是的', '不是'],
  outfit: ['这套可以', '换套试试'],
  profile: ['这张可以', '换张试试'],
};

export const SPANISH_RATING_CHOICES = {
  general: ['Sí', 'No'],
  outfit: ['Sí, queda bien', 'Otro atuendo'],
  profile: ['Sí, funciona', 'Otra foto'],
};

export function binaryLabels(card, locale) {
  if (isComparison(card)) return ['A', 'B'];
  if (locale === 'es') return SPANISH_RATING_CHOICES.general;
  return locale === 'zh' ? CHINESE_RATING_CHOICES.general : ['YES', 'NO'];
}
export function validateComparison(mode,media,evaluationType){
 return mode!=='A_B'||(evaluationType!=='NUMERIC_AGE'&&Array.isArray(media)&&media.length===2&&media.every(m=>m.type==='image'));
}
