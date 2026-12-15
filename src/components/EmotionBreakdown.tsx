import { emotionDef } from '../constants';
import type { EmotionCount } from '../lib/analytics';

interface Props {
  items: EmotionCount[];
}

/** Частотность эмоций за период: цветные полосы в цветах эмоций. */
export default function EmotionBreakdown({ items }: Props) {
  if (items.length === 0) {
    return <p className="analytics-note">За этот период записей нет.</p>;
  }

  const max = items[0].count;

  return (
    <ul className="emo-list">
      {items.map((it) => {
        const emo = emotionDef(it.id);
        return (
          <li key={it.id} className="emo-row">
            <span className="emo-name">
              <span aria-hidden="true">{emo.emoji}</span> {emo.label}
            </span>
            <span className="emo-track" aria-hidden="true">
              <span
                className="emo-fill"
                style={{ width: `${(it.count / max) * 100}%`, background: emo.color }}
              />
            </span>
            <span className="emo-count">{it.count}</span>
          </li>
        );
      })}
    </ul>
  );
}
