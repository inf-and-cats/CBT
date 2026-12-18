import { createElement } from 'react';
import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';

type Tag = 'p' | 'div' | 'span';

interface Props {
  /** Включён ли режим приватности (общий переключатель в шапке). */
  privacy: boolean;
  /** Раскрыта ли конкретная карточка пользователем (спойлер). */
  revealed: boolean;
  /** Переключить раскрытие карточки по тапу/Enter. */
  onToggle: () => void;
  /** Тег обёртки, чтобы сохранить существующую разметку и стили. */
  as?: Tag;
  className?: string;
  children: ReactNode;
}

/**
 * Чувствительный текстовый блок карточки (мысль, ситуация, рациональный ответ…).
 *
 * В режиме приватности текст размыт и не выделяется; тап (или Enter/Space) по блоку раскрывает
 * или снова скрывает карточку и не запускает переход к записи. Когда режим выключен, блок ведёт
 * себя как обычный текст.
 */
export default function Spoiler({
  privacy,
  revealed,
  onToggle,
  as = 'div',
  className,
  children,
}: Props) {
  const hidden = privacy && !revealed;
  const classes =
    (className ? `${className} ` : '') +
    (privacy ? `spoiler ${hidden ? 'is-hidden' : 'is-revealed'}` : '');

  const handleClick = privacy
    ? (e: MouseEvent) => {
        e.stopPropagation();
        onToggle();
      }
    : undefined;

  const handleKeyDown = privacy
    ? (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }
      }
    : undefined;

  const label = revealed ? 'Скрыть текст' : 'Скрыто — нажмите, чтобы показать';
  const props: HTMLAttributes<HTMLElement> = {
    className: classes.trim(),
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    role: privacy ? 'button' : undefined,
    tabIndex: privacy ? 0 : undefined,
    'aria-label': privacy ? label : undefined,
    title: privacy ? label : undefined,
  };

  return createElement(as, props, children);
}
