import { useState } from 'react';
import { polishThought } from '../lib/ai';

interface Props {
  value: string;
  apiKey: string;
  onChange: (next: string) => void;
  /** Подпись поля для aria-label, напр. «ситуация» — чтобы различать одинаковые кнопки. */
  fieldLabel?: string;
}

interface Version {
  original: string;
  text: string;
}

/**
 * Кнопка «Исправить текст» под текстовым полем: показывает исправленный вариант
 * и даёт применить его или оставить исходный текст. Смысл текста не меняется.
 * После замены кнопка превращается в «Вернуть исходный текст» — до тех пор,
 * пока пользователь не начнёт править поле сам.
 */
export default function TextPolish({ value, apiKey, onChange, fieldLabel }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Version | null>(null);
  const [applied, setApplied] = useState<Version | null>(null);

  // Отмену показываем, только пока пользователь не начал править текст дальше.
  const undoAvailable = applied !== null && value === applied.text;

  const actionLabel = undoAvailable ? 'Вернуть исходный текст' : 'Исправить текст';
  const ariaLabel = fieldLabel ? `${actionLabel}: ${fieldLabel}` : undefined;

  const run = async () => {
    if (!apiKey) {
      setError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    if (!value.trim()) {
      setError('Сначала введите текст.');
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    setProposal(null);
    setApplied(null);
    try {
      const original = value;
      const text = await polishThought(apiKey, value.trim());
      if (text.trim() === original.trim()) {
        setNotice('Опечаток не нашлось — текст уже в порядке.');
      } else {
        setProposal({ original, text });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось исправить текст.');
    } finally {
      setLoading(false);
    }
  };

  const apply = () => {
    if (!proposal) return;
    onChange(proposal.text);
    setApplied(proposal);
    setProposal(null);
    setNotice(null);
  };

  const undo = () => {
    if (!applied) return;
    onChange(applied.original);
    setApplied(null);
    setError(null);
    setNotice(null);
  };

  return (
    <div className="ai-hint text-polish">
      <button
        type="button"
        className="ai-btn"
        onClick={undoAvailable ? undo : run}
        disabled={loading}
        aria-label={ariaLabel}
      >
        {loading
          ? '✨ Проверяю…'
          : undoAvailable
            ? '↩ Вернуть исходный текст'
            : '✨ Исправить текст'}
      </button>

      {error && <p className="ai-error">{error}</p>}
      {notice && <p className="ai-notice">{notice}</p>}

      {proposal && (
        <div className="polish-preview">
          <p className="polish-label">
            Исправленный вариант <span className="muted">(смысл не меняется)</span>
          </p>
          <p className="polish-text">{proposal.text}</p>
          <div className="polish-actions">
            <button type="button" className="btn btn-sm btn-primary" onClick={apply}>
              Заменить
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setProposal(null)}
            >
              Оставить как было
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
