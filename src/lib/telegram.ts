/**
 * Тонкая обёртка над Telegram.WebApp (global из telegram-web-app.js).
 * Всё безопасно работает и вне Telegram: тогда просто возвращает undefined/false.
 */

export interface TgCloudStorage {
  setItem(key: string, value: string, callback?: (err: unknown, ok?: boolean) => void): void;
  getItem(key: string, callback: (err: unknown, value?: string) => void): void;
  getKeys(callback: (err: unknown, keys?: string[]) => void): void;
  getItems(keys: string[], callback: (err: unknown, values?: Record<string, string>) => void): void;
  removeItem(key: string, callback?: (err: unknown, ok?: boolean) => void): void;
  removeItems(keys: string[], callback?: (err: unknown, ok?: boolean) => void): void;
}

export interface TgSecureStorage {
  setItem(key: string, value: string, callback?: (err: unknown, ok?: boolean) => void): void;
  getItem(key: string, callback: (err: unknown, value?: string) => void): void;
  removeItem(key: string, callback?: (err: unknown, ok?: boolean) => void): void;
}

export interface TgWebApp {
  initData: string;
  platform: string;
  version: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  ready(): void;
  expand(): void;
  onEvent(event: string, callback: () => void): void;
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  CloudStorage?: TgCloudStorage;
  SecureStorage?: TgSecureStorage;
}

interface TelegramGlobal {
  Telegram?: { WebApp?: TgWebApp };
}

export function getTelegram(): TgWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as TelegramGlobal).Telegram?.WebApp;
}

/** Внутри ли мы Telegram-клиента (а не в обычном браузере). */
export function isTelegramContext(): boolean {
  const tg = getTelegram();
  if (!tg) return false;
  const platform = tg.platform;
  return !!platform && platform !== 'unknown';
}

/** Инициализация Mini App: сообщаем, что готовы, и разворачиваем на весь экран. */
export function initTelegram(): void {
  const tg = getTelegram();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
  } catch {
    // Игнорируем: вне Telegram контекста методы могут отсутствовать.
  }
}

/** Лёгкий тактильный отклик (если доступен). */
export function haptic(type: 'impact' | 'success' | 'selection' = 'impact'): void {
  const tg = getTelegram();
  if (!tg?.HapticFeedback) return;
  try {
    if (type === 'success') tg.HapticFeedback.notificationOccurred('success');
    else if (type === 'selection') tg.HapticFeedback.selectionChanged();
    else tg.HapticFeedback.impactOccurred('light');
  } catch {
    // no-op
  }
}
