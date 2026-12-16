import { useRef, useState } from 'preact/hooks';
import type { TodayContact } from '../../lib/today/contacts';
import { editionArt, focusFor } from './focus';
import StoryShare from '../StoryShare';

interface Props {
  date: string;
  sun?: string;
  contacts: TodayContact[];
  receipt: (contact: TodayContact) => string;
}

export default function FocusDeck({ date, sun, contacts, receipt }: Props) {
  const [pick, choose] = useState(0);
  const start = useRef<[number, number] | null>(null);
  const count = contacts.length || 1;
  const index = pick % count;
  const step = (by: number) => choose((index + by + count) % count);
  const contact = contacts[index];
  const { title, line, why } = focusFor(contact);
  const aspect = contact ? [contact.transiting, contact.type, contact.natal].join(' ') : 'Quiet day';
  const label = new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  return (
    <section class="focus-deck" aria-label="Your daily reading">
      <div class="focus-hero" style={{ backgroundImage: 'url(' + editionArt(date, index) + ')' }}>
        <div class="focus-date">
          <time dateTime={date}>{label}</time>
          <StoryShare story={{ date, sun, page: index, aspect, title, line }} />
        </div>
      </div>
      <div
        class="focus-reading"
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
        <div aria-live="polite" aria-atomic="true">
          <p class="focus-aspect">{aspect}</p>
          <h2>{title}</h2>
          <p class="focus-note">{line}</p>
        </div>
        <div class="focus-controls">
          <b>Why this matters</b>
          {count > 1 && (
            <div class="focus-pages">
              <button type="button" aria-label="Previous transit" onClick={() => step(-1)}>
                ←
              </button>
              <span>
                {index + 1} of {count}
              </span>
              <button type="button" aria-label="Next transit" onClick={() => step(1)}>
                →
              </button>
            </div>
          )}
        </div>
        <p class="focus-reason">{why}</p>
        <details class="focus-why" key={index}>
          <summary>{contact ? 'See the alignment' : 'What was checked'}</summary>
          {contact && (
            <>
              <p>{receipt(contact)}</p>
              <p>Measured at noon UTC on {label}. The closest alignment appears first.</p>
            </>
          )}
        </details>
      </div>
    </section>
  );
}
