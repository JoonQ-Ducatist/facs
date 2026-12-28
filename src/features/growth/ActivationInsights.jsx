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
    practice_share_requested: local('체험 공유 시도','Practice share requests','体验分享请求','Intentos de compartir'),
    practice_share_handoff: local('공유 메뉴 완료·복사','Share handoffs or copies','完成分享操作或复制','Compartir o copiar'),
    practice_friend_opened: local('친구 체험 링크 열기','Friend practice opens','好友体验链接打开','Aperturas del enlace de prueba'),
    practice_friend_answered: local('친구 체험 답변','Friend practice answers','好友体验回答','Respuestas de amigos'),
    guide_practice_answered: local('가이드에서 바로 답변','Answers in guides','指南内回答','Respuestas en guías'),
    guide_practice_signin: local('가이드 답변 후 로그인 클릭','Sign-in clicks from guides','指南回答后点击登录','Accesos desde guías'),
    first_rating_next_clicked: local('첫 평가 후 다음 사진 클릭','Next after first rating','首次评价后查看下一张','Siguiente tras primera valoración'),
    first_rating_upload_clicked: local('첫 평가 후 내 사진 등록 클릭','Upload after first rating','首次评价后点击上传','Subida tras primera valoración'),
    social_landing: local('소셜 링크 방문','Social link visits','社交链接访问','Visitas desde redes'),
    otp_failed: local('인증 실패','OTP failure','验证码失败','Error de código'),
    email_request_failed: local('이메일 요청 실패','Email request failure','邮件请求失败','Error de correo'),
    oauth_start_failed: local('Google 로그인 시작 실패','Google login failure','Google 登录失败','Error de Google'),
    publish_failed: local('게시 실패','Publish failure','发布失败','Error de publicación'),
    safety_report_submit: local('신고 접수','Report submitted','已提交举报','Denuncia enviada'),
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
    external_profile_opened: local('외부 체험 열기','External practice opens','打开外部体验','Aperturas de la prueba externa'),
    external_profile_selected: local('사진 선택','Photo selections','选择照片','Selecciones de foto'),
    external_profile_share_requested: local('공유 시도','Share attempts','尝试分享','Intentos de compartir'),
    external_profile_share_handoff: local('공유 메뉴 완료·복사','Share handoffs or copies','分享操作完成或复制','Compartir o copiar'),
    external_profile_friend_opened: local('친구 링크 열기','Friend link opens','打开好友链接','Aperturas de enlace de amistad'),
    external_profile_site_clicked: local('서비스 이동 클릭','Service link clicks','点击进入服务','Clics al servicio'),
    profile_friend_opened: local('친구 링크로 체험 열기','Practice from a friend link','通过好友链接打开体验','Prueba desde enlace de amistad'),
    profile_direct_opened: local('일반 프로필 체험 열기','Other profile practice opens','普通头像体验','Otras visitas a la prueba de perfil'),
    profile_practice_answered: local('프로필 체험 답변','Profile practice answer','头像体验作答','Respuesta de prueba'),
    profile_practice_signin: local('로그인 선택','Sign-in selected','选择登录','Inicio de sesión elegido'),
    profile_practice_authenticated: local('로그인 후 평가 진입','Entered ratings after sign-in','登录后进入评价','Acceso a valoraciones tras iniciar sesión'),
    profile_practice_first_saved: local('체험 후 첫 평가 저장','First rating saved after practice','体验后首次保存评价','Primera valoración guardada tras la prueba'),
    result_viewed: local('결과 확인','Results viewed','查看结果','Resultados vistos'),
    invite_link_created: local('초대 링크 발급','Invitation links created','生成邀请链接','Enlaces creados'),
    invite_share_requested: local('초대 공유 시도','Invitation share requests','尝试分享邀请','Intentos de compartir invitación'),
    invite_share_handoff: local('초대 공유 메뉴 호출·복사 성공','Invitation share handoffs','邀请分享或复制成功','Invitaciones copiadas o compartidas al sistema'),
    invite_opened: local('초대 링크 진입','Invitation opens','打开邀请','Aperturas de invitación'),
    invite_response_saved: local('초대 응답 저장','Invite responses saved','保存邀请反馈','Respuestas por invitación guardadas'),
    invite_own_photo_clicked: local('나도 평가받기 클릭','Own photo CTA clicks','点击我也想收到评价','Clics para recibir opiniones'),
    invite_other_ratings_clicked: local('다른 사진 평가 클릭','Other photo rating clicks','点击评价其他照片','Clics para valorar otras fotos'),
    invite_referral_claimed: local('초대 경유 신규 계정 연결','New referred account claimed','关联邀请新账号','Nuevas cuentas vinculadas por invitación'),
    result_card_created: local('실제 결과 카드 생성','Result cards generated','生成结果卡片','Tarjetas de resultados generadas'),
    result_card_save_requested: local('결과 이미지 저장 요청','Result image save requests','保存结果图片请求','Solicitudes de guardar imagen'),
    result_card_share_requested: local('결과 카드 공유 시도','Result card share requests','尝试分享结果卡片','Intentos de compartir resultados'),
    result_card_share_handoff: local('결과 공유 메뉴 호출·복사 성공','Result share handoffs','结果分享或复制成功','Resultados copiados o compartidos al sistema'),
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
  const invites = current?.invites?.policy === 'classified-viral-v1' ? current.invites : null;
  const guideNames = {
    guest: { ko: '체험 → 첫 평가', en: 'Practice → first rating', zh: '体验 → 首次评价', es: 'Prueba → primera valoración' },
    rating: { ko: '첫 평가 → 추가 평가', en: 'First → next rating', zh: '首次 → 后续评价', es: 'Primera → siguiente valoración' },
    upload: { ko: '사진 업로드', en: 'Photo upload', zh: '上传照片', es: 'Subida de foto' },
    viral: { ko: '친구 초대 → 첫 평가', en: 'Invite → first rating', zh: '邀请 → 首次评价', es: 'Invitación → primera valoración' },
    interview: { ko: '면접', en: 'Interview', zh: '面试', es: 'Entrevista' },
    date: { ko: '데이트', en: 'Date', zh: '约会', es: 'Cita' },
    profileFriend: { ko: '친구 링크', en: 'Friend link', zh: '好友链接', es: 'Enlace de amistad' },
    profileDirect: { ko: '일반 체험', en: 'Other practice', zh: '普通体验', es: 'Prueba general' },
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
      <button type="button" disabled={busy} onClick={load} className="admin-control admin-control--action" data-tone="blue">
        {busy ? (locale === 'es' ? "Cargando…" : en ? 'Loading…' : uiText(locale, "조회 중…")) : (locale === 'es' ? "Cargar estadísticas" : en ? 'Load insights' : uiText(locale, "분석 조회"))}
      </button>
    </div>
    <p className="text-sm text-[#525650]">{local('관리자·QA 브라우저 활동과 기존 미분류 GA4 이벤트는 제외됩니다. 신규 기준으로 보고된 이벤트만 표시합니다.', 'Administrator and QA browser activity and unclassified historical GA4 events are excluded. Only events reported under the new classification appear.', '排除管理员和测试浏览器活动及未分类的历史 GA4 事件，仅显示按新标准报告的事件。', 'Se excluyen las actividades de administradores, navegadores de prueba y eventos históricos sin clasificar. Solo se muestran eventos clasificados con el nuevo criterio.')}</p>
    {!current ? <p className="text-xs text-[#525650]">{locale === 'es' ? "Selecciona un período y carga las estadísticas." : en ? 'Select a period and load insights.' : uiText(locale, "기간을 선택해 유입과 평가 지표를 조회하세요.")}</p> : <>
      <div className={card}>
        <h3 className="text-base font-bold">{local('바이럴 활성화 · 친구 초대','Viral activation · invitations','邀请裂变与激活','Activación viral · invitaciones')}</h3>
        {invites ? <>
          <Counts rows={[
            [local('발급 계정','Issuing accounts','发起邀请账号','Cuentas emisoras'),invites.issuerAccounts],
            [local('발급한 링크','Links issued','已生成链接','Enlaces emitidos'),invites.issued],
            [local('열린 링크','Links opened','已打开链接','Enlaces abiertos'),invites.openedLinks],
            [local('링크별 방문 브라우저','Link/browser visits','链接/浏览器访问','Visitas por enlace y navegador'),invites.openedSessions],
            [local('저장된 초대 응답','Saved invite responses','已保存邀请反馈','Respuestas guardadas'),invites.respondedSessions],
            [local('응답 받은 링크','Links with a response','收到反馈的链接','Enlaces con respuesta'),invites.respondedLinks],
            [local('발급 24시간 경과 링크','Links at least 24h old','生成已满24小时的链接','Enlaces con al menos 24 h'),invites.matured],
            [local('24시간 이내 응답 링크','Links answered within 24h','24小时内收到反馈','Enlaces con respuesta en 24 h'),invites.matured>0?`${value(invites.answeredIn24h)} / ${value(invites.matured)}`:noEligible],
            [local('제때 응답 후 작성자가 결과 확인','Owner viewed timely response','及时反馈后发起人查看结果','Autor consultó respuesta oportuna'),invites.answeredIn24h>0?`${value(invites.resultsOpened)} / ${value(invites.answeredIn24h)}`:noEligible],
            [local('초대 경유 신규 일반회원','New referred member accounts','受邀新增普通账号','Nuevas cuentas por invitación'),invites.newReferredAccounts],
            [local('경유 신규회원 7일 내 첫 저장 평가','Referred accounts with first rating within 7 days','受邀新账号7天内首次保存评价','Cuentas invitadas con primera valoración en 7 días'),invites.activatedAccounts],
          ]} value={outcome} />
          <div className="rounded-lg border border-[#ded8cd] bg-[#fbf9f4] p-3">
            <h4 className="text-sm font-bold">{local('7일 활성화 바이럴 계수 K7','7-day activation viral coefficient K7','7天激活传播系数 K7','Coeficiente viral de activación K7')}</h4>
            <strong className="my-1 block text-xl tabular-nums">{invites.cohortAccounts>0?`${(invites.cohortActivated/invites.cohortAccounts).toFixed(2)} (${value(invites.cohortActivated)} / ${value(invites.cohortAccounts)})`:noEligible}</strong>
            <p className="text-xs text-[#525650]">{local('첫 평가 또는 최초 게시 후 7일 내 초대를 만들고, 링크 발급 7일 내 신규회원 첫 평가로 연결된 계정 수 ÷ 해당 성숙 코호트의 전체 신규 활성 일반회원 계정 수. 공유하지 않은 신규 활성 계정도 분모에 포함합니다. 최소 14일 후 비교합니다.','New referred first-rating accounts within 7 days of an invite issued in the first 7 days after activation, divided by all ordinary newly activated accounts in that mature cohort. Includes non-sharers; wait at least 14 days.','首次评价或首次发布后7天内发出邀请，并在链接生成后7天内完成新账号首次评价的数量，除以该成熟队列全部新增活跃普通账号。包含未分享的账号，至少14天后比较。','Cuentas referidas con una primera valoración en 7 días desde una invitación creada en los primeros 7 días de activación, divididas entre todas las cuentas regulares recién activadas de la cohorte madura. Incluye las que no comparten; esperar al menos 14 días.')}</p>
            {Date.parse(invites.cohortFrom)<Date.parse(invites.cohortTo)&&<p className="mt-1 text-xs text-[#525650]">{timestamp(invites.cohortFrom)} – {timestamp(invites.cohortTo)} KST</p>}
          </div>
          <p className="text-xs text-[#525650]">{local('새 집계 기준 이후 일반회원 발급 링크와 분류된 외부 수신 활동만 포함합니다. 브라우저 방문은 실제 사람 수와 다르며 공유 메뉴 호출·복사 성공은 전달을 보장하지 않습니다. 관리자·QA·미분류 이력 제외.','Includes ordinary-member links and classified external visits after the new policy began. Browser visits differ from people; share handoffs are not confirmed deliveries. Excludes known internal and unclassified history.','仅统计新规则生效后普通会员发起的链接及已分类的外部活动。浏览器访问次数不同于人数，调用分享或复制不代表已送达。排除已知内部活动和未分类历史。','Incluye enlaces de miembros regulares y visitas externas clasificadas desde el nuevo criterio. Las visitas por navegador no son personas y compartir o copiar no garantiza entrega. Excluye actividad interna e historial sin clasificar.')}</p>
          <p className="text-xs text-[#525650]">{local('집계 시작','Measurement began','统计开始','Inicio de medición')} {timestamp(invites.policyAt)} KST · {local('조회','Checked','查询','Consulta')} {timestamp(invites.checkedAt)} KST</p>
        </> : <p className="text-xs">{unavailable}</p>}
      </div>
      <div className={card}>
        <h3 className="text-base font-bold">{local("순서대로 진행한 이용 경로", "Sequential user journeys", "顺序用户路径", "Recorridos secuenciales")}</h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label={{ ko: '가이드 선택', en: 'Choose guide', zh: '选择指南', es: 'Elegir guía' }[locale]}>
          {Object.keys(guideNames).map(name => <button key={name} type="button" aria-pressed={activeGuide === name} onClick={() => setGuide(name)} className="admin-control admin-control--source" data-tone="blue">{guideNames[name][locale]}</button>)}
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
        {ga && <details>
          <summary>{local('소셜 캠페인별 이벤트','Social campaign events','社交活动事件','Eventos por campaña social')}</summary>
          {ga.social?.length ? detailRows(ga.social).map(group => <div key={group.campaign} className="py-2">
            <strong>{group.campaign}</strong>
            <Counts rows={group.rows.map(row => [label(row.event), row.events])} value={gaValue} />
          </div>) : <p>{ga.social ? unreported : unavailable}</p>}
        </details>}
        {ga?.totals && <details open>
          <summary>{local('외부 프로필 비교 · 이벤트 건수','External profile comparison · events','外部头像对比 · 事件次数','Comparación de perfiles · eventos')}</summary>
          <Counts rows={ga.totals.filter(item => item.name.startsWith('external_profile_')).map(item => [label(item.name), item.count])} value={gaValue} />
          <p className="text-xs">{local('브라우저에서 계정 상태를 확인할 수 있는 경우만 집계합니다. 공유나 복사는 전달 완료를 뜻하지 않습니다.', 'Only browsers with accessible account status are counted. Sharing or copying does not confirm delivery.', '仅统计可核实账号状态的浏览器。分享或复制不代表送达。', 'Solo se cuentan navegadores con estado de cuenta verificable. Compartir o copiar no confirma la entrega.')}</p>
        </details>}
        {ga?.totals ? <Counts rows={ga.totals.filter(item => !item.name.startsWith('external_profile_')).map(item => [label(item.name), item.count])} value={gaValue} /> : <p className="text-xs">{unavailable}</p>}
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

    </>}
  </section>;
}
