export function Mark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="currentColor" d="M1 6 10 9.5 23 36 20 43 16 41Z M47 6 38 9.5 23 41 26 43 31 40Z"/>
      <path fill="var(--accent)" d="M12 3 23 8 23 28Z M36 3 25 8 25 28Z"/>
    </svg>
  )
}
