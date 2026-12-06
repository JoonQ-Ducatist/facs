/** Formats a server publication timestamp without trusting the device clock for storage. */
export function formatPublishedTime(publishedAt, { locale = 'ko', now = Date.now() } = {}) {
  const timestamp = Date.parse(publishedAt ?? '');
  if (!Number.isFinite(timestamp)) return '';
  const elapsedMs = Math.max(0, now - timestamp);
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);
  if (elapsedMinutes < 1) return locale === 'es' ? "Ahora mismo" : locale === "zh" ? "刚刚" : locale === 'en' ? 'just now' : '방금 전';
  if (elapsedMinutes < 60) return locale === 'es' ? `Hace ${elapsedMinutes} minutos` : locale === "zh" ? `${elapsedMinutes} 分钟前` : locale === 'en' ? `${elapsedMinutes}m ago` : `${elapsedMinutes}분 전`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return locale === 'es' ? `Hace ${elapsedHours} horas` : locale === "zh" ? `${elapsedHours} 小时前` : locale === 'en' ? `${elapsedHours}h ago` : `${elapsedHours}시간 전`;
  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 7) return locale === 'es' ? `Hace ${elapsedDays} días` : locale === "zh" ? `${elapsedDays} 天前` : locale === 'en' ? `${elapsedDays}d ago` : `${elapsedDays}일 전`;
  return new Intl.DateTimeFormat(locale === 'es' ? 'es' : locale === 'zh' ? 'zh-CN' : locale === 'en' ? 'en-US' : 'ko-KR', { month: 'short', day: 'numeric' }).format(timestamp);
}
