import { useState } from 'react';
import { getAiHints } from '../lib/ai';
import type { AiChip, AiStep } from '../lib/ai';
import type { DistortionId } from '../types';

interface Props {
  step: AiStep;
  apiKey: string;
  thought: string;
  emotionLabel: string;
  intensity: number;
  situation?: string;
  onInsertText?: (text: string) => void;
  onToggleDistortion?: (id: DistortionId) => void;
}

export default function AiHintButton(props: Props) {
  const { step, apiKey, thought, emotionLabel, intensity, situation } = props;
  const [loading, setLoading] = useState(false);
  const [chips, setChips] = useState<AiChip[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!apiKey) {
      setError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    if (!thought.trim()) {
      setError('Сначала запишите мысль.');
      return;
    }
    setLoading(true);
    setError(null);
    setChips(null);
    try {
      const result = await getAiHints(apiKey, {
        step,
        thought: thought.trim(),
        emotionLabel,
        intensity,
        situation,
      });
      setChips(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось получить подсказку.');
    } finally {
      setLoading(false);
    }
  };

  const pick = (chip: AiChip) => {
    if (chip.distortionId && props.onToggleDistortion) {
      props.onToggleDistortion(chip.distortionId);
    } else if (props.onInsertText) {
      props.onInsertText(chip.text);
    }
  };

  return (
    <div className="ai-hint">
      <button type="button" className="ai-btn" onClick={run} disabled={loading}>
        {loading ? '✨ Думаю…' : '✨ Подсказать'}
      </button>

      {error && <p className="ai-error">{error}</p>}

      {chips && chips.length > 0 && (
        <div className="ai-chips">
          {chips.map((chip, i) => (
            <button key={i} type="button" className="ai-chip" onClick={() => pick(chip)}>
              {chip.text}
            </button>
          ))}
        </div>
      )}

      {chips && chips.length === 0 && (
        <p className="ai-error">Не получилось разобрать ответ. Попробуйте ещё раз.</p>
      )}
    </div>
  );
}
