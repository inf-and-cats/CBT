import type { TagCount } from '../lib/analytics';

interface Props {
  items: TagCount[];
}

/** Частотность тем (AI-тегов) за период: полосы в акцентном цвете. */
export default function TagBreakdown({ items }: Props) {
  if (items.length === 0) return null;

  const max = items[0].count;

  return (
    <ul className="emo-list topic-list">
      {items.map((it) => (
        <li key={it.tag} className="emo-row">
          <span className="emo-name"># {it.tag}</span>
          <span className="emo-track" aria-hidden="true">
            <span
              className="emo-fill topic-fill"
              style={{ width: `${(it.count / max) * 100}%` }}
            />
          </span>
          <span className="emo-count">{it.count}</span>
        </li>
      ))}
    </ul>
  );
}