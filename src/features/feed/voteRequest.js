/** One in-flight request per card. A failed attempt releases the lock for retry. */
export function createVoteRequest(){let pending=false;return{get pending(){return pending;},async run(action){if(pending)return{ok:false,busy:true};pending=true;try{return await action();}finally{pending=false;}}};}
export function ratingCountPrompt(count,locale='en'){
 if(count===null)return locale === "zh" ? "暂时无法获取评价数。" : locale === 'es' ? "Recuento de calificaciones no disponible" : locale==='en'?'Rating count unavailable':'평가 수를 확인하지 못했어요.';
 if(count===0)return locale === "zh" ? "还没有评价，来留下第一条吧。" : locale === 'es' ? "Aún no hay opiniones. Puedes dejar la primera." : locale==='en'?'No opinions yet. You can leave the first one.':'아직 의견이 없어요. 첫 의견을 남겨보세요.';
 return locale === 'zh' ? `已记录 ${count.toLocaleString('zh-CN')} 条评价` : locale === 'es' ? `${count.toLocaleString('es')} ${count === 1 ? 'valoración guardada' : 'valoraciones guardadas'}` : locale==='en'?`${count.toLocaleString()} ${count === 1 ? 'rating' : 'ratings'} saved`:`저장된 평가 ${count.toLocaleString()}건`;
}
