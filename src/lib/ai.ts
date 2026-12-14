import { DISTORTIONS } from '../constants';
import type { DistortionId } from '../types';

const ENDPOINT = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-flash';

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
    `Эмоция: ${ctx.emotionLabel} (${ctx.intensity}/10)`;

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

export async function getAiHints(apiKey: string, ctx: AiHintContext): Promise<AiChip[]> {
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
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(ctx) },
        ],
        temperature: 0.6,
        max_tokens: 300,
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
    const content = data.choices?.[0]?.message?.content ?? '';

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
  } finally {
    clearTimeout(timer);
  }
}
