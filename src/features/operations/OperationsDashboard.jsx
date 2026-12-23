import ActivationInsights from '../growth/ActivationInsights.jsx';
import IntegrationMetrics from '../growth/IntegrationMetrics.jsx';
import { useEffect, useRef, useState } from 'react';
import SurfaceCard from '../../components/ui/SurfaceCard.jsx';
import { getOperationalWindow } from '../../services/operationsMetricsApi.js';

const copy = {
  ko: { title: '사용자 활동 분석', back: '프로필로', period: '집계 기간', hours: '직전 24시간', days: n => `최근 ${n}일`,
    scope: '관리자·운영팀·알려진 QA 및 데모 계정의 활동 제외', legacy: n => `분류 불가 과거 이벤트 ${n}건 제외`,
    sessions: '익명 방문 세션', accounts: '신규 일반회원', votes: '저장 평가', posts: '신규 공개 게시물', comments: '댓글', accountUnit: '계정', eventUnit: '건', sessionUnit: '세션',
    milestones: '서비스 활동 단계', independent: '각 항목은 독립 이벤트 건수입니다. 순차 전환율은 아래 GA4 경로에서 확인할 수 있습니다.', auth: '인증 완료 진입', first: '첫 평가 저장', upload: '업로드 화면 열기', media: '사진·영상 선택', attempt: '게시 시도', published: '게시 완료', result: '결과 확인',
    loading: '집계를 불러오는 중…', failed: '집계 조회 실패', unavailable: '관리자 제외 집계 미확인', retry: '다시 조회', missing: '미확인', checked: '집계 기간 (KST)', notes: '세션 수는 계정 수 및 실제 사람 수와 다릅니다. GA4는 별도로 완료된 날짜를 집계합니다.' },
  en: { title: 'User activity analytics', back: 'Profile', period: 'Report period', hours: 'Last 24 hours', days: n => `Last ${n} days`,
    scope: 'Excludes administrators, operators, and known QA and demo accounts', legacy: n => `${n} unclassified historical events excluded`,
    sessions: 'Anonymous visit sessions', accounts: 'New ordinary accounts', votes: 'Saved votes', posts: 'New public posts', comments: 'Comments', accountUnit: 'accounts', eventUnit: 'events', sessionUnit: 'sessions',
    milestones: 'Product activities', independent: 'Each row counts independent events. See the GA4 journeys below for sequential conversion.', auth: 'Authenticated entries', first: 'First saved ratings', upload: 'Upload opened', media: 'Media selected', attempt: 'Publish attempted', published: 'Publish completed', result: 'Results viewed',
    loading: 'Loading metrics…', failed: 'Could not load metrics', unavailable: 'Internal-excluded metrics unverified', retry: 'Retry', missing: 'Unverified', checked: 'Reporting window (KST)', notes: 'Sessions differ from accounts and actual people. GA4 reports completed days separately.' },
  zh: { title: '用户活动分析', back: '返回个人主页', period: '统计期间', hours: '过去24小时', days: n => `过去${n}天`,
    scope: '排除管理员、运营团队及已知测试和示例账号的活动', legacy: n => `已排除 ${n} 次无法分类的历史事件`,
    sessions: '匿名访问会话', accounts: '新增普通账号', votes: '已保存评价', posts: '新公开帖子', comments: '评论', accountUnit: '账号', eventUnit: '次', sessionUnit: '会话',
    milestones: '服务活动阶段', independent: '各项为独立事件次数。顺序转化请查看下方 GA4 路径。', auth: '登录完成', first: '首次保存评价', upload: '打开上传页面', media: '选择照片或视频', attempt: '尝试发布', published: '发布完成', result: '查看结果',
    loading: '正在加载数据…', failed: '加载数据失败', unavailable: '尚未确认排除内部活动的数据', retry: '重新查询', missing: '未确认', checked: '统计期间（KST）', notes: '会话数与账号数、实际人数不同。GA4 单独统计已结束的日期。' },
  es: { title: 'Análisis de actividad', back: 'Perfil', period: 'Período', hours: 'Últimas 24 horas', days: n => `Últimos ${n} días`,
    scope: 'Excluye a administradores, operadores y cuentas conocidas de prueba y demostración', legacy: n => `${n} eventos históricos sin clasificar excluidos`,
    sessions: 'Sesiones anónimas de visita', accounts: 'Nuevas cuentas regulares', votes: 'Valoraciones guardadas', posts: 'Nuevas publicaciones públicas', comments: 'Comentarios', accountUnit: 'cuentas', eventUnit: 'eventos', sessionUnit: 'sesiones',
    milestones: 'Actividades del servicio', independent: 'Cada fila cuenta eventos independientes. Consulta las rutas de GA4 para ver la conversión secuencial.', auth: 'Accesos autenticados', first: 'Primeras valoraciones guardadas', upload: 'Pantalla de subida abierta', media: 'Archivos elegidos', attempt: 'Intento de publicación', published: 'Publicación completada', result: 'Resultados vistos',
    loading: 'Cargando métricas…', failed: 'No se pudieron cargar las métricas', unavailable: 'Exclusión interna sin verificar', retry: 'Reintentar', missing: 'Sin verificar', checked: 'Período (KST)', notes: 'Las sesiones difieren de las cuentas y las personas. GA4 informa por separado de días completos.' },
};

export default function OperationsDashboard({ locale = 'ko', sessionKey = '', onBack }) {
  const t = copy[locale] ?? copy.en;
  const [days, setDays] = useState(30);
  const [selected, setSelected] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const cache = useRef(new Map());
  const format = number => number == null ? t.missing : Number(number).toLocaleString(locale);
  const timestamp = value => value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(value)) : t.missing;
  useEffect(() => {
    let active = true;
    const key = `${sessionKey}:${days}`;
    setFailed(false);
    const saved = cache.current.get(key);
    if (saved) { setSelected({ key, data: saved }); return; }
    getOperationalWindow(days).then(r => {
      if (!active) return;
      if (r.error) { setFailed(true); return; }
      cache.current.set(key, r.data);
      setSelected({ key, data: r.data });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [sessionKey, days, retry]);
  const raw = selected?.key === `${sessionKey}:${days}` ? selected.data : null;
  const m = raw?.exclusion_policy==='internal-excluded-v1' ? raw : null;
  const period = days === 1 ? t.hours : t.days(days);
  const metricRows = m ? [
    [t.sessions, m.unique_visitors, t.sessionUnit], [t.accounts, m.new_members, t.accountUnit],
    [t.votes, m.votes, t.eventUnit], [t.posts, m.published_posts, t.eventUnit], [t.comments, m.comments, t.eventUnit],
  ] : [];
  const activities = m ? [[t.auth, m.signups_completed], [t.first, m.first_votes], [t.upload, m.upload_opens], [t.media, m.media_selections], [t.attempt, m.publish_attempts], [t.published, m.uploads_completed], [t.result, m.results_viewed]] : [];
  return <section data-no-translate className="operations-dashboard w-full space-y-4 px-3 pb-6 pt-3 sm:px-0" aria-labelledby="operations-title">
    <div className="flex items-center justify-between gap-3">
      <h1 id="operations-title" className="font-headline text-xl font-bold">{t.title}</h1>
      <button type="button" onClick={onBack} className="min-h-11 rounded-lg border border-[#d7d1c5] px-3 text-sm font-semibold">{t.back}</button>
    </div>
    <p className="rounded-lg border border-[#c7ded6] bg-[#edf6f0] px-3 py-2 text-sm font-semibold text-[#155b58]">{t.scope}</p>
    <div role="tablist" aria-label={t.period} className="flex flex-wrap gap-2">
      {[1,7,30].map(n => <button type="button" role="tab" id={`journey-tab-${n}`} key={n} aria-selected={days === n} aria-controls="journey-period-panel" onClick={() => setDays(n)} className={`min-h-11 rounded-lg border px-3 text-sm font-bold ${days === n ? 'border-[#a91e49] bg-[#f6e2e9] text-[#891a3c]' : 'border-[#d7d1c5] bg-white text-[#525650]'}`}>{n === 1 ? t.hours : t.days(n)}</button>)}
    </div>
    <div id="journey-period-panel" role="tabpanel" aria-labelledby={`journey-tab-${days}`} aria-busy={!raw && !failed} className="space-y-3">
      {failed ? <SurfaceCard className="p-4"><p role="alert">{t.failed}</p><button type="button" onClick={() => setRetry(v => v + 1)} className="min-h-11 underline">{t.retry}</button></SurfaceCard> : raw && !m ? <SurfaceCard className="p-4"><p role="status">{t.unavailable}</p></SurfaceCard> : !m ? <SurfaceCard className="p-4"><p role="status">{t.loading}</p></SurfaceCard> : <>
        <p className="text-sm text-[#525650]">{t.checked} · {period}<br />{timestamp(m.window_started_at)} – {timestamp(m.generated_at)} · {t.legacy(format(m.unclassified_events))}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{metricRows.map(([label, value, unit]) => <SurfaceCard key={label} className="min-w-0 p-3"><p className="text-sm text-[#525650]">{label}</p><strong className="my-1 block text-2xl font-bold tabular-nums">{format(value)}</strong><span className="text-xs text-[#525650]">{unit}</span></SurfaceCard>)}</div>
        <SurfaceCard className="space-y-3 p-4"><h2 className="text-base font-bold">{t.milestones}</h2><p className="text-sm text-[#525650]">{t.independent}</p><dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm">{activities.map(([label, value]) => <div key={label} className="contents"><dt>{label}</dt><dd className="text-right font-semibold tabular-nums">{format(value)} {t.eventUnit}</dd></div>)}</dl></SurfaceCard>
        <p className="text-sm text-[#525650]">{t.notes}</p>
      </>}
    </div>
    <ActivationInsights locale={locale} days={days === 1 ? 7 : days} />
    <IntegrationMetrics locale={locale} />
  </section>;
}
