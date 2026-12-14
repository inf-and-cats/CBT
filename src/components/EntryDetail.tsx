import { useState } from 'react';
import { emotionDef, intensityScaleFor } from '../constants';
import { formatDateTime } from '../lib/format';
import { haptic } from '../lib/telegram';
import type { DistortionId, Entry } from '../types';
import DistortionPicker from './DistortionPicker';
import IntensityScale from './IntensityScale';
import TextPolish from './TextPolish';

interface Props {
  entry: Entry;
  aiEnabled: boolean;
  apiKey: string;
  onSave: (entry: Entry) => Promise<void>;
  onBack: () => void;
}

/**
 * Просмотр сохранённой записи и «проработка позже».
 * Исходный «снимок» (мысль, эмоции, интенсивность, ситуация, тело, дата) не редактируется —
 * дописываются только поля КПТ-протокола.
 */
export default function EntryDetail({ entry, aiEnabled, apiKey, onSave, onBack }: Props) {
  const emotionIds = entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
  const intensityScale = intensityScaleFor(emotionIds);

  const [distortions, setDistortions] = useState<DistortionId[]>(entry.distortions ?? []);
  const [rationalResponse, setRationalResponse] = useState(entry.rationalResponse ?? '');
  const [beliefBefore, setBeliefBefore] = useState(entry.beliefBefore ?? 80);
  const [reRated, setReRated] = useState(
    entry.reRatedIntensity !== undefined || entry.beliefAfter !== undefined,
  );
  const [reRatedIntensity, setReRatedIntensity] = useState(
    entry.reRatedIntensity ?? entry.intensity,
  );
  const [beliefAfter, setBeliefAfter] = useState(entry.beliefAfter ?? entry.beliefBefore ?? 80);
  const [saving, setSaving] = useState(false);

  const toggleReRated = () => {
    if (!reRated) {
      setReRatedIntensity(entry.reRatedIntensity ?? entry.intensity);
      setBeliefAfter(entry.beliefAfter ?? beliefBefore);
    }
    setReRated((v) => !v);
  };

  const handleSave = async () => {
    setSaving(true);
    // Снимок «в моменте» не трогаем — обновляем только поля проработки.
    const next: Entry = { ...entry };
    const cleanRational = rationalResponse.trim();
    if (distortions.length) next.distortions = distortions;
    else delete next.distortions;
    if (cleanRational) next.rationalResponse = cleanRational;
    else delete next.rationalResponse;
    if (distortions.length || cleanRational) next.beliefBefore = beliefBefore;
    else delete next.beliefBefore;
    if (reRated) {
      next.reRatedIntensity = reRatedIntensity;
      next.beliefAfter = beliefAfter;
    } else {
      delete next.reRatedIntensity;
      delete next.beliefAfter;
    }
    try {
      await onSave(next);
      haptic('success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="detail">
      <section className="detail-snapshot" aria-label="Исходная запись">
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

        <p className="entry-thought">{entry.thought}</p>

        {entry.situation && (
          <p className="entry-meta">
            <span className="meta-key">Ситуация:</span> {entry.situation}
          </p>
        )}

        {entry.body && entry.body.length > 0 && (
          <p className="entry-meta">
            <span className="meta-key">Тело:</span> {entry.body.join(', ')}
          </p>
        )}

        <p className="entry-meta">
          <span className="meta-key">Интенсивность:</span> {entry.intensity}/10
        </p>

        <div className="entry-date">{formatDateTime(entry.createdAt)}</div>
        <p className="detail-lock muted small">
          🔒 Исходная запись не изменяется — ниже ты только дополняешь проработку.
        </p>
      </section>

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        <h2 className="detail-title">🧭 Проработать мысль</h2>

        <div className="field">
          <span className="field-label">Когнитивное искажение</span>
          <DistortionPicker value={distortions} onChange={setDistortions} />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="detail-rational">
            Рациональный ответ
          </label>
          <textarea
            id="detail-rational"
            className="textarea"
            rows={3}
            placeholder="Какие факты за и против? Что бы я сказал другу?"
            value={rationalResponse}
            onChange={(e) => setRationalResponse(e.target.value)}
          />
          {aiEnabled && (
            <TextPolish
              value={rationalResponse}
              apiKey={apiKey}
              fieldLabel="рациональный ответ"
              onChange={setRationalResponse}
            />
          )}
        </div>

        <div className="field">
          <IntensityScale
            value={beliefBefore}
            onChange={setBeliefBefore}
            label="Насколько я верю в мысль (до)"
            ariaLabel="Вера в мысль до"
            min={0}
            max={100}
            step={5}
            unit=" %"
            leftLabel="0 %"
            rightLabel="100 %"
          />
        </div>

        <label className="recheck">
          <input type="checkbox" checked={reRated} onChange={toggleReRated} />
          <span>Переоценить эмоцию и веру в мысль (после)</span>
        </label>

        {reRated && (
          <div className="deep-inner">
            <IntensityScale
              value={reRatedIntensity}
              onChange={setReRatedIntensity}
              label="Интенсивность после"
              leftLabel={intensityScale.left}
              rightLabel={intensityScale.right}
              distress={intensityScale.distress}
            />
            <IntensityScale
              value={beliefAfter}
              onChange={setBeliefAfter}
              label="Вера в мысль (после)"
              ariaLabel="Вера в мысль после"
              min={0}
              max={100}
              step={5}
              unit=" %"
              leftLabel="0 %"
              rightLabel="100 %"
            />
          </div>
        )}

        <div className="save-bar">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Сохраняю…' : 'Сохранить проработку'}
          </button>
        </div>
      </form>
    </div>
  );
}
