import type { TrendBucket } from '../lib/analytics';
import { formatTone } from '../lib/format';

interface Props {
  buckets: TrendBucket[];
}

/** Тренд тона: столбики вверх — дни светлее, вниз — мрачнее, от нулевой черты. */
export default function ToneTrend({ buckets }: Props) {
  if (!buckets.some((b) => b.entries > 0)) {
    return <p className="analytics-note">За этот период записей нет.</p>;
  }

  const n = buckets.length;
  const mid = Math.floor(n / 2);
  const columns = { gridTemplateColumns: `repeat(${n}, 1fr)` };

  return (
    <div className="trend">
      <div className="trend-chart" style={columns} aria-hidden="true">
        {buckets.map((b) => (
          <div key={b.key} className="trend-col" title={`${b.label} · тон ${formatTone(b.tone)}`}>
            <div className="trend-half trend-half-pos">
              {b.tone > 0 && (
                <span
                  className="trend-bar trend-bar-pos"
                  style={{ height: `${Math.min(100, (b.tone / 10) * 100)}%` }}
                />
              )}
            </div>
            <div className="trend-half trend-half-neg">
              {b.tone < 0 && (
                <span
                  className="trend-bar trend-bar-neg"
                  style={{ height: `${Math.min(100, (-b.tone / 10) * 100)}%` }}
                />
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="trend-labels" style={columns} aria-hidden="true">
        {buckets.map((b, i) => {
          const label = n <= 8 || i === 0 || i === mid || i === n - 1 ? b.label : '';
          return <span key={b.key}>{label}</span>;
        })}
      </div>

      <p className="analytics-note">Выше черты — дни светлее, ниже — мрачнее.</p>
    </div>
  );
}
