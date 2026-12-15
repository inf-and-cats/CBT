import { useMemo, useState } from 'react';
import {
  emotionCounts,
  periodEntries,
  progressStats,
  summarize,
  trendBuckets,
  type Granularity,
} from '../lib/analytics';
import { formatTone } from '../lib/format';
import type { Entry } from '../types';
import EmotionBreakdown from './EmotionBreakdown';
import MoodCalendar from './MoodCalendar';
import ProgressCard from './ProgressCard';
import ToneTrend from './ToneTrend';

interface Props {
  entries: Entry[];
}

const PERIODS: { id: Granularity; label: string }[] = [
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'year', label: 'Год' },
  { id: 'all', label: 'Всё' },
];

/** Экран аналитики: календарь настроения, тренд, эмоции за период и итог проработки. */
export default function Analytics({ entries }: Props) {
  const [period, setPeriod] = useState<Granularity>('month');

  const scoped = useMemo(() => periodEntries(entries, period), [entries, period]);
  const buckets = useMemo(() => trendBuckets(entries, period), [entries, period]);
  const emotions = useMemo(() => emotionCounts(scoped), [scoped]);
  const summary = useMemo(() => summarize(scoped), [scoped]);
  const progress = useMemo(() => progressStats(entries), [entries]);

  if (entries.length === 0) {
    return (
      <div className="empty">
        <p className="empty-title">Пока нечего анализировать</p>
        <p className="muted">
          Запиши несколько мыслей — и здесь появится картина твоего состояния.
        </p>
      </div>
    );
  }

  return (
    <div className="analytics">
      <MoodCalendar entries={entries} />

      <div className="period-switch" role="group" aria-label="Период">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={'period-chip' + (period === p.id ? ' is-active' : '')}
            aria-pressed={period === p.id}
            onClick={() => setPeriod(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="analytics-card">
        <h2 className="analytics-title">Настроение</h2>
        {summary.total > 0 && (
          <p className="analytics-note">
            Записей: {summary.total} (проработано {summary.worked}) · средний тон{' '}
            {summary.avgTone === null ? '—' : formatTone(summary.avgTone)}
          </p>
        )}
        <ToneTrend buckets={buckets} />
      </section>

      <section className="analytics-card">
        <h2 className="analytics-title">Эмоции за период</h2>
        <EmotionBreakdown items={emotions} />
      </section>

      <ProgressCard stats={progress} />
    </div>
  );
}
