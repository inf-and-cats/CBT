import { useState } from 'react';
import type { ReactNode } from 'react';

interface Props {
  /** Заголовок-кнопка (может содержать JSX, напр. подпись «(необязательно)») */
  title: ReactNode;
  /** Раскрыт ли блок по умолчанию */
  defaultOpen?: boolean;
  /** Доп. класс на обёртку */
  className?: string;
  /**
   * Останавливать всплытие клика по кнопке-заголовку.
   * Нужно, когда Collapsible вложен в кликабельную карточку (запись/очередь):
   * переключение «Подробнее» не должно открывать запись.
   */
  stopPropagation?: boolean;
  children: ReactNode;
}

/**
 * Переиспользуемая сворачиваемая секция с шевроном и aria-expanded.
 * Использует существующий стиль `.collapse-btn`, чтобы визуал совпадал с формой записи.
 */
export default function Collapsible({
  title,
  defaultOpen = false,
  className,
  stopPropagation = false,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={'collapsible' + (className ? ' ' + className : '')}>
      <button
        type="button"
        className="collapse-btn"
        aria-expanded={open}
        onClick={(e) => {
          if (stopPropagation) e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span className="chev" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>{' '}
        {title}
      </button>
      {open && <div className="collapsible-body">{children}</div>}
    </div>
  );
}
