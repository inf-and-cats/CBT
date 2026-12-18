import { useMemo, useState } from 'react';
import { emotionDef, intensityScaleFor } from '../constants';
import { suggestPeople, suggestTags } from '../lib/ai';
import { formatDateTime } from '../lib/format';
import { haptic } from '../lib/telegram';
import type { DistortionId, Entry } from '../types';
import BodyTags from './BodyTags';
import DistortionPicker from './DistortionPicker';
import IntensityScale from './IntensityScale';
import Spoiler from './Spoiler';
import TextPolish from './TextPolish';
import ThoughtAnalysis from './ThoughtAnalysis';

/** Максимум тем на одну запись. */
const MAX_TAGS = 5;
/** Максимум людей (имён/ролей) на одну запись. */
const MAX_PEOPLE = 5;

interface Props {
  entry: Entry;
  /** Все записи дневника — контекст для AI-разбора этой мысли */
  allEntries: Entry[];
  aiEnabled: boolean;
  privacy: boolean;
  apiKey: string;
  onSave: (entry: Entry) => Promise<void>;
  onBack: () => void;
}

/**
 * Просмотр сохранённой записи и «проработка позже».
 * Исходный «снимок» (мысль, эмоции, интенсивность, ситуация, тело, дата) не редактируется —
 * дописываются только поля КПТ-протокола.
 */
export default function EntryDetail({
  entry,
  allEntries,
  aiEnabled,
  privacy,
  apiKey,
  onSave,
  onBack,
}: Props) {
  const emotionIds = entry.emotions?.length ? entry.emotions : entry.emotion ? [entry.emotion] : [];
  const intensityScale = intensityScaleFor(emotionIds);
  const [revealed, setRevealed] = useState(false);
  const toggleReveal = () => setRevealed((v) => !v);

  const [distortions, setDistortions] = useState<DistortionId[]>(entry.distortions ?? []);
  const [rationalResponse, setRationalResponse] = useState(entry.rationalResponse ?? '');
  const [beliefBefore, setBeliefBefore] = useState(entry.beliefBefore ?? 80);
  const [reRated, setReRated] = useState(
    entry.reRatedIntensity !== undefined || entry.beliefAfter !== undefined,
  );
  const [reRatedIntensity, setReRatedIntensity] = useState(
    entry.reRatedIntensity ?? entry.intensity,
  );
  const [beliefAfter, setBeliefAfter] = useState(entry.beliefAfter ?? entry.beliefBefore ?? 80);
  // Для фактичных мыслей шкала «вера в мысль» неприменима — её можно отключить.
  // Если запись уже проработана, но вера не сохранена — значит, её отметили неприменимой.
  const [beliefNa, setBeliefNa] = useState(
    entry.beliefBefore === undefined &&
      (Boolean(entry.distortions?.length) || Boolean(entry.rationalResponse?.trim())),
  );
  const [saving, setSaving] = useState(false);
  const [tags, setTags] = useState<string[]>(entry.tags ?? []);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [tagsNotice, setTagsNotice] = useState<string | null>(null);
  const [people, setPeople] = useState<string[]>(entry.people ?? []);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [peopleNotice, setPeopleNotice] = useState<string | null>(null);
  const [peopleInput, setPeopleInput] = useState('');
  const [peopleFocus, setPeopleFocus] = useState(false);

  // Все люди из дневника: подсказки при вводе и единая форма имени.
  const diaryPeople = useMemo(() => {
    const acc = new Map<string, { name: string; count: number }>();
    for (const e of allEntries) {
      for (const raw of e.people ?? []) {
        const name = raw.trim();
        const key = name.toLowerCase();
        if (!key) continue;
        const cur = acc.get(key);
        if (cur) cur.count += 1;
        else acc.set(key, { name, count: 1 });
      }
    }
    return [...acc.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru'),
    );
  }, [allEntries]);

  const canonicalPerson = (raw: string): string => {
    const name = raw.trim();
    const key = name.toLowerCase();
    return diaryPeople.find((p) => p.name.toLowerCase() === key)?.name ?? name;
  };

  const peopleKeys = new Set(people.map((p) => p.toLowerCase()));
  const typedPerson = peopleInput.trim().toLowerCase();
  const personSuggestions = diaryPeople
    .filter((p) => !peopleKeys.has(p.name.toLowerCase()))
    .filter((p) => !typedPerson || p.name.toLowerCase().includes(typedPerson))
    .slice(0, 6);

  const removeTag = (tag: string) => {
    setTags((prev) => prev.filter((t) => t !== tag));
    setTagsNotice(null);
  };

  const runTags = async () => {
    if (!apiKey) {
      setTagsError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    setTagsLoading(true);
    setTagsError(null);
    setTagsNotice(null);
    try {
      const suggested = await suggestTags(apiKey, {
        thought: entry.thought,
        situation: entry.situation,
        emotions: emotionIds.map((id) => emotionDef(id).label).join(', '),
      });
      const known = new Set(tags.map((t) => t.toLowerCase()));
      const additions = suggested
        .filter((t) => !known.has(t.toLowerCase()))
        .slice(0, Math.max(0, MAX_TAGS - tags.length));
      if (additions.length === 0) {
        setTagsNotice('Новых тем не нашлось — запись уже размечена.');
      } else {
        setTags([...tags, ...additions]);
        setTagsNotice('Темы добавлены — сохранятся вместе с проработкой.');
      }
    } catch (e) {
      setTagsError(e instanceof Error ? e.message : 'Не удалось определить темы.');
    } finally {
      setTagsLoading(false);
    }
  };

  const addPerson = (raw: string): boolean => {
    const name = raw.trim().replace(/[.,;]+$/g, '').trim();
    if (!name) return false;
    if (people.length >= MAX_PEOPLE) {
      setPeopleNotice(`Максимум ${MAX_PEOPLE} человек на запись.`);
      return false;
    }
    const key = name.toLowerCase();
    if (people.some((p) => p.toLowerCase() === key)) return false;
    // Если такой человек уже есть в дневнике — берём его форму имени.
    setPeople([...people, canonicalPerson(name)]);
    setPeopleNotice(null);
    return true;
  };

  const addPersonFromInput = () => {
    if (!peopleInput.trim()) return;
    const added = addPerson(peopleInput);
    if (added || people.length < MAX_PEOPLE) setPeopleInput('');
  };

  const removePerson = (person: string) => {
    setPeople((prev) => prev.filter((p) => p !== person));
    setPeopleNotice(null);
  };

  const runPeople = async () => {
    if (!apiKey) {
      setPeopleError('Сначала укажите API-ключ DeepSeek в настройках.');
      return;
    }
    setPeopleLoading(true);
    setPeopleError(null);
    setPeopleNotice(null);
    try {
      const suggested = await suggestPeople(apiKey, {
        thought: entry.thought,
        situation: entry.situation,
      });
      if (suggested.length === 0) {
        setPeopleNotice('Людей в этой мысли не нашлось.');
        return;
      }
      const known = new Set(people.map((p) => p.toLowerCase()));
      const free = Math.max(0, MAX_PEOPLE - people.length);
      const additions: string[] = [];
      for (const raw of suggested) {
        if (additions.length >= free) break;
        const name = canonicalPerson(raw);
        const key = name.toLowerCase();
        if (known.has(key)) continue;
        known.add(key);
        additions.push(name);
      }
      if (additions.length === 0) {
        setPeopleNotice('Новых людей не нашлось — мысль уже размечена.');
      } else {
        setPeople([...people, ...additions]);
        setPeopleNotice('Люди добавлены — сохранятся вместе с проработкой.');
      }
    } catch (e) {
      setPeopleError(e instanceof Error ? e.message : 'Не удалось определить людей.');
    } finally {
      setPeopleLoading(false);
    }
  };

  const toggleReRated = () => {
    if (!reRated) {
      setReRatedIntensity(entry.reRatedIntensity ?? entry.intensity);
      setBeliefAfter(entry.beliefAfter ?? beliefBefore);
    }
    setReRated((v) => !v);
  };

  const handleSave = async () => {
    setSaving(true);
    // Снимок «в моменте» не трогаем — обновляем только поля проработки.
    const next: Entry = { ...entry };
    const cleanRational = rationalResponse.trim();
    if (distortions.length) next.distortions = distortions;
    else delete next.distortions;
    if (cleanRational) next.rationalResponse = cleanRational;
    else delete next.rationalResponse;
    if (beliefNa) delete next.beliefBefore;
    else if (distortions.length || cleanRational) next.beliefBefore = beliefBefore;
    else delete next.beliefBefore;
    if (tags.length) next.tags = tags;
    else delete next.tags;
    if (people.length) next.people = people;
    else delete next.people;
    if (reRated) {
      next.reRatedIntensity = reRatedIntensity;
      if (beliefNa) delete next.beliefAfter;
      else next.beliefAfter = beliefAfter;
    } else {
      delete next.reRatedIntensity;
      delete next.beliefAfter;
    }
    try {
      await onSave(next);
      haptic('success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="detail">
      <section className="detail-snapshot" aria-label="Исходная запись">
        <div className="entry-badges">
          {emotionIds.map((id) => {
            const emo = emotionDef(id);
            return (
              <span
                key={id}
                className="entry-badge"
                style={{
                  color: emo.color,
                  borderColor: emo.color,
                  background: `${emo.color}14`,
                }}
              >
                <span aria-hidden="true">{emo.emoji}</span> {emo.label}
              </span>
            );
          })}
        </div>

        <Spoiler
          as="p"
          className="entry-thought"
          privacy={privacy}
          revealed={revealed}
          onToggle={toggleReveal}
        >
          {entry.thought}
        </Spoiler>

        {entry.situation && (
          <Spoiler
            as="p"
            className="entry-meta"
            privacy={privacy}
            revealed={revealed}
            onToggle={toggleReveal}
          >
            <span className="meta-key">Ситуация:</span> {entry.situation}
          </Spoiler>
        )}

        {entry.body && entry.body.length > 0 && (
          <Spoiler privacy={privacy} revealed={revealed} onToggle={toggleReveal}>
            <BodyTags items={entry.body} />
          </Spoiler>
        )}

        <p className="entry-meta">
          <span className="meta-key">Интенсивность:</span> {entry.intensity}/10
        </p>

        <div className="entry-date">{formatDateTime(entry.createdAt)}</div>
        <p className="detail-lock muted small">
          🔒 Исходная запись не изменяется — ниже ты только дополняешь проработку.
        </p>
      </section>

      <ThoughtAnalysis
        entry={entry}
        allEntries={allEntries}
        aiEnabled={aiEnabled}
        apiKey={apiKey}
      />

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        <h2 className="detail-title">🧭 Проработать мысль</h2>

        {(aiEnabled || tags.length > 0) && (
          <div className="field">
            <span className="field-label">Темы</span>
            {tags.length > 0 && (
              <div className="tag-list">
                {tags.map((t) => (
                  <span key={t} className="tag-chip">
                    {t}
                    <button
                      type="button"
                      className="tag-remove"
                      aria-label={`Убрать тему ${t}`}
                      onClick={() => removeTag(t)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            {aiEnabled && (
              <div className="tags-ai">
                <button
                  type="button"
                  className="ai-btn"
                  onClick={() => void runTags()}
                  disabled={tagsLoading}
                >
                  {tagsLoading
                    ? '✨ Определяю темы…'
                    : tags.length
                      ? '✨ Обновить темы'
                      : '✨ Определить темы'}
                </button>
                <p className="muted small">
                  AI подберёт 1–3 короткие темы по тексту мысли — разбивка по темам появится в
                  аналитике.
                </p>
              </div>
            )}
            {tagsError && <p className="ai-error">{tagsError}</p>}
            {tagsNotice && <p className="ai-notice">{tagsNotice}</p>}
          </div>
        )}

        <div className="field">
          <span className="field-label">Люди</span>
          {people.length > 0 && (
            <div className="tag-list">
              {people.map((p) => (
                <span key={p} className="tag-chip">
                  {p}
                  <button
                    type="button"
                    className="tag-remove"
                    aria-label={`Убрать человека ${p}`}
                    onClick={() => removePerson(p)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="people-add">
            <input
              type="text"
              className="input"
              placeholder="Имя или роль: мама, коллега Андрей…"
              value={peopleInput}
              maxLength={40}
              onChange={(e) => setPeopleInput(e.target.value)}
              onFocus={() => setPeopleFocus(true)}
              onBlur={() => window.setTimeout(() => setPeopleFocus(false), 150)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addPersonFromInput();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => addPersonFromInput()}
              disabled={!peopleInput.trim() || people.length >= MAX_PEOPLE}
            >
              ＋ Добавить
            </button>
          </div>
          {peopleFocus && people.length < MAX_PEOPLE && personSuggestions.length > 0 && (
            <div className="people-suggest-list">
              <span className="muted small">Из дневника:</span>
              {personSuggestions.map((p) => (
                <button
                  key={p.name.toLowerCase()}
                  type="button"
                  className="people-suggest"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    addPerson(p.name);
                    setPeopleInput('');
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          {aiEnabled && (
            <div className="tags-ai">
              <button
                type="button"
                className="ai-btn"
                onClick={() => void runPeople()}
                disabled={peopleLoading}
              >
                {peopleLoading
                  ? '✨ Определяю людей…'
                  : people.length
                    ? '✨ Обновить людей'
                    : '✨ Определить людей'}
              </button>
              <p className="muted small">
                AI найдёт в мысли людей (имена и роли) — по ним «Разобрать мысль» соберёт записи
                про того же человека.
              </p>
            </div>
          )}
          {peopleError && <p className="ai-error">{peopleError}</p>}
          {peopleNotice && <p className="ai-notice">{peopleNotice}</p>}
        </div>

        <div className="field">
          <span className="field-label">Когнитивное искажение</span>
          <DistortionPicker value={distortions} onChange={setDistortions} />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="detail-rational">
            Рациональный ответ
          </label>
          <textarea
            id="detail-rational"
            className="textarea"
            rows={3}
            placeholder="Какие факты за и против? Что бы я сказал другу?"
            value={rationalResponse}
            onChange={(e) => setRationalResponse(e.target.value)}
          />
          {aiEnabled && (
            <TextPolish
              value={rationalResponse}
              apiKey={apiKey}
              fieldLabel="рациональный ответ"
              onChange={setRationalResponse}
            />
          )}
        </div>

        <label className="recheck">
          <input
            type="checkbox"
            checked={beliefNa}
            onChange={(e) => setBeliefNa(e.target.checked)}
          />
          <span>Это факт — вера в мысль неприменима</span>
        </label>

        {!beliefNa && (
          <div className="field">
            <IntensityScale
              value={beliefBefore}
              onChange={setBeliefBefore}
              label="Насколько я верю в мысль (до)"
              ariaLabel="Вера в мысль до"
              min={0}
              max={100}
              step={5}
              unit=" %"
              leftLabel="0 %"
              rightLabel="100 %"
            />
          </div>
        )}

        <label className="recheck">
          <input type="checkbox" checked={reRated} onChange={toggleReRated} />
          <span>
            {beliefNa ? 'Переоценить эмоцию (после)' : 'Переоценить эмоцию и веру в мысль (после)'}
          </span>
        </label>

        {reRated && (
          <div className="deep-inner">
            <IntensityScale
              value={reRatedIntensity}
              onChange={setReRatedIntensity}
              label="Интенсивность после"
              leftLabel={intensityScale.left}
              rightLabel={intensityScale.right}
              distress={intensityScale.distress}
            />
            {!beliefNa && (
              <IntensityScale
                value={beliefAfter}
                onChange={setBeliefAfter}
                label="Вера в мысль (после)"
                ariaLabel="Вера в мысль после"
                min={0}
                max={100}
                step={5}
                unit=" %"
                leftLabel="0 %"
                rightLabel="100 %"
              />
            )}
          </div>
        )}

        <div className="save-bar">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Сохраняю…' : 'Сохранить проработку'}
          </button>
        </div>
      </form>
    </div>
  );
}
