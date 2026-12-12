/** Decorative arrow for an already labelled action. Independent of system font coverage. */
export default function ActionArrow() {
  return (
    <span class="orb" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
        stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">
        <path d="M3 13 13 3M4 3h9v9" />
      </svg>
    </span>
  );
}
