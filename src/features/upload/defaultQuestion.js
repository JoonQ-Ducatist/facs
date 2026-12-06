export function defaultQuestion(locale, evaluationType, comparisonMode) {
  if (locale === 'es') {
    if (comparisonMode === 'A_B') return '¿Qué foto prefieres, A o B?';
    if (evaluationType === 'NUMERIC_AGE') return '¿Qué edad aparento?';
    return '¿Da una buena primera impresión esta foto?';
  }
  if (locale === 'zh') {
    if (comparisonMode === 'A_B') return 'A 和 B，你更喜欢哪张照片？';
    if (evaluationType === 'NUMERIC_AGE') return '我看起来几岁？';
    return '这张照片给你的第一印象好吗？';
  }
  const en = locale === 'en';
  if (comparisonMode === 'A_B') return en ? 'Which photo do you prefer: A or B?' : 'A와 B 중 어떤 사진이 더 좋은가요?';
  if (evaluationType === 'NUMERIC_AGE') return en ? 'How old do I look?' : '사람들은 저를 몇 살로 볼까요?';
  return en ? 'Does this photo make a good impression?' : '호감과 신뢰감을 평가해 주세요.';
}
