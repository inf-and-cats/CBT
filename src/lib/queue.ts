import { emotionCounts, isWorked } from './analytics';
import type { EmotionId, Entry } from '../types';

/**
 * Очередь «Проработать»: непроработанные записи и детерминированные порядки обхода.
 * Чистые функции без React и сети — AI-порядок приходит снаружи и только накладывается поверх.
 */

export type QueueSort = 'intensity' | 'age' | 'emotion';

/** Эмоции записи с подстраховкой для старых записей с одиночным `emotion`. */
export function entryEmotionIds(entry: Entry): EmotionId[] {
  return entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
}

/** Записи, которые ещё не проработаны (нет искажений и рационального ответа). */
export function unworkedEntries(entries: Entry[]): Entry[] {
  return entries.filter((e) => !isWorked(e));
}

/** Частотность каждой эмоции по всем записям (включая проработанные). */
export function emotionFrequency(entries: Entry[]): Map<EmotionId, number> {
  const map = new Map<EmotionId, number>();
  for (const c of emotionCounts(entries)) map.set(c.id, c.count);
  return map;
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function timeOf(e: Entry): number {
  const t = Date.parse(e.createdAt);
  return Number.isNaN(t) ? 0 : t;
}

/** Суммарная частотность эмоций записи: чем чаще встречаются её эмоции, тем выше балл. */
function emotionWeight(entry: Entry, freq: Map<EmotionId, number>): number {
  let sum = 0;
  for (const id of entryEmotionIds(entry)) sum += freq.get(id) ?? 0;
  return sum;
}

/**
 * Детерминированная сортировка очереди. Везде есть полный набор тай-брейкеров
 * вплоть до id, поэтому порядок не зависит от исходного порядка массива.
 * - intensity — сначала самые интенсивные, затем самые давние;
 * - age — сначала самые давние, затем самые интенсивные;
 * - emotion — сначала записи с самыми частыми у пользователя эмоциями, затем по интенсивности.
 */
export function sortQueue(queue: Entry[], mode: QueueSort, allEntries: Entry[]): Entry[] {
  const freq = emotionFrequency(allEntries);
  const byIntensity = (a: Entry, b: Entry) =>
    b.intensity - a.intensity || timeOf(a) - timeOf(b) || cmpStr(a.id, b.id);
  const byAge = (a: Entry, b: Entry) =>
    timeOf(a) - timeOf(b) || b.intensity - a.intensity || cmpStr(a.id, b.id);
  const byEmotion = (a: Entry, b: Entry) =>
    emotionWeight(b, freq) - emotionWeight(a, freq) ||
    b.intensity - a.intensity ||
    timeOf(a) - timeOf(b) ||
    cmpStr(a.id, b.id);
  const cmp = mode === 'age' ? byAge : mode === 'emotion' ? byEmotion : byIntensity;
  return [...queue].sort(cmp);
}

/**
 * Накладывает предложенный AI порядок id поверх детерминированного:
 * сначала id в порядке AI (только реально присутствующие в очереди),
 * затем остальные — в исходном (уже отсортированном) порядке.
 */
export function applyOrder(queue: Entry[], order: string[]): Entry[] {
  const pos = new Map<string, number>();
  order.forEach((id, i) => {
    if (!pos.has(id)) pos.set(id, i);
  });
  return [...queue].sort((a, b) => {
    const ia = pos.get(a.id);
    const ib = pos.get(b.id);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return 0; // сортировка стабильна — сохраняется детерминированный порядок
  });
}