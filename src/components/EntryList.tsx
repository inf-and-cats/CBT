import { distortionDef, emotionDef } from '../constants';
import { isWorked } from '../lib/analytics';
import { formatDateTime } from '../lib/format';
import type { Entry } from '../types';
import BodyTags from './BodyTags';

interface Props {
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  onDelete: (id: string) => void;
}

export default function EntryList({ entries, onOpen, onDelete }: Props) {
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
      {entries.map((e) => {
        // Подстраховка для старых записей с одиночным полем emotion.
        const emotionIds = e.emotions?.length ? e.emotions : e.emotion ? [e.emotion] : [];
        const worked = isWorked(e);
        return (
          <article
            key={e.id}
            className="entry-card entry-card-btn"
            role="button"
            tabIndex={0}
            aria-label={`Открыть запись: ${e.thought}`}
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

            <p className="entry-thought">{e.thought}</p>

            {e.situation && (
              <p className="entry-meta">
                <span className="meta-key">Ситуация:</span> {e.situation}
              </p>
            )}

            <BodyTags items={e.body ?? []} />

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
              <p className="entry-rational">
                <span className="meta-key">Рациональный ответ:</span> {e.rationalResponse}
              </p>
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
      })}
    </div>
  );
}
