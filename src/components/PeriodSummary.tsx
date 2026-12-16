import { useEffect, useState } from 'react';
import { distortionDef, emotionLabels } from '../constants';
import { periodSummary } from '../lib/ai';
import { summarize } from '../lib/analytics';
import { formatDateTime } from '../lib/format';
import { entryEmotionIds } from '../lib/queue';
import type { Entry } from '../types';

interface Props {
  /** Записи выбранного периода (самые свежие первыми) */
  entries: Entry[];
  periodLabel: string;
  aiEnabled: boolean;
  apiKey: string;
}

/** Сколько записей максимум отправлять AI (стоимость и размер запроса). */
const MAX_AI_ENTRIES = 30;

/**
 * «Итог периода»: явное AI-действие — подробный поддерживающий текст по записям периода.
 * Ничего не отправляется, пока пользователь не нажмёт кнопку.
 */
export default function PeriodSummary({ entries, periodLabel, aiEnabled, apiKey }: Props) {
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Смена периода или записей делает старый итог неактуальным.
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [entries]);

  if (!aiEnabled) return null;

  const run = async () => {
    if (!apiKey) {
      setError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    if (entries.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const summary = summarize(entries);
      const payload = entries.slice(0, MAX_AI_ENTRIES).map((e) => ({
        date: formatDateTime(e.createdAt),
        emotions: emotionLabels(entryEmotionIds(e)),
        intensity: e.intensity,
        thought: e.thought,
        situation: e.situation,
        body: e.body?.length ? e.body.join(', ') : undefined,
        tags: e.tags,
        distortions: e.distortions?.length
          ? e.distortions.map((d) => distortionDef(d).label).join(', ')
          : undefined,
        rationalResponse: e.rationalResponse,
        reRatedIntensity: e.reRatedIntensity,
        beliefBefore: e.beliefBefore,
        beliefAfter: e.beliefAfter,
      }));
      const text = await periodSummary(apiKey, {
        periodLabel,
        entries: payload,
        worked: summary.worked,
        avgTone: summary.avgTone,
      });
      setResult(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось собрать итог.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="analytics-card ai-summary">
      <h2 className="analytics-title">Итог периода</h2>
      <p className="analytics-note">
        AI соберёт подробный поддерживающий итог по записям за выбранный период: повторяющиеся
        ситуации, эмоции, искажения, динамику проработки и то, на что можно обратить внимание.
        Запрос уходит в DeepSeek только по нажатию кнопки.
      </p>

      {entries.length === 0 ? (
        <p className="analytics-note">В выбранном периоде пока нет записей.</p>
      ) : (
        <>
          <button type="button" className="ai-btn" onClick={() => void run()} disabled={loading}>
            {loading ? '✨ Собираю итог…' : result ? '✨ Обновить итог' : '✨ Итог периода'}
          </button>
          <p className="muted small">
            Будет отправлено записей: {Math.min(entries.length, MAX_AI_ENTRIES)}
            {entries.length > MAX_AI_ENTRIES ? ` из ${entries.length} (самые свежие)` : ''}.
          </p>
        </>
      )}

      {error && <p className="ai-error">{error}</p>}

      {result && (
        <>
          <p className="ai-summary-text">{result}</p>
          <p className="muted small">Это не диагноз и не медицинская рекомендация.</p>
        </>
      )}
    </section>
  );
}