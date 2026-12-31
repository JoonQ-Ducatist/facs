import { practiceTopic } from '../../services/practice.js';
import { localeHome, normalizeLocale } from '../../services/locale.js';
export function entryStorage(){try{return window.sessionStorage;}catch{return null;}}
const KEY = 'facs_feedback_entry_v1';
const INTENTS = ['upload', 'tests', 'rate', 'rate-profile', 'rate-work'];

export function entryUrl(intent, locale = 'en') {
  return `${localeHome(locale)}?intent=${INTENTS.includes(intent) ? intent : 'upload'}`;
}

export function rememberEntryIntent(search, storage, now = Date.now()) {
  const params = new URLSearchParams(search);
  const intent = params.get('intent');
  if (INTENTS.includes(intent)) {
    try { storage?.setItem(KEY, JSON.stringify({ intent, expiresAt: now + 30 * 60 * 1000 })); } catch {}
    return intent;
  }
  // A new practice link supersedes a previous sign-in request in this tab.
  // A callback without a new practice link still resumes its original intent.
  if (practiceTopic(search) && !params.has('code')) {
    clearEntryIntent(storage);
    return null;
  }
  try {
    const value = JSON.parse(storage?.getItem(KEY) || 'null');
    if (INTENTS.includes(value?.intent) && value.expiresAt > now) return value.intent;
    storage?.removeItem(KEY);
  } catch {}
  return null;
}
export function clearEntryIntent(storage){try{storage?.removeItem(KEY);}catch{}}
export function invitationUrl(origin, token, locale = 'en') {
 return `${origin}/feedback?locale=${normalizeLocale(locale) ?? 'en'}#${token}`;
}
export function invitationLocale(search, question = '', browserLanguage = globalThis.navigator?.language) {
 const requested = normalizeLocale(new URLSearchParams(search).get('locale'));
 if (requested) return requested;
 // Existing invite links may carry no locale. Match their question once it loads.
 if (/[가-힣]/u.test(question)) return 'ko';
 if (/\p{Script=Han}/u.test(question) || normalizeLocale(browserLanguage) === 'zh') return 'zh';
 return normalizeLocale(browserLanguage) === 'es' ? 'es' : 'en';
}
export function invitationMessage(url,locale='en'){
 const text=locale === 'es' ? "¿Qué primera impresión te da esta foto? Si tienes 14 años o más, puedes elegir «Sí» o «No» sin registrarte. Abre el enlace para ver la foto, también puedes salir sin dejar tu valoración. Las opiniones por invitación y las valoraciones de la comunidad se cuentan por separado. El enlace se puede reenviar." : locale==='zh'
  ? '这张照片给你什么第一印象？年满 14 周岁即可免注册选择“是”或“否”。打开链接即可看照片，也可以不评价直接离开。邀请反馈与社区评价分别统计。链接可转发。'
  : locale==='ko'
  ? '이 사진의 첫인상이 어떤가요? 만 14세 이상이면 가입 없이 YES/NO 의견을 남길 수 있어요. 사진은 링크를 열면 보이고, 원하지 않으면 평가하지 않고 나가도 괜찮아요. 초대 의견은 회원 평가와 따로 집계됩니다. 링크는 다른 사람에게 전달될 수 있어요.'
  : 'What is your first impression of this photo? If you are 14 or older, you can give a YES/NO opinion without an account. Open the link to view the photo, or leave without rating. Invite opinions are counted separately from member ratings. Anyone with the link can forward it.';
 return `${text}\n\n${url}`;
}
export async function shareInvitation(url,locale='en',platform=navigator){
 if(platform.share){try{await platform.share({title:'FACt.Smack',text:invitationMessage('',locale).trim(),url});return 'shared';}catch(error){if(error.name==='AbortError')return 'cancelled';}}
 await platform.clipboard.writeText(url);return 'copied';
}
