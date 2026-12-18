import { useState } from 'react';
import { distortionDef, emotionDef } from '../constants';
import { isWorked } from '../lib/analytics';
import { formatDateTime } from '../lib/format';
import type { Entry } from '../types';
import BodyTags from './BodyTags';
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

      <div className="entry-date">
        {worked && <span className="entry-worked">✓ Проработано</span>}
        {formatDateTime(e.createdAt)}
      </div>
    </article>
  );
}

export default function EntryList({ entries, privacy, onOpen, onDelete }: Props) {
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

  return (
    <div className="entry-list">
      {entries.map((e) => (
        <EntryCard key={e.id} entry={e} privacy={privacy} onOpen={onOpen} onDelete={onDelete} />
      ))}
    </div>
  );
}
