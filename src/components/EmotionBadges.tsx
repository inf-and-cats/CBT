import { useEffect, useRef, useState } from 'react';
import { emotionDef } from '../constants';
import type { EmotionId } from '../types';

interface Props {
  emotions: EmotionId[];
}

type Fade = 'none' | 'left' | 'right' | 'both';

/**
 * Ряд эмоций в карточке: одна строка с горизонтальной прокруткой.
 * У края, за которым ещё остались чипы, ряд плавно растворяется маской —
 * обрезанный чип не выглядит «отрезанным». Когда всё помещается или
 * прокрутка дошла до края, маска отключается.
 */
export default function EmotionBadges({ emotions }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState<Fade>('none');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) {
        setFade('none');
        return;
      }
      const atStart = el.scrollLeft <= 1;
      const atEnd = el.scrollLeft >= max - 1;
      setFade(atStart ? 'right' : atEnd ? 'left' : 'both');
    };

    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [emotions]);

  if (emotions.length === 0) return null;

  return (
    <div className="entry-badges" data-fade={fade} ref={ref}>
      {emotions.map((id) => {
        const emo = emotionDef(id);
        return (
          <span
            key={id}
            className="entry-badge"
            style={{
              color: emo.color,
              borderColor: emo.color,
              background: `${emo.color}14`,
            }}
          >
            <span aria-hidden="true">{emo.emoji}</span> {emo.label}
          </span>
        );
      })}
    </div>
  );
}
