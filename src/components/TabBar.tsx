export type TabId = 'list' | 'work' | 'analytics' | 'settings';

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
}

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'list', label: 'Записи', icon: '📝' },
  { id: 'work', label: 'Проработать', icon: '🧭' },
  { id: 'analytics', label: 'Аналитика', icon: '📊' },
  { id: 'settings', label: 'Настройки', icon: '⚙︎' },
];

/** Нижняя навигация по четырём верхнеуровневым разделам. */
export default function TabBar({ active, onChange }: Props) {
  return (
    <nav className="tabbar" aria-label="Разделы">
      <div className="tabbar-inner">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={'tabbar-item' + (active === t.id ? ' is-active' : '')}
            aria-current={active === t.id ? 'page' : undefined}
            onClick={() => onChange(t.id)}
          >
            <span className="tabbar-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
