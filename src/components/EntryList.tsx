import { useState } from 'react';
import { distortionDef, EMOTIONS, emotionDef } from '../constants';
import { isWorked } from '../lib/analytics';
import { filterEntries } from '../lib/filter';
import { formatDateTime } from '../lib/format';
import type { EmotionId, Entry } from '../types';
import BodyTags from './BodyTags';
import Collapsible from './Collapsible';
import Spoiler from './Spoiler';

interface Props {
  entries: Entry[];
  privacy: boolean;
  onOpen: (entry: Entry) => void;
  onDelete: (id: string) => void;
}

interface CardProps {
  entry: Entry;
  privacy: boolean;
  onOpen: (entry: Entry) => void;
  onDelete: (id: string) => void;
}

/** Одна карточка записи: держит собственное состояние «раскрыта/скрыта» для спойлера. */
function EntryCard({ entry: e, privacy, onOpen, onDelete }: CardProps) {
  const [revealed, setRevealed] = useState(false);
  // Подстраховка для старых записей с одиночным полем emotion.
  const emotionIds = e.emotions?.length ? e.emotions : e.emotion ? [e.emotion] : [];
  const worked = isWorked(e);
  const toggle = () => setRevealed((v) => !v);

  // «Подробнее» показываем, только если есть что показать — иначе карточка остаётся компактной.
  const hasDetails = Boolean(
    e.situation ||
      (e.body && e.body.length > 0) ||
      (e.tags && e.tags.length > 0) ||
      (e.distortions && e.distortions.length > 0) ||
      e.rationalResponse ||
      e.reRatedIntensity !== undefined ||
      e.beliefAfter !== undefined,
  );

  return (
    <article
      className="entry-card entry-card-btn"
      role="button"
      tabIndex={0}
      aria-label={privacy && !revealed ? 'Открыть запись' : `Открыть запись: ${e.thought}`}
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
        <button
          type="button"
          className="entry-del"
          aria-label="Удалить запись"
          onClick={(ev) => {
            ev.stopPropagation();
            onDelete(e.id);
          }}
        >
          ×
        </button>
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

      {hasDetails && (
        <Collapsible title="Подробнее" className="entry-more" stopPropagation>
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

          {e.body && e.body.length > 0 && (
            <Spoiler privacy={privacy} revealed={revealed} onToggle={toggle}>
              <BodyTags items={e.body} />
            </Spoiler>
          )}

          {e.tags && e.tags.length > 0 && (
            <div className="entry-tags">
              {e.tags.map((t) => (
                <span key={t} className="tag-chip">
                  {t}
                </span>
              ))}
            </div>
          )}

          {e.distortions && e.distortions.length > 0 && (
            <div className="entry-distortions">
              {e.distortions.map((d) => (
                <span key={d} className="distortion-tag">
                  {distortionDef(d).label}
                </span>
              ))}
            </div>
          )}

          {e.rationalResponse && (
            <Spoiler
              as="p"
              className="entry-rational"
              privacy={privacy}
              revealed={revealed}
              onToggle={toggle}
            >
              <span className="meta-key">Рациональный ответ:</span> {e.rationalResponse}
            </Spoiler>
          )}

          {(e.reRatedIntensity !== undefined || e.beliefAfter !== undefined) && (
            <p className="entry-meta">
              {e.reRatedIntensity !== undefined && (
                <span>
                  После: {e.intensity} → <strong>{e.reRatedIntensity}</strong>/10
                </span>
              )}
              {e.beliefBefore !== undefined && e.beliefAfter !== undefined && (
                <span>
                  {' '}
                  · вера в мысль {e.beliefBefore}% → <strong>{e.beliefAfter}%</strong>
                </span>
              )}
            </p>
          )}
        </Collapsible>
      )}

      <div className="entry-date">
        {worked && <span className="entry-worked">✓ Проработано</span>}
        {formatDateTime(e.createdAt)}
      </div>
    </article>
  );
}

export default function EntryList({ entries, privacy, onOpen, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const [emotionFilter, setEmotionFilter] = useState<EmotionId[]>([]);

  if (entries.length === 0) {
    return (
      <div className="empty">
        <p className="empty-title">Пока нет мыслей</p>
        <p className="muted">
          Нажми круглую кнопку «＋» в правом нижнем углу, чтобы сделать первую запись.
        </p>
      </div>
    );
  }

  const filtered = filterEntries(entries, query, emotionFilter);
  const hasFilter = query.trim().length > 0 || emotionFilter.length > 0;

  const toggleEmotion = (id: EmotionId) => {
    setEmotionFilter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="list-wrap">
      <div className="list-controls">
        <input
          type="search"
          className="input"
          placeholder="Поиск по мыслям, темам, людям…"
          aria-label="Поиск по записям"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Collapsible
          className="list-filter"
          title={
            <>
              Фильтр по эмоциям
              {emotionFilter.length > 0 && (
                <span className="muted"> · выбрано {emotionFilter.length}</span>
              )}
            </>
          }
        >
          <div className="body-grid">
            {EMOTIONS.map((e) => {
              const active = emotionFilter.includes(e.id);
              return (
                <button
                  key={e.id}
                  type="button"
                  className={'body-item' + (active ? ' is-active' : '')}
                  aria-pressed={active}
                  onClick={() => toggleEmotion(e.id)}
                >
                  <span aria-hidden="true">{e.emoji}</span> {e.label}
                  {active && (
                    <span className="emotion-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {emotionFilter.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setEmotionFilter([])}
            >
              Сбросить фильтр
            </button>
          )}
        </Collapsible>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <p className="empty-title">Ничего не найдено</p>
          <p className="muted">
            {hasFilter
              ? 'Попробуй изменить запрос или сбросить фильтр эмоций.'
              : 'Записей пока нет.'}
          </p>
        </div>
      ) : (
        <div className="entry-list">
          {filtered.map((e) => (
            <EntryCard key={e.id} entry={e} privacy={privacy} onOpen={onOpen} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
