import { uiText } from '../../services/uiText.js';
import{useState}from'react';import{growthRequest}from'../../services/growthApi.js';
import SurveyInsights from './SurveyInsights.jsx';

function MemberActivity({data, weekly, locale}) {
 const en = locale === "en";
 const period = en ? (weekly ? 'Last 7 days' : 'Last 30 days') : uiText(locale, weekly ? '최근 7일' : '최근 30일');
 const labels = {
  new_members: en ? 'New accounts' : uiText(locale, "신규 계정"),
  uploaders: en ? 'Uploaders' : uiText(locale, "작성 계정"),
  published_posts: en ? 'Surviving published posts' : uiText(locale, "현재 공개된 게시물"),
  voters: en ? 'Voters' : uiText(locale, "평가 계정"),
  votes: en ? 'Stored votes' : uiText(locale, "저장된 평가"),
 };
 return <div><h3 className="text-xs font-bold">{period}</h3>
  <p className="text-[11px]">{en ? 'Excludes known demo, QA and operator accounts. Counts describe accounts, not verified people.' : uiText(locale, "알려진 데모·QA·운영자 계정 제외. 실제 사람 수가 아닌 계정 단위 집계입니다.")}</p>
  {Object.entries(data).map(([key,value]) => <p key={key} className="text-xs">{labels[key]}: {value}</p>)}
 </div>;
}
export default function IntegrationMetrics({locale='en'}){
 const en=locale==='en';const[state,S]=useState({}),[busy,B]=useState(''),[comments,C]=useState(null);
 async function load(action){B(action);const r=await growthRequest(action);S(s=>({...s,[action]:r}));if(action==='youtube-comments'&&r.ok)C(r.data.comments);B('');}
 return <section className="space-y-3 rounded-lg border border-[#d7d1c5] bg-white p-3"><h2 className="text-sm font-bold">{locale === 'es' ? "Estadísticas del canal conectado" : en?'Connected channel insights':uiText(locale, "연결된 채널 지표")}</h2><p className="text-[11px] text-[#66686d]">{locale === 'es' ? "Solo administradores. Agregados diarios en caché; las vistas de video no son registros atribuidos. Sin respuestas automáticas." : en?'Admin only. Daily cached aggregates; video views are not attributed registrations. No automatic replies.':uiText(locale, "관리자만 조회합니다. 집계는 하루 캐시를 쓰며 영상 조회수를 가입 성과로 단정하지 않습니다. 자동 답변은 하지 않습니다.")}</p><SurveyInsights locale={locale} /><div className="flex flex-wrap gap-2">{[['members-week',locale === 'es' ? "Actividad de miembros regulares · 7 días" : en?'Ordinary member activity · 7 days':uiText(locale, "일반회원 활동 조회 · 7일")],['members',locale === 'es' ? "Actividad de miembros regulares · 30 días" : en?'Ordinary member activity · 30 days':uiText(locale, "일반회원 활동 조회 · 30일")],['youtube',locale === 'es' ? "Cargar rendimiento de YouTube" : en?'Load YouTube performance':uiText(locale, "YouTube 성과 조회")],['youtube-comments',locale === 'es' ? "Leer comentarios públicos" : en?'Read public comments':uiText(locale, "공개 댓글 읽기")]].map(([a,label])=><button key={a} type="button" disabled={Boolean(busy)} onClick={()=>load(a)} className="min-h-9 rounded border px-2 text-xs disabled:opacity-50">{busy===a?(locale === 'es' ? "Cargando…" : en?'Loading…':uiText(locale, "조회 중…")):label}</button>)}</div>{Object.entries(state).map(([a,r])=>!r.ok?<p key={a} role="status" className="text-xs">{a}: {locale === 'es' ? "Conexión no disponible. Las métricas de operaciones existentes siguen disponibles." : en?'Connection unavailable. Existing operations metrics remain available.':uiText(locale, "연결을 확인하지 못했어요. 기존 운영 지표는 계속 사용할 수 있습니다.")}</p>:(a==='members'||a==='members-week')?<MemberActivity key={a} data={r.data} weekly={a==='members-week'} locale={locale} />:a==='youtube'?<div key={a}><p className="text-[11px]">{r.data.checkedAt}</p>{r.data.videos.map(v=><p key={v.id} className="my-2 text-xs"><a href={v.url} target="_blank" rel="noreferrer" className="underline">{v.title}</a> · {v.views} {locale === 'es' ? "vistas" : en?'views':uiText(locale, "조회")} · {v.comments} {locale === 'es' ? "comentarios" : en?'comments':uiText(locale, "댓글")}</p>)}</div>:null)}{comments&&<div>{comments.length?comments.map(c=><article key={c.id} className="my-2 rounded border p-2 text-xs"><a href={c.url} target="_blank" rel="noreferrer" className="font-bold underline">{c.author} · {c.publishedAt}</a><p className="whitespace-pre-wrap">{c.text}</p></article>):<p className="text-xs">{locale === 'es' ? "No se devolvieron comentarios públicos. No se consultaron los comentarios retenidos." : en?'No public comments returned. Held comments were not queried.':uiText(locale, "이번 조회에 공개 댓글이 없습니다. 보류 댓글은 조회 대상이 아닙니다.")}</p>}</div>}</section>;
}
