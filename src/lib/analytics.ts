import { DISTORTIONS, EMOTIONS, emotionDef } from '../constants';
import type { DistortionId, EmotionId, Entry } from '../types';

/**
 * Аналитика дневника: чистые функции без React и без сети.
 * Всё считается из уже размеченных полей записи (эмоции, интенсивность, искажения, даты).
 * Тон записи — шкала −10…10, доминирующая валентность.
 */

/** Тон записи: есть негативная эмоция → −intensity, иначе +intensity. Без эмоций — 0. */
export function entryTone(entry: Entry): number {
  const emotions = entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
  if (emotions.length === 0) return 0;
  const negative = emotions.some((id) => emotionDef(id).valence === 'negative');
  return negative ? -entry.intensity : entry.intensity;
}

/** Запись проработана, если отмечены искажения или написан рациональный ответ. */
export function isWorked(entry: Entry): boolean {
  return Boolean(entry.distortions?.length || entry.rationalResponse?.trim());
}

/** Локальная дата в формате YYYY-MM-DD (без сдвига в UTC). */
export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Понедельник недели, в которую попадает дата. */
function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  const offset = (s.getDay() + 6) % 7;
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() - offset);
}

function shortMonthLabel(d: Date): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(d).replace(/\.$/, '');
  } catch {
    return String(d.getMonth() + 1);
  }
}

export interface DayTone {
  /** Локальная дата YYYY-MM-DD */
  date: string;
  /** Средний тон записей этого дня, −10…10 */
  tone: number;
  /** Число записей за день */
  count: number;
}

/** Средний тон и число записей по дням. */
export function dailyTones(entries: Entry[]): Map<string, DayTone> {
  const acc = new Map<string, { sum: number; count: number }>();
  for (const e of entries) {
    const key = localDateKey(new Date(e.createdAt));
    const tone = entryTone(e);
    const cur = acc.get(key);
    if (cur) {
      cur.sum += tone;
      cur.count += 1;
    } else {
      acc.set(key, { sum: tone, count: 1 });
    }
  }
  const out = new Map<string, DayTone>();
  for (const [date, v] of acc) out.set(date, { date, tone: v.sum / v.count, count: v.count });
  return out;
}

export interface CalendarCell extends DayTone {
  /** День из соседнего месяца (для сетки 6×7) */
  outside: boolean;
}

/** Сетка месяца 6×7 (неделя с понедельника): тон и число записей по дням. */
export function buildMonthGrid(entries: Entry[], year: number, month: number): CalendarCell[] {
  const days = dailyTones(entries);
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(year, month, 1 - offset + i);
    const date = localDateKey(d);
    const day = days.get(date);
    cells.push({
      date,
      tone: day?.tone ?? 0,
      count: day?.count ?? 0,
      outside: d.getFullYear() !== year || d.getMonth() !== month,
    });
  }
  return cells;
}

export type Granularity = 'week' | 'month' | 'year' | 'all';

export interface TrendBucket {
  key: string;
  label: string;
  /** Средний тон дня в бакете, −10…10 (0 — нет данных или нейтрально) */
  tone: number;
  /** Число записей в бакете */
  entries: number;
  negativeDays: number;
  positiveDays: number;
}

/**
 * Границы периода:
 * week — текущая неделя (Пн–Вс), month — текущий месяц,
 * year — последние 12 месяцев, all — от первой до последней записи.
 */
function periodBounds(
  entries: Entry[],
  granularity: Granularity,
  now: Date,
): { from: Date; to: Date } | null {
  if (granularity === 'week') {
    const from = startOfWeek(now);
    return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) };
  }
  if (granularity === 'month') {
    return {
      from: new Date(now.getFullYear(), now.getMonth(), 1),
      to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }
  if (granularity === 'year') {
    return {
      from: new Date(now.getFullYear(), now.getMonth() - 11, 1),
      to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }
  if (entries.length === 0) return null;
  let min = new Date(entries[0].createdAt);
  let max = min;
  for (const e of entries) {
    const d = new Date(e.createdAt);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return {
    from: new Date(min.getFullYear(), min.getMonth(), 1),
    to: new Date(max.getFullYear(), max.getMonth() + 1, 1),
  };
}

/** Записи, попавшие в выбранный период. */
export function periodEntries(
  entries: Entry[],
  granularity: Granularity,
  now: Date = new Date(),
): Entry[] {
  const bounds = periodBounds(entries, granularity, now);
  if (!bounds) return [];
  return entries.filter((e) => {
    const d = new Date(e.createdAt);
    return d >= bounds.from && d < bounds.to;
  });
}

interface BucketAcc {
  key: string;
  label: string;
  toneSum: number;
  days: number;
  entries: number;
  negativeDays: number;
  positiveDays: number;
}

/**
 * Тренд по бакетам: для недели/месяца — по дням, для года/всего — по месяцам.
 * Пустые бакеты сохраняются, чтобы шкала времени была непрерывной.
 */
export function trendBuckets(
  entries: Entry[],
  granularity: Granularity,
  now: Date = new Date(),
): TrendBucket[] {
  const bounds = periodBounds(entries, granularity, now);
  if (!bounds) return [];

  const daily = granularity === 'week' || granularity === 'month';
  const acc = new Map<string, BucketAcc>();
  const order: string[] = [];

  const ensure = (key: string, label: string) => {
    if (acc.has(key)) return;
    acc.set(key, {
      key,
      label,
      toneSum: 0,
      days: 0,
      entries: 0,
      negativeDays: 0,
      positiveDays: 0,
    });
    order.push(key);
  };

  if (daily) {
    for (
      let d = new Date(bounds.from);
      d < bounds.to;
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
    ) {
      ensure(localDateKey(d), String(d.getDate()));
    }
  } else {
    for (
      let d = new Date(bounds.from.getFullYear(), bounds.from.getMonth(), 1);
      d < bounds.to;
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    ) {
      ensure(monthKey(d), shortMonthLabel(d));
    }
  }

  const days = dailyTones(periodEntries(entries, granularity, now));
  for (const day of days.values()) {
    const key = daily ? day.date : day.date.slice(0, 7);
    const a = acc.get(key);
    if (!a) continue;
    a.toneSum += day.tone;
    a.days += 1;
    a.entries += day.count;
    if (day.tone < 0) a.negativeDays += 1;
    else if (day.tone > 0) a.positiveDays += 1;
  }

  return order.map((key) => {
    const a = acc.get(key) as BucketAcc;
    return {
      key: a.key,
      label: a.label,
      tone: a.days ? a.toneSum / a.days : 0,
      entries: a.entries,
      negativeDays: a.negativeDays,
      positiveDays: a.positiveDays,
    };
  });
}

export interface EmotionCount {
  id: EmotionId;
  count: number;
  /** Доля от всех выбранных эмоций, 0…1 */
  share: number;
}

/** Частотность эмоций среди записей. */
export function emotionCounts(entries: Entry[]): EmotionCount[] {
  const counts = new Map<EmotionId, number>();
  let total = 0;
  for (const e of entries) {
    const ids = e.emotions?.length ? e.emotions : e.emotion ? [e.emotion] : [];
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
      total += 1;
    }
  }
  const order = new Map(EMOTIONS.map((e, i) => [e.id, i] as const));
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count, share: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export interface DistortionCount {
  id: DistortionId;
  count: number;
}

/** Частотность когнитивных искажений среди записей. */
export function distortionCounts(entries: Entry[]): DistortionCount[] {
  const counts = new Map<DistortionId, number>();
  for (const e of entries) {
    for (const id of e.distortions ?? []) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const order = new Map(DISTORTIONS.map((d, i) => [d.id, i] as const));
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export interface ProgressStats {
  /** Записей с переоценкой веры в мысль (заданы и «до», и «после») */
  beliefCount: number;
  avgBeliefBefore: number | null;
  avgBeliefAfter: number | null;
  /** Записей с переоценкой интенсивности */
  intensityCount: number;
  avgIntensityBefore: number | null;
  avgIntensityAfter: number | null;
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Средние «до → после» по записям с переоценкой. */
export function progressStats(entries: Entry[]): ProgressStats {
  const belief = entries.filter((e) => e.beliefBefore !== undefined && e.beliefAfter !== undefined);
  const intensity = entries.filter((e) => e.reRatedIntensity !== undefined);
  return {
    beliefCount: belief.length,
    avgBeliefBefore: avg(belief.map((e) => e.beliefBefore as number)),
    avgBeliefAfter: avg(belief.map((e) => e.beliefAfter as number)),
    intensityCount: intensity.length,
    avgIntensityBefore: avg(intensity.map((e) => e.intensity)),
    avgIntensityAfter: avg(intensity.map((e) => e.reRatedIntensity as number)),
  };
}

export interface PeriodSummary {
  total: number;
  worked: number;
  avgTone: number | null;
}

/** Сводка по записям периода: сколько всего, сколько проработано, средний тон. */
export function summarize(entries: Entry[]): PeriodSummary {
  const worked = entries.filter(isWorked).length;
  return {
    total: entries.length,
    worked,
    avgTone: avg(entries.map(entryTone)),
  };
}

export interface TagCount {
  tag: string;
  count: number;
}

/** Частотность тем (AI-тегов) среди записей. Регистр не важен, показываем первое написание. */
export function tagCounts(entries: Entry[]): TagCount[] {
  const acc = new Map<string, TagCount>();
  for (const e of entries) {
    const seen = new Set<string>();
    for (const raw of e.tags ?? []) {
      const tag = raw.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const cur = acc.get(key);
      if (cur) cur.count += 1;
      else acc.set(key, { tag, count: 1 });
    }
  }
  return [...acc.values()].sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'),
  );
}

/**
 * Контекст для AI-разбора одной мысли.
 * Главный сигнал — общие люди (вес 6): если в целевой мысли размечены люди и они встречаются
 * в других записях, в контекст идут только записи про тех же людей (без добивки «свежими»,
 * чтобы не размывать фокус). Если общих людей нет — фолбэк на прежний подбор:
 * общие темы (вес 3), эмоции (вес 1) и свежесть.
 * Целевая запись всегда идёт первой; всего не больше `max` записей (включая целевую).
 */
export interface RelatedContext {
  /** Целевая запись первой, затем связанные (всего ≤ `max`) */
  entries: Entry[];
  /** Люди целевой записи (как сохранены, без дублей) */
  targetPeople: string[];
  /** Из них те, кто встречается хотя бы в одной другой записи (по ним собран контекст) */
  matchedPeople: string[];
}

export function relatedContext(target: Entry, all: Entry[], max = 20): RelatedContext {
  const limit = Math.max(1, max);
  const norm = (s: string): string => s.trim().toLowerCase();

  const peopleOf = (e: Entry): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of e.people ?? []) {
      const name = raw.trim();
      const key = norm(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  };

  const targetPeople = peopleOf(target);
  const targetPeopleKeys = new Set(targetPeople.map(norm));
  const targetTags = new Set(
    (target.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean),
  );
  const targetEmotions = new Set<EmotionId>(
    target.emotions?.length ? target.emotions : target.emotion ? [target.emotion] : [],
  );

  const emotionsOf = (e: Entry): EmotionId[] =>
    e.emotions?.length ? e.emotions : e.emotion ? [e.emotion] : [];

  const timeOf = (e: Entry): number => {
    const t = Date.parse(e.createdAt);
    return Number.isNaN(t) ? 0 : t;
  };

  const byId = (a: Entry, b: Entry): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  const others = all.filter((e) => e.id !== target.id);

  // Люди целевой мысли, которые встречаются в других записях.
  const matchedKeys = new Set<string>();
  for (const e of others) {
    for (const key of peopleOf(e).map(norm)) {
      if (targetPeopleKeys.has(key)) matchedKeys.add(key);
    }
  }
  const matchedPeople = targetPeople.filter((p) => matchedKeys.has(norm(p)));

  // Общий счёт записи: люди важнее тем, темы важнее эмоций.
  const scored = others.map((e) => {
    const sharedPeople = peopleOf(e).filter((p) => targetPeopleKeys.has(norm(p))).length;
    const sharedTags = (e.tags ?? []).filter((t) => targetTags.has(t.trim().toLowerCase())).length;
    const sharedEmotions = emotionsOf(e).filter((id) => targetEmotions.has(id)).length;
    return {
      e,
      sharedPeople,
      score: sharedPeople * 6 + sharedTags * 3 + sharedEmotions,
    };
  });

  const byScore = (
    a: { e: Entry; score: number },
    b: { e: Entry; score: number },
  ): number => b.score - a.score || timeOf(b.e) - timeOf(a.e) || byId(a.e, b.e);

  let picked: Entry[];
  if (matchedPeople.length > 0) {
    // Есть записи про тех же людей — берём только их (фокус на человеке, без «винегрета»).
    picked = scored
      .filter((x) => x.sharedPeople > 0)
      .sort(byScore)
      .map((x) => x.e)
      .slice(0, limit - 1);
  } else {
    // Фолбэк: общие темы/эмоции, затем добивка самыми свежими.
    picked = scored
      .filter((x) => x.score > 0)
      .sort(byScore)
      .map((x) => x.e)
      .slice(0, limit - 1);
    if (picked.length < limit - 1) {
      const pickedIds = new Set(picked.map((e) => e.id));
      const rest = others
        .filter((e) => !pickedIds.has(e.id))
        .sort((a, b) => timeOf(b) - timeOf(a) || byId(a, b));
      for (const e of rest) {
        if (picked.length >= limit - 1) break;
        picked.push(e);
      }
    }
  }

  return { entries: [target, ...picked], targetPeople, matchedPeople };
}
