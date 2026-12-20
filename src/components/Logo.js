/** Wordmark: an oxblood timetable tile with one slot taken. */
export function LogoMark({ size = 28, className = "" }) {
  return (
    <svg className={`logo-mark ${className}`} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <rect width="28" height="28" rx="7.5" fill="#7b1e2b" />
      <path d="M6 9.5h16M6 14h16M6 18.5h16" stroke="#fff" strokeOpacity="0.32" strokeWidth="1.2" />
      <path d="M11 6v16" stroke="#fff" strokeOpacity="0.32" strokeWidth="1.2" />
      <rect x="13" y="10.6" width="9" height="6.8" rx="1.8" fill="#fff" />
    </svg>
  );
}

export default function Logo({ className = "" }) {
  return (
    <span className={`logo ${className}`}>
      <LogoMark />
      <span className="logo-word">CampusConnect</span>
    </span>
  );
}
