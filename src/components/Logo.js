/** Wordmark: a 3×3 timetable with one booked cell. */
export default function Logo({ className = "" }) {
  return (
    <span className={`logo ${className}`}>
      <svg className="logo-mark" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
        <rect x="0.75" y="0.75" width="24.5" height="24.5" rx="5" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 1v24M17 1v24M1 9h24M1 17h24" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
        <rect x="10" y="10" width="6" height="6" rx="1" fill="#f6dc4c" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span className="logo-word">CampusConnect</span>
    </span>
  );
}
