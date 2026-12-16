import { useRef, useState } from 'preact/hooks';
import type { TodayContact } from '../../lib/today/contacts';
import { reflections } from './focus';
import StoryShare from '../StoryShare';

interface Props {
  date: string;
  sun?: string;
  contacts: TodayContact[];
  explain: (contact: TodayContact) => string;
}
export default function FocusDeck({ date, sun, contacts, explain }: Props) {
  const [index, choose] = useState(0);
  const start = useRef<[number, number] | null>(null);
  const cards = reflections(contacts);
  const count = cards.length;
  const { focus, reasons } = cards[index % count];
  const step = (by: number) => choose((index + by + count) % count);
  const first = reasons[0];
  const aspect = first ? [first.transiting, first.type, first.natal].join(' ') : 'Quiet day';
  return (
    <section class="focus-deck" aria-label="Personal reflections">
      <div
        class="focus-poster"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          start.current = e.touches.length === 1 ? [touch.clientX, touch.clientY] : null;
        }}
        onTouchEnd={(e) => {
          if (!start.current) return;
          const [x, y] = start.current;
          start.current = null;
          const dx = e.changedTouches[0].clientX - x;
          if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(e.changedTouches[0].clientY - y))
            step(dx < 0 ? 1 : -1);
        }}
      >
        <StoryShare story={{ date, sun, page: index, aspect, ...focus }} />
        {count > 1 && (
          <div class="focus-pages">
            <button type="button" aria-label="Previous reflection" onClick={() => step(-1)}>
              ←
            </button>
            <span>
              {index + 1} / {count}
            </span>
            <button type="button" aria-label="Next reflection" onClick={() => step(1)}>
              →
            </button>
          </div>
        )}
      </div>
      <details key={index} class="focus-why">
        <summary>Why this for me?</summary>
        {reasons.length ? (
          reasons.map((contact) => <p key={contact.transiting + contact.natal}>{explain(contact)}</p>)
        ) : (
          <p>No major contact is within 3° of your chart in this edition.</p>
        )}
      </details>
    </section>
  );
}
