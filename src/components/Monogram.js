const TITLES = /^(dr|prof|professor|mr|mrs|ms|mx)\.?$/i;

/** "Dr. Meera Iyer" -> "MI". Titles are skipped; falls back to "?". */
export function initialsOf(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter((w) => w && !TITLES.test(w));
  if (!words.length) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

export default function Monogram({ name }) {
  return (
    <span className="monogram" aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
