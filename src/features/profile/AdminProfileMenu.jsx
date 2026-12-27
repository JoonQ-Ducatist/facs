import { useEffect, useRef } from 'react';
import { getProfileAvatarUrl } from '../../services/profileService.js';

const names = {
  ko: ['프로필','관리자 대시보드','신고 검토'],
  en: ['Profile','Admin dashboard','Review reports'],
  zh: ['个人主页','管理仪表板','审核举报'],
  es: ['Perfil','Panel de administración','Revisar denuncias'],
};

export function AdminDashboardLink({locale,onAdmin}) {
  const label = (names[locale] ?? names.en)[1];
  return <a href="/admin" data-no-translate onClick={onAdmin}
    className="mb-3 inline-flex min-h-11 items-center rounded-lg border border-[#c5a059] bg-white px-3 text-sm font-semibold text-[#735c00]">{label}</a>;
}

export default function AdminProfileMenu({locale,profile,onProfile,onAdmin,onModeration}) {
  const menu = useRef(null);
  const [profileName,adminName,reportsName] = names[locale] ?? names.en;
  function close() { menu.current.open = false; }

  // A tap can blur the summary with no relatedTarget before the link receives
  // its click. Only dismiss for an actual interaction outside the menu.
  useEffect(() => {
    const element = menu.current;
    function dismissOutside(event) {
      if (element.open && !element.contains(event.target)) element.open = false;
    }
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('focusin', dismissOutside, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true);
      document.removeEventListener('focusin', dismissOutside, true);
    };
  }, []);
  return <details ref={menu} data-no-translate className="relative"
    onKeyDown={event=>{if(event.key==='Escape'){close();menu.current.querySelector('summary').focus()}}}>
    <summary aria-label={profileName} className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-[#c5a059]/60 p-0.5">
      {profile.avatar_path ? <img className="h-full w-full rounded-full object-cover" src={getProfileAvatarUrl(profile.avatar_path)} alt=""/>
        : <span className="material-symbols-outlined text-[22px] text-[#8d8d87]" aria-hidden="true">account_circle</span>}
    </summary>
    <div className="absolute right-0 z-50 mt-2 grid w-56 rounded-xl border bg-white p-1 text-sm font-semibold text-[#222] shadow-lg">
      <button type="button" className="p-3 text-left" onClick={()=>{close();onProfile()}}>{profileName}</button>
      <a href="/admin" className="p-3" onClick={onAdmin}>{adminName}</a>
      <button type="button" className="p-3 text-left" onClick={()=>{close();onModeration()}}>{reportsName}</button>
    </div>
  </details>;
}
