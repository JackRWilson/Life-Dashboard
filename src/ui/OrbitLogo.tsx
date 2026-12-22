/** Orbit's mark: a planet with a moon on a tilted orbit. */
export function OrbitLogo({ size = 24 }: { size?: number }) {
  return (
    <svg className="orbit-logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <ellipse className="ring" cx="16" cy="16" rx="14" ry="6.2" transform="rotate(-28 16 16)" fill="none" strokeWidth="1.8" />
      <circle className="planet" cx="16" cy="16" r="7" />
      <path className="ring" d="M3.6 22.6 A14 6.2 -28 0 0 28.4 9.4" transform="rotate(0)" fill="none" strokeWidth="1.8" strokeLinecap="round" />
      <circle className="moon" cx="27.2" cy="9.8" r="2.4" />
    </svg>
  )
}
