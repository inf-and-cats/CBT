import { EMOTIONS } from '../constants';
import type { EmotionId } from '../types';

interface Props {
  value: EmotionId | null;
  onChange: (id: EmotionId) => void;
}

export default function EmotionPicker({ value, onChange }: Props) {
  return (
    <div className="emotion-grid" role="radiogroup" aria-label="Эмоция">
      {EMOTIONS.map((e) => {
        const active = value === e.id;
        return (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={'emotion-chip' + (active ? ' is-active' : '')}
            style={active ? { borderColor: e.color, background: `${e.color}1f` } : undefined}
            onClick={() => onChange(e.id)}
          >
            <span className="emotion-emoji" aria-hidden="true">
              {e.emoji}
            </span>
            <span>{e.label}</span>
          </button>
        );
      })}
    </div>
  );
}
