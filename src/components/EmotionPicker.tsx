import { EMOTIONS } from '../constants';
import type { EmotionId } from '../types';

interface Props {
  value: EmotionId[];
  onChange: (ids: EmotionId[]) => void;
}

/** Группы эмоций по валентности: негативные отдельно, позитивные и нейтральные вместе. */
const GROUPS: { title: string; items: typeof EMOTIONS }[] = [
  {
    title: 'Негативные',
    items: EMOTIONS.filter((e) => e.valence === 'negative'),
  },
  {
    title: 'Позитивные и нейтральные',
    items: EMOTIONS.filter((e) => e.valence !== 'negative'),
  },
];

export default function EmotionPicker({ value, onChange }: Props) {
  const toggle = (id: EmotionId) => {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };

  return (
    <div className="emotion-groups" role="group" aria-label="Эмоции (можно выбрать несколько)">
      {GROUPS.map((group) => (
        <div key={group.title} className="emotion-group">
          <div className="emotion-group-title">{group.title}</div>
          <div className="emotion-grid" role="group" aria-label={group.title}>
            {group.items.map((e) => {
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
                  {active && (
                    <span className="emotion-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
