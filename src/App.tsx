import { useEffect, useState } from 'react';
import Analytics from './components/Analytics';
import EntryDetail from './components/EntryDetail';
import EntryForm from './components/EntryForm';
import EntryList from './components/EntryList';
import SettingsView from './components/Settings';
import TabBar, { type TabId } from './components/TabBar';
import WorkQueue from './components/WorkQueue';
import { haptic } from './lib/telegram';
import {
  apiKeyStore,
  deleteEntry,
  hasSecureStorage,
  isKeyStorageReliable,
  keyStorageBackendLabel,
  listEntries,
  loadSettings,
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
  work: 'Проработать',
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

  useEffect(() => {
    (async () => {
      try {
        const [s, k, e] = await Promise.all([loadSettings(), apiKeyStore.get(), listEntries()]);
        setSettings(s);
        setApiKey(k);
        setEntries(e);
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

  const handleDelete = async (id: string) => {
    if (!window.confirm('Удалить эту запись?')) return;
    await deleteEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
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
    void changeSettings({ ...settings, privacyMode: !settings.privacyMode });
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
          <span aria-hidden="true">{settings.privacyMode ? '🙈' : '👁'}</span>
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
              onDelete={handleDelete}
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
            storageLabel={storageBackendLabel()}
            keyStorageLabel={keyStorageBackendLabel()}
            secureStorageAvailable={hasSecureStorage()}
            keyStorageReliable={isKeyStorageReliable()}
            onChangeSettings={changeSettings}
            onChangeApiKey={changeApiKey}
          />
        )}
      </main>

      {isTopScreen(screen) && <TabBar active={screen} onChange={changeTab} />}
    </div>
  );
}
