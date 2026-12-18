import { useState } from 'react';

interface Props {
  onDone: () => void;
}

interface Step {
  emoji: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  {
    emoji: '📝',
    title: 'Захватывай мысль',
    text: 'Коротко запиши, что промелькнуло в голове, что ты чувствуешь и насколько сильно. Одна запись занимает меньше минуты.',
  },
  {
    emoji: '🧭',
    title: 'Прорабатывай',
    text: 'Вернись к мысли позже: отметь искажения, напиши рациональный ответ и переоцени эмоцию. AI-помощник — по желанию и только по кнопке.',
  },
  {
    emoji: '📊',
    title: 'Смотри аналитику',
    text: 'Календарь настроения, тренд, эмоции и темы за период. Всё считается на устройстве; данные не покидают его без твоего действия.',
  },
];

/** Первый запуск: короткая вводная из трёх шагов. */
export default function Onboarding({ onDone }: Props) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  return (
    <div className="sheet-backdrop onboarding-backdrop">
      <div className="sheet onboarding" role="dialog" aria-modal="true" aria-label="Как пользоваться">
        <div className="onboarding-emoji" aria-hidden="true">
          {step.emoji}
        </div>
        <h2 className="sheet-title">{step.title}</h2>
        <p className="sheet-desc">{step.text}</p>

        <div className="onboarding-dots" aria-hidden="true">
          {STEPS.map((_, idx) => (
            <span key={idx} className={'onboarding-dot' + (idx === i ? ' is-active' : '')} />
          ))}
        </div>

        <div className="sheet-actions">
          {i > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setI(i - 1)}>
              Назад
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onDone}>
              Пропустить
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => (last ? onDone() : setI(i + 1))}
          >
            {last ? 'Начать' : 'Далее'}
          </button>
        </div>
      </div>
    </div>
  );
}
