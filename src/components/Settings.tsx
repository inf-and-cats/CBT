import { useEffect, useState } from 'react';
import { downloadFile, exportCsv, exportDateStamp, exportJson } from '../lib/export';
import { haptic } from '../lib/telegram';
import type { Depth, Entry, Settings as SettingsType } from '../types';

interface Props {
  settings: SettingsType;
  apiKey: string;
  entries: Entry[];
  storageLabel: string;
  keyStorageLabel: string;
  secureStorageAvailable: boolean;
  keyStorageReliable: boolean;
  onChangeSettings: (s: SettingsType) => void;
  onChangeApiKey: (key: string) => Promise<void>;
  onShowOnboarding: () => void;
}

export default function Settings({
  settings,
  apiKey,
  entries,
  storageLabel,
  keyStorageLabel,
  secureStorageAvailable,
  keyStorageReliable,
  onChangeSettings,
  onChangeApiKey,
  onShowOnboarding,
}: Props) {
  const [keyInput, setKeyInput] = useState(apiKey);
  const [savedNote, setSavedNote] = useState(false);
  const [errorNote, setErrorNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setKeyInput(apiKey);
  }, [apiKey]);

  const toggleAi = () => {
    onChangeSettings({ ...settings, aiEnabled: !settings.aiEnabled });
    haptic('selection');
  };

  const setDepth = (depth: Depth) => {
    onChangeSettings({ ...settings, defaultDepth: depth });
  };

  const togglePrivacy = () => {
    onChangeSettings({ ...settings, privacyMode: !settings.privacyMode });
    haptic('selection');
  };

  const saveKey = async () => {
    const key = keyInput.trim();
    if (!key || saving) return;
    setSaving(true);
    setErrorNote('');
    setSavedNote(false);
    try {
      await onChangeApiKey(key);
      setSavedNote(true);
      haptic('success');
      setTimeout(() => setSavedNote(false), 1600);
    } catch (e) {
      console.error('Не удалось сохранить API-ключ:', e);
      const detail = e instanceof Error ? e.message : String(e);
      setErrorNote(
        'Не удалось сохранить ключ: хранилище недоступно.' +
          (detail ? ` Причина: ${detail}` : ' Попробуйте ещё раз.'),
      );
      haptic('impact');
    } finally {
      setSaving(false);
    }
  };

  const clearKey = async () => {
    const prev = keyInput;
    setKeyInput('');
    setErrorNote('');
    setSavedNote(false);
    try {
      await onChangeApiKey('');
      haptic('selection');
    } catch {
      setKeyInput(prev);
      setErrorNote('Не удалось удалить ключ. Попробуйте ещё раз.');
    }
  };

  const exportAs = (format: 'json' | 'csv') => {
    const stamp = exportDateStamp();
    if (format === 'json') {
      downloadFile(`cbt-diary-${stamp}.json`, exportJson(entries), 'application/json');
    } else {
      downloadFile(`cbt-diary-${stamp}.csv`, exportCsv(entries), 'text/csv');
    }
    haptic('success');
  };

  return (
    <div className="settings">
      <section className="settings-group">
        <h2 className="settings-title">AI-помощник (DeepSeek)</h2>
        <label className="toggle-row">
          <span>Включить AI-подсказки</span>
          <span className={'switch' + (settings.aiEnabled ? ' is-on' : '')}>
            <input type="checkbox" checked={settings.aiEnabled} onChange={toggleAi} />
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
          </span>
        </label>
        <p className="muted small">
          Работает по вашему собственному API-ключу (BYOK). Ключ хранится только на этом устройстве,
          запросы идут напрямую в DeepSeek. Мысли отправляются в сервис только когда вы нажимаете
          кнопку с ✨: подсказки, темы записи, разбор мысли, итог периода или порядок очереди.
        </p>

        {settings.aiEnabled && (
          <div className="key-block">
            <label className="field-label" htmlFor="apikey">
              API-ключ DeepSeek
            </label>
            <input
              id="apikey"
              type="password"
              className="input"
              placeholder="sk-..."
              autoComplete="off"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
            />
            <div className="key-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={saveKey}
                disabled={!keyInput.trim() || saving}
              >
                {saving ? 'Сохранение…' : 'Сохранить ключ'}
              </button>
              {apiKey && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearKey}>
                  Удалить
                </button>
              )}
            </div>
            {savedNote && <p className="ok-note">Ключ сохранён ✓</p>}
            {apiKey && !savedNote && !errorNote && (
              <p className="muted small">Ключ уже сохранён.</p>
            )}
            {errorNote && <p className="ai-error">{errorNote}</p>}
            <p className="ai-notice">Где хранится ключ: {keyStorageLabel}.</p>
            {!secureStorageAvailable && (
              <details className="settings-details">
                <summary>Почему ключ хранится не в SecureStorage?</summary>
                <p className="ai-notice">
                  SecureStorage доступен только в мобильном Telegram (iOS/Android) — в десктопном
                  клиенте его нет, поэтому здесь ключ хранится в обычном хранилище
                  {keyStorageReliable
                    ? '.'
                    : '. Облачное хранилище недоступно, а локальное хранилище WebView может очищаться при выходе из приложения — тогда ключ придётся вводить заново.'}
                </p>
              </details>
            )}
          </div>
        )}
      </section>

      <section className="settings-group">
        <h2 className="settings-title">Глубина по умолчанию</h2>
        <div className="radio-row">
          <label className={'radio-chip' + (settings.defaultDepth === 'quick' ? ' is-active' : '')}>
            <input
              type="radio"
              name="depth"
              checked={settings.defaultDepth === 'quick'}
              onChange={() => setDepth('quick')}
            />
            Быстрый захват
          </label>
          <label className={'radio-chip' + (settings.defaultDepth === 'full' ? ' is-active' : '')}>
            <input
              type="radio"
              name="depth"
              checked={settings.defaultDepth === 'full'}
              onChange={() => setDepth('full')}
            />
            Сразу проработка
          </label>
        </div>
        <p className="muted small">
          Можно менять для каждой записи кнопкой «Проработать мысль».
        </p>
      </section>

      <section className="settings-group">
        <h2 className="settings-title">Приватность</h2>
        <label className="toggle-row">
          <span>Скрывать мысли от посторонних</span>
          <span className={'switch' + (settings.privacyMode ? ' is-on' : '')}>
            <input type="checkbox" checked={settings.privacyMode} onChange={togglePrivacy} />
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
          </span>
        </label>
        <p className="muted small">
          Мысли, ситуации и рациональные ответы в карточках размываются. Кнопка-глаз 🙈 в шапке
          включает и выключает режим, а тап по размытому тексту временно раскрывает одну карточку.
        </p>
      </section>

      <section className="settings-group">
        <h2 className="settings-title">Хранение</h2>
        <p className="muted">{storageLabel}</p>
        <p className="muted small">Записей в дневнике: {entries.length}</p>
        <div className="key-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => exportAs('json')}
            disabled={entries.length === 0}
          >
            Экспорт JSON
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => exportAs('csv')}
            disabled={entries.length === 0}
          >
            Экспорт CSV
          </button>
        </div>
        <p className="muted small">
          Экспорт скачивает файл на устройство — удобно для резервной копии или таблицы.
        </p>
      </section>

      <section className="settings-group">
        <h2 className="settings-title">Помощь</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onShowOnboarding}>
          Как пользоваться приложением
        </button>
        <p className="muted small">Коротко о том, как вести дневник мыслей и прорабатывать их.</p>
      </section>
    </div>
  );
}
