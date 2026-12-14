import { useEffect, useState } from 'react';
import EntryDetail from './components/EntryDetail';
import EntryForm from './components/EntryForm';
import EntryList from './components/EntryList';
import SettingsView from './components/Settings';
import { haptic } from './lib/telegram';
import {
  apiKeyStore,
  deleteEntry,
  listEntries,
  loadSettings,
  saveEntry,
  saveSettings,
  storageBackendLabel,
} from './lib/storage';
import type { Entry, Settings } from './types';
import { DEFAULT_SETTINGS } from './types';

type Screen = 'list' | 'new' | 'detail' | 'settings';

export default function App() {
  const [screen, setScreen] = useState<Screen>('list');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [activeEntry, setActiveEntry] = useState<Entry | null>(null);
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
    setScreen('new');
  };

  const openEntry = (entry: Entry) => {
    haptic('impact');
    setActiveEntry(entry);
    setScreen('detail');
  };

  const backToList = () => {
    setActiveEntry(null);
    setScreen('list');
  };

  const handleSaveEntry = async (entry: Entry) => {
    await saveEntry(entry);
    setEntries(await listEntries());
    setActiveEntry(null);
    setScreen('list');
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

  return (
    <div className="app">
      <header className="header">
        {screen === 'list' ? (
          <>
            <span className="header-spacer" />
            <h1 className="header-title">Дневник мыслей</h1>
            <button
              type="button"
              className="header-btn"
              aria-label="Настройки"
              onClick={() => setScreen('settings')}
            >
              ⚙︎
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="header-btn"
              aria-label="Назад"
              onClick={backToList}
            >
              ←
            </button>
            <h1 className="header-title">
              {screen === 'new' ? 'Новая мысль' : screen === 'detail' ? 'Проработка' : 'Настройки'}
            </h1>
            <span className="header-spacer" />
          </>
        )}
      </header>

      <main className="screen">
        {!ready ? (
          <p className="muted center">Загрузка…</p>
        ) : screen === 'list' ? (
          <>
            <EntryList entries={entries} onOpen={openEntry} onDelete={handleDelete} />
            <button type="button" className="fab" onClick={openNew}>
              ＋ Записать мысль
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
            aiEnabled={settings.aiEnabled}
            apiKey={apiKey}
            onSave={handleSaveEntry}
            onBack={backToList}
          />
        ) : (
          <SettingsView
            settings={settings}
            apiKey={apiKey}
            storageLabel={storageBackendLabel()}
            onChangeSettings={changeSettings}
            onChangeApiKey={changeApiKey}
          />
        )}
      </main>
    </div>
  );
}
