import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

/** A separate view selector: the existing Feed button keeps its navigation action. */
export default function FeedViewMenu({ locale = 'en', mode = 'all', wide = false, onSelect }) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ left: 0, top: 0 });
  const trigger = useRef(null);
  const en = locale === 'en';
  const title = (locale === 'es' ? "Vista de actividad" : locale === 'zh' ? "动态视图" : en ? 'Feed view' : '피드 보기');
  function changeOpen(value) {
    if (value && wide) {
      const rect = trigger.current?.getBoundingClientRect();
      if (rect) setAnchor({ left: Math.max(8, Math.min(window.innerWidth - 308, rect.right + 12)), top: Math.max(8, Math.min(window.innerHeight - 260, rect.top)) });
    }
    setOpen(value);
  }
  const options = [
    { id: 'all', label: (locale === 'es' ? "Todas las fotos" : locale === 'zh' ? "所有照片" : en ? 'All photos' : '전체 피드') },
    ...(mode === 'rate' ? [{ id: 'rate',
      label: { ko: '미평가 사진', en: 'Unrated photos', zh: '未评价的照片', es: 'Fotos sin valorar' }[locale],
      description: { ko: '아직 평가하지 않은 공개 사진', en: 'Public photos you haven’t rated', zh: '你尚未评价的公开照片', es: 'Fotos públicas que aún no has valorado' }[locale],
    }] : []),
    { id: 'waiting', label: (locale === 'es' ? "Pendiente de valoración" : locale === 'zh' ? "待评价" : en ? 'Needs feedback' : '평가가 적은 사진'), description: (locale === 'es' ? "Fotos públicas con un máximo de 10 valoraciones que aún no has valorado." : locale === 'zh' ? "公开且评价不超过 10 次、你尚未评价的照片。" : en ? 'Public photos with 10 or fewer ratings that you have not rated.' : '평가 10개 이하인 공개 사진 중 아직 평가하지 않은 사진') },
  ];
  return <Dialog.Root open={open} onOpenChange={changeOpen}>
    <Dialog.Trigger asChild><button ref={trigger} type="button" className="feed-view-trigger" aria-label={`${title}: ${options.find(option => option.id === mode)?.label ?? options[0].label}`}><span aria-hidden="true">{(locale === 'es' ? "Ver" : locale === 'zh' ? "查看" : en ? 'View' : '보기')}⌄{mode === 'waiting' ? '·' : ''}</span></button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={`feed-view-overlay${wide ? ' feed-view-overlay--wide' : ''}`} />
      <Dialog.Content className={`feed-view-picker${wide ? ' feed-view-picker--wide' : ''}`} style={wide ? anchor : undefined} aria-describedby="feed-view-hint">
        <div className="feed-view-picker__heading"><Dialog.Title>{title}</Dialog.Title><Dialog.Close asChild><button type="button" aria-label={(locale === 'es' ? "Cerrar vista de actividad" : locale === 'zh' ? "关闭动态视图" : en ? 'Close feed view' : '피드 보기 닫기')}>×</button></Dialog.Close></div>
        <p id="feed-view-hint">{(locale === 'es' ? "La categoría actual se mantiene sin cambios." : locale === 'zh' ? "当前类别保持不变。" : en ? 'Your selected category stays the same.' : '선택한 카테고리는 그대로 유지돼요.')}</p>
        <div role="group" aria-label={title}>{options.map(option => <button key={option.id} type="button" aria-pressed={mode === option.id} onClick={() => { onSelect(option.id); setOpen(false); }}><span>{option.label}</span><span aria-hidden="true">{mode === option.id ? '✓' : ''}</span>{option.description && <small>{option.description}</small>}</button>)}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
