import { DISTORTIONS } from '../constants';
import type { DistortionId } from '../types';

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

const SYSTEM_PROMPT =
  'Ты — деликатный помощник по когнитивно-поведенческой терапии (КПТ). ' +
  'Ты не ставишь диагнозы, не осуждаешь и не пишешь ответ за пользователя — только предлагаешь варианты. ' +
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
      `Формат: «Название — короткое пояснение до 10 слов» с новой строки. Максимум 3 пункта.`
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
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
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
    const text = cleanLine(rawLine);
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
