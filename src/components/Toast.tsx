export interface ToastData {
  /** Уникальный id — чтобы перезапускать анимацию/таймер при новом сообщении */
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface Props {
  toast: ToastData | null;
  onDismiss: () => void;
}

/** Всплывающая плашка с необязательным действием (например «Отменить»). */
export default function Toast({ toast, onDismiss }: Props) {
  if (!toast) return null;

  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-text">{toast.text}</span>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            toast.onAction?.();
            onDismiss();
          }}
        >
          {toast.actionLabel}
        </button>
      )}
    </div>
  );
}
