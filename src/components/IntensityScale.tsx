interface Props {
  value: number;
  onChange: (v: number) => void;
  label?: string;
  ariaLabel?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  leftLabel?: string;
  rightLabel?: string;
  /** false — не использовать красно-зелёную шкалу дистресса (для позитивных/нейтральных эмоций) */
  distress?: boolean;
}

/** Зелёный (0) → красный (10). Функциональный сигнал, не часть бренд-палитры. */
function colorFor(v: number): string {
  const hue = 140 - (v / 10) * 140;
  return `hsl(${hue} 62% 42%)`;
}

export default function IntensityScale({
  value,
  onChange,
  label,
  ariaLabel,
  min = 0,
  max = 10,
  step = 1,
  unit = '',
  leftLabel,
  rightLabel,
  distress = true,
}: Props) {
  const isSuds = min === 0 && max === 10;
  const color = isSuds && distress ? colorFor(value) : 'var(--accent-ink)';
  return (
    <div className="intensity">
      <div className="intensity-head">
        <span className="intensity-label">{label ?? 'Интенсивность'}</span>
        <span className="intensity-value" style={{ color }}>
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel ?? label ?? 'Значение'}
        className="range"
        style={{ accentColor: color }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="intensity-scale">
        <span>{leftLabel ?? `${min} — спокойно`}</span>
        <span>{rightLabel ?? `${max} — невыносимо`}</span>
      </div>
    </div>
  );
}
