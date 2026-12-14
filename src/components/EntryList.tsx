import { distortionDef, emotionDef } from '../constants';
import type { Entry } from '../types';

interface Props {
  entries: Entry[];
  onDelete: (id: string) => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export default function EntryList({ entries, onDelete }: Props) {
  if (entries.length === 0) {
    return (
      <div className="empty">
        <p className="empty-title">Пока нет мыслей</p>
        <p className="muted">Нажми «＋ Записать мысль», чтобы сделать первую запись.</p>
      </div>
    );
  }

  return (
    <div className="entry-list">
      {entries.map((e) => {
        // Подстраховка для старых записей с одиночным полем emotion.
        const emotionIds = e.emotions?.length ? e.emotions : e.emotion ? [e.emotion] : [];
        return (
          <article key={e.id} className="entry-card">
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
                onClick={() => onDelete(e.id)}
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

            {e.body && e.body.length > 0 && (
              <p className="entry-meta">
                <span className="meta-key">Тело:</span> {e.body.join(', ')}
              </p>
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

            <div className="entry-date">{formatDate(e.createdAt)}</div>
          </article>
        );
      })}
    </div>
  );
}
