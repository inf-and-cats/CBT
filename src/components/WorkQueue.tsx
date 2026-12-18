import { useMemo, useState } from 'react';
import { emotionDef, emotionLabels } from '../constants';
import { formatDateTime, pluralRu } from '../lib/format';
import {
  applyOrder,
  entryEmotionIds,
  sortQueue,
  unworkedEntries,
  type QueueSort,
} from '../lib/queue';
import { suggestQueueOrder } from '../lib/ai';
import { haptic } from '../lib/telegram';
import type { Entry } from '../types';
import Spoiler from './Spoiler';

interface Props {
  entries: Entry[];
  aiEnabled: boolean;
  privacy: boolean;
  apiKey: string;
  onOpen: (entry: Entry) => void;
}

interface QueueCardProps {
  entry: Entry;
  privacy: boolean;
  why?: string;
  onOpen: (entry: Entry) => void;
}

/** Карточка очереди: держит собственное состояние «раскрыта/скрыта» для спойлера. */
function QueueCard({ entry: e, privacy, why, onOpen }: QueueCardProps) {
  const [revealed, setRevealed] = useState(false);
  const emotionIds = entryEmotionIds(e);
  const toggle = () => setRevealed((v) => !v);

  return (
    <article
      className="entry-card entry-card-btn queue-card"
      role="button"
      tabIndex={0}
      aria-label={privacy && !revealed ? 'Проработать запись' : `Проработать запись: ${e.thought}`}
      onClick={() => onOpen(e)}
      onKeyDown={(ev) => {
        if (ev.target !== ev.currentTarget) return;
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          onOpen(e);
        }
      }}
    >
      <div className="entry-top">
        <div className="entry-badges">
          {emotionIds.map((id) => {
            const emo = emotionDef(id);
            return (
              <span
                key={id}
                className="entry-badge"
                style={{
                  color: emo.color,
                  borderColor: emo.color,
                  background: `${emo.color}14`,
                }}
              >
                <span aria-hidden="true">{emo.emoji}</span> {emo.label}
              </span>
            );
          })}
        </div>
        <span className="entry-intensity" title="Интенсивность">
          {e.intensity}/10
        </span>
      </div>

      <Spoiler
        as="p"
        className="entry-thought"
        privacy={privacy}
        revealed={revealed}
        onToggle={toggle}
      >
        {e.thought}
      </Spoiler>

      {e.situation && (
        <Spoiler
          as="p"
          className="entry-meta"
          privacy={privacy}
          revealed={revealed}
          onToggle={toggle}
        >
          <span className="meta-key">Ситуация:</span> {e.situation}
        </Spoiler>
      )}

      {why && (
        <Spoiler
          as="p"
          className="queue-why"
          privacy={privacy}
          revealed={revealed}
          onToggle={toggle}
        >
          AI: {why}
        </Spoiler>
      )}

      <div className="entry-date queue-date">
        {formatDateTime(e.createdAt)}
        <span className="queue-go" aria-hidden="true">
          Проработать ›
        </span>
      </div>
    </article>
  );
}

const SORTS: { id: QueueSort; label: string }[] = [
  { id: 'intensity', label: 'Сильнее всего' },
  { id: 'age', label: 'Самые давние' },
  { id: 'emotion', label: 'Частые эмоции' },
];

/** Сколько записей максимум отправлять AI для подсказки порядка (стоимость запроса). */
const MAX_AI_ITEMS = 20;

/**
 * Очередь «Проработать»: непроработанные записи с детерминированными сортировками.
 * Опционально AI может предложить порядок обхода — только по явному нажатию.
 */
export default function WorkQueue({ entries, aiEnabled, privacy, apiKey, onOpen }: Props) {
  const [sort, setSort] = useState<QueueSort>('intensity');
  const [aiOrder, setAiOrder] = useState<{
    order: string[];
    reasons: Record<string, string>;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const queue = useMemo(() => unworkedEntries(entries), [entries]);
  const sorted = useMemo(() => sortQueue(queue, sort, entries), [queue, sort, entries]);
  const ordered = useMemo(
    () => (aiOrder ? applyOrder(sorted, aiOrder.order) : sorted),
    [sorted, aiOrder],
  );
  const workedCount = entries.length - queue.length;

  if (entries.length === 0) {
    return (
      <div className="empty">
        <p className="empty-title">Пока нет записей</p>
        <p className="muted">
          Запиши мысль — она появится здесь, чтобы вернуться к ней и проработать позже.
        </p>
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="empty">
        <p className="empty-title">Всё проработано 🎉</p>
        <p className="muted">Непроработанных записей нет. Новые мысли появятся здесь.</p>
      </div>
    );
  }

  const chooseSort = (mode: QueueSort) => {
    if (mode === sort && !aiOrder) return;
    setSort(mode);
    setAiOrder(null);
    setAiError(null);
    haptic('selection');
  };

  const resetAiOrder = () => {
    setAiOrder(null);
    setAiError(null);
    haptic('selection');
  };

  const runAiOrder = async () => {
    if (!apiKey) {
      setAiError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    if (queue.length < 2) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const items = sorted.slice(0, MAX_AI_ITEMS).map((e) => ({
        id: e.id,
        date: formatDateTime(e.createdAt),
        thought: e.thought,
        emotions: emotionLabels(entryEmotionIds(e)),
        intensity: e.intensity,
      }));
      const res = await suggestQueueOrder(apiKey, items);
      if (res.matched === 0) {
        setAiError('AI не предложил порядок. Попробуйте ещё раз.');
        return;
      }
      setAiOrder({ order: res.order, reasons: res.reasons });
      haptic('success');
    } catch (e) {
      setAiError(e instanceof Error ? e.message : 'Не удалось получить порядок.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="queue">
      <p className="queue-note">
        Осталось проработать: {queue.length}{' '}
        {pluralRu(queue.length, ['запись', 'записи', 'записей'])}
        {workedCount > 0 && ` · проработано ${workedCount}`}
      </p>

      <div className="period-switch" role="group" aria-label="Сортировка очереди">
        {SORTS.map((s) => {
          const active = sort === s.id && !aiOrder;
          return (
            <button
              key={s.id}
              type="button"
              className={'period-chip' + (active ? ' is-active' : '')}
              aria-pressed={active}
              onClick={() => chooseSort(s.id)}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {aiEnabled && (
        <div className="queue-ai">
          {aiOrder ? (
            <>
              <p className="ai-notice">Порядок предложен AI — пояснения под записями.</p>
              <button type="button" className="btn btn-sm btn-ghost" onClick={resetAiOrder}>
                ↩ Обычная сортировка
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="ai-btn"
                onClick={() => void runAiOrder()}
                disabled={aiLoading || queue.length < 2}
              >
                {aiLoading ? '✨ Думаю над порядком…' : '✨ Предложить порядок'}
              </button>
              <p className="muted small">
                AI увидит мысли и эмоции из очереди
                {queue.length > MAX_AI_ITEMS ? ` (первые ${MAX_AI_ITEMS})` : ''} и предложит, с чего
                начать.
              </p>
            </>
          )}
          {aiError && <p className="ai-error">{aiError}</p>}
        </div>
      )}

      <div className="entry-list">
        {ordered.map((e) => (
          <QueueCard
            key={e.id}
            entry={e}
            privacy={privacy}
            why={aiOrder?.reasons[e.id]}
            onOpen={onOpen}
          />
        ))}
      </div>
    </div>
  );
}