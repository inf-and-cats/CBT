import { DISTORTIONS } from '../constants';
import type { DistortionId } from '../types';

interface Props {
  value: DistortionId[];
  onChange: (next: DistortionId[]) => void;
}

export default function DistortionPicker({ value, onChange }: Props) {
  const toggle = (id: DistortionId) => {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };

  return (
    <div className="distortion-list">
      {DISTORTIONS.map((d) => {
        const active = value.includes(d.id);
        return (
          <div key={d.id} className={'distortion-item' + (active ? ' is-active' : '')}>
            <button
              type="button"
              className="distortion-toggle"
              aria-pressed={active}
              onClick={() => toggle(d.id)}
            >
              <span className="distortion-check" aria-hidden="true">
                {active ? '✓' : ''}
              </span>
              <span className="distortion-label">{d.label}</span>
            </button>
            <details className="distortion-info">
              <summary aria-label={`Пример: ${d.label}`}>ⓘ</summary>
              <p className="distortion-example">{d.example}</p>
            </details>
          </div>
        );
      })}
    </div>
  );
}
