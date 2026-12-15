/** Короткая дата-время для списка записей и детального экрана. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

/** Знаковое число с одним знаком после запятой: «+3.2», «−4.1», «0.0». */
export function formatTone(tone: number): string {
  const v = tone.toFixed(1);
  return tone > 0 ? `+${v}` : v.replace('-', '−');
}

/** Русское склонение: pluralRu(5, ['запись', 'записи', 'записей']) → «записей». */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

/** «Январь 2026» — подпись месяца для календаря. */
export function formatMonthLabel(year: number, month: number): string {
  const d = new Date(year, month, 1);
  try {
    const s = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
      .format(d)
      .replace(/\s*г\.$/, '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  } catch {
    return `${month + 1}.${year}`;
  }
}
