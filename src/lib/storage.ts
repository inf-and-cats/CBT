import type { EmotionId, Entry, Settings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { getTelegram, isTelegramContext } from './telegram';

const PREFIX = 'cbt_';
const ENTRY_PREFIX = `${PREFIX}entry_`;
const SETTINGS_KEY = `${PREFIX}settings`;
const APIKEY_KEY = `${PREFIX}apikey`;
const ONBOARDED_KEY = `${PREFIX}onboarded`;

interface StorageDriver {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

/** Хранилище Telegram (облако, per-user). */
class TelegramCloudDriver implements StorageDriver {
  constructor(private readonly cs: NonNullable<NonNullable<ReturnType<typeof getTelegram>>['CloudStorage']>) {}

  get(key: string): Promise<string | null> {
    return new Promise((resolve, reject) => {
      this.cs.getItem(key, (err, value) => (err ? reject(err) : resolve(value ?? null)));
    });
  }

  set(key: string, value: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.cs.setItem(key, value, (err) => (err ? reject(err) : resolve()));
    });
  }

  remove(key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.cs.removeItem(key, (err) => (err ? reject(err) : resolve()));
    });
  }

  keys(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.cs.getKeys((err, keys) => (err ? reject(err) : resolve(keys ?? [])));
    });
  }
}

/** Фолбэк для локального запуска/демо вне Telegram. */
class LocalStorageDriver implements StorageDriver {
  async get(key: string): Promise<string | null> {
    return localStorage.getItem(key);
  }
  async set(key: string, value: string): Promise<void> {
    localStorage.setItem(key, value);
  }
  async remove(key: string): Promise<void> {
    localStorage.removeItem(key);
  }
  async keys(): Promise<string[]> {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) out.push(k);
    }
    return out;
  }
}

let cachedDriver: StorageDriver | null = null;

function driver(): StorageDriver {
  if (cachedDriver) return cachedDriver;
  const tg = getTelegram();
  if (isTelegramContext() && tg?.CloudStorage) {
    cachedDriver = new TelegramCloudDriver(tg.CloudStorage);
  } else {
    cachedDriver = new LocalStorageDriver();
  }
  return cachedDriver;
}

/** Человекочитаемое описание текущего хранилища (для настроек). */
export function storageBackendLabel(): string {
  const tg = getTelegram();
  if (isTelegramContext() && tg?.CloudStorage) return 'Telegram Cloud Storage (облако)';
  if (isTelegramContext()) return 'Локальное хранилище устройства';
  return 'Локально в браузере (демо-режим)';
}

/**
 * Доступно ли защищённое хранилище (SecureStorage).
 * Telegram предоставляет его только в мобильных клиентах (iOS/Android);
 * в десктопном клиенте и веб-версии его нет.
 */
export function hasSecureStorage(): boolean {
  const tg = getTelegram();
  return isTelegramContext() && !!tg?.SecureStorage;
}

/** Человекочитаемое описание хранилища, в котором лежит API-ключ (для настроек). */
export function keyStorageBackendLabel(): string {
  const tg = getTelegram();
  if (isTelegramContext() && tg?.SecureStorage) return 'SecureStorage (защищённое, на этом устройстве)';
  if (isTelegramContext() && tg?.CloudStorage) return 'Telegram Cloud Storage (облако)';
  if (isTelegramContext()) return 'локальное хранилище WebView';
  return 'localStorage браузера (демо-режим)';
}

/**
 * Переживает ли API-ключ перезапуск приложения на этом устройстве.
 * Внутри десктопного Telegram без SecureStorage/CloudStorage ключ попадает в localStorage
 * WebView, который клиент может очищать при выходе из Mini App.
 */
export function isKeyStorageReliable(): boolean {
  const tg = getTelegram();
  if (isTelegramContext()) {
    return !!(tg?.SecureStorage || tg?.CloudStorage);
  }
  // В обычном браузере localStorage достаточно стабилен (кроме приватного режима).
  return true;
}

/** Запись в том виде, как она лежит в хранилище: могла быть сохранена до мультивыбора эмоций. */
type StoredEntry = Omit<Entry, 'emotions'> & { emotions?: EmotionId[] };

/** Приводит запись из хранилища к актуальному формату (старое одиночное `emotion` → `emotions`). */
function normalizeEntry(raw: StoredEntry): Entry | null {
  if (!raw || typeof raw.id !== 'string') return null;
  const { emotion, emotions, ...rest } = raw;
  const list =
    Array.isArray(emotions) && emotions.length > 0 ? emotions : emotion ? [emotion] : [];
  return { ...rest, emotions: list };
}

export async function listEntries(): Promise<Entry[]> {
  const d = driver();
  const keys = (await d.keys()).filter((k) => k.startsWith(ENTRY_PREFIX));
  const parsed = await Promise.all(
    keys.map(async (k) => {
      const raw = await d.get(k);
      if (!raw) return null;
      try {
        return normalizeEntry(JSON.parse(raw) as StoredEntry);
      } catch {
        return null;
      }
    }),
  );
  return parsed
    .filter((e): e is Entry => e !== null)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function saveEntry(entry: Entry): Promise<void> {
  await driver().set(ENTRY_PREFIX + entry.id, JSON.stringify(entry));
}

export async function deleteEntry(id: string): Promise<void> {
  await driver().remove(ENTRY_PREFIX + id);
}

export async function loadSettings(): Promise<Settings> {
  const raw = await driver().get(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await driver().set(SETTINGS_KEY, JSON.stringify(settings));
}

/** Показывался ли пользователю вводный онбординг. */
export async function hasOnboarded(): Promise<boolean> {
  try {
    return (await driver().get(ONBOARDED_KEY)) === '1';
  } catch {
    // Если хранилище недоступно — не показываем онбординг повторно.
    return true;
  }
}

export async function markOnboarded(): Promise<void> {
  try {
    await driver().set(ONBOARDED_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Таймаут на callback-вызовы Telegram: зависший клиент не должен «вешать» сохранение. */
const TELEGRAM_IO_TIMEOUT_MS = 5000;

/** Превращает callback-API Telegram в Promise с таймаутом. */
function withTimeout<T>(run: (done: (err: unknown, value?: T) => void) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (err: unknown, value?: T) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      if (err) reject(err);
      else resolve(value as T);
    };
    timer = setTimeout(() => finish('timeout'), TELEGRAM_IO_TIMEOUT_MS);
    try {
      run(finish);
    } catch (e) {
      finish(e);
    }
  });
}

/** Короткое описание ошибки для показа пользователю. */
function describeError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

function readLocal(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/**
 * API-ключ DeepSeek. Сохраняем в максимально надёжное доступное хранилище:
 *   1) SecureStorage — защищённое, только в мобильном Telegram (iOS/Android);
 *   2) CloudStorage — облако Telegram (per-user);
 *   3) localStorage — резерв (в обычном браузере стабилен; в WebView десктопа может очищаться).
 * Если запись прошла хотя бы в одно хранилище — считаем успехом; иначе пробрасываем причину.
 */
export const apiKeyStore = {
  async get(): Promise<string> {
    const tg = getTelegram();

    if (isTelegramContext() && tg?.SecureStorage) {
      try {
        const value = await withTimeout<string>((done) =>
          tg.SecureStorage!.getItem(APIKEY_KEY, (err, v) => done(err, v)),
        );
        if (value) return value;
      } catch {
        /* пробуем следующее хранилище */
      }
    }

    if (isTelegramContext() && tg?.CloudStorage) {
      try {
        const value = await withTimeout<string>((done) =>
          tg.CloudStorage!.getItem(APIKEY_KEY, (err, v) => done(err, v)),
        );
        if (value) return value;
      } catch {
        /* пробуем следующее хранилище */
      }
    }

    return readLocal(APIKEY_KEY);
  },

  async set(value: string): Promise<void> {
    const tg = getTelegram();
    const errors: string[] = [];

    if (isTelegramContext() && tg?.SecureStorage) {
      try {
        await withTimeout<void>((done) => tg.SecureStorage!.setItem(APIKEY_KEY, value, (err) => done(err)));
        return;
      } catch (e) {
        errors.push(`SecureStorage: ${describeError(e)}`);
      }
    }

    if (isTelegramContext() && tg?.CloudStorage) {
      try {
        await withTimeout<void>((done) => tg.CloudStorage!.setItem(APIKEY_KEY, value, (err) => done(err)));
        return;
      } catch (e) {
        errors.push(`CloudStorage: ${describeError(e)}`);
      }
    }

    try {
      localStorage.setItem(APIKEY_KEY, value);
      return;
    } catch (e) {
      errors.push(`localStorage: ${describeError(e)}`);
    }

    throw new Error(errors.join('; '));
  },

  async remove(): Promise<void> {
    const tg = getTelegram();

    if (isTelegramContext() && tg?.SecureStorage) {
      try {
        await withTimeout<void>((done) => tg.SecureStorage!.removeItem(APIKEY_KEY, (err) => done(err)));
      } catch {
        /* ignore */
      }
    }

    if (isTelegramContext() && tg?.CloudStorage) {
      try {
        await withTimeout<void>((done) => tg.CloudStorage!.removeItem(APIKEY_KEY, (err) => done(err)));
      } catch {
        /* ignore */
      }
    }

    removeLocal(APIKEY_KEY);
  },
};
