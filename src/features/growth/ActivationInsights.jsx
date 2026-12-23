import { uiText } from '../../services/uiText.js';
import { useState } from 'react';
import { growthRequest } from '../../services/growthApi.js';

const guideLabels = {
  comparison_guide_viewed: { ko: '비교 가이드 방문', en: 'Comparison guide views', zh: '比较指南访问', es: 'Visitas a la guía comparativa' },
  comparison_guide_practice_clicked: { ko: '비교 가이드에서 체험 열기', en: 'Comparison guide practice clicks', zh: '从比较指南打开体验', es: 'Aperturas de prueba desde la comparativa' },
  date_guide_viewed: { ko: "소개팅 코디 가이드 방문", en: "First-date guide views", zh: "约会穿搭指南访问", es: "Visitas a la guía de primera cita" },
  date_guide_practice_clicked: { ko: "소개팅 가이드에서 체험 열기", en: "First-date guide practice clicks", zh: "从约会穿搭指南打开体验", es: "Aperturas de la prueba desde la guía de primera cita" },
  interview_guide_viewed: { ko: "면접 가이드 방문", en: "Interview guide views", zh: "面试指南访问", es: "Visitas a la guía de entrevistas" },
  interview_guide_practice_clicked: { ko: "면접 가이드에서 체험 열기", en: "Interview guide practice clicks", zh: "从面试指南打开体验", es: "Aperturas de la prueba desde la guía de entrevistas" },
};

const labels = {
  profile_guide_viewed: ['가이드 방문', 'Guide views'],
  profile_guide_practice_clicked: ['가이드에서 체험 열기', 'Guide-to-practice clicks'],
  guest_demo_opened: ['비로그인 체험 열기', 'Guest practice opens'],
  guest_demo_answered: ['비로그인 체험 답변', 'Guest practice answers'],
  guest_demo_signin_clicked: ['체험 후 로그인 안내 클릭', 'Sign-in clicks after practice'],
  first_vote: ['첫 저장 평가', 'First saved ratings'],
  rating_followup_opened: ['후속 사진 보기', 'Follow-up photo opens'],
  rating_followup_unavailable: ['평가할 후속 사진 없음', 'No follow-up photo available'],
  rating_followup_saved: ['후속 평가 저장', 'Saved follow-up ratings'],
  authenticated_entry: ['인증 완료 진입', 'Authenticated entry'],
  vote_completed: ['평가 저장', 'Saved ratings'],
  rating_feed_viewed: ['평가 피드 보기', 'Rating feed views'],
  rating_prompt_started: ['평가 시작', 'Rating started'],
  rating_vote_saved: ['피드 평가 저장', 'Saved feed ratings'],
  rating_skipped: ['사진 건너뛰기', 'Skipped photos'],
  upload_opened: ['업로드 화면 열기', 'Upload opened'],
  media_selected: ['사진·영상 선택', 'Media selected'],
  publish_attempted: ['게시 시도', 'Publish attempted'],
  upload_completed: ['게시 완료', 'Publish completed'],
  result_viewed: ['결과 확인', 'Results viewed'],
};

const contextLabels = {
  ko: ['한국어', 'Korean'], en: ['영어', 'English'], zh: ['중국어(간체)', 'Simplified Chinese'], es: ['스페인어', 'Spanish'], outfit: ['코디', 'Outfit'],
  profile: ['프로필', 'Profile'], age: ['나이', 'Age'], other: ['기타', 'Other'],
};

function Counts({ rows, value }) {
  return <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
    {rows.map(([label, count]) => <div key={label} className="contents">
      <dt>{label}</dt><dd className="m-0 text-right font-semibold tabular-nums">{value(count)}</dd>
    </div>)}
  </dl>;
}

function detailRows(data) {
  const groups = new Map();
  for (const row of data ?? []) {
    const key = JSON.stringify([row.source, row.campaign]);
    if (!groups.has(key)) groups.set(key, { source: row.source, campaign: row.campaign, rows: [] });
    groups.get(key).rows.push(row);
  }
  return [...groups.values()];
}

export default function ActivationInsights({ locale, days = 7 }) {
  const en = locale === 'en';
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState('guest');
  const current = results[days];
  const local = (ko, en, zh, es) => ({ ko, en, zh, es }[locale] ?? en);
  const extraLabels = {
    authenticated_entry: local('인증 완료 진입','Authenticated entry','登录完成','Acceso autenticado'),
    vote_completed: local('평가 저장','Saved ratings','保存评价','Valoraciones guardadas'),
    rating_feed_viewed: local('평가 피드 보기','Rating feed views','查看评价动态','Visitas al feed'),
    rating_prompt_started: local('평가 시작','Rating started','开始评价','Inicio de valoración'),
    rating_vote_saved: local('피드 평가 저장','Saved feed ratings','保存动态评价','Valoraciones del feed guardadas'),
    rating_skipped: local('사진 건너뛰기','Skipped photos','跳过照片','Fotos omitidas'),
    upload_opened: local('업로드 화면 열기','Upload opened','打开上传页','Pantalla de subida abierta'),
    media_selected: local('사진·영상 선택','Media selected','选择图片或视频','Archivos elegidos'),
    publish_attempted: local('게시 시도','Publish attempted','尝试发布','Intento de publicación'),
    upload_completed: local('게시 완료','Publish completed','发布完成','Publicación completada'),
    result_viewed: local('결과 확인','Results viewed','查看结果','Resultados vistos'),
  };
  const label = name => extraLabels[name] ?? guideLabels[name]?.[locale] ?? (labels[name] ? (en ? labels[name][1] : uiText(locale, labels[name][0])) : name);
  const contextLabel = name => contextLabels[name] ? (en ? contextLabels[name][1] : uiText(locale, contextLabels[name][0])) : ({ zh: '未分类', es: 'No especificado', en: 'Unspecified' }[locale] ?? '미분류');
  const formatLocale = { ko: 'ko-KR', en: 'en-GB', zh: 'zh-CN', es: 'es' }[locale];
  const value = number => number == null ? '—' : number.toLocaleString(formatLocale);
  const unreported = locale === 'zh' ? '未报告' : locale === 'es' ? "No reportado" : en ? 'Not reported' : '미보고';
  const gaValue = number => number == null
    ? <span className="font-normal text-[#525650]">{unreported}</span>
    : value(number);
  const partial = locale === 'zh' ? '部分数据可能已隐藏、抽样或截断。' : locale === 'es' ? "Es posible que algunas filas estén ocultas, muestreadas o truncadas." : en ? 'Some rows may be hidden, sampled, or truncated.' : '일부 데이터가 숨겨지거나 표본 처리 또는 생략됐을 수 있습니다.';
  const unavailable = locale === 'zh' ? '暂时无法加载此部分。' : locale === 'es' ? "No se puede cargar esta sección." : en ? 'Unable to load this section.' : '이 항목은 현재 조회할 수 없습니다.';
  const card = 'space-y-3 rounded-lg border border-[#ded8cd] bg-white p-4';
  const timestamp = raw => raw ? new Intl.DateTimeFormat(formatLocale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
  }).format(new Date(raw)) : '';
  async function load() {
    setBusy(true);
    try {
      const [ga, invites] = await Promise.all([growthRequest(`ga4-insights-${days}`), growthRequest(`invites-${days}`)]);
      setResults(previous => ({ ...previous, [days]: { ga: ga.ok ? ga.data : null, invites: invites.ok ? invites.data : null } }));
    } finally { setBusy(false); }
  }
  const ga = current?.ga?.audiencePolicy === 'external-classified-v2' ? current.ga : null;
  const invites = current?.invites;
  const guideNames = {
    guest: { ko: '체험 → 첫 평가', en: 'Practice → first rating', zh: '体验 → 首次评价', es: 'Prueba → primera valoración' },
    rating: { ko: '첫 평가 → 추가 평가', en: 'First → next rating', zh: '首次 → 后续评价', es: 'Primera → siguiente valoración' },
    upload: { ko: '사진 업로드', en: 'Photo upload', zh: '上传照片', es: 'Subida de foto' },
    interview: { ko: '면접', en: 'Interview', zh: '面试', es: 'Entrevista' },
    date: { ko: '데이트', en: 'Date', zh: '约会', es: 'Cita' },
    profile: { ko: '프로필', en: 'Profile', zh: '头像', es: 'Perfil' },
    comparison: { ko: '서비스 비교', en: 'Comparison', zh: '服务比较', es: 'Comparativa' },
  };
  const activeGuide = guide;
  const funnel = ga?.journeys?.[activeGuide] ?? ga?.guideFunnels?.[activeGuide] ?? { steps: null };
  const funnelDenominator = funnel.steps?.[0]?.users;
  const noEligible = local('대상 없음','No eligible cases','无符合条件的对象','Sin casos elegibles');
  const outcome = item => typeof item === 'string' ? item : value(item);
  return <section data-no-translate className="space-y-3 rounded-xl border border-[#d7d1c5] bg-[#f9f7f2] p-3 sm:p-4" aria-busy={busy}>
    <h2 className="text-lg font-bold">{locale === 'es' ? "Adquisición y actividad de calificación" : en ? 'Acquisition & rating activity' : uiText(locale, "유입과 평가 참여")}</h2>
    <div className="flex flex-wrap gap-2" role="group" aria-label={locale === 'es' ? "Período de análisis" : en ? 'Analysis period' : uiText(locale, "분석 기간")}>
      <span className="rounded-lg border border-[#d7d1c5] bg-white px-3 py-2 text-sm font-semibold">{local(`완료된 최근 ${days}일`, `Last ${days} complete days`, `过去${days}个完整日期`, `Últimos ${days} días completos`)}</span>
      <button type="button" disabled={busy} onClick={load} className="ui-primary-action min-h-11 rounded-lg bg-[#735c00] px-4 text-sm font-bold text-white disabled:opacity-60">
        {busy ? (locale === 'es' ? "Cargando…" : en ? 'Loading…' : uiText(locale, "조회 중…")) : (locale === 'es' ? "Cargar estadísticas" : en ? 'Load insights' : uiText(locale, "분석 조회"))}
      </button>
    </div>
    <p className="text-sm text-[#525650]">{local('관리자·QA 브라우저 활동과 기존 미분류 GA4 이벤트는 제외됩니다. 신규 기준으로 보고된 이벤트만 표시합니다.', 'Administrator and QA browser activity and unclassified historical GA4 events are excluded. Only events reported under the new classification appear.', '排除管理员和测试浏览器活动及未分类的历史 GA4 事件，仅显示按新标准报告的事件。', 'Se excluyen las actividades de administradores, navegadores de prueba y eventos históricos sin clasificar. Solo se muestran eventos clasificados con el nuevo criterio.')}</p>
    {!current ? <p className="text-xs text-[#525650]">{locale === 'es' ? "Selecciona un período y carga las estadísticas." : en ? 'Select a period and load insights.' : uiText(locale, "기간을 선택해 유입과 평가 지표를 조회하세요.")}</p> : <>
      <div className={card}>
        <h3 className="text-base font-bold">{local("순서대로 진행한 이용 경로", "Sequential user journeys", "顺序用户路径", "Recorridos secuenciales")}</h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label={{ ko: '가이드 선택', en: 'Choose guide', zh: '选择指南', es: 'Elegir guía' }[locale]}>
          {Object.keys(guideNames).map(name => <button key={name} type="button" aria-pressed={activeGuide === name} onClick={() => setGuide(name)} className="min-h-10 rounded-md border border-[#d7d1c5] px-2 text-sm aria-pressed:bg-[#eee5d2] aria-pressed:border-[#735c00]">{guideNames[name][locale]}</button>)}
        </div>
        {funnel.steps ? <><div className="space-y-3">{funnel.steps.map(step => {
          const percentage = step.users != null && funnelDenominator > 0 ? Math.min(100, 100 * step.users / funnelDenominator) : null;
          return <div key={step.name}>
            <div className="flex items-start justify-between gap-2 text-sm"><span>{label(step.name)}</span><strong className="shrink-0 text-right tabular-nums">{gaValue(step.users)}{percentage !== null && <span className="ml-2 font-normal text-[#525650]">{percentage.toFixed(0)}%</span>}</strong></div>
            {percentage !== null && <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#eae8e3]"><div className="h-full rounded-full bg-[#a91e49]" style={{width:`${percentage}%`}} /></div>}
          </div>;
        })}</div>
          <p className="text-[11px] text-[#525650]">{locale === 'es' ? "Usuarios de GA4 que completaron los pasos en orden. Cada paso siguiente debe ocurrir dentro de los 30 minutos." : en ? 'GA4 active users completing the steps in order. Percentages use the first step as the denominator; each next step is within 30 minutes.' : uiText(locale, "순서대로 진행한 GA4 활성 사용자 수입니다. 비율은 첫 단계 기준이며 다음 단계는 직전 단계에서 30분 이내입니다.")}</p>
          {funnel.limited && <p role="status" className="text-[11px]">{partial}</p>}</> : <p className="text-xs">{unavailable}</p>}
      </div>
      <div className={card}>
        <h3 className="text-base font-bold">{locale === 'es' ? "Práctica y calificaciones" : en ? 'Practice & ratings' : uiText(locale, "체험과 평가")}</h3>
        {ga ? <p className="text-[11px] text-[#525650]">{timestamp(ga.checkedAt)} KST · {locale === 'es' ? "Días completados en la zona horaria de la propiedad de GA4. Los recuentos son eventos. “No reportado” significa que GA4 no devolvió ningún recuento para el período seleccionado." : en ? 'Completed days in the GA4 property time zone. Counts are events. “Not reported” means GA4 returned no count for the selected period.' : uiText(locale, "GA4 속성 시간대 기준 완료된 날짜의 이벤트 건수입니다. ‘미보고’는 선택한 기간에 GA4가 건수를 반환하지 않은 항목입니다.")}</p> : null}
        {ga?.totals ? <Counts rows={ga.totals.map(item => [label(item.name), item.count])} value={gaValue} /> : <p className="text-xs">{unavailable}</p>}
        {ga?.limited?.totals && <p role="status" className="text-[11px]">{partial}</p>}
        <details className="text-sm">
          <summary>{locale === 'es' ? "Fuente, medio y campaña" : en ? 'Source, medium & campaign' : uiText(locale, "유입 출처·매체·캠페인")}</summary>
          {ga?.channels == null ? <p>{unavailable}</p> : !ga.channels.length ? <p>{locale === 'es' ? "No se reportaron filas." : en ? 'No rows reported.' : uiText(locale, "보고된 행이 없습니다.")}</p> :
            detailRows(ga.channels).map(group => <div className="mt-2 border-t border-[#ded8cd] pt-2 break-words" key={JSON.stringify([group.source, group.campaign])}>
              <strong>{group.source} · {group.campaign}</strong>
              <Counts rows={group.rows.map(row => [label(row.event), `${value(row.events)} ${locale === 'es' ? "eventos" : en ? 'events' : locale === 'zh' ? '次' : '건'} · ${value(row.sessions)} ${locale === 'es' ? "sesiones" : en ? 'sessions' : uiText(locale, "세션")}`])} value={outcome} />
            </div>)}
          {ga?.limited?.channels && <p>{partial}</p>}
        </details>
        <details className="text-sm">
          <summary>{locale === 'es' ? "Idioma y tipo de calificación" : en ? 'Language & rating type' : uiText(locale, "언어·평가 유형")}</summary>
          {ga?.context == null ? <p>{locale === 'es' ? "No disponible. Verifique el registro de la dimensión personalizada en GA4." : en ? 'Unavailable. Check GA4 custom dimension registration.' : uiText(locale, "조회할 수 없습니다. GA4 맞춤 측정기준 등록을 확인해 주세요.")}</p> : !ga.context.length ? <p>{locale === 'es' ? "No se reportaron filas." : en ? 'No rows reported.' : uiText(locale, "보고된 행이 없습니다.")}</p> :
            <Counts rows={ga.context.map(row => [`${label(row.event)} · ${contextLabel(row.locale)} · ${contextLabel(row.ratingType)}`, row.events])} value={gaValue} />}
          {ga?.limited?.context && <p>{partial}</p>}
        </details>
        {[[local('날짜별 활동','Activity by day','每日活动','Actividad por día'), ga?.daily, ga?.limited?.daily], [local('기기별 활동','Activity by device','按设备统计','Actividad por dispositivo'), ga?.devices, ga?.limited?.devices]].map(([title, rows, limited]) => <details key={title} className="text-sm"><summary>{title}</summary>{rows?.length ? <Counts rows={rows.map(row => [`${row.group} · ${label(row.event)}`, row.events])} value={gaValue}/> : <p>{rows == null ? unavailable : unreported}</p>}{limited && <p>{partial}</p>}</details>)}
      </div>
      <div className={card}>
        <h3 className="text-base font-bold">{locale === 'es' ? "Invitaciones de amigos" : en ? 'Friend invitations' : uiText(locale, "친구 초대")}</h3>
        {invites ? <><Counts rows={[
          [locale === 'es' ? "Invitaciones emitidas" : en ? 'Invites issued' : uiText(locale, "발급한 초대"), invites.issued],
          [locale === 'es' ? "Invitaciones de al menos 24 horas" : en ? 'Invites at least 24 hours old' : uiText(locale, "발급 후 24시간이 지난 초대"), invites.matured],
          [locale === 'es' ? "Invitaciones con respuesta en menos de 24 horas" : en ? 'Invites with a response within 24 hours' : uiText(locale, "24시간 안에 첫 응답이 온 초대"), invites.matured === 0 ? noEligible : local('수신자 분류 미확인','Recipient classification unverified','收件人分类未确认','Clasificación del destinatario sin verificar')],
          [locale === 'es' ? "El propietario abrió los detalles tras una respuesta oportuna" : en ? 'Owner opened details after a timely response' : uiText(locale, "제때 응답받고 작성자가 결과를 열어본 초대"), invites.matured === 0 ? noEligible : local('수신자 분류 미확인','Recipient classification unverified','收件人分类未确认','Clasificación del destinatario sin verificar')],
        ]} value={outcome} /><p className="text-[11px] text-[#525650]">{timestamp(invites.checkedAt)} KST · {locale === 'es' ? "Solo invitaciones de miembros regulares. Los destinatarios anónimos no tienen clasificación de cuenta." : en ? 'Ordinary members’ invitations only. Anonymous recipients have no account classification.' : uiText(locale, "일반회원이 발급한 초대만 집계합니다. 비로그인 수신자의 계정 유형은 확인할 수 없습니다.")}</p></> : <p className="text-xs">{unavailable}</p>}
      </div>
    </>}
  </section>;
}
