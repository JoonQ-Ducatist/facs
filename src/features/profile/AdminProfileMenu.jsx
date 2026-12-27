import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

const names = {
  ko: ['마이페이지', '내 프로필', '평가·초대', '관리자 대시보드', '신고 검토', '닫기'],
  en: ['My page', 'My profile', 'Ratings & invites', 'Admin dashboard', 'Review reports', 'Close'],
  zh: ['我的', '个人主页', '评价与邀请', '管理仪表板', '审核举报', '关闭'],
  es: ['Mi cuenta', 'Mi perfil', 'Valoraciones e invitaciones', 'Panel de administración', 'Revisar denuncias', 'Cerrar'],
};

export default function AdminProfileMenu({ locale, wide, children, onProfile, onFeedback, onAdmin, onModeration }) {
  const [title, profile, feedback, dashboard, reports, close] = names[locale] ?? names.en;
  const trigger = useRef(null);
  const [anchor, setAnchor] = useState(null);

  function positionMenu(open) {
    if (!open) return;
    const rect = trigger.current.getBoundingClientRect();
    if (!wide) {
      const top = rect.bottom + 8;
      setAnchor({
        top, left: 'auto', right: Math.max(8, window.innerWidth - rect.right),
        maxHeight: window.innerHeight - top - 8,
      });
      return;
    }
    setAnchor({
      left: Math.max(8, Math.min(window.innerWidth - 308, rect.right + 12)),
      top: Math.max(8, Math.min(window.innerHeight - 320, rect.top)),
    });
  }

  return <Dialog.Root onOpenChange={positionMenu}>
    <Dialog.Trigger asChild ref={trigger}>{children}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="feed-view-overlay feed-view-overlay--wide" />
      <Dialog.Content data-no-translate aria-describedby={undefined}
        className="feed-view-picker feed-view-picker--wide" style={anchor}>
        <div className="feed-view-picker__heading">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close asChild><button type="button" aria-label={close}>×</button></Dialog.Close>
        </div>
        <div role="group" aria-label={title}>
          <Dialog.Close asChild><button type="button" onClick={onProfile}>{profile}</button></Dialog.Close>
          <Dialog.Close asChild><button type="button" onClick={onFeedback}>{feedback}</button></Dialog.Close>
          {onAdmin && <Dialog.Close asChild><button type="button" onClick={onAdmin}>{dashboard}</button></Dialog.Close>}
          {onModeration && <Dialog.Close asChild><button type="button" onClick={onModeration}>{reports}</button></Dialog.Close>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
