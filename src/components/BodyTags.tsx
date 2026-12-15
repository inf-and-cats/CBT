interface Props {
  items: string[];
}

/**
 * Телесные ощущения записи: нейтральные мини-чипы.
 * Структура — как у эмоций (отдельные «теги»), но без цвета и emoji,
 * чтобы не спорить с цветными пилюлями эмоций и блоком мысли.
 */
export default function BodyTags({ items }: Props) {
  if (!items || items.length === 0) return null;

  return (
    <div className="entry-body">
      <span className="entry-body-label">Тело</span>
      {items.map((item) => (
        <span key={item} className="body-tag">
          {item}
        </span>
      ))}
    </div>
  );
}
