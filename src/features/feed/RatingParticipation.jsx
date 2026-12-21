import { uiText } from '../../services/uiText.js';
import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../../services/analytics.js';
import { scrollFeedCardIntoView } from './feedCardScroll.js';
import { confirmedRating, ratingGoal, ratingGoalProgress, dayKey, demoStarter, nextPhotoNeedingFeedback, nextFeedCard, nextVisibleCard, readRatingState, retainedDays, weekParticipation, writeRatingState } from './ratingParticipation.js';

export function useRatingParticipation({ cards, votedIds, userId, eligible, onVote, hasMore, locale }) {
  const ownerRef=useRef(userId);ownerRef.current=userId;
  const stateRef=useRef({owner:null,completed:[],days:[],skipped:[],dismissed:false,curated:false});
  const [,render]=useState(0);
  const followup = useRef(null);
  const [notice,setNotice]=useState(false);
  const visitKey=`facs_rating_visit_v1:${userId}`;
  const dayStorageKey=`facs_rating_days_v1:${userId}`;
  function load() {
    if(stateRef.current.owner===userId) return stateRef.current;
    let local,session;try{local=window.localStorage;session=window.sessionStorage;}catch{}
    const visit=readRatingState(session,visitKey,{});
    const stored=readRatingState(local,dayStorageKey,{});
    stateRef.current={owner:userId,goal:ratingGoal(visit.goal),completed:Array.isArray(visit.completed)?visit.completed.filter(x=>typeof x==='string').slice(-100):[],skipped:Array.isArray(visit.skipped)?visit.skipped.filter(x=>typeof x==='string').slice(-100):[],dismissed:visit.dismissed===true,shown:visit.shown===true,curated:visit.curated===true,days:retainedDays(stored.days)};
    return stateRef.current;
  }
  const state=load();
  function save(next) {
    stateRef.current=next;
    try{writeRatingState(window.sessionStorage,visitKey,{goal:ratingGoal(next.goal),completed:next.completed,skipped:next.skipped,dismissed:next.dismissed,shown:next.shown,curated:next.curated});writeRatingState(window.localStorage,dayStorageKey,{days:next.days});}catch{}
    render(n=>n+1);
  }
  useEffect(()=>{
    if(userId){try{writeRatingState(window.localStorage,dayStorageKey,{days:stateRef.current.days});}catch{}}
    if(!eligible||!userId||!cards.length||stateRef.current.shown) return;
    save({...stateRef.current,shown:true});
    trackEvent('rating_feed_viewed');
  },[eligible,userId,cards.length]);
  const starter=eligible&&!votedIds?.size&&!state.dismissed?demoStarter(cards,votedIds,userId):null;
  function moveTo(card) {
    if(!card)return false;
    const element=document.querySelector(`article[data-post-id="${card.id}"]`);
    return scrollFeedCardIntoView(element);
  }
  function feedbackTarget(card) {
    const current = stateRef.current;
    if (!eligible || !votedIds?.has(card.id)) return;
    const index=cards.findIndex(item=>item.id===card.id);
    return index<0?undefined:nextPhotoNeedingFeedback(cards.slice(index+1), card.id, votedIds, current.skipped, userId);
  }
  function next(card,skip=false) {
    const current=stateRef.current;
    const skipped=skip?[...new Set([...current.skipped,card.id])].slice(-100):current.skipped;
    if(skip && !current.skipped.includes(card.id)){save({...current,skipped});if(eligible)trackEvent('rating_skipped');}
    const firstRatingNext = !skip && eligible && current.completed.length === 1 && current.completed[0] === card.id;
    const preferred = skip ? null : feedbackTarget(card);
    if (firstRatingNext && (followup.current?.owner !== userId || (preferred && !followup.current.postId))) {
      followup.current = { owner: userId, postId: preferred?.id };
      trackEvent(preferred ? 'rating_followup_opened' : 'rating_followup_unavailable', { locale, category: preferred?.category, evaluationType: preferred?.evaluationType });
    }
    const target = preferred ?? nextFeedCard(cards,card.id,votedIds,skipped,userId,current.curated);
    const following = nextVisibleCard(cards, card.id);
    const moved = moveTo(target) || (following !== target && moveTo(following));
    setNotice(!moved && !hasMore);
    return moved;
  }
  async function vote(value,card) {
    const owner=userId;
    const result=await onVote(value,card);
    if(ownerRef.current!==owner)return;
    if(!result?.ok||!result.server||!eligible)return result;
    const current=stateRef.current;
    const updated=confirmedRating(current,card.id);
    if(updated===current)return result;
    const returning=current.days.length>0&&!current.days.includes(dayKey());
    save(updated);trackEvent('rating_vote_saved');
    if (current.completed.length === 1 && followup.current?.owner === owner && followup.current.postId === card.id) {
      trackEvent('rating_followup_saved', { locale, category: card.category, evaluationType: card.evaluationType });
    }
    if(returning)trackEvent('rating_returned');
    if(updated.completed.length===3)trackEvent('rating_session_completed');
    return result;
  }
  return {starter,state,notice,hasMore,setGoal(goal){save({...stateRef.current,goal:ratingGoal(goal)});},weekDays:weekParticipation(state.days),vote,next,feedbackTarget,start(){if(!starter)return;trackEvent('rating_prompt_started');save({...stateRef.current,dismissed:true,curated:true});moveTo(starter);},dismiss(){save({...stateRef.current,dismissed:true,curated:false});}};
}

/** Optional, compact guidance; never replaces the feed or gates another action. */
export default function RatingParticipation({ locale, participation:p }) {
  const en=locale==='en';const count=p.state.completed.length;const progress=ratingGoalProgress(p.state.completed,p.state.goal);
  if(!p.starter&&!count&&!p.weekDays&&!p.notice)return null;
  return <aside data-no-translate className="mx-4 mb-1.5 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-[#d9d4c9] bg-[#fbf9f4] px-3 py-2 text-[#1b1c19]" aria-label={locale === 'es' ? "Tu participación" : en?'Your participation':uiText(locale, "내 평가 참여")}>
    <div className="min-w-0 flex-1 text-[11px] leading-relaxed" aria-live="polite">{p.starter?<><strong>{locale === 'es' ? "Tres fotos de demostración. Comienza con una." : en?'Three demo photos. Start with one.':uiText(locale, "데모 사진 3장. 한 장부터 시작해 보세요.")}</strong><p className="text-[10px] text-[#66686d]">{locale === 'es' ? "No hay respuesta correcta. Elige lo que te parezca adecuado." : en?'No right answer. Choose what feels right to you.':uiText(locale, "정답은 없어요. 내 느낌대로 선택하세요")}</p></>:count?<><strong>{count===1?(locale === 'es' ? "¡Tu primera opinión de esta visita se ha guardado!" : en?'Your first opinion this visit is saved!':uiText(locale, "이번 방문의 첫 의견이 반영됐어요!")):progress.reached?(locale === 'es' ? "Tu objetivo elegido se ha completado. ¡Gracias!" : en?'Your chosen goal is complete. Thank you!':uiText(locale, "선택한 목표를 달성했어요. 고마워요!")):(locale === 'es' ? "Tu opinión se ha guardado." : en?'Your opinion is saved.':uiText(locale, "의견이 반영됐어요."))}</strong><p className="text-[10px] text-[#66686d]">{progress.reached?(locale === 'es' ? `${count} guardado. Tu objetivo de ${progress.target} calificaciones se ha completado. Continuar es opcional.` : en?`${count} saved. Your ${progress.target}-rating goal is complete. Continuing is optional.`:`${count}${uiText(locale, "개 저장 완료. 선택한")} ${progress.target}${uiText(locale, "개 목표를 달성했어요. 여기서 쉬어도 좋아요.")}`):(locale === 'es' ? `${count} / ${progress.target} en esta visita · Continuar es opcional.` : en?`${count}/${progress.target} this visit · Continuing is optional.`:`${uiText(locale, "이번 방문")} ${count}/${progress.target} ${uiText(locale, "· 더 참여해도, 여기서 쉬어도 좋아요.")}`)}</p></>:null}{p.weekDays>0&&<p className="text-[10px] text-[#66686d]">{locale === 'es' ? `Participaste ${p.weekDays} día${p.weekDays===1?'':'s'} esta semana en este navegador.` : en?`You participated on ${p.weekDays} day${p.weekDays===1?'':'s'} this week on this browser.`:`${uiText(locale, "이 브라우저에서 이번 주")} ${p.weekDays}${uiText(locale, "일 참여했어요.")}`}</p>}{p.notice&&<p className="text-[10px] text-[#66686d]">{p.hasMore?(locale === 'es' ? "Desplázate hacia abajo para ver más fotos." : en?'Scroll down for more photos.':uiText(locale, "아래로 내려 더 많은 사진을 볼 수 있어요.")):(locale === 'es' ? "No hay más fotos sin calificar en esta lista. Prueba con otra categoría." : en?'No more unrated photos in this list. Try another category.':uiText(locale, "현재 목록을 다 봤어요. 다른 카테고리도 살펴보세요."))}</p>}</div>
    <div className="flex w-full flex-wrap items-center gap-1" role="group" aria-label={locale === 'es' ? "Objetivo de calificación opcional" : en?'Optional rating goal':uiText(locale, "선택형 평가 목표")}><span className="mr-1 text-[10px]">{locale === 'es' ? "Elige un objetivo para esta visita:" : en?'Choose a goal for this visit:':uiText(locale, "이번 방문 목표 선택:")}</span>{[1,3,5].map(n=><button type="button" key={n} aria-pressed={progress.target===n} onClick={()=>p.setGoal(n)} className={`min-h-9 rounded-lg border px-2 text-[11px] ${progress.target===n?'border-[#c52a52] bg-[#c52a52]/10':'border-[#d9d4c9]'}`}>{locale === 'es' ? `${n} ${n===1?'calificación':'calificaciones'}` : en?`${n} rating${n===1?'':'s'}`:uiText(locale, "{count}개 평가", { count: n })}</button>)}</div>
    {p.starter&&<><button type="button" onClick={p.start} className="min-h-9 shrink-0 rounded-full border border-[#d94c70]/60 px-2.5 py-1 text-[10px] font-bold text-[#a22d50]">{locale === 'es' ? "Ver foto de demostración" : en?'View demo photo':uiText(locale, "데모 사진 보기")}</button><button type="button" onClick={p.dismiss} aria-label={locale === 'es' ? "Descartar por esta visita" : en?'Dismiss for this visit':uiText(locale, "이번 방문 안내 닫기")} className="min-h-9 px-2 text-xs text-[#66686d]">×</button></>}
  </aside>;
}
