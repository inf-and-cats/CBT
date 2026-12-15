import type { ProgressStats } from '../lib/analytics';
import { pluralRu } from '../lib/format';

interface Props {
  stats: ProgressStats;
}

const ENTRY_FORMS: [string, string, string] = ['запись', 'записи', 'записей'];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Средние «до → после» по записям с переоценкой: видно, работает ли проработка. */
export default function ProgressCard({ stats }: Props) {
  const hasAny = stats.beliefCount > 0 || stats.intensityCount > 0;

  return (
    <section className="analytics-card">
      <h2 className="analytics-title">Проработка мыслей</h2>

      {!hasAny ? (
        <p className="analytics-note">
          Пока нет записей с переоценкой. Пройди «Проработать мысль» и отметь, что изменилось, —
          здесь появится результат.
        </p>
      ) : (
        <>
          <div className="progress-list">
            {stats.beliefCount > 0 &&
              stats.avgBeliefBefore !== null &&
              stats.avgBeliefAfter !== null && (
                <div className="progress-row">
                  <span className="progress-label">
                    Вера в мысль
                    <span className="progress-count">
                      {' '}
                      · {stats.beliefCount} {pluralRu(stats.beliefCount, ENTRY_FORMS)}
                    </span>
                  </span>
                  <span className="progress-value">
                    {Math.round(stats.avgBeliefBefore)}%{' '}
                    <span className="progress-arrow" aria-hidden="true">
                      →
                    </span>{' '}
                    <strong>{Math.round(stats.avgBeliefAfter)}%</strong>
                  </span>
                </div>
              )}

            {stats.intensityCount > 0 &&
              stats.avgIntensityBefore !== null &&
              stats.avgIntensityAfter !== null && (
                <div className="progress-row">
                  <span className="progress-label">
                    Интенсивность
                    <span className="progress-count">
                      {' '}
                      · {stats.intensityCount} {pluralRu(stats.intensityCount, ENTRY_FORMS)}
                    </span>
                  </span>
                  <span className="progress-value">
                    {round1(stats.avgIntensityBefore)}{' '}
                    <span className="progress-arrow" aria-hidden="true">
                      →
                    </span>{' '}
                    <strong>{round1(stats.avgIntensityAfter)}</strong>
                  </span>
                </div>
              )}
          </div>
          <p className="analytics-note">Средние значения за всё время по записям с переоценкой.</p>
        </>
      )}
    </section>
  );
}
