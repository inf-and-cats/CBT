import type { DistortionId, EmotionId } from './types';

export type EmotionValence = 'negative' | 'positive' | 'neutral';

export interface EmotionDef {
  id: EmotionId;
  label: string;
  emoji: string;
  /** Семантический цвет (используется точечно) */
  color: string;
  /** Окраска переживания: от неё зависит шкала интенсивности (дистресс или нейтральная) */
  valence: EmotionValence;
}

export const EMOTIONS: EmotionDef[] = [
  { id: 'anxiety', label: 'Тревога', emoji: '😰', color: '#c98a00', valence: 'negative' },
  { id: 'fear', label: 'Страх', emoji: '😨', color: '#c2620a', valence: 'negative' },
  { id: 'panic', label: 'Паника', emoji: '😱', color: '#c0392b', valence: 'negative' },
  { id: 'anger', label: 'Гнев', emoji: '😠', color: '#d35400', valence: 'negative' },
  { id: 'sadness', label: 'Грусть', emoji: '😢', color: '#2f6fb0', valence: 'negative' },
  { id: 'shame', label: 'Стыд', emoji: '😳', color: '#7d55c7', valence: 'negative' },
  { id: 'guilt', label: 'Вина', emoji: '😔', color: '#9b59b6', valence: 'negative' },
  { id: 'calm', label: 'Спокойствие', emoji: '😌', color: '#2e8b57', valence: 'neutral' },
  { id: 'joy', label: 'Радость', emoji: '😄', color: '#e0a106', valence: 'positive' },
  { id: 'nostalgia', label: 'Ностальгия', emoji: '🌅', color: '#b8864f', valence: 'positive' },
  { id: 'relief', label: 'Облегчение', emoji: '😮‍💨', color: '#20a39e', valence: 'positive' },
  { id: 'inspiration', label: 'Воодушевление', emoji: '✨', color: '#f07f3c', valence: 'positive' },
  { id: 'irritation', label: 'Раздражение', emoji: '😤', color: '#b23a48', valence: 'negative' },
  { id: 'fatigue', label: 'Усталость', emoji: '🥱', color: '#7f8c8d', valence: 'negative' },
  { id: 'surprise', label: 'Удивление', emoji: '😲', color: '#16a5c5', valence: 'neutral' },
];

export function emotionDef(id: EmotionId): EmotionDef {
  return EMOTIONS.find((e) => e.id === id) ?? EMOTIONS[0];
}

/** Подписи нескольких эмоций через запятую (для AI-контекста и сводок). */
export function emotionLabels(ids: EmotionId[]): string {
  return ids.map((id) => emotionDef(id).label).join(', ');
}

/**
 * Подписи шкалы интенсивности 0–10.
 * Если среди эмоций есть хотя бы одна негативная — это шкала дистресса (SUDS),
 * иначе нейтральная шкала силы переживания (подходит и для позитивных эмоций).
 */
export function intensityScaleFor(ids: EmotionId[]): {
  left: string;
  right: string;
  distress: boolean;
} {
  const distress = ids.some((id) => emotionDef(id).valence === 'negative');
  return distress
    ? { left: '0 — спокойно', right: '10 — невыносимо', distress: true }
    : { left: '0 — нет', right: '10 — очень сильно', distress: false };
}

export interface DistortionDef {
  id: DistortionId;
  label: string;
  example: string;
}

export const DISTORTIONS: DistortionDef[] = [
  {
    id: 'allOrNothing',
    label: 'Всё или ничего',
    example: '«Если не идеально — значит полный провал»',
  },
  {
    id: 'overgeneralization',
    label: 'Сверхобобщение',
    example: '«У меня всегда так», «я никогда не справлюсь»',
  },
  {
    id: 'mentalFilter',
    label: 'Мысленный фильтр',
    example: 'Замечаю только плохое, хорошее не считаю',
  },
  {
    id: 'disqualifyingPositive',
    label: 'Обесценивание хорошего',
    example: '«Это просто случайность, не в счёт»',
  },
  {
    id: 'jumpingToConclusions',
    label: 'Поспешные выводы',
    example: '«Он точно обо мне плохо подумал», «сейчас будет катастрофа»',
  },
  {
    id: 'magnification',
    label: 'Катастрофизация',
    example: 'Раздуваю плохое: «это инфаркт, я умру»',
  },
  {
    id: 'emotionalReasoning',
    label: 'Эмоциональное обоснование',
    example: '«Мне страшно — значит, реально опасно»',
  },
  {
    id: 'shouldStatements',
    label: 'Долженствования',
    example: '«Я должен…», «мне нельзя…»',
  },
  {
    id: 'labeling',
    label: 'Ярлыки',
    example: '«Я неудачник», «я слабак»',
  },
  {
    id: 'personalization',
    label: 'Персонализация',
    example: 'Беру на себя вину за то, что от меня не зависит',
  },
];

export function distortionDef(id: DistortionId): DistortionDef {
  return DISTORTIONS.find((d) => d.id === id) ?? DISTORTIONS[0];
}

export interface BodyGroup {
  title: string;
  items: string[];
}

export const BODY_SENSATIONS: BodyGroup[] = [
  {
    title: 'Неприятные',
    items: [
      'Сердцебиение / перебои',
      'Ком в горле',
      'Напряжение в теле',
      'Дрожь',
      'Потливость',
      'Нехватка воздуха',
      'Тяжесть в груди',
      'Головокружение',
    ],
  },
  {
    title: 'Приятные и нейтральные',
    items: [
      'Тепло в груди',
      'Лёгкость / подъём',
      'Расслабленность',
      'Мурашки',
      'Улыбка / смех',
      'Прилив энергии',
      'Покой / умиротворение',
      'Слёзы радости',
    ],
  },
];
