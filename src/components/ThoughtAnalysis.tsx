import { useEffect, useMemo, useState } from 'react';
import { analyzeThought, entryToAiPayload } from '../lib/ai';
import { relatedEntries } from '../lib/analytics';
import type { Entry } from '../types';

interface Props {
  /** Целевая мысль — её и разбираем */
  entry: Entry;
  /** Все записи дневника — из них подбирается связанный контекст */
  allEntries: Entry[];
  aiEnabled: boolean;
  apiKey: string;
}

/** Сколько записей максимум отправлять AI (целевая + связанные). */
const MAX_CONTEXT = 20;

/**
 * «Разобрать мысль»: явное AI-действие — подробный разбор одной мысли
 * в контексте связанных записей дневника. Запрос уходит только по нажатию кнопки.
 */
export default function ThoughtAnalysis({ entry, allEntries, aiEnabled, apiKey }: Props) {
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Связанные по темам/эмоциям записи + сама целевая всегда первой.
  const related = useMemo(
    () => relatedEntries(entry, allEntries, MAX_CONTEXT),
    [entry, allEntries],
  );

  // Переход к другой записи делает старый разбор неактуальным.
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [entry.id]);

  if (!aiEnabled) return null;

  const run = async () => {
    if (!apiKey) {
      setError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payloads = related.map(entryToAiPayload);
      const text = await analyzeThought(apiKey, {
        target: payloads[0],
        context: payloads.slice(1),
      });
      setResult(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось разобрать мысль.');
    } finally {
      setLoading(false);
    }
  };

  const others = related.length - 1;

  return (
    <section className="analytics-card ai-summary thought-analysis">
      <h2 className="analytics-title">Разобрать мысль</h2>
      <p className="analytics-note">
        AI разберёт эту мысль в контексте связанных записей дневника: с какими темами, эмоциями
        и искажениями она связана, почему может возникать и на что обратить внимание. Запрос
        уходит в DeepSeek только по нажатию кнопки.
      </p>

      <button type="button" className="ai-btn" onClick={() => void run()} disabled={loading}>
        {loading ? '✨ Разбираю мысль…' : result ? '✨ Обновить разбор' : '✨ Разобрать мысль'}
      </button>
      <p className="muted small">
        В контекст попадёт записей: {related.length}
        {others > 0
          ? ' (эта мысль и связанные по темам/эмоциям).'
          : ' (только эта мысль — связанных записей пока нет).'}
      </p>

      {error && <p className="ai-error">{error}</p>}

      {result && (
        <>
          <p className="ai-summary-text">{result}</p>
          <p className="muted small">
            Это гипотеза на основе твоих записей, а не медицинское заключение.
          </p>
        </>
      )}
    </section>
  );
}
