import { trackGa4Event } from '../../services/ga4.js';
import { useRef, useState } from 'react';
import { invitationMessage, shareInvitation } from './entryIntent.js';

export default function InvitationActions({ link, locale }) {
  const ko = locale === 'ko';
  const message = invitationMessage(link, locale);
  const [feedback, setFeedback] = useState(null);
  const pending = useRef(false);
  const linkField = useRef(null);
  const messageField = useRef(null);
  const messageDetails = useRef(null);
  const busy = feedback?.result === 'pending';

  async function run(action) {
    if (pending.current) return;
    pending.current = true;
    trackGa4Event('invite_share_requested',{locale});
    setFeedback({ action, result: 'pending' });
    try {
      let result = 'copied';
      if (action === 'share') {
        result = await shareInvitation(link, locale);
      } else {
        await navigator.clipboard.writeText(action === 'message' ? message : link);
      }
      setFeedback({ action, result });
      if(['copied','shared'].includes(result))trackGa4Event('invite_share_handoff',{locale});
    } catch {
      setFeedback({ action, result: 'failed' });
      if (action === 'message' && messageDetails.current) messageDetails.current.open = true;
      const field = action === 'message' ? messageField.current : linkField.current;
      field?.focus();
      field?.select();
    } finally {
      pending.current = false;
    }
  }

  function button(action, label) {
    const result = feedback?.action === action ? feedback.result : null;
    const complete = result === 'copied' || result === 'shared';
    return (
      <button type="button" className="invite-action"
        data-complete={complete} aria-disabled={busy} onClick={() => run(action)}>
        {result === 'pending' ? ((locale === 'es' ? "Procesando..." : locale === 'zh' ? "正在处理…" : ko ? '처리 중…' : 'Working…'))
          : result === 'copied' ? (action === 'message' ? ((locale === 'es' ? "✓ Texto y enlace copiados" : locale === 'zh' ? "✓ 已复制文案和链接" : ko ? '✓ 문구와 링크 복사됨' : '✓ Message and link copied')) : ((locale === 'es' ? "✓ Enlace copiado" : locale === 'zh' ? "✓ 已复制链接" : ko ? '✓ 링크 복사됨' : '✓ Link copied')))
          : result === 'shared' ? ((locale === 'es' ? "✓ Compartido" : locale === 'zh' ? "✓ 已共享" : ko ? '✓ 공유 완료' : '✓ Shared'))
          : label}
      </button>
    );
  }

  let status = '';
  if (feedback?.result === 'copied') {
    status = feedback.action === 'message'
      ? ((locale === 'es' ? "Se ha copiado el texto de invitación y el enlace." : locale === 'zh' ? "已复制邀请文案和链接。" : ko ? '요청 문구와 링크를 복사했어요.' : 'Request message and link copied.'))
      : ((locale === 'es' ? "Se ha copiado el enlace de invitación." : locale === 'zh' ? "已复制邀请链接。" : ko ? '초대 링크를 복사했어요.' : 'Invitation link copied.'));
  } else if (feedback?.result === 'shared') {
    status = (locale === 'es' ? "Se ha activado la función de compartir del dispositivo." : locale === 'zh' ? "已调用设备的共享功能。" : ko ? '기기의 공유 기능을 사용했어요.' : 'Used your device’s share feature.');
  } else if (feedback?.result === 'cancelled') {
    status = (locale === 'es' ? "Se ha cancelado la acción de compartir." : locale === 'zh' ? "已取消共享。" : ko ? '공유를 취소했어요.' : 'Sharing cancelled.');
  } else if (feedback?.result === 'failed') {
    status = feedback.action === 'message'
      ? ((locale === 'es' ? "Copia manualmente el texto y el enlace seleccionados." : locale === 'zh' ? "请手动复制已选中的文案和链接。" : ko ? '선택된 문구와 링크를 직접 복사해 주세요.' : 'Copy the selected message and link manually.'))
      : ((locale === 'es' ? "Copia manualmente el enlace de invitación seleccionado." : locale === 'zh' ? "请手动复制已选中的邀请链接。" : ko ? '선택된 초대 링크를 직접 복사해 주세요.' : 'Copy the selected invitation link manually.'));
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-[#d7d1c5] bg-white p-3">
      <label style={{ display: 'block' }}>
        {(locale === 'es' ? "Enlace de invitación · Al crear un enlace nuevo se desactivará el anterior" : locale === 'zh' ? "邀请链接 · 创建新链接会停用旧链接" : ko ? '초대 링크 · 새로 만들면 이전 링크는 종료됩니다' : 'Invite link · creating another disables the previous link')}
        <input ref={linkField} readOnly value={link} style={{ width: '100%', padding: 8 }}
          onFocus={event => event.currentTarget.select()} />
      </label>
      <p className="text-xs text-[#525650]">{(locale === 'es' ? "El enlace es válido durante 7 días desde su creación." : locale === 'zh' ? "链接自创建起有效期为 7 天。" : ko ? '발급 후 7일 동안 사용할 수 있어요.' : 'This link is valid for 7 days after creation.')}</p>
      <div className="flex flex-wrap gap-1">
      {button('link', (locale === 'es' ? "Copiar enlace de invitación" : locale === 'zh' ? "复制邀请链接" : ko ? '초대 링크 복사' : 'Copy invitation link'))}
      {button('message', (locale === 'es' ? "Copiar texto y enlace" : locale === 'zh' ? "复制文案和链接" : ko ? '문구와 링크 복사' : 'Copy message and link'))}
      {button('share', (locale === 'es' ? "Compartir invitación" : locale === 'zh' ? "共享邀请" : ko ? '초대 링크 공유' : 'Share invitation'))}
      </div>
      <details ref={messageDetails}>
      <summary className="cursor-pointer text-sm font-medium text-[#735c00]">{{ ko: '요청 문구 보기', en: 'View request message', zh: '查看邀请文案', es: 'Ver texto de invitación' }[locale]}</summary>
      <label style={{ display: 'block', marginTop: 8 }}>
        {(locale === 'es' ? "Texto de invitación listo para enviar" : locale === 'zh' ? "可直接发送的邀请文案" : ko ? '바로 보낼 요청 문구' : 'Ready-to-send request message')}
        <textarea ref={messageField} readOnly rows={5} value={message} style={{ width: '100%', padding: 8 }} />
      </label>
      </details>
      <p role="status" className="text-sm font-semibold text-[#155b58]">{status}</p>
    </div>
  );
}
