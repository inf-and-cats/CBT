import { useEffect } from 'react';

interface Props {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Красная кнопка подтверждения для необратимых/опасных действий */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Нативный для мини-аппа bottom-sheet подтверждения (замена window.confirm).
 * Закрывается по клику на подложку и по Escape.
 */
export default function ConfirmSheet({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Отмена',
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="sheet-title">{title}</h2>
        {description && <p className="sheet-desc">{description}</p>}
        <div className="sheet-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
