import { useEffect, useRef, useState } from 'react';
import { feedbackRpc } from './feedbackClient.js';
import { drawViralResult, resultCardText, validViralResult } from './viralResult.js';
import { buildShareUrl } from '../../services/share.js';
import { trackGa4Event } from '../../services/ga4.js';

const COPY={
  ko:{create:'실제 평가 결과 카드 만들기',loading:'실제 평가 확인 중…',empty:'유효한 평가 5건 이상부터 공유 카드를 만들 수 있어요.',error:'결과 카드를 만들지 못했어요. 다시 시도하세요.',image:'사진과 계정 정보가 없는 결과 이미지',download:'이미지 저장',share:'이미지와 링크 공유',copy:'평가 링크 복사',copied:'평가 링크 복사됨',fallback:'이미지를 저장하고 평가 링크를 복사해 공유하세요.',hide:'카드 닫기'},
  en:{create:'Create feedback result card',loading:'Checking saved ratings…',empty:'A share card is available with at least five valid responses.',error:'Could not create the card. Try again.',image:'Result graphic without your photo or account details',download:'Save image',share:'Share image and link',copy:'Copy evaluation link',copied:'Evaluation link copied',fallback:'Save the image and copy the evaluation link to share.',hide:'Close card'},
  zh:{create:'生成实际评价结果卡片',loading:'正在确认已保存的反馈…',empty:'至少收到五条有效反馈后，才可生成分享卡片。',error:'无法生成卡片，请重试。',image:'不含照片和账号信息的结果图片',download:'保存图片',share:'分享图片和链接',copy:'复制评价链接',copied:'评价链接已复制',fallback:'请保存图片并复制评价链接分享。',hide:'关闭卡片'},
  es:{create:'Crear tarjeta de valoraciones reales',loading:'Comprobando valoraciones guardadas…',empty:'La tarjeta se habilita con al menos cinco respuestas válidas.',error:'No se pudo crear la tarjeta. Inténtalo otra vez.',image:'Imagen de resultados sin tu foto ni datos de cuenta',download:'Guardar imagen',share:'Compartir imagen y enlace',copy:'Copiar enlace de valoración',copied:'Enlace copiado',fallback:'Guarda la imagen y copia el enlace para compartir.',hide:'Cerrar tarjeta'},
};

export default function ViralResultShare({postId,locale}){
  const t=COPY[locale]??COPY.en;
  const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[file,setFile]=useState(null),[notice,setNotice]=useState('');
  const canvas=useRef(null);
  const pending=useRef(false);
  const url=buildShareUrl(postId,locale,window.location.href,false);
  async function create(){
    if(pending.current)return;
    pending.current=true;setBusy(true);setNotice('');setResult(null);setFile(null);
    try{
      const data=await feedbackRpc('get_my_viral_result',{target_post_id:postId});
      if(!validViralResult(data)){setNotice(t.empty);return;}
      setResult(data);
    }catch{setNotice(t.error);}finally{pending.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(!result||!canvas.current)return;
    let alive=true;
    setFile(null);
    try{
      drawViralResult(canvas.current,result,locale);
      canvas.current.toBlob(blob=>{if(alive&&blob){setFile(new File([blob],'factsmack-feedback.png',{type:'image/png'}));trackGa4Event('result_card_created',{locale,ratingType:result.evaluation==='numeric_age'?'age':'outfit'});}else if(alive)setNotice(t.error);},'image/png');
    }catch{setNotice(t.error);}
    return()=>{alive=false;};
  },[result,locale,t.error]);
  function download(){
    if(!file)return;
    trackGa4Event('result_card_save_requested',{locale});
    const objectUrl=URL.createObjectURL(file),anchor=document.createElement('a');
    anchor.href=objectUrl;anchor.download=file.name;anchor.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }
  async function share(){
    if(!file)return;
    trackGa4Event('result_card_share_requested',{locale});
    try{
      if(navigator.share&&navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file],url,title:'FACt.Smack'});
        trackGa4Event('result_card_share_handoff',{locale});return;
      }
      setNotice(t.fallback);
    }catch(error){if(error?.name!=='AbortError')setNotice(t.fallback);}
  }
  async function copy(){
    trackGa4Event('result_card_share_requested',{locale});
    try{await navigator.clipboard.writeText(url);setNotice(t.copied);trackGa4Event('result_card_share_handoff',{locale});}catch{setNotice(t.fallback);}
  }
  const label=result?resultCardText(result,locale):null;
  return <div data-no-translate className="space-y-2 rounded-lg border border-[#ded8cd] bg-[#f9f7f2] p-3 text-[#1b1c19]">
    {!result?<button type="button" disabled={busy} className="min-h-11 w-full rounded-lg border border-[#c5a059] px-3 text-sm font-bold text-[#735c00] disabled:opacity-50" onClick={create}>{busy?t.loading:t.create}</button>:<>
      <p className="text-sm font-semibold">{t.image}</p>
      <canvas ref={canvas} role="img" aria-label={`${label.title}, ${label.source}, ${label.total} ${label.count}, ${label.value}`} className="mx-auto block w-full max-w-[260px] rounded-lg border border-[#ded8cd]" />
      <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
        <button type="button" disabled={!file} className="min-h-11 rounded-md border border-[#c5a059] px-2" onClick={download}>{t.download}</button>
        <button type="button" disabled={!file} className="ui-primary-action min-h-11 rounded-md bg-[#a91e49] px-2 text-white" onClick={share}>{t.share}</button>
      </div>
      <button type="button" className="min-h-10 w-full font-semibold text-[#735c00] underline" onClick={copy}>{t.copy}</button>
      <button type="button" className="min-h-10 w-full text-sm" onClick={()=>{setResult(null);setFile(null);setNotice('');}}>{t.hide}</button>
    </>}
    {notice&&<p role="status" className="text-sm">{notice}</p>}
    {notice===t.fallback&&<input readOnly value={url} aria-label={t.copy} onFocus={e=>e.currentTarget.select()} className="w-full text-xs"/>}
  </div>;
}
