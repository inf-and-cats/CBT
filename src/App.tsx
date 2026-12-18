import { useEffect, useRef, useState } from 'react';
import Analytics from './components/Analytics';
import ConfirmSheet from './components/ConfirmSheet';
import EntryDetail from './components/EntryDetail';
import EntryForm from './components/EntryForm';
import EntryList from './components/EntryList';
import Onboarding from './components/Onboarding';
import SettingsView from './components/Settings';
import TabBar, { type TabId } from './components/TabBar';
import Toast, { type ToastData } from './components/Toast';
import WorkQueue from './components/WorkQueue';
import { haptic } from './lib/telegram';
import {
  apiKeyStore,
  deleteEntry,
  hasOnboarded,
  hasSecureStorage,
  isKeyStorageReliable,
  keyStorageBackendLabel,
  listEntries,
  loadSettings,
  markOnboarded,
  saveEntry,
  saveSettings,
  storageBackendLabel,
} from './lib/storage';
import type { Entry, Settings } from './types';
import { DEFAULT_SETTINGS } from './types';

type Screen = 'list' | 'new' | 'detail' | 'work' | 'analytics' | 'settings';

/** Куда возвращаться после просмотра/сохранения записи. */
type EntryOrigin = 'list' | 'work';

const TITLES: Record<Screen, string> = {
  list: 'Дневник мыслей',
  new: 'Новая мысль',
  detail: 'Проработка',
  work: 'Очередь',
  analytics: 'Аналитика',
  settings: 'Настройки',
};

/** Верхнеуровневые экраны — с нижней навигацией; остальные открываются внутри и имеют кнопку «назад». */
function isTopScreen(screen: Screen): screen is TabId {
  return screen === 'list' || screen === 'work' || screen === 'analytics' || screen === 'settings';
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('list');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [activeEntry, setActiveEntry] = useState<Entry | null>(null);
  const [entryOrigin, setEntryOrigin] = useState<EntryOrigin>('list');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [apiKey, setApiKey] = useState('');
  const [ready, setReady] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);

  // Короткое всплывающее сообщение (например, «Запись удалена · Отменить»).
  const showToast = (text: string, actionLabel?: string, onAction?: () => void) => {
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, actionLabel, onAction });
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  useEffect(
    () => () => {
      if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  useEffect(() => {
    (async () => {
      try {
        const [s, k, e, onboarded] = await Promise.all([
          loadSettings(),
          apiKeyStore.get(),
          listEntries(),
          hasOnboarded(),
        ]);
        setSettings(s);
        setApiKey(k);
        setEntries(e);
        if (!onboarded) setOnboardOpen(true);
      } catch {
        // Остаёмся с дефолтами, если хранилище недоступно.
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const openNew = () => {
    haptic('impact');
    setEntryOrigin('list');
    setScreen('new');
  };

  const openEntry = (entry: Entry, origin: EntryOrigin) => {
    haptic('impact');
    setEntryOrigin(origin);
    setActiveEntry(entry);
    setScreen('detail');
  };

  const backFromDetail = () => {
    setActiveEntry(null);
    setScreen(entryOrigin);
  };

  const handleBack = () => {
    if (screen === 'new') setScreen('list');
    else backFromDetail();
  };

  const handleSaveEntry = async (entry: Entry) => {
    await saveEntry(entry);
    setEntries(await listEntries());
    // Из очереди «Проработать» возвращаемся в очередь, из новой записи — в список.
    const origin = activeEntry ? entryOrigin : 'list';
    setActiveEntry(null);
    setScreen(origin);
  };

  // Удаление через собственный bottom-sheet; запись можно вернуть кнопкой «Отменить».
  const requestDelete = (id: string) => {
    const entry = entries.find((e) => e.id === id);
    if (entry) setPendingDelete(entry);
  };

  const confirmDelete = async () => {
    const entry = pendingDelete;
    if (!entry) return;
    setPendingDelete(null);
    await deleteEntry(entry.id);
    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    haptic('impact');
    showToast('Запись удалена', 'Отменить', () => {
      void (async () => {
        await saveEntry(entry);
        setEntries(await listEntries());
      })();
    });
  };

  const closeOnboarding = () => {
    setOnboardOpen(false);
    void markOnboarded();
  };

  const changeSettings = async (next: Settings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const changeApiKey = async (key: string) => {
    setApiKey(key);
    if (key) await apiKeyStore.set(key);
    else await apiKeyStore.remove();
  };

  const togglePrivacy = () => {
    haptic('selection');
    const next = !settings.privacyMode;
    void changeSettings({ ...settings, privacyMode: next });
    showToast(next ? 'Мысли скрыты' : 'Мысли видны');
  };

  const changeTab = (tab: TabId) => {
    if (tab === screen) return;
    haptic('selection');
    setActiveEntry(null);
    setEntryOrigin('list');
    setScreen(tab);
  };

  return (
    <div
      className={
        'app' +
        (isTopScreen(screen) ? ' has-tabbar' : '') +
        (screen === 'list' ? ' has-fab' : '') +
        (settings.privacyMode ? ' is-private' : '')
      }
    >
      <header className="header">
        {isTopScreen(screen) ? (
          <span className="header-spacer" />
        ) : (
          <button
            type="button"
            className="header-btn"
            aria-label="Назад"
            onClick={handleBack}
          >
            ←
          </button>
        )}
        <h1 className="header-title">{TITLES[screen]}</h1>
        <button
          type="button"
          className={'header-btn' + (settings.privacyMode ? ' is-active' : '')}
          aria-label={settings.privacyMode ? 'Показать мысли' : 'Скрыть мысли'}
          aria-pressed={settings.privacyMode}
          title={settings.privacyMode ? 'Показать мысли' : 'Скрыть мысли'}
          onClick={togglePrivacy}
        >
          {settings.privacyMode ? (
            <svg className="eye-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                d="M3 3l18 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M10.6 5.1A10.9 10.9 0 0112 5c6.5 0 10 7 10 7a17.6 17.6 0 01-3.2 4.1M6.6 6.6A17.7 17.7 0 002 12s3.5 7 10 7c1.5 0 2.9-.4 4.1-1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg className="eye-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          )}
        </button>
      </header>

      <main className="screen">
        {!ready ? (
          <p className="muted center">Загрузка…</p>
        ) : screen === 'list' ? (
          <>
            <EntryList
              entries={entries}
              privacy={settings.privacyMode}
              onOpen={(e) => openEntry(e, 'list')}
              onDelete={requestDelete}
            />
            <button
              type="button"
              className="fab"
              onClick={openNew}
              aria-label="Записать мысль"
              title="Записать мысль"
            >
              <svg className="fab-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M12 5v14M5 12h14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </>
        ) : screen === 'new' ? (
          <EntryForm
            settings={settings}
            apiKey={apiKey}
            onSave={handleSaveEntry}
            onCancel={() => setScreen('list')}
          />
        ) : screen === 'detail' && activeEntry ? (
          <EntryDetail
            entry={activeEntry}
            allEntries={entries}
            aiEnabled={settings.aiEnabled}
            privacy={settings.privacyMode}
            apiKey={apiKey}
            onSave={handleSaveEntry}
            onBack={backFromDetail}
          />
        ) : screen === 'work' ? (
          <WorkQueue
            entries={entries}
            aiEnabled={settings.aiEnabled}
            privacy={settings.privacyMode}
            apiKey={apiKey}
            onOpen={(e) => openEntry(e, 'work')}
          />
        ) : screen === 'analytics' ? (
          <Analytics entries={entries} aiEnabled={settings.aiEnabled} apiKey={apiKey} />
        ) : (
          <SettingsView
            settings={settings}
            apiKey={apiKey}
            entries={entries}
            storageLabel={storageBackendLabel()}
            keyStorageLabel={keyStorageBackendLabel()}
            secureStorageAvailable={hasSecureStorage()}
            keyStorageReliable={isKeyStorageReliable()}
            onChangeSettings={changeSettings}
            onChangeApiKey={changeApiKey}
            onShowOnboarding={() => setOnboardOpen(true)}
          />
        )}
      </main>

      {isTopScreen(screen) && <TabBar active={screen} onChange={changeTab} />}

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {pendingDelete && (
        <ConfirmSheet
          title="Удалить запись?"
          description="Запись исчезнет из дневника. Сразу после удаления её можно вернуть кнопкой «Отменить»."
          confirmLabel="Удалить"
          danger
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {onboardOpen && <Onboarding onDone={closeOnboarding} />}
    </div>
  );
}
