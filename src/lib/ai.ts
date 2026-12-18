import { DISTORTIONS, distortionDef, emotionLabels } from '../constants';
import { formatDateTime } from './format';
import { entryEmotionIds } from './queue';
import type { DistortionId, Entry } from '../types';

const ENDPOINT = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-chat';

export type AiStep = 'distortion' | 'rational';

export interface AiHintContext {
  step: AiStep;
  thought: string;
  emotionLabel: string;
  intensity: number;
  situation?: string;
}

export interface AiChip {
  text: string;
  /** Для шага 'distortion' — id искажения, если удалось сопоставить. */
  distortionId?: DistortionId;
}

/**
 * Общая оговорка про диагностику: пользователь открыт к обсуждению возможных
 * диагностических паттернов, поэтому модель может их называть — но как гипотезы,
 * а не как категоричный диагноз. Используется во всех терапевтических промптах.
 */
const DIAGNOSTIC_NOTE =
  'Пользователь открыт к обсуждению возможных диагностических паттернов: ты можешь отмечать, ' +
  'на что похожи записи, и связывать их с возможными состояниями (например, генерализованное ' +
  'тревожное расстройство), но формулируй это как гипотезы, а не категоричный диагноз, ' +
  'и не давай медицинских назначений.';

const SYSTEM_PROMPT =
  'Ты — деликатный помощник по когнитивно-поведенческой терапии (КПТ). ' +
  `${DIAGNOSTIC_NOTE} ` +
  'Ты не осуждаешь и не пишешь ответ за пользователя — только предлагаешь варианты. ' +
  'Отвечай кратко, без вступлений и выводов, списком, каждый пункт с новой строки.';

function buildUserPrompt(ctx: AiHintContext): string {
  const situation = ctx.situation?.trim() ? ctx.situation.trim() : '(не указана)';
  const base =
    `Ситуация: ${situation}\n` +
    `Автоматическая мысль: ${ctx.thought}\n` +
    `Эмоции: ${ctx.emotionLabel} (${ctx.intensity}/10)`;

  if (ctx.step === 'distortion') {
    const labels = DISTORTIONS.map((d) => d.label).join(', ');
    return (
      `${base}\n\n` +
      `Задача: предложи 2-3 наиболее вероятных когнитивных искажения. ` +
      `Выбирай строго из списка и пиши название точно как в нём:\n${labels}.\n` +
      `Формат: «Название – короткое пояснение до 10 слов» с новой строки. Максимум 3 пункта.`
    );
  }

  return (
    `${base}\n\n` +
    `Задача: предложи 2-3 коротких сбалансированных (рациональных) ответа на эту мысль. ` +
    `Опирайся на реалистичные факты, без пустого позитива, от первого лица («Я…»), до 15 слов каждый. ` +
    `Каждый вариант с новой строки. Максимум 3 пункта.`
  );
}

function cleanLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
    .replace(/^["«]|["»]$/g, '')
    .trim();
}

/**
 * В AI-отчётах и подсказках используем среднее тире «–» вместо длинного «—»
 * (и типографского «―»): текст выглядит спокойнее и единообразнее.
 */
export function toEnDash(text: string): string {
  return text.replace(/[\u2014\u2015]/g, '–');
}

function matchDistortion(text: string): DistortionId | undefined {
  const lower = text.toLowerCase();
  for (const d of DISTORTIONS) {
    if (lower.includes(d.label.toLowerCase())) return d.id;
  }
  return undefined;
}

const POLISH_SYSTEM_PROMPT =
  'Ты — корректор текста для дневника мыслей. Исправляешь только опечатки, пунктуацию и грамматику. ' +
  'Смысл, формулировки и тон автора менять запрещено. Отвечай только исправленным текстом, без пояснений.';

function buildPolishPrompt(thought: string): string {
  return (
    'Исправь в тексте ниже ТОЛЬКО опечатки, пунктуацию, грамматические ошибки и очевидную несвязность. ' +
    'Строго запрещено: менять смысл, добавлять или убирать мысли, перефразировать, делать текст «литературнее» ' +
    'или «умнее», добавлять оценки и выводы, менять тон, лицо и местоимения. ' +
    'Сохрани длину, разбивку и просторечия автора примерно как в оригинале. ' +
    'Верни ТОЛЬКО исправленный текст, без пояснений, заголовков и кавычек.\n\n' +
    `Текст:\n${thought}`
  );
}

function stripWrappingQuotes(s: string): string {
  const opens = '«"„“';
  const closes = '»"”“';
  if (s.length >= 2 && opens.includes(s[0]) && closes.includes(s[s.length - 1])) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function cleanPolished(raw: string): string {
  let s = raw.trim();
  // На случай, если модель обернула ответ в код-блок или кавычки.
  s = s.replace(/^```[a-z]*\n?/i, '').replace(/```$/, '').trim();
  return stripWrappingQuotes(s);
}

async function callDeepSeek(
  apiKey: string,
  messages: { role: 'system' | 'user'; content: string }[],
  temperature: number,
  maxTokens: number,
  timeoutMs = 20000,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `DeepSeek ответил ${res.status}${detail ? `: ${detail.slice(0, 140)}` : ''}`,
      );
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timer);
  }
}

export async function getAiHints(apiKey: string, ctx: AiHintContext): Promise<AiChip[]> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildUserPrompt(ctx) },
    ],
    0.6,
    300,
  );

  const chips: AiChip[] = [];
  for (const rawLine of content.split('\n')) {
    const text = toEnDash(cleanLine(rawLine));
    if (!text) continue;
    const chip: AiChip = { text };
    if (ctx.step === 'distortion') {
      const id = matchDistortion(text);
      if (id) chip.distortionId = id;
    }
    chips.push(chip);
    if (chips.length >= 3) break;
  }
  return chips;
}

/**
 * Корректура мысли: только опечатки, пунктуация и грамматика.
 * Смысл и формулировки автора не меняются — это жёстко прописано в промпте.
 */
export async function polishThought(apiKey: string, thought: string): Promise<string> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: POLISH_SYSTEM_PROMPT },
      { role: 'user', content: buildPolishPrompt(thought) },
    ],
    0.2,
    600,
  );

  const cleaned = cleanPolished(content);
  if (!cleaned) {
    throw new Error('Не получилось разобрать ответ. Попробуйте ещё раз.');
  }
  return cleaned;
}

/* ---------- Явные AI-действия второй итерации (только по нажатию) ---------- */

export interface AiTagsContext {
  thought: string;
  /** Эмоции через запятую (подписи) */
  emotions?: string;
  situation?: string;
}

function buildTagsPrompt(ctx: AiTagsContext): string {
  const situation = ctx.situation?.trim() ? ctx.situation.trim() : '(не указана)';
  const emotions = ctx.emotions?.trim() ? ctx.emotions.trim() : '(не указаны)';
  return (
    `Ситуация: ${situation}\n` +
    `Автоматическая мысль: ${ctx.thought}\n` +
    `Эмоции: ${emotions}\n\n` +
    'Задача: определи 1–3 короткие темы этой записи — о чём она ' +
    '(например: работа, учёба, отношения, семья, здоровье, финансы, самооценка, будущее, отдых).\n' +
    'Формат: по одной теме на строку, одно-два слова, в нижнем регистре, без нумерации, кавычек и пояснений. ' +
    'Максимум 3 темы.'
  );
}

/** Разбор ответа модели в список коротких тем (1–3 штуки, нижний регистр, без повторов). */
export function parseTagSuggestions(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawLine of raw.split('\n')) {
    let tag = cleanLine(rawLine)
      .replace(/^#\s*/, '')
      .trim()
      .toLowerCase();
    const colon = tag.indexOf(':');
    if (colon !== -1) tag = tag.slice(colon + 1).trim();
    // Отсекаем пояснения после темы: «работа — коллеги» → «работа».
    tag = tag.split(/\s+[—–-]\s+|[;,(]/)[0].replace(/[.,;:!?]+$/g, '').trim();
    if (!tag || tag.length > 24) continue;
    if (seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= 3) break;
  }
  return out;
}

/** AI-темы записи: 1–3 короткие темы по мысли. Запрос уходит только по явному нажатию. */
export async function suggestTags(apiKey: string, ctx: AiTagsContext): Promise<string[]> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildTagsPrompt(ctx) },
    ],
    0.3,
    100,
  );
  const tags = parseTagSuggestions(content);
  if (tags.length === 0) {
    throw new Error('Не получилось разобрать темы. Попробуйте ещё раз.');
  }
  return tags;
}

export interface AiPeopleContext {
  thought: string;
  /** Ситуация / контекст (опционально) */
  situation?: string;
}

function buildPeoplePrompt(ctx: AiPeopleContext): string {
  const situation = ctx.situation?.trim() ? ctx.situation.trim() : '(не указана)';
  return (
    `Ситуация: ${situation}\n` +
    `Автоматическая мысль: ${ctx.thought}\n\n` +
    'Задача: назови людей, которых автор упоминает в этой мысли — имена, роли или отношения ' +
    '(например: мама, папа, коллега Андрей, подруга, партнёр, начальник).\n' +
    'Правила: по одному человеку на строку, в единой базовой форме (чтобы один и тот же человек ' +
    'назывался одинаково во всех записях); не выдумывай людей по местоимениям «он/она/они», ' +
    'если в тексте нет явного имени или роли; без нумерации, кавычек и пояснений. ' +
    'Если людей нет — верни пустую строку. Максимум 3 человека.'
  );
}

/** Разбор ответа модели в список упомянутых людей (до 3, без повторов). */
export function parsePeopleSuggestions(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawLine of raw.split('\n')) {
    if (out.length >= 3) break;
    let line = cleanLine(rawLine).trim();
    const colon = line.indexOf(':');
    if (colon !== -1) line = line.slice(colon + 1).trim();
    for (const piece of line.split(/[,;]+/)) {
      const name = piece.trim().replace(/[.!?]+$/g, '').trim();
      if (!name || name.length > 40) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
      if (out.length >= 3) break;
    }
  }
  return out;
}

/** AI-люди записи: имена и роли из мысли. Запрос уходит только по явному нажатию. */
export async function suggestPeople(apiKey: string, ctx: AiPeopleContext): Promise<string[]> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildPeoplePrompt(ctx) },
    ],
    0.3,
    120,
  );
  return parsePeopleSuggestions(content);
}

export interface AiQueueItem {
  id: string;
  /** Короткая дата для контекста давности */
  date: string;
  thought: string;
  /** Эмоции через запятую (подписи) */
  emotions: string;
  intensity: number;
}

export interface AiQueueOrder {
  /** Все id: сначала в порядке AI, затем остальные (в исходном порядке очереди) */
  order: string[];
  /** Короткое пояснение порядка по id записи */
  reasons: Record<string, string>;
  /** Сколько пунктов AI вернул в распознаваемом формате */
  matched: number;
}

function buildQueueOrderPrompt(items: AiQueueItem[]): string {
  const lines = items.map((it, i) => {
    const emo = it.emotions.trim() || 'эмоции не указаны';
    return `${i + 1}. ${it.date} · ${emo} · ${it.intensity}/10: «${it.thought}»`;
  });
  return (
    'Ниже — непроработанные записи дневника мыслей (номер. дата · эмоции · интенсивность 0–10: мысль).\n' +
    lines.join('\n') +
    '\n\nЗадача: предложи порядок, в котором эти записи лучше проработать — от важного к менее важному. ' +
    'Учитывай интенсивность и повторяющиеся темы/эмоции; более давние записи при прочих равных — раньше.\n' +
    `Формат: каждая строка «номер – короткое пояснение до 8 слов», строго номера из списка 1–${items.length}, без повторов. ` +
    `Всего строк: ${items.length}.`
  );
}

/** Разбор ответа «номер — пояснение» в порядок id и пояснения. */
export function parseQueueOrder(raw: string, ids: string[]): AiQueueOrder {
  const reasons: Record<string, string> = {};
  const order: string[] = [];
  const used = new Set<string>();
  const total = ids.length;
  for (const rawLine of raw.split('\n')) {
    const cleaned = rawLine.trim().replace(/^[-*•]\s*/, '');
    if (!cleaned) continue;
    const m = cleaned.match(/^(\d{1,3})\s*(?:[—–\-–:.)]|\s)\s*(.*)$/);
    if (!m) continue;
    const idx = Number.parseInt(m[1], 10);
    if (!Number.isInteger(idx) || idx < 1 || idx > total) continue;
    const id = ids[idx - 1];
    if (used.has(id)) continue;
    used.add(id);
    order.push(id);
    const why = toEnDash(cleanLine(m[2] ?? ''));
    if (why) reasons[id] = why.length > 80 ? `${why.slice(0, 79).trimEnd()}…` : why;
  }
  // Пункты, которые AI не упомянул, идут следом в исходном порядке.
  for (const id of ids) if (!used.has(id)) order.push(id);
  return { order, reasons, matched: used.size };
}

/** AI-порядок очереди «Проработать». Запрос уходит только по явному нажатию. */
export async function suggestQueueOrder(apiKey: string, items: AiQueueItem[]): Promise<AiQueueOrder> {
  if (items.length === 0) return { order: [], reasons: {}, matched: 0 };
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildQueueOrderPrompt(items) },
    ],
    0.3,
    600,
  );
  return parseQueueOrder(content, items.map((i) => i.id));
}

export interface AiSummaryEntry {
  date: string;
  /** Эмоции через запятую (подписи) */
  emotions: string;
  intensity: number;
  thought: string;
  /** Ситуация / контекст (опционально) */
  situation?: string;
  /** Телесные ощущения через запятую (подписи) */
  body?: string;
  /** Темы записи (AI-теги), если размечены */
  tags?: string[];
  /** Люди, которых упоминает запись, если размечены */
  people?: string[];
  distortions?: string;
  rationalResponse?: string;
  reRatedIntensity?: number;
  beliefBefore?: number;
  beliefAfter?: number;
}

/** Запись дневника → компактный payload для AI-итогов и разбора мысли. */
export function entryToAiPayload(e: Entry): AiSummaryEntry {
  return {
    date: formatDateTime(e.createdAt),
    emotions: emotionLabels(entryEmotionIds(e)),
    intensity: e.intensity,
    thought: e.thought,
    situation: e.situation,
    body: e.body?.length ? e.body.join(', ') : undefined,
    tags: e.tags,
    people: e.people,
    distortions: e.distortions?.length
      ? e.distortions.map((d) => distortionDef(d).label).join(', ')
      : undefined,
    rationalResponse: e.rationalResponse,
    reRatedIntensity: e.reRatedIntensity,
    beliefBefore: e.beliefBefore,
    beliefAfter: e.beliefAfter,
  };
}

export interface AiSummaryContext {
  periodLabel: string;
  entries: AiSummaryEntry[];
  worked: number;
  avgTone: number | null;
}

const SUMMARY_SYSTEM_PROMPT =
  'Ты — деликатный помощник по когнитивно-поведенческой терапии (КПТ). ' +
  `${DIAGNOSTIC_NOTE} ` +
  'Не осуждаешь. Пиши на русском подробно и по делу: связным текстом из нескольких ' +
  'абзацев, без списков, заголовков, нумерации, вступлений и общих фраз. ' +
  'Не используй длинное тире, вместо него ставь среднее тире «–».';

function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Одна запись в строку для промпта (для целевой добавляется пометка). */
function formatEntryLine(e: AiSummaryEntry, index: number, isTarget: boolean): string {
  let line = `${index + 1}. ${isTarget ? '[ЦЕЛЕВАЯ] ' : ''}${e.date} · ${e.emotions || 'эмоции не указаны'} · ${e.intensity}/10: «${clip(e.thought, 400)}»`;
  if (e.situation) line += ` | ситуация: «${clip(e.situation, 220)}»`;
  if (e.body) line += ` | тело: ${clip(e.body, 160)}`;
  if (e.tags?.length) line += ` | темы: ${e.tags.join(', ')}`;
  if (e.people?.length) line += ` | люди: ${e.people.join(', ')}`;
  if (e.distortions) line += ` | искажения: ${e.distortions}`;
  if (e.rationalResponse) line += ` | рациональный ответ: «${clip(e.rationalResponse, 320)}»`;
  if (e.reRatedIntensity !== undefined) line += ` | после: ${e.reRatedIntensity}/10`;
  if (e.beliefBefore !== undefined && e.beliefAfter !== undefined) {
    line += ` | вера в мысль: ${e.beliefBefore}% → ${e.beliefAfter}%`;
  }
  return line;
}

function buildSummaryPrompt(ctx: AiSummaryContext): string {
  const lines = ctx.entries.map((e, i) => formatEntryLine(e, i, false));
  const tone = ctx.avgTone !== null ? ` Средний тон: ${ctx.avgTone.toFixed(1)} из ±10.` : '';
  return (
    `Период: ${ctx.periodLabel}. Записей: ${ctx.entries.length}, проработано: ${ctx.worked}.${tone}\n\n` +
    `Записи:\n${lines.join('\n')}\n\n` +
    'Задача: напиши подробный поддерживающий итог периода для самого автора записей. ' +
    'Объём: 4–6 абзацев, примерно 1500–2500 знаков. Не сокращай мысли до общих фраз: разбирай конкретику ' +
    'из записей, называй повторяющиеся ситуации, эмоции, темы и искажения, приводи короткие примеры из мыслей. ' +
    'В итоге обязательно отрази: ' +
    '1) какие ситуации и темы повторяются и как они связаны с эмоциями; ' +
    '2) какие эмоции встречаются чаще всего, насколько они интенсивны и как меняются от записи к записи; ' +
    '3) какие когнитивные искажения повторяются и в каких именно мыслях они видны; ' +
    '4) что уже получается в проработке: какие рациональные ответы выглядят убедительно, где снизились ' +
    'интенсивность и вера в мысль, какая динамика видна по оценкам «до → после»; ' +
    '5) что пока остаётся трудным и на что можно бережно обратить внимание дальше, с 1–2 конкретными ' +
    'мягкими предложениями, опираясь на сами записи. ' +
    'Пиши связными абзацами, без маркированных списков, нумерации и заголовков. ' +
    'Обращайся на «ты», без оценок, ярлыков и морализаторства. ' +
    'Опирайся только на текст записей, не выдумывай факты и даты. ' +
    'Не используй длинное тире, вместо него ставь среднее тире «–».'
  );
}

/** «Итог периода»: подробный поддерживающий текст по записям. Запрос уходит только по явному нажатию. */
export async function periodSummary(apiKey: string, ctx: AiSummaryContext): Promise<string> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: SUMMARY_SYSTEM_PROMPT },
      { role: 'user', content: buildSummaryPrompt(ctx) },
    ],
    0.5,
    1600,
    // Подробный итог генерируется дольше обычных подсказок.
    60000,
  );
  const text = toEnDash(cleanPolished(content));
  if (!text) {
    throw new Error('Не получилось разобрать ответ. Попробуйте ещё раз.');
  }
  return text;
}

/* ---------- «Разобрать мысль»: разбор одной мысли в контексте дневника ---------- */

export interface AnalyzeThoughtContext {
  /** Целевая мысль — разбираем именно её */
  target: AiSummaryEntry;
  /** Связанные записи (по людям, а при их отсутствии — по темам/эмоциям) — контекст для разбора */
  context: AiSummaryEntry[];
  /** Люди, упомянутые в целевой мысли (если размечены), — по ним подбирается контекст */
  people?: string[];
}

const ANALYZE_SYSTEM_PROMPT =
  'Ты — деликатный помощник по когнитивно-поведенческой терапии (КПТ). ' +
  `${DIAGNOSTIC_NOTE} ` +
  'Не осуждаешь. Пиши на русском подробно и по делу: связным текстом из нескольких ' +
  'абзацев, без списков, заголовков, нумерации, вступлений и общих фраз. ' +
  'Не используй длинное тире, вместо него ставь среднее тире «–».';

function buildAnalyzePrompt(ctx: AnalyzeThoughtContext): string {
  const all = [ctx.target, ...ctx.context];
  const lines = all.map((e, i) => formatEntryLine(e, i, i === 0));
  const people = (ctx.people ?? []).map((p) => p.trim()).filter(Boolean);
  const peopleLine = people.length
    ? `Люди в целевой мысли: ${people.join(', ')}. Если остальные записи — про них же, ` +
      'опирайся на эту связь и не превращай ответ в общий итог периода.\n'
    : '';
  return (
    `Записей в контексте: ${all.length} (целевая — первая, помечена «[ЦЕЛЕВАЯ]»).\n` +
    peopleLine +
    `\nЗаписи:\n${lines.join('\n')}\n\n` +
    'Задача: разбери ЦЕЛЕВУЮ мысль в контексте остальных записей дневника. ' +
    'Держи фокус на этой конкретной мысли (и на людях из неё, если они указаны). ' +
    'Объясни, почему именно она может возникать: с какими повторяющимися темами, эмоциями и ' +
    'когнитивными искажениями из дневника она связана, какие триггеры и закономерности видны, ' +
    'как она соотносится с уже проделанной проработкой (рациональные ответы, динамика «до → после»), ' +
    'и на что можно бережно обратить внимание дальше. ' +
    'Если уместно, отметь, на какие диагностические паттерны это похоже (например, черты ' +
    'генерализованного тревожного расстройства: катастрофизация, непереносимость неопределённости, ' +
    'навязчивое беспокойство), но формулируй это как гипотезу, а не как диагноз. ' +
    'Объём: 4–6 абзацев, примерно 1500–2500 знаков, связными абзацами, без маркированных списков, ' +
    'нумерации и заголовков. Обращайся на «ты», без оценок, ярлыков и морализаторства. ' +
    'Опирайся только на текст записей, не выдумывай факты и даты. ' +
    'Не используй длинное тире, вместо него ставь среднее тире «–».'
  );
}

/** «Разобрать мысль»: разбор одной мысли в контексте дневника. Запрос уходит только по явному нажатию. */
export async function analyzeThought(apiKey: string, ctx: AnalyzeThoughtContext): Promise<string> {
  const content = await callDeepSeek(
    apiKey,
    [
      { role: 'system', content: ANALYZE_SYSTEM_PROMPT },
      { role: 'user', content: buildAnalyzePrompt(ctx) },
    ],
    0.5,
    1600,
    // Подробный разбор генерируется дольше обычных подсказок.
    60000,
  );
  const text = toEnDash(cleanPolished(content));
  if (!text) {
    throw new Error('Не получилось разобрать ответ. Попробуйте ещё раз.');
  }
  return text;
}
