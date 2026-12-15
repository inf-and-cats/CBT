import type { EmotionId, Entry, Settings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { getTelegram, isTelegramContext } from './telegram';

const PREFIX = 'cbt_';
const ENTRY_PREFIX = `${PREFIX}entry_`;
const SETTINGS_KEY = `${PREFIX}settings`;
const APIKEY_KEY = `${PREFIX}apikey`;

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

/** API-ключ DeepSeek: по возможности в SecureStorage, иначе в основном хранилище. */
export const apiKeyStore = {
  async get(): Promise<string> {
    const tg = getTelegram();
    if (isTelegramContext() && tg?.SecureStorage) {
      return new Promise((resolve) => {
        tg.SecureStorage!.getItem(APIKEY_KEY, (err, value) => resolve(err ? '' : value ?? ''));
      });
    }
    return (await driver().get(APIKEY_KEY)) ?? '';
  },

  async set(value: string): Promise<void> {
    const tg = getTelegram();
    if (isTelegramContext() && tg?.SecureStorage) {
      await new Promise<void>((resolve, reject) => {
        tg.SecureStorage!.setItem(APIKEY_KEY, value, (err) => (err ? reject(err) : resolve()));
      });
      return;
    }
    await driver().set(APIKEY_KEY, value);
  },

  async remove(): Promise<void> {
    const tg = getTelegram();
    if (isTelegramContext() && tg?.SecureStorage) {
      await new Promise<void>((resolve) => {
        tg.SecureStorage!.removeItem(APIKEY_KEY, () => resolve());
      });
      return;
    }
    await driver().remove(APIKEY_KEY);
  },
};
