import { useState } from 'react';
import { BODY_SENSATIONS, emotionLabels, intensityScaleFor } from '../constants';
import { haptic } from '../lib/telegram';
import type { DistortionId, EmotionId, Entry, Settings } from '../types';
import AiHintButton from './AiHintButton';
import DistortionPicker from './DistortionPicker';
import EmotionPicker from './EmotionPicker';
import IntensityScale from './IntensityScale';
import TextPolish from './TextPolish';

interface Props {
  settings: Settings;
  apiKey: string;
  onSave: (entry: Entry) => Promise<void>;
  onCancel: () => void;
}

function makeId(): string {
  return `e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function EntryForm({ settings, apiKey, onSave, onCancel }: Props) {
  const [thought, setThought] = useState('');
  const [emotions, setEmotions] = useState<EmotionId[]>([]);
  const [intensity, setIntensity] = useState(5);
  const [situation, setSituation] = useState('');
  const [body, setBody] = useState<string[]>([]);
  const [showSituation, setShowSituation] = useState(false);
  const [showBody, setShowBody] = useState(false);

  const [deep, setDeep] = useState(settings.defaultDepth === 'full');
  const [distortions, setDistortions] = useState<DistortionId[]>([]);
  const [rationalResponse, setRationalResponse] = useState('');
  const [beliefBefore, setBeliefBefore] = useState(80);
  const [reRated, setReRated] = useState(false);
  const [reRatedIntensity, setReRatedIntensity] = useState(5);
  const [beliefAfter, setBeliefAfter] = useState(80);

  const [saving, setSaving] = useState(false);

  const emotionLabel = emotions.length ? emotionLabels(emotions) : 'не указаны';
  const intensityScale = intensityScaleFor(emotions);
  const canSave = thought.trim().length > 0 && emotions.length > 0 && !saving;

  const toggleBody = (item: string) => {
    setBody((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const toggleDistortion = (id: DistortionId) => {
    setDistortions((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const insertRational = (text: string) => {
    setRationalResponse((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
  };

  const toggleReRated = () => {
    if (!reRated) {
      setReRatedIntensity(intensity);
      setBeliefAfter(beliefBefore);
    }
    setReRated((v) => !v);
  };

  const handleSave = async () => {
    if (!canSave || emotions.length === 0) return;
    setSaving(true);
    try {
      const entry: Entry = {
        id: makeId(),
        createdAt: new Date().toISOString(),
        thought: thought.trim(),
        emotions,
        intensity,
      };
      if (situation.trim()) entry.situation = situation.trim();
      if (body.length) entry.body = body;
      if (deep) {
        if (distortions.length) entry.distortions = distortions;
        if (rationalResponse.trim()) entry.rationalResponse = rationalResponse.trim();
        if (distortions.length || rationalResponse.trim()) entry.beliefBefore = beliefBefore;
        if (reRated) {
          entry.reRatedIntensity = reRatedIntensity;
          entry.beliefAfter = beliefAfter;
        }
      }
      await onSave(entry);
      haptic('success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <div className="field">
        <label className="field-label" htmlFor="thought">
          Что промелькнуло в голове?
        </label>
        <textarea
          id="thought"
          className="textarea"
          rows={3}
          placeholder="Например: «Я опоздаю, и меня уволят» или «Какое классное утро»"
          value={thought}
          onChange={(e) => setThought(e.target.value)}
        />
        {settings.aiEnabled && (
          <TextPolish
            value={thought}
            apiKey={apiKey}
            fieldLabel="мысль"
            onChange={setThought}
          />
        )}
      </div>

      <div className="field">
        <span className="field-label">
          Что ты чувствуешь? <span className="muted">(можно несколько)</span>
        </span>
        <EmotionPicker value={emotions} onChange={setEmotions} />
      </div>

      <div className="field">
        <IntensityScale
          value={intensity}
          onChange={setIntensity}
          leftLabel={intensityScale.left}
          rightLabel={intensityScale.right}
          distress={intensityScale.distress}
        />
      </div>

      <button
        type="button"
        className="collapse-btn"
        onClick={() => setShowSituation((v) => !v)}
        aria-expanded={showSituation}
      >
        <span className="chev" aria-hidden="true">
          {showSituation ? '▾' : '▸'}
        </span>{' '}
        Ситуация / контекст <span className="muted">(необязательно)</span>
      </button>
      {showSituation && (
        <div className="field">
          <textarea
            className="textarea"
            rows={2}
            aria-label="Ситуация или контекст"
            placeholder="Что произошло? Где я был, кто рядом?"
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
          />
          {settings.aiEnabled && (
            <TextPolish
              value={situation}
              apiKey={apiKey}
              fieldLabel="ситуация"
              onChange={setSituation}
            />
          )}
        </div>
      )}

      <button
        type="button"
        className="collapse-btn"
        onClick={() => setShowBody((v) => !v)}
        aria-expanded={showBody}
      >
        <span className="chev" aria-hidden="true">
          {showBody ? '▾' : '▸'}
        </span>{' '}
        Телесные ощущения <span className="muted">(необязательно)</span>
      </button>
      {showBody &&
        BODY_SENSATIONS.map((group) => (
          <div key={group.title} className="body-group">
            <div className="body-group-title">{group.title}</div>
            <div className="body-grid">
              {group.items.map((item) => {
                const active = body.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    className={'body-item' + (active ? ' is-active' : '')}
                    aria-pressed={active}
                    onClick={() => toggleBody(item)}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      <button
        type="button"
        className="deep-toggle"
        onClick={() => setDeep((v) => !v)}
        aria-expanded={deep}
      >
        {deep ? 'Свернуть проработку' : '🧭 Проработать мысль'}
      </button>

      {deep && (
        <div className="deep-section">
          <div className="field">
            <span className="field-label">Когнитивное искажение</span>
            <DistortionPicker value={distortions} onChange={setDistortions} />
            {settings.aiEnabled && (
              <AiHintButton
                step="distortion"
                apiKey={apiKey}
                thought={thought}
                emotionLabel={emotionLabel}
                intensity={intensity}
                situation={situation}
                onToggleDistortion={toggleDistortion}
              />
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="rational">
              Рациональный ответ
            </label>
            <textarea
              id="rational"
              className="textarea"
              rows={3}
              placeholder="Какие факты за и против? Что бы я сказал другу?"
              value={rationalResponse}
              onChange={(e) => setRationalResponse(e.target.value)}
            />
            {settings.aiEnabled && (
              <>
                <TextPolish
                  value={rationalResponse}
                  apiKey={apiKey}
                  fieldLabel="рациональный ответ"
                  onChange={setRationalResponse}
                />
                <AiHintButton
                  step="rational"
                  apiKey={apiKey}
                  thought={thought}
                  emotionLabel={emotionLabel}
                  intensity={intensity}
                  situation={situation}
                  onInsertText={insertRational}
                />
              </>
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
        </div>
      )}

      <div className="save-bar">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Отмена
        </button>
        <button type="submit" className="btn btn-primary" disabled={!canSave}>
          {saving ? 'Сохраняю…' : 'Сохранить'}
        </button>
      </div>
    </form>
  );
}
