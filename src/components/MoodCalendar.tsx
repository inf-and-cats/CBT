import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { buildMonthGrid, type CalendarCell, type Granularity } from '../lib/analytics';
import { formatMonthLabel, formatTone } from '../lib/format';
import type { Entry } from '../types';

interface Props {
  entries: Entry[];
  /** Текущий выбранный период аналитики — при его смене календарь возвращается к текущему месяцу. */
  period?: Granularity;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** Нейтральный (смешанный или нулевой) день. */
const NEUTRAL_BG = 'rgba(127, 127, 127, 0.18)';

/** Насыщенность клетки растёт с силой тона, но не больше 0.5 — чтобы текст оставался читаемым. */
function cellStyle(cell: CalendarCell): CSSProperties | undefined {
  if (cell.count === 0) return undefined;
  if (cell.tone === 0) return { background: NEUTRAL_BG };
  const alpha = Math.min(0.5, 0.12 + (Math.abs(cell.tone) / 10) * 0.42);
  const rgb = cell.tone > 0 ? '15, 118, 110' : '192, 57, 43';
  return { background: `rgba(${rgb}, ${alpha})` };
}

function cellTitle(cell: CalendarCell): string {
  if (cell.count === 0) return cell.date;
  return `${cell.date} · тон ${formatTone(cell.tone)} · записей: ${cell.count}`;
}

/** Календарь-теплокарта: средний тон дня за выбранный месяц. */
export default function MoodCalendar({ entries, period }: Props) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // При смене периода возвращаем календарь к текущему месяцу — чтобы период и месяц были согласованы.
  useEffect(() => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
  }, [period]);

  const cells = useMemo(
    () => buildMonthGrid(entries, cursor.year, cursor.month),
    [entries, cursor],
  );

  const shift = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <section className="analytics-card">
      <div className="calendar-head">
        <button
          type="button"
          className="calendar-nav"
          aria-label="Предыдущий месяц"
          onClick={() => shift(-1)}
        >
          ‹
        </button>
        <h2 className="analytics-title">{formatMonthLabel(cursor.year, cursor.month)}</h2>
        <button
          type="button"
          className="calendar-nav"
          aria-label="Следующий месяц"
          onClick={() => shift(1)}
        >
          ›
        </button>
      </div>

      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map((cell) => (
          <div
            key={cell.date}
            className={
              'calendar-cell' +
              (cell.outside ? ' is-outside' : '') +
              (cell.count > 0 ? ' has-data' : '')
            }
            style={cellStyle(cell)}
            title={cellTitle(cell)}
          >
            {Number(cell.date.slice(8, 10))}
          </div>
        ))}
      </div>

      <div className="calendar-legend" aria-hidden="true">
        <span>мрачнее</span>
        <span className="legend-swatch" style={{ background: 'rgba(192, 57, 43, 0.5)' }} />
        <span className="legend-swatch" style={{ background: NEUTRAL_BG }} />
        <span className="legend-swatch" style={{ background: 'rgba(15, 118, 110, 0.5)' }} />
        <span>светлее</span>
      </div>
    </section>
  );
}
