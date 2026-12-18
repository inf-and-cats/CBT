export type EmotionId =
  | 'anxiety'
  | 'fear'
  | 'panic'
  | 'anger'
  | 'sadness'
  | 'shame'
  | 'guilt'
  | 'calm'
  | 'joy'
  | 'nostalgia'
  | 'relief'
  | 'inspiration'
  | 'irritation'
  | 'fatigue'
  | 'surprise';

export type DistortionId =
  | 'allOrNothing'
  | 'overgeneralization'
  | 'mentalFilter'
  | 'disqualifyingPositive'
  | 'jumpingToConclusions'
  | 'magnification'
  | 'emotionalReasoning'
  | 'shouldStatements'
  | 'labeling'
  | 'personalization';

export interface Entry {
  id: string;
  /** ISO timestamp */
  createdAt: string;
  /** Автоматическая мысль (обязательное) */
  thought: string;
  /** Эмоции (можно выбрать несколько) */
  emotions: EmotionId[];
  /**
   * Устаревшее поле одиночной эмоции.
   * Встречается только в старых записях; при загрузке переносится в `emotions`.
   */
  emotion?: EmotionId;
  /** Интенсивность по шкале SUDS 0-10 */
  intensity: number;
  /** Ситуация / триггер (опционально) */
  situation?: string;
  /** Телесные ощущения (опционально) */
  body?: string[];
  /** --- Полный протокол («Проработать мысль»), всё опционально --- */
  distortions?: DistortionId[];
  rationalResponse?: string;
  /** Вера в исходную мысль до, 0-100 % */
  beliefBefore?: number;
  /** Переоценка интенсивности после, 0-10 */
  reRatedIntensity?: number;
  /** Вера в исходную мысль после, 0-100 % */
  beliefAfter?: number;
  /** Короткие темы записи (AI-разметка по явному нажатию), напр. «работа», «отношения» */
  tags?: string[];
  /** Люди, которых упоминает запись (AI-подсказка + ручной ввод), напр. «мама», «коллега Андрей» */
  people?: string[];
}

export type Depth = 'quick' | 'full';

export interface Settings {
  /** AI-помощник (DeepSeek). По умолчанию выключен. */
  aiEnabled: boolean;
  /** Глубина по умолчанию для нового экрана записи */
  defaultDepth: Depth;
  /** Режим приватности: мысли в карточках размыты от посторонних. */
  privacyMode: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  aiEnabled: false,
  defaultDepth: 'quick',
  privacyMode: false,
};
