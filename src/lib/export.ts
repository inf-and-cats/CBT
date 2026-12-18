import { distortionDef, emotionDef } from '../constants';
import { formatDateTime } from './format';
import type { EmotionId, Entry } from '../types';

/**
 * Экспорт дневника в JSON и CSV — чистые функции (кроме downloadFile, который работает с DOM).
 * Экспорт идёт целиком на устройстве пользователя.
 */

function entryEmotionIds(entry: Entry): EmotionId[] {
  return entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
}

function emotionNames(entry: Entry): string {
  return entryEmotionIds(entry)
    .map((id) => emotionDef(id).label)
    .join(', ');
}

function distortionNames(entry: Entry): string {
  return (entry.distortions ?? []).map((id) => distortionDef(id).label).join(', ');
}

/** Полный дамп записей (с метаданными экспорта) для резервной копии. */
export function exportJson(entries: Entry[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      count: entries.length,
      entries,
    },
    null,
    2,
  );
}

/** Экранирование значения для CSV (RFC 4180): кавычки, запятые и переносы строк. */
function csvEscape(value: string): string {
  const s = value ?? '';
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

const CSV_HEADER = [
  'id',
  'дата',
  'мысль',
  'эмоции',
  'интенсивность',
  'ситуация',
  'тело',
  'искажения',
  'рациональный ответ',
  'вера до',
  'вера после',
  'интенсивность после',
  'темы',
  'люди',
];

/** Таблица записей для просмотра в Excel/Google Sheets. */
export function exportCsv(entries: Entry[]): string {
  const rows = entries.map((e) => [
    e.id,
    formatDateTime(e.createdAt),
    e.thought,
    emotionNames(e),
    String(e.intensity),
    e.situation ?? '',
    (e.body ?? []).join('; '),
    distortionNames(e),
    e.rationalResponse ?? '',
    e.beliefBefore === undefined ? '' : String(e.beliefBefore),
    e.beliefAfter === undefined ? '' : String(e.beliefAfter),
    e.reRatedIntensity === undefined ? '' : String(e.reRatedIntensity),
    (e.tags ?? []).join('; '),
    (e.people ?? []).join('; '),
  ]);
  return [CSV_HEADER, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n');
}

/** Дата для имени файла: YYYY-MM-DD. */
export function exportDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Скачивание текста как файла через Blob (работает и в Telegram WebView, и в браузере). */
export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
