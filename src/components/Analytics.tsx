import { useMemo, useState } from 'react';
import {
  emotionCounts,
  periodEntries,
  progressStats,
  summarize,
  tagCounts,
  trendBuckets,
  type Granularity,
} from '../lib/analytics';
import { formatTone } from '../lib/format';
import type { Entry } from '../types';
import EmotionBreakdown from './EmotionBreakdown';
import MoodCalendar from './MoodCalendar';
import PeriodSummary from './PeriodSummary';
import ProgressCard from './ProgressCard';
import TagBreakdown from './TagBreakdown';
import ToneTrend from './ToneTrend';

interface Props {
  entries: Entry[];
  aiEnabled: boolean;
  apiKey: string;
}

const PERIODS: { id: Granularity; label: string }[] = [
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'year', label: 'Год' },
  { id: 'all', label: 'Всё' },
];

/** Подписи периодов для промпта «Итог периода». */
const PERIOD_SUMMARY_LABELS: Record<Granularity, string> = {
  week: 'текущая неделя (Пн–Вс)',
  month: 'текущий месяц',
  year: 'последние 12 месяцев',
  all: 'всё время',
};

/** Экран аналитики: календарь настроения, тренд, эмоции и темы за период, итог проработки. */
export default function Analytics({ entries, aiEnabled, apiKey }: Props) {
  const [period, setPeriod] = useState<Granularity>('month');

  const scoped = useMemo(() => periodEntries(entries, period), [entries, period]);
  const buckets = useMemo(() => trendBuckets(entries, period), [entries, period]);
  const emotions = useMemo(() => emotionCounts(scoped), [scoped]);
  const topics = useMemo(() => tagCounts(scoped), [scoped]);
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

      <MoodCalendar entries={entries} period={period} />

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

      {(topics.length > 0 || aiEnabled) && (
        <section className="analytics-card">
          <h2 className="analytics-title">Темы за период</h2>
          {topics.length > 0 ? (
            <TagBreakdown items={topics} />
          ) : (
            <p className="analytics-note">
              Пока нет тем. Открой запись и нажми «✨ Разметить» — AI разметит мысли, и здесь
              появится разбивка по темам.
            </p>
          )}
        </section>
      )}

      <ProgressCard stats={progress} />

      <PeriodSummary
        entries={scoped}
        periodLabel={PERIOD_SUMMARY_LABELS[period]}
        aiEnabled={aiEnabled}
        apiKey={apiKey}
      />
    </div>
  );
}
