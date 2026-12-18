import type { EmotionId, Entry } from '../types';

/**
 * Поиск и фильтрация записей дневника — чистые функции без React.
 * Ищем по мысли, ситуации, рациональному ответу, темам и людям.
 */

function entryEmotionIds(entry: Entry): EmotionId[] {
  return entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
}

/** Совпадает ли запись с текстовым запросом (регистронезависимо, по нескольким полям). */
export function entryMatchesQuery(entry: Entry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    entry.thought,
    entry.situation ?? '',
    entry.rationalResponse ?? '',
    ...(entry.tags ?? []),
    ...(entry.people ?? []),
  ]
    .join('\n')
    .toLowerCase();
  return haystack.includes(q);
}

/** Фильтрует записи по тексту и по выбранным эмоциям (И между фильтрами, ИЛИ внутри эмоций). */
export function filterEntries(
  entries: Entry[],
  query: string,
  emotionIds: EmotionId[],
): Entry[] {
  const byQuery = entries.filter((e) => entryMatchesQuery(e, query));
  if (emotionIds.length === 0) return byQuery;
  return byQuery.filter((e) => {
    const emo = entryEmotionIds(e);
    return emotionIds.some((id) => emo.includes(id));
  });
}
