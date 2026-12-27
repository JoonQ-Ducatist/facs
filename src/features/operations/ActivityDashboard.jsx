import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, CalendarDays, Camera, ChartNoAxesCombined, Check,
  ChevronRight, Download, Heart, LayoutDashboard, Link2, MessageCircle, Settings,
  ShieldAlert, ShieldCheck, UserPlus, Users, X,
} from 'lucide-react';
import { Dialog, DialogClose, DialogContent } from '../../components/ui/Dialog.jsx';
import { supabase } from '../../services/supabaseClient.js';
import ActivationInsights from '../growth/ActivationInsights.jsx';
import IntegrationMetrics from '../growth/IntegrationMetrics.jsx';
import './activityDashboard.css';
import { countAccounts, dateName, grouped, periodRange, snapshotModel } from './activity.js';

const labels = {
  signup: ['가입','Accounts','注册账号','Registros'],
  vote: ['사진 평가','Ratings','照片评价','Valoraciones'],
  photo: ['공개 사진','Public photos','公开照片','Fotos públicas'],
  invite: ['친구 링크 발급','Invites','邀请链接','Invitaciones'],
  pending: ['미처리 신고','Pending reports','待处理举报','Denuncias pendientes'],
  guest: ['외부 응답','Guest responses','访客反馈','Respuestas de invitados'],
  comment: ['댓글','Comments','评论','Comentarios'],
  report: ['접수 신고','Reports','举报','Denuncias'],
  review: ['처리 완료','Reviewed','已处理','Revisadas'],
  waiting: ['평가 대기','Awaiting feedback','待评价','Sin valoración'],
  active: ['활성 계정','Active accounts','活跃账号','Cuentas activas'],
};
const tabs = [
  ['종합 현황','Overview','概览','Resumen'],
  ['유입·GA4','Traffic · GA4','流量 · GA4','Tráfico · GA4'],
  ['참여·초대','Engagement','参与与邀请','Participación'],
  ['안전·신고','Safety','安全与举报','Seguridad'],
  ['운영','Operations','运营','Operaciones'],
];
const periods = [
  ['today','오늘','Today','今天','Hoy'],['yesterday','어제','Yesterday','昨天','Ayer'],
  [7,'최근 7일','7 days','近7天','7 días'],[30,'최근 30일','30 days','近30天','30 días'],
  ['month','이번 달','This month','本月','Este mes'],['custom','직접 선택','Custom','自定义','Personalizado'],
];
const categories = {
  perceived_age:['나이','Age','年龄','Edad'], outfit:['오늘의 룩','Outfit','穿搭','Look'],
  profile:['프로필','Profile','头像','Perfil'], work:['출근','Work','通勤','Trabajo'],
  fitness:['운동','Fitness','运动','Deporte'],date:['데이트','Date','约会','Cita'],
};
const errors = {
  otp_failed:['코드 인증 실패','OTP failure','验证码失败','Error de código'],
  email_request_failed:['이메일 요청 실패','Email request failed','邮件请求失败','Error de solicitud de correo'],
  oauth_start_failed:['Google 로그인 시작 실패','Google sign-in error','Google 登录失败','Error de Google'],
  publish_failed:['게시 실패','Publish failure','发布失败','Error al publicar'],
  safety_report_submit:['신고 접수','Report submitted','已提交举报','Denuncia enviada'],
};

async function request(query = '') {
  const {data} = await supabase.auth.getSession();
  if (!data.session) throw Error('AUTH');
  const response = await fetch('/api/admin/analytics'+query,{
    headers:{Authorization:'Bearer '+data.session.access_token},
    cache:'no-store',signal:AbortSignal.timeout(18000),
  });
  if (!response.ok) throw Error('UNAVAILABLE');
  return (await response.json()).data;
}

const tabStyles = [
  [LayoutDashboard, 'slate'], [ChartNoAxesCombined, 'blue'], [Users, 'teal'],
  [ShieldAlert, 'red'], [Settings, 'purple'],
];
const metricStyles = {
  signup: [UserPlus, 'blue'], vote: [Heart, 'pink'], photo: [Camera, 'purple'],
  invite: [Link2, 'teal'], guest: [MessageCircle, 'teal'], comment: [MessageCircle, 'blue'],
  pending: [ShieldAlert, 'red'], report: [ShieldAlert, 'red'], review: [ShieldCheck, 'teal'],
  waiting: [CalendarDays, 'amber'], active: [Users, 'blue'],
};

function Button({selected, onClick, children, icon: Icon, tone, variant = 'filter'}) {
  return <button type="button" aria-pressed={selected} onClick={onClick}
    className={'admin-control admin-control--'+variant} data-tone={tone}>
    {Icon && <Icon size={16} aria-hidden="true"/>}
    {children}
    {selected && variant === 'filter' && <Check size={14} aria-hidden="true"/>}
  </button>;
}

function Detail({metric,close,t,display}) {
  const [group,setGroup] = useState(false);
  const [search,setSearch] = useState('');
  const [limit,setLimit] = useState(50);
  const {list,title} = metric;
  const table = group ? grouped(list) : list;
  const fields = row => [row.date,row.account ? '#'+row.account : 'Guest',display(row.kind),
    row.category ?? row.reason ?? '',row.state ?? '',row.count ?? 1];
  const visible = table.filter(row=>fields(row).join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const daily = new Map();
  for (const row of list) daily.set(row.date,(daily.get(row.date) ?? 0)+1);
  const max = Math.max(1,...daily.values());
  const exportCsv = () => {
    const rows = [['KST','Account','Activity','Category','Status','Count'],...visible.map(fields)];
    const csv = rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    link.download = 'facs-activity.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  return <Dialog open onOpenChange={open=>{if(!open)close()}}>
    <DialogContent title={title} className="!items-end !p-0 sm:!items-center" aria-describedby={undefined}>
      <section data-no-translate className="admin-detail max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-4 text-[#222] sm:rounded-2xl">
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-bold">{title} · {metric.value}</h2>
          <DialogClose className="admin-control admin-control--plain"><X size={16} aria-hidden="true"/>{t('닫기','Close','关闭','Cerrar')}</DialogClose>
        </header>
        <p className="text-sm">{metric.scope} · KST · {t('계정 번호는 조회마다 새로 부여됩니다.','Account numbers apply only to this snapshot.','账号编号仅在本次查询有效。','Los números solo sirven para esta consulta.')}</p>
        <div className="my-3 flex h-9 items-end gap-px overflow-hidden">
          {[...daily].map(([date,n])=><span key={date} title={date+' · '+n} style={{height:n/max*100+'%'}} className="min-w-px flex-1 bg-[#af2854]"/>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button selected={!group} onClick={()=>setGroup(false)}>{t('전체 이력','All activity','全部记录','Historial')} ({list.length})</Button>
          {countAccounts(list)>0 && <Button selected={group} onClick={()=>setGroup(true)}>{t('사용자별 묶음','By account','按账号','Por cuenta')} ({countAccounts(list)})</Button>}
        </div>
        <div className="my-2 flex gap-2">
          <input type="search" aria-label={t('기록 검색','Search','搜索','Buscar')} placeholder={t('날짜·계정 번호·상태','Date, account or status','日期、编号或状态','Fecha, cuenta o estado')} value={search}
            onChange={e=>{setSearch(e.target.value);setLimit(50)}} className="min-w-0 flex-1 rounded-lg border px-2 text-sm"/>
          <button type="button" onClick={exportCsv} className="admin-control admin-control--action" data-tone="teal"><Download size={16} aria-hidden="true"/>CSV</button>
        </div>
        <p className="text-sm">{visible.length} / {table.length}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{['KST',t('계정','Account','账号','Cuenta'),t('활동','Activity','活动','Actividad'),t('분류','Category','类别','Categoría'),t('상태','Status','状态','Estado'),'Σ'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead>
            <tbody>{visible.slice(0,limit).map((row,i)=><tr className="border-t" key={i}>
              {fields(row).map((field,j)=><td key={j} className="p-2">{group && [2,3,4].includes(j)?'—':field}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        {visible.length>limit && <Button variant="plain" onClick={()=>setLimit(limit+50)}>{t('더 보기','More','更多','Más')}</Button>}
      </section>
    </DialogContent>
  </Dialog>;
}

function Trend({model,t,open,ga,loadGa}) {
  const [days,setDays] = useState(30);
  const [external,setExternal] = useState(false);
  const [hover,setHover] = useState(null);
  const points = useMemo(()=>model.trend(days),[model,days]);
  const gaDays = new Map(ga?.daily?.map(r=>[r.name,r.count]));
  const data = external ? model.trend(days+1).slice(0,-1).map(p=>({
    ...p,mau:null,dau:gaDays.get(p.date.replaceAll('-','')) ?? null,
  })) : points;
  const max = Math.max(1,...data.map(p=>p.mau ?? p.dau));
  const x = i => 12+576*i/(days-1);
  const y = n => 130-n/max*116;
  const current = data[hover ?? days-1];
  const ratio = current.mau ? (100*current.dau/current.mau).toFixed(1)+'%' : '—';
  return <section className="space-y-2 rounded-xl bg-white p-3">
    <div className="flex flex-wrap gap-1">
      {[30,60,90].map(n=><Button key={n} selected={days===n} onClick={()=>{setHover(null);setDays(n);if(external)loadGa(n)}}>{n}{t('일',' days','天',' días')}</Button>)}
      <Button variant="source" icon={Users} tone="teal" selected={!external} onClick={()=>setExternal(false)}>{t('회원 계정','Members','会员账号','Cuentas')}</Button>
      <Button variant="source" icon={ChartNoAxesCombined} tone="blue" selected={external} onClick={()=>{setExternal(true);loadGa(days)}}>GA4</Button>
    </div>
    <p className="text-sm">{external?t('GA4 활성 사용자 · 비회원 포함 · 완료일 기준','GA4 active users · includes guests · completed days','GA4 活跃用户 · 含访客 · 完整日期','GA4 · usuarios activos, incluidos invitados · días completos'):t('일별 활성 계정과 직전 30일 활성 계정','Active accounts by day and rolling 30 days','日活跃账号和近30天活跃账号','Cuentas activas por día y en 30 días')}</p>
    <div className="text-sm tabular-nums">{current.date} · <b className="text-[#a91e49]">DAU {current.dau ?? '—'}</b>
      {external && <span> · MAU ({t('어제 기준','through yesterday','截至昨天','hasta ayer')}) {ga?.mau ?? '—'}</span>}
      {!external && <> · <b className="text-[#126966]">MAU {current.mau}</b> · DAU/MAU {ratio}</>}
    </div>
    <svg viewBox="0 0 600 145" className="w-full" aria-label="DAU / MAU">
      {[0,.5,1].map(v=><line key={v} x1="12" x2="588" y1={y(v*max)} y2={y(v*max)} stroke="#ddd" strokeWidth=".75" vectorEffect="non-scaling-stroke"/>)}
      {(external?['dau']:['mau','dau']).map(key=><g key={key} fill={key==='dau'?'#a91e49':'#126966'}>
        <path d={data.map((p,i)=>p[key]==null?'':(i&&data[i-1][key]!=null?'L':'M')+x(i)+' '+y(p[key])).join(' ')}
          stroke={key==='dau'?'#a91e49':'#126966'} strokeWidth={1.35} vectorEffect="non-scaling-stroke" fill="none"/>
        {data.map((p,i)=>p[key]!=null && <circle key={i} cx={x(i)} cy={y(p[key])} r={hover===i?4.5:2.5}/>)}
      </g>)}
      {data.map((p,i)=><rect key={p.date} x={x(i)-288/(days-1)} y="0" width={576/(days-1)} height="145" fill="transparent"
        onPointerEnter={()=>setHover(i)} onClick={()=>{setHover(i);if(!external)open('active',p.list,p.date)}}/>)}
    </svg>
    <div className="flex justify-between text-xs"><span>{data[0].date}</span><span>{data.at(-1).date}</span></div>
    {!external && <Button variant="plain" icon={ChevronRight} onClick={()=>open('active',current.list,current.date)}>{t('선택일 활동 보기','View selected day','查看当天活动','Ver día seleccionado')}</Button>}
  </section>;
}

export default function ActivityDashboard({locale,sessionKey,onBack,onModerate,fallback}) {
  const index = {ko:0,en:1,zh:2,es:3}[locale] ?? 1;
  const t = (...text) => text[index];
  const display = kind => (labels[kind] ?? categories[kind] ?? errors[kind])?.[index] ?? kind;
  const [model,setModel] = useState(null);
  const [failed,setFailed] = useState(false);
  const [period,setPeriod] = useState(7);
  const [dates,setDates] = useState({});
  const [tab,setTab] = useState(0);
  const [detail,setDetail] = useState(null);
  const [ga,setGa] = useState({});
  const [live,setLive] = useState(undefined);
  const [trendDays,setTrendDays] = useState(30);
  useEffect(()=>{
    let active = true;
    request().then(snapshotModel).then(result=>{if(active)setModel(result)}).catch(()=>{if(active)setFailed(true)});
    return ()=>{active=false};
  },[sessionKey]);
  const range = model && periodRange(model.asOf,period,dates.start,dates.end);
  const stats = useMemo(()=>range && model.select(range),[model,period,dates]);
  const days = period===30 ? 30 : 7;
  const showJourneys = period === 7 || period === 30;
  function loadGa(n) {
    if (ga[n] !== undefined) return;
    request('?source=ga4&days='+n).catch(()=>null).then(data=>setGa(prev=>({...prev,[n]:data})));
  }
  useEffect(()=>{if(model && (tab===1 || tab===4))loadGa(days)},[model,tab,days]);
  useEffect(()=>{
    if (!model || tab!==1) return;
    let active = true;
    const refresh = () => request('?source=realtime').catch(()=>null).then(data=>{if(active)setLive(data)});
    refresh();
    const timer = setInterval(refresh,60000);
    return ()=>{active=false;clearInterval(timer)};
  },[model,tab]);
  if (failed) return <><p className="p-3 text-sm" role="status">{t('상세 통계를 불러오지 못해 기존 집계를 표시합니다.','Showing existing totals because activity details are unavailable.','详细统计不可用，显示原有汇总。','Se muestran los totales anteriores porque faltan los detalles.')}</p>{fallback}</>;
  if (!model) return <p role="status" className="p-4">{t('조회 중…','Loading…','加载中…','Cargando…')}</p>;
  const all = t('전체 이력','All time','全部时间','Historial completo');
  const scope = range && dateName(range.first)+' – '+dateName(range.last);
  const value = (kind,list) => {
    const n = countAccounts(list);
    const people = n+' '+t('계정','accounts','账号','cuentas');
    const events = list.length+' '+t('건','events','次','eventos');
    if (kind==='signup') return people;
    return kind==='guest' ? events : people+' · '+events;
  };
  function open(kind,list,when=scope,title=display(kind)) {
    setDetail({title,list,scope:when,value:value(kind,list)});
  }
  const card = (kind,list,when,change,title=display(kind)) => {
    const [Icon,tone] = metricStyles[kind];
    return <button type="button" key={kind+title} className="admin-metric" data-tone={tone}
      aria-haspopup="dialog" onClick={()=>open(kind,list,when,title)}>
      <span className="admin-metric-label"><Icon size={16} aria-hidden="true"/>{title}<ArrowUpRight size={14} aria-hidden="true"/></span>
      <strong className="block break-words text-base tabular-nums">{value(kind,list)}</strong>
      {change && <span className="text-xs text-[#565951]">{t('이전','Prior','上期','Anterior')} {change.prior} · {change.change==null?'—':(change.change>0?'+':'')+change.change+'%'}</span>}
    </button>;
  };
  const grid = 'grid grid-cols-2 gap-2 sm:grid-cols-3';
  const overview = 'grid grid-cols-2 gap-2 sm:grid-cols-4';
  const {totals} = stats ?? {};
  const metric = kind=>card(kind,totals[kind].list,scope,totals[kind],kind==='signup'?t('신규 가입','New accounts','新增注册','Nuevas cuentas'):display(kind));
  const gaData = ga[days];
  const chart = <Trend key={tab} model={model} t={t} open={open} ga={ga[trendDays]} loadGa={n=>{setTrendDays(n);loadGa(n)}}/>;
  const missing = t('미보고','Not reported','未报告','Sin datos');
  const money = t('결제 · 도입 전','Payments · not launched','支付 · 尚未上线','Pagos · sin activar');
  const gaHeader = <div className="admin-ga-header rounded-lg p-3 text-sm">
    <div className="flex gap-2">{[7,30].map(n=><Button key={n} selected={days===n} onClick={()=>setPeriod(n)}>{n}{t('일',' days','天',' días')}</Button>)}</div>
    <p>GA4 · {days} {t('일 완료 날짜 · 10분 캐시','completed days · 10 min cache','个完整日期 · 缓存10分钟','días completos · caché de 10 min')}</p>
    <p>{gaData ? new Date(gaData.checkedAt).toLocaleString(locale,{timeZone:'Asia/Seoul'})+' KST' : gaData===null ? t('GA4 조회 불가','GA4 unavailable','GA4暂不可用','GA4 no disponible') : '…'}</p>
  </div>;
  return <section data-no-translate className="operations-dashboard mx-auto w-full max-w-5xl space-y-4 px-3 py-3 text-[#242420]">
    <div className="flex items-center justify-between">
      <h1 className="text-xl font-bold">{t('관리자 대시보드','Admin dashboard','管理仪表板','Panel de administración')}</h1>
      <Button variant="plain" icon={ArrowLeft} onClick={onBack}>{t('프로필로','Profile','个人主页','Perfil')}</Button>
    </div>
    <div className="sticky top-0 z-10 bg-[#f8f6f1] py-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <b>{all} · KST</b><span>{new Date(model.asOf).toLocaleString(locale,{timeZone:'Asia/Seoul'})}</span>
      </div>
      <div className="admin-totals mt-1 flex gap-2 overflow-x-auto lg:grid lg:grid-cols-6">
        {['signup','vote','photo','invite','pending','guest'].map(kind=><div key={kind} className="grid shrink-0">
          {card(kind,model.cumulative[kind],all)}
        </div>)}
      </div>
    </div>
    <div className="admin-tabs" role="group" aria-label={t('관리 기능','Admin sections','管理功能','Secciones')}>
      {tabs.map((title,i)=>{
        const [icon,tone] = tabStyles[i];
        return <Button key={i} variant="tab" icon={icon} tone={tone} selected={tab===i} onClick={()=>setTab(i)}>{t(...title)}</Button>;
      })}
    </div>
    {tab!==1 && tab!==4 && <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('기간','Period','期间','Periodo')}><CalendarDays size={18} className="mr-1 text-[#475569]" aria-hidden="true"/>{periods.map(([key,...title])=><Button key={key} selected={period===key} onClick={()=>setPeriod(key)}>{t(...title)}</Button>)}</div>}
    {tab!==1 && tab!==4 && period==='custom' && <div className="flex flex-wrap gap-2">{['start','end'].map((key,i)=><input type="date" aria-label={i?t('종료','End','结束','Fin'):t('시작','Start','开始','Inicio')} key={key}
      className="rounded-lg border border-slate-400 bg-white p-2" value={dates[key]??''} onChange={e=>setDates({...dates,[key]:e.target.value})}/>)}</div>}
    {tab!==1 && tab!==4 && (stats ? <p className="text-sm">{scope} · KST · {t('이전 동일 일수 대비','vs. preceding period','与上期比较','vs. período anterior')}</p> : <p role="alert">{t('오늘까지 최대 366일을 선택하세요.','Select up to 366 days ending by today.','请选择截至今天的366天以内。','Elige hasta 366 días hasta hoy.')}</p>)}
    {stats && tab===0 && <>
      <div className={overview}>{['signup','vote','photo','invite'].map(metric)}</div>
      <h2 className="font-bold">{t('신규 가입 계정의 순차 활동','New account journey','新账号活动顺序','Ruta de nuevas cuentas')}</h2>
      <div className={overview}>{stats.steps.map(step=>card(step.kind,step.list,scope,null,display(step.kind)+' · '+(step.rate==null?'—':step.rate+'%')))}</div>
      <p className="text-sm">{t('기간 내 가입 → 평가 → 사진 → 초대. 외부 응답은 별도 집계합니다.','Signup → rating → photo → invite within period. Guest responses are separate.','期间内注册 → 评价 → 照片 → 邀请。访客反馈单独统计。','Registro → valoración → foto → invitación. Las respuestas externas se cuentan aparte.')}</p>
      {chart}
    </>}
    {tab===1 && <>
      {gaHeader}
      <div className="admin-ga-summary rounded-lg bg-white p-3 text-sm">
        <p>{t('최근 30분 활성 사용자','Active users in last 30 min','最近30分钟活跃用户','Usuarios activos en 30 min')} · <b>{live===undefined?'…':live?.count ?? missing}</b>
          {live && <span> · {new Date(live.checkedAt).toLocaleTimeString(locale,{timeZone:'Asia/Seoul'})} KST</span>}</p>
        <p>{t('최근 30일 활성 사용자 (어제까지)','Active users, 30 days through yesterday','近30天活跃用户（截至昨天）','Usuarios activos en 30 días hasta ayer')} · <b>{gaData===undefined?'…':gaData?.mau ?? missing}</b></p>
        <p>{t('외부 분류 시작일은 2026년 12월 23일입니다. 그 이전 활동은 30일 집계에서 제외됩니다.','External classification began on Dec 23, 2026. Earlier activity is excluded from the 30-day count.','外部活动分类始于2026年12月23日，之前的活动不计入30天统计。','La clasificación externa empezó el 23 de diciembre de 2026. El recuento de 30 días excluye la actividad anterior.')}</p>
        <p>{t('비회원 포함 · 실시간은 GA4 속성 전체, 30일은 외부로 분류된 활동만 집계합니다. 관리자·QA 계정은 수집 단계에서 제외합니다.','Includes guests. Live counts cover the GA4 property. The 30-day count uses classified external activity only. Admin and QA accounts are blocked at collection.','含访客。实时统计整个GA4媒体资源，30天仅统计标记为外部的活动。管理员和测试账号在采集时排除。','Incluye invitados. El dato en vivo abarca la propiedad GA4 y el de 30 días solo actividad externa clasificada. Se excluyen cuentas de administración y pruebas al recopilar datos.')}</p>
      </div>
      {['countries','browsers'].map((key,i)=><details key={key} className="rounded-lg bg-white p-3">
        <summary>{i?t('브라우저','Browser','浏览器','Navegador'):t('국가','Country','国家','País')} · {t('활성 사용자','Active users','活跃用户','Usuarios activos')}</summary>
        {gaData?.[key]?.length ? gaData[key].map(r=><p key={r.name} className="flex justify-between gap-2 text-sm"><span>{r.name}</span><b>{r.count}</b></p>):missing}
      </details>)}
      <ActivationInsights locale={locale} days={days}/>
      {chart}
    </>}
    {stats && tab===2 && <>
      <div className={grid}>{['photo','vote','guest','invite','comment'].map(metric)}{card('waiting',stats.waiting,scope)}</div>
      <p className="text-sm">{t('기간 내 공개 사진당 회원 평가','Ratings per published photo','每张公开照片的会员评价','Valoraciones por foto')} · {stats.average?.toFixed(1) ?? '—'}</p>
      <p className="text-sm">{t('첫 응답까지 평균 분 · 응답받은 사진만','Mean minutes to first response · answered photos','首次反馈平均分钟数 · 已获反馈照片','Minutos hasta la primera respuesta · fotos con respuesta')} · {stats.minutes?.toFixed(1) ?? '—'}</p>
      {stats.categories.map(c=><section key={c.category} className={grid}>
        {card('photo',c.photos,scope, null,display(c.category)+' · '+display('photo'))}
        {card('vote',c.votes,scope,null,display(c.category)+' · '+display('vote'))}
      </section>)}
      <h2 className="font-bold">{t('가입 후 재활동 · 지난 날짜만','Returning accounts · completed days','注册后回访 · 完整日期','Retorno · días completos')}</h2>
      <div className={grid}>{stats.retention.map(r=>card('signup',r.returned,scope,null,'D'+r.n+' · '+(r.rate==null?'—':r.rate+'%')+' ('+r.returned.length+'/'+r.cohort+')'))}</div>
      {showJourneys && <ActivationInsights locale={locale} days={days}/>}
    </>}
    {stats && tab===3 && <>
      <div className={grid}>{metric('report')}{metric('review')}{card('pending',model.cumulative.pending,all)}</div>
      <p>{t('신고 대상','Reported targets','举报对象','Objetivos')} · {stats.targets}</p>
      <div className={grid}>{stats.reasons.map(r=>card('report',r.list,scope,null,r.reason))}</div>
      <Button variant="action" tone="red" icon={ShieldAlert} onClick={onModerate}>{t('신고 검토','Review reports','审核举报','Revisar denuncias')}</Button>
    </>}
    {tab===4 && <>
      {gaHeader}
      {Object.keys(errors).map(key=><p key={key} className="admin-status flex justify-between gap-2 text-sm" data-tone={key==='safety_report_submit'?'red':'amber'}>{display(key)} <b>{gaData?.events?.find(row=>row.name===key)?.count ?? missing}</b></p>)}
      <p>{money}</p>
      <IntegrationMetrics locale={locale}/>
    </>}
    {detail && <Detail key={detail.title} metric={detail} close={()=>setDetail(null)} t={t} display={display}/>}
  </section>;
}
