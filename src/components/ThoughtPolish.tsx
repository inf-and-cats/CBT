import { useState } from 'react';
import { polishThought } from '../lib/ai';

interface Props {
  thought: string;
  apiKey: string;
  onChange: (next: string) => void;
}

interface Version {
  original: string;
  text: string;
}

/**
 * Кнопка «Исправить текст»: показывает исправленный вариант и даёт
 * применить его или оставить исходную мысль. Смысл текста не меняется.
 */
export default function ThoughtPolish({ thought, apiKey, onChange }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Version | null>(null);
  const [applied, setApplied] = useState<Version | null>(null);

  // Отмену показываем, только пока пользователь не начал править текст дальше.
  const undoAvailable = applied !== null && thought === applied.text;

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
    setNotice(null);
    setProposal(null);
    setApplied(null);
    try {
      const original = thought;
      const text = await polishThought(apiKey, thought.trim());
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
  };

  return (
    <div className="ai-hint thought-polish">
      <button type="button" className="ai-btn" onClick={run} disabled={loading}>
        {loading ? '✨ Проверяю…' : '✨ Исправить текст'}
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

      {undoAvailable && (
        <button type="button" className="polish-undo" onClick={undo}>
          ↩ Вернуть исходный текст
        </button>
      )}
    </div>
  );
}
