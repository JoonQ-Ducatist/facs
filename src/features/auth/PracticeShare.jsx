import { useState } from 'react';
import { trackGa4Event } from '../../services/ga4.js';
import { practiceLink } from '../../services/practice.js';

const labels = {
  ko: ['친구도 같은 사진 평가하기', '링크 복사', '링크를 복사했어요.', '링크를 직접 복사해 주세요.'],
  en: ['Ask a friend to rate this photo', 'Copy link', 'Link copied.', 'Copy the link below.'],
  zh: ['请朋友评价同一张照片', '复制链接', '链接已复制。', '请手动复制下方链接。'],
  es: ['Pide a un amigo que valore esta foto', 'Copiar enlace', 'Enlace copiado.', 'Copia el enlace de abajo.'],
};

export default function PracticeShare({ locale, topic, ratingType, question }) {
  const [share, copy, copied, manual] = labels[locale] ?? labels.en;
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const url = practiceLink(locale, topic);

  async function send() {
    if (busy) return;
    setBusy(true);
    setStatus('');
    const context = { locale, ratingType };
    trackGa4Event('practice_share_requested', context);
    try {
      if (navigator.share) {
        await navigator.share({ text: question, url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus('copied');
      }
      trackGa4Event('practice_share_handoff', context);
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('manual');
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-1 text-center">
    <button type="button" onClick={send} disabled={busy}
      className="min-h-11 rounded-lg border border-[#a69c86] px-3 text-sm font-semibold text-[#34352f]">
      {navigator.share ? share : copy}
    </button>
    {status && <p role="status" className="text-xs">{status === 'copied' ? copied : manual}</p>}
    {status === 'manual' && <input readOnly value={url} aria-label={copy}
      onFocus={event => event.target.select()} className="mt-1 w-full rounded border p-2 text-sm"/>}
  </div>;
}
