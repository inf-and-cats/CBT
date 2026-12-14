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
