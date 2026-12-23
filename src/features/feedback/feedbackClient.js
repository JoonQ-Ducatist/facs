import { isAnalyticsQaSession } from '../../services/analyticsAudience.js';
import { trackGa4Event } from '../../services/ga4.js';
import {invitationUrl} from './entryIntent.js';
import {supabase} from '../../services/supabaseClient.js';
export const noteOptions={es:[['clear','La cara se ve bien'],['natural','Se ve natural'],['lighting','Prueba con más luz'],['background','Prueba un fondo más sencillo'],['crop','Prueba otro encuadre']],zh:[['clear','脸部清楚'],['natural','看起来自然'],['lighting','可以试试更亮的光线'],['background','可以试试更简洁的背景'],['crop','可以试试换个裁切方式']],en:[['clear','Face is easy to see'],['natural','Looks natural'],['lighting','Try brighter lighting'],['background','Try a simpler background'],['crop','Try a different crop']],ko:[['clear','얼굴이 잘 보여요'],['natural','자연스러워요'],['lighting','조금 더 밝게 찍어보세요'],['background','배경을 단순하게 해보세요'],['crop','사진을 다르게 잘라보세요']]};
export async function feedbackRpc(name,args){
 if(!supabase)throw Error('UNAVAILABLE');const r=await supabase.rpc(name,args);if(r.error)throw Error('UNAVAILABLE');return r.data;
}
export async function createInvite(postId,locale='en'){
 const bytes=crypto.getRandomValues(new Uint8Array(32));const token=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
 await feedbackRpc('manage_feedback_test',{target_post_id:postId,operation:'invite',token_digest:hash});
 trackGa4Event('invite_link_created',{locale,ratingType:'outfit'});
 return invitationUrl(location.origin,token,locale);
}
export async function externalRequest(token,action,extra={}){
 const {data:sessionData,error:sessionError}=await supabase?.auth.getSession()||{data:{},error:true};
 const analyticsAudience=isAnalyticsQaSession()?'internal':sessionError?'unknown':'external';
 const r=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',...(sessionData.session?.access_token?{Authorization:'Bearer '+sessionData.session.access_token}:{})},body:JSON.stringify({token,action,analyticsAudience,...extra}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(action==='image'){if(!r.ok)throw Error('UNAVAILABLE');return r.blob();}const data=await r.json();if(!r.ok||!data.ok)throw Error(data.code||'UNAVAILABLE');return data;
}
