import { useEffect, useRef, useState } from "react";
import { fmt, formatSlotRange, formatSlotStart, toISODate } from "../lib/schedule";

/**
 * Weekly office-hours grid (days across, 30-minute slots down).
 * On narrow screens it switches to a day strip plus a single-day slot list.
 *
 * renderCell(isoDate, slot) returns:
 *   { state, title, detail, selected, onSelect, describe, marker }
 * where `state` is one of: free | office | booked | mine | pending | approved |
 * completed | declined | past. Cells with `onSelect` render as buttons.
 * `marker` is an optional string exposed as data-marker (used by the
 * landing-page walkthrough to find a cell).
 */
export default function Timetable({
  days,
  slots,
  renderCell,
  compact = false,
  activeDay,
  onActiveDayChange,
  caption,
  todayISO = toISODate(new Date()),
  freeHint = "Request",
}) {
  const tableRef = useRef(null);

  const handleKeyDown = (e) => {
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const move = moves[e.key];
    const target = e.target.closest?.("[data-r]");
    if (!move || !target || !tableRef.current) return;
    let r = Number(target.dataset.r);
    let c = Number(target.dataset.c);
    for (let i = 0; i < Math.max(slots.length, days.length); i += 1) {
      r += move[0];
      c += move[1];
      if (r < 0 || c < 0 || r >= slots.length || c >= days.length) return;
      const next = tableRef.current.querySelector(`button[data-r="${r}"][data-c="${c}"]`);
      if (next) {
        e.preventDefault();
        next.focus();
        return;
      }
    }
  };

  if (compact) {
    const day = days.find((d) => toISODate(d) === activeDay) || days[0];
    const iso = toISODate(day);
    return (
      <div className="tt-compact">
        <div className="tt-daystrip" role="group" aria-label="Choose a day">
          {days.map((d) => {
            const dIso = toISODate(d);
            return (
              <button
                key={dIso}
                type="button"
                className={`tt-day${dIso === iso ? " is-active" : ""}${dIso === todayISO ? " is-today" : ""}`}
                aria-pressed={dIso === iso}
                onClick={() => onActiveDayChange?.(dIso)}
              >
                <span className="tt-day-name">{fmt.dayShort(d)}</span>
                <span className="tt-day-num">{d.getDate()}</span>
              </button>
            );
          })}
        </div>
        <p className="tt-compact-date">{fmt.dayLong(day)}</p>
        <ul key={iso} className="tt-list" aria-label={caption ? `${caption}, ${fmt.dayLong(day)}` : fmt.dayLong(day)}>
          {slots.map((slot) => (
            <li key={slot} className="tt-list-row">
              <span className="tt-list-time">{formatSlotRange(slot)}</span>
              <Cell cell={renderCell(iso, slot)} day={day} slot={slot} hint={freeHint} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="tt-scroll">
      <table className="tt" ref={tableRef} onKeyDown={handleKeyDown}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            <th scope="col" className="tt-corner">
              <span className="visually-hidden">Time</span>
            </th>
            {days.map((d) => {
              const dIso = toISODate(d);
              return (
                <th key={dIso} scope="col" className={`tt-head${dIso === todayISO ? " is-today" : ""}`}>
                  <span className="tt-head-name">{fmt.dayShort(d)}</span>
                  <span className="tt-head-num">{d.getDate()}</span>
                  {dIso === todayISO && <span className="visually-hidden">(today)</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot, r) => (
            <tr key={slot} className={r === 3 ? "tt-after-break" : undefined}>
              <th scope="row" className="tt-time">
                {formatSlotStart(slot)}
              </th>
              {days.map((d, c) => (
                <td key={toISODate(d)} className={toISODate(d) === todayISO ? "is-today-col" : undefined}>
                  <Cell cell={renderCell(toISODate(d), slot)} day={d} slot={slot} r={r} c={c} hint={freeHint} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** True for a moment after a cell's state changes, so the change can be shown. */
function useFresh(state) {
  const previous = useRef(state);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (previous.current === state) return undefined;
    previous.current = state;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 700);
    return () => clearTimeout(t);
  }, [state]);
  return fresh;
}

function Cell({ cell, day, slot, r, c, hint }) {
  const { state = "free", title, detail, selected, onSelect, describe, marker } = cell || {};
  const fresh = useFresh(state);
  const when = `${fmt.dayMedium(day)}, ${formatSlotRange(slot)}`;
  const label = `${when}: ${describe || title || state}`;
  const className = `tt-cell tt-${state}${selected ? " is-selected" : ""}${fresh ? " is-fresh" : ""}`;
  const body = (
    <>
      <span className="tt-cell-title">{title}</span>
      {detail && <span className="tt-cell-detail">{detail}</span>}
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        className={className}
        onClick={onSelect}
        aria-pressed={selected ? true : undefined}
        aria-label={label}
        data-r={r}
        data-c={c}
        data-hint={hint}
        data-marker={marker}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={className} data-marker={marker}>
      <span className="visually-hidden">{label}</span>
      <span className="tt-cell-inner" aria-hidden="true">
        {body}
      </span>
    </div>
  );
}
