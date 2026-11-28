/** Wordmark: two chalk strokes, the second one in gold. Decorative; the text carries the name. */
export function Mark({ light = false }: { light?: boolean }) {
  return (
    <>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
        <path d="M5 18c4-9 9-12 16-12" fill="none" stroke={light ? "#E6EDF4" : "#16181B"} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M5 22c4-7 9-9.5 16-9.5" fill="none" stroke={light ? "#D4A740" : "#8A6514"} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      Second Pass
    </>
  );
}
