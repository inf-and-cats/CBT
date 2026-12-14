import { EMOTIONS } from '../constants';
import type { EmotionId } from '../types';

interface Props {
  value: EmotionId[];
  onChange: (ids: EmotionId[]) => void;
}

export default function EmotionPicker({ value, onChange }: Props) {
  const toggle = (id: EmotionId) => {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };

  return (
    <div className="emotion-grid" role="group" aria-label="Эмоции (можно выбрать несколько)">
      {EMOTIONS.map((e) => {
        const active = value.includes(e.id);
        return (
          <button
            key={e.id}
            type="button"
            aria-pressed={active}
            className={'emotion-chip' + (active ? ' is-active' : '')}
            style={active ? { borderColor: e.color, background: `${e.color}1f` } : undefined}
            onClick={() => toggle(e.id)}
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
