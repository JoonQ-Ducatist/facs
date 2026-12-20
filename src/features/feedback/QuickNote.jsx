import { useState } from 'react';
import { Dialog, DialogContent, DialogClose } from '../../components/ui/Dialog.jsx';
import { feedbackRpc, noteOptions } from './feedbackClient.js';

const copy = {
  ko: { action: '짧은 의견 남기기 (선택)', title: '도움이 될 의견 한 가지', description: '선택한 의견은 작성자에게 항목별 집계로 전달돼요.', close: '닫기', saved: '의견을 저장했어요. 고마워요!', error: '저장하지 못했어요. 다시 시도해 주세요.' },
  en: { action: 'Add a quick suggestion (optional)', title: 'One helpful suggestion', description: 'Your suggestion is shared with the author as grouped feedback.', close: 'Close', saved: 'Suggestion saved. Thank you!', error: 'Could not save. Please try again.' },
  zh: { action: '留下简短意见（可选）', title: '一条有帮助的建议', description: '你的建议将汇总后提供给发布者。', close: '关闭', saved: '已保存意见，谢谢！', error: '未能保存，请重试。' },
  es: { action: 'Añadir una sugerencia (opcional)', title: 'Una sugerencia útil', description: 'Tu sugerencia se comparte con el autor de forma agrupada.', close: 'Cerrar', saved: 'Sugerencia guardada. ¡Gracias!', error: 'No se pudo guardar. Inténtalo de nuevo.' },
};

export default function QuickNote({ postId, locale = 'en', onDismiss }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const text = copy[locale] ?? copy.en;

  async function choose(note) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await feedbackRpc('save_feedback_note', { target_post_id: postId, input_note: note });
      setSaved(note);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <div data-no-translate className="flex items-center justify-end gap-1">
    <button type="button" onClick={() => setOpen(true)} className="min-h-9 px-2 text-xs font-semibold text-white underline underline-offset-2">{text.action}</button>
    <button type="button" aria-label={text.close} onClick={onDismiss} className="min-h-9 min-w-9 text-white">×</button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title={text.title} className="quick-note-dialog" aria-describedby="quick-note-description" onCloseAutoFocus={event => { event.preventDefault(); onDismiss?.(); }}>
        <section className="max-h-[75dvh] w-full max-w-[26rem] overflow-y-auto rounded-2xl bg-[#fbfaf6] p-4 text-[#1b1c19]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">{text.title}</h2>
            <DialogClose className="min-h-11 min-w-11 rounded-full border border-[#d9d4c9]" aria-label={text.close}>×</DialogClose>
          </div>
          <p id="quick-note-description" className="mt-1 text-xs text-[#525650]">{text.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(noteOptions[locale] ?? noteOptions.en).map(([id, label]) => <button type="button" key={id} disabled={busy} aria-pressed={saved === id} onClick={() => choose(id)} className="min-h-11 rounded-lg border border-[#d9d4c9] px-3 text-sm aria-pressed:border-[#155b58] aria-pressed:bg-[#e8f6f1]">{label}</button>)}
          </div>
          <p role="status" className="mt-2 text-xs text-[#155b58]">{saved ? text.saved : ''}</p>
          {error && <p role="alert" className="text-xs text-[#a91e49]">{text.error}</p>}
        </section>
      </DialogContent>
    </Dialog>
  </div>;
}
