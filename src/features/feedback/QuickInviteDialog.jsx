import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent } from '../../components/ui/Dialog.jsx';
import InvitationActions from './InvitationActions.jsx';
import { createInvite, feedbackRpc } from './feedbackClient.js';

const messages = {
  ko: { title:'친구에게 내 사진 평가받기', text:'친구는 가입 없이 의견을 남길 수 있어요. 발급한 링크는 7일 동안 유효해요.', consent:'내 공개 사진을 링크를 받은 사람이 보고 전달할 수 있다는 데 동의합니다.', replace:'새 링크를 만들면 사용 중인 링크가 종료돼요.', create:'초대 링크 만들기', replaceButton:'새 링크 발급', loading:'사진 확인 중…', error:'초대 링크를 만들지 못했어요. 다시 시도해 주세요.', close:'닫기', manage:'내 사진 평가 관리' },
  en: { title:'Ask friends for photo feedback', text:'Friends can answer without an account. Your link is valid for seven days.', consent:'I agree that anyone with this link can view and forward my public photo.', replace:'Creating a new link disables the previous link.', create:'Create invite link', replaceButton:'Replace invite link', loading:'Checking your photo…', error:'Could not create the invitation. Please try again.', close:'Close', manage:'Manage my photo tests' },
  zh: { title:'请朋友评价我的照片', text:'朋友无需注册即可反馈。链接有效期为七天。', consent:'我同意获得链接的人查看和转发我的公开照片。', replace:'创建新链接会停用当前链接。', create:'创建邀请链接', replaceButton:'重新创建链接', loading:'正在确认照片…', error:'未能创建邀请链接，请重试。', close:'关闭', manage:'管理我的照片评价' },
  es: { title:'Pide opinión sobre tu foto', text:'Tus amigos pueden responder sin registrarse. El enlace es válido durante siete días.', consent:'Acepto que cualquier persona con el enlace pueda ver y reenviar mi foto pública.', replace:'Crear un enlace nuevo desactiva el anterior.', create:'Crear enlace de invitación', replaceButton:'Reemplazar enlace', loading:'Comprobando tu foto…', error:'No se pudo crear la invitación. Inténtalo de nuevo.', close:'Cerrar', manage:'Gestionar valoraciones' },
};

export default function QuickInviteDialog({postId, locale, onClose, onManage}) {
  const t=messages[locale] ?? messages.en;
  const [photo,setPhoto]=useState(null);
  const [loading,setLoading]=useState(true);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [link,setLink]=useState('');
  const pending=useRef(false);
  useEffect(()=>{
    let active=true;
    void feedbackRpc('list_my_feedback_tests',{}).then(data=>{
      if(!active)return;
      const row=data?.posts?.find(p=>p.id===postId && p.status==='published' && !p.stopped);
      setPhoto(row??null);
      setError(!row);
    }).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[postId]);
  async function create(){
    if(!photo || !consent || pending.current)return;
    pending.current=true;
    setBusy(true);
    setError(false);
    try{
      if(!photo.managed)await feedbackRpc('manage_feedback_test',{target_post_id:postId,operation:'start'});
      const next=await createInvite(postId,locale);
      setLink(next);
    }catch{setError(true);}finally{pending.current=false;setBusy(false);}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!pending.current)onClose();}}><DialogContent title={t.title} aria-describedby={undefined}>
    <section data-no-translate className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-[#fbf9f4] p-4 text-[#1b1c19] shadow-xl">
      <div className="flex items-center justify-between gap-3"><h2 className="text-base font-bold">{t.title}</h2><button type="button" className="min-h-11 px-2 text-sm" disabled={busy} onClick={onClose}>{t.close}</button></div>
      <p className="mt-2 text-sm">{t.text}</p>
      {loading&&<p role="status" className="mt-3 text-sm">{t.loading}</p>}
      {error&&<p role="alert" className="mt-3 text-sm text-[#a91e49]">{t.error}</p>}
      {link?<InvitationActions link={link} locale={locale}/>:photo&&<div className="mt-3 space-y-3">
        {photo.activeInvite&&<p className="text-sm font-semibold text-[#735c00]">{t.replace}</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} onChange={event=>setConsent(event.target.checked)}/><span>{t.consent}</span></label>
        <button type="button" disabled={!consent||busy} onClick={create} className="ui-primary-action min-h-11 w-full rounded-lg bg-[#a91e49] px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{busy?t.loading:photo.activeInvite?t.replaceButton:t.create}</button>
      </div>}
      <button type="button" disabled={busy} onClick={onManage} className="mt-3 min-h-11 w-full text-sm font-semibold text-[#735c00] underline">{t.manage}</button>
    </section>
  </DialogContent></Dialog>;
}
