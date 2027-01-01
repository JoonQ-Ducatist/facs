import { useEffect, useState } from 'react';
import { Dialog, DialogContent } from '../../components/ui/Dialog.jsx';
import { readFeedPin, setFeedPin } from '../../services/supabaseApi.js';

const durations = [1, 6, 24, 48, 72, 168];
const messages = {
  ko: {
    pin: '상단 고정', pinned: '고정됨', manage: '고정 관리', remove: '고정 해제', close: '닫기',
    duration: '고정 기간', update: '기간 다시 설정', until: '고정 종료', error: '고정 상태를 확인하고 다시 시도해 주세요.',
    hint: '전체 피드에 한 장만 고정할 수 있어요. 다른 카드를 고정하면 기존 고정은 해제돼요.',
    hours: n => n < 24 ? `${n}시간` : `${n / 24}일`,
  },
  en: {
    pin: 'Pin to top', pinned: 'Pinned', manage: 'Manage pin', remove: 'Unpin', close: 'Close',
    duration: 'Duration', update: 'Reset duration', until: 'Pinned until', error: 'Check the current pin and try again.',
    hint: 'Only one card can be pinned to the main feed. Pinning this card replaces any previous pin.',
    hours: n => n < 24 ? `${n} hr` : `${n / 24} day${n === 24 ? '' : 's'}`,
  },
  zh: {
    pin: '置顶', pinned: '已置顶', manage: '管理置顶', remove: '取消置顶', close: '关闭',
    duration: '置顶时长', update: '重设时长', until: '置顶至', error: '请确认当前置顶状态后重试。',
    hint: '全部动态中只能置顶一张卡片。置顶新卡片后，原卡片将取消置顶。',
    hours: n => n < 24 ? `${n}小时` : `${n / 24}天`,
  },
  es: {
    pin: 'Fijar arriba', pinned: 'Fijada', manage: 'Gestionar', remove: 'Desfijar', close: 'Cerrar',
    duration: 'Duración', update: 'Reiniciar duración', until: 'Fijada hasta', error: 'Comprueba qué tarjeta está fijada y vuelve a intentarlo.',
    hint: 'Solo puedes fijar una tarjeta en el feed principal. Al fijar esta, se desfijará la anterior.',
    hours: n => n < 24 ? `${n} h` : `${n / 24} día${n === 24 ? '' : 's'}`,
  },
};

export function feedPinText(locale) {
  return messages[locale] ?? messages.ko;
}

export function FeedPinDialog({ card, locale, onClose, onChanged }) {
  const text = feedPinText(locale);
  const [hours, setHours] = useState(24);
  const [current, setCurrent] = useState(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const pinned = current?.postId === card.id;

  useEffect(() => {
    let open = true;
    readFeedPin().then(pin => { if (open) setCurrent(pin); });
    return () => { open = false; };
  }, []);

  async function save(duration) {
    setSaving(true);
    setError(false);
    try {
      await setFeedPin(card.id, duration);
      onClose();
      onChanged();
    } catch {
      setCurrent(await readFeedPin());
      setError(true);
      setSaving(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
    <DialogContent title={text.manage} aria-describedby={undefined}>
      <div className="w-full max-w-sm space-y-4 rounded-2xl bg-[#faf8f3] p-5 text-[#1b1c19] shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{text.manage}</h2>
          <button type="button" className="min-h-11 px-2" disabled={saving} onClick={onClose}>{text.close}</button>
        </div>
        <p className="line-clamp-2 font-semibold">{card.question}</p>
        <p className="text-sm leading-relaxed">{text.hint}</p>
        {pinned && <p className="text-sm">{text.until} {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(current.expiresAt))}</p>}
        <label className="flex items-center justify-between gap-2 text-sm">
          {text.duration}
          <select value={hours} disabled={saving} onChange={event => setHours(Number(event.target.value))} className="min-h-11 rounded-lg border border-stone-400 bg-white px-3">
            {durations.map(n => <option key={n} value={n}>{text.hours(n)}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-[#88163b]">{text.error}</p>}
        <div className="flex flex-wrap gap-2">
          {pinned && <button type="button" disabled={saving} onClick={() => save(0)} className="min-h-11 flex-1 rounded-lg border border-stone-400 px-2 text-sm">{text.remove}</button>}
          <button type="button" disabled={saving || current === undefined} onClick={() => save(hours)} className="min-h-11 flex-1 rounded-lg bg-[#88163b] px-2 text-sm font-semibold text-white disabled:opacity-50">{pinned ? text.update : text.pin}</button>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
