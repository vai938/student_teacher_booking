import { useEffect, useMemo, useRef, useState } from "react";
import StatusChip from "../../components/StatusChip";
import Timetable from "../../components/Timetable";
import { ErrorState, Skeleton } from "../../components/States";
import { useSession } from "../../context/SessionContext";
import { useData } from "../../data/DataContext";
import { useAction } from "../../hooks/useAction";
import { useFocusOnMount } from "../../hooks/useFocusOnMount";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import {
  BOOKING_HORIZON_WEEKS,
  SLOTS,
  STATUS,
  addDays,
  fmt,
  formatSlotRange,
  holdsSlot,
  isOfficeHours,
  isPastSlot,
  parseISODate,
  firstBookableMonday,
  slotKey,
  statusLabel,
  statusOf,
  toISODate,
  weekLabel,
  weekdays,
} from "../../lib/schedule";

/** Teachers can look back this many weeks to close out past sessions. */
const PAST_WEEKS = 2;

const STATE_FOR = {
  [STATUS.PENDING]: "pending",
  [STATUS.APPROVED]: "approved",
  [STATUS.COMPLETED]: "completed",
};

export default function TeacherTimetable({ schedule, entry, actions }) {
  const compact = useMediaQuery("(max-width: 760px)");
  const baseMonday = useMemo(() => firstBookableMonday(), []);
  const [week, setWeek] = useState(0);
  const monday = addDays(baseMonday, week * 7);
  const days = weekdays(monday);
  const [activeDay, setActiveDay] = useState(() => {
    const today = new Date().getDay();
    return toISODate(today >= 1 && today <= 5 ? new Date() : days[0]);
  });
  const [selected, setSelected] = useState(null); // { date, time }

  useEffect(() => {
    if (!days.some((d) => toISODate(d) === activeDay)) setActiveDay(toISODate(days[0]));
    setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const bySlot = useMemo(() => {
    const map = new Map();
    schedule.data.forEach((a) => {
      const key = slotKey(a.date, a.time);
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    });
    return map;
  }, [schedule.data]);

  /** What occupies a slot: a live booking first, then office hours, then a finished booking. */
  const occupant = (date, time) => {
    const list = bySlot.get(slotKey(date, time)) || [];
    return (
      list.find((a) => !isOfficeHours(a) && holdsSlot(a)) ||
      list.find(isOfficeHours) ||
      list.find((a) => !isOfficeHours(a) && statusOf(a) === STATUS.COMPLETED) ||
      null
    );
  };

  const renderCell = (date, time) => {
    const appt = occupant(date, time);
    const isSelected = selected?.date === date && selected?.time === time;
    const choose = () => setSelected(isSelected ? null : { date, time });
    if (appt && isOfficeHours(appt)) {
      return { state: "office", title: "Office hours", selected: isSelected, onSelect: choose, describe: "your office hours" };
    }
    if (appt) {
      const s = statusOf(appt);
      return {
        state: STATE_FOR[s] || "booked",
        title: appt.studentName || "Student",
        detail: statusLabel(s),
        selected: isSelected,
        onSelect: choose,
        describe: `${appt.studentName || "student"}, ${statusLabel(s).toLowerCase()}`,
      };
    }
    if (isPastSlot(date, time)) return { state: "past", title: "", describe: "past, nothing booked" };
    return {
      state: "free",
      title: isSelected ? "Selected" : "",
      selected: isSelected,
      onSelect: choose,
      describe: isSelected ? "selected" : "free, publish office hours here",
    };
  };

  const selectedAppt = selected && occupant(selected.date, selected.time);

  return (
    <div className="book">
      <div className="book-head">
        <div>
          <h2 className="section-title">Your week</h2>
          <p className="section-sub">Select an empty slot to publish office hours, or a booking to act on it.</p>
        </div>
        <div className="week-nav" role="group" aria-label="Change week">
          <button type="button" className="btn btn-secondary btn-sm week-nav-btn" onClick={() => setWeek((w) => w - 1)} disabled={week <= -PAST_WEEKS} aria-label="Previous week">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M9 2L4 7l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
          <p className="week-nav-label" aria-live="polite">
            {weekLabel(monday)}
            <span>{fmt.weekRange(monday)}</span>
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm week-nav-btn"
            onClick={() => setWeek((w) => w + 1)}
            disabled={week >= BOOKING_HORIZON_WEEKS - 1}
            aria-label="Next week"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M5 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
        </div>
      </div>

      <div className="book-layout">
        <div className="book-grid-col">
          {schedule.error ? (
            <ErrorState title="Your timetable didn't load" error={schedule.error} onRetry={schedule.retry} />
          ) : schedule.loading ? (
            <Skeleton height="24rem" radius="var(--r-panel)" />
          ) : (
            <>
              <Timetable
                days={days}
                slots={SLOTS}
                renderCell={renderCell}
                compact={compact}
                activeDay={activeDay}
                onActiveDayChange={setActiveDay}
                caption={`Your timetable, ${fmt.weekRange(monday)}`}
                freeHint="Add hours"
              />
              <ul className="legend" aria-label="Key">
                <li><span className="legend-swatch tt-office" aria-hidden="true" /> Office hours</li>
                <li><span className="legend-swatch tt-pending" aria-hidden="true" /> Pending</li>
                <li><span className="legend-swatch tt-approved" aria-hidden="true" /> Confirmed</li>
                <li><span className="legend-swatch tt-completed" aria-hidden="true" /> Completed</li>
              </ul>
            </>
          )}
        </div>

        <aside className="book-panel-col" aria-label="Slot details">
          {!selected ? (
            <div className="panel book-hint">
              <h3 className="panel-title">Nothing selected</h3>
              <p className="muted">
                Office hours you publish show up on your timetable for students, who can then request them.
              </p>
            </div>
          ) : selectedAppt ? (
            <SlotDetails key={selectedAppt.id} appt={selectedAppt} actions={actions} onClose={() => setSelected(null)} />
          ) : (
            <PublishForm
              key={slotKey(selected.date, selected.time)}
              slot={selected}
              entry={entry}
              onDone={() => setSelected(null)}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function SlotDetails({ appt, actions, onClose }) {
  const ref = useRef(null);
  useFocusOnMount(ref);
  const day = parseISODate(appt.date);
  const office = isOfficeHours(appt);
  return (
    <div className="panel">
      <h3 className="panel-title" tabIndex={-1} ref={ref}>
        {office ? "Office hours" : appt.studentName || "Student"}
        <span className="request-time">
          {fmt.dayLong(day)}, {formatSlotRange(appt.time)}
        </span>
      </h3>
      {office ? (
        <p className="request-oh">{appt.reason}</p>
      ) : (
        <dl className="confirmation-list">
          <div>
            <dt>Status</dt>
            <dd>
              <StatusChip status={appt.status} />
            </dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd>{appt.subject || "Not given"}</dd>
          </div>
          {appt.studentEmail && (
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${appt.studentEmail}`}>{appt.studentEmail}</a>
              </dd>
            </div>
          )}
          <div>
            <dt>Note</dt>
            <dd>{appt.reason || "No note"}</dd>
          </div>
        </dl>
      )}
      <div className="request-actions">
        {actions.renderActions(appt, { size: "md" })}
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function PublishForm({ slot, entry, onDone }) {
  const session = useSession();
  const adapter = useData();
  const { run, busy, error } = useAction();
  const [department, setDepartment] = useState(entry?.department || "");
  const [notes, setNotes] = useState("");
  const ref = useRef(null);
  useFocusOnMount(ref);
  const day = parseISODate(slot.date);

  const submit = async (e) => {
    e.preventDefault();
    const ok = await run("publish", () => adapter.publishOfficeHours({ session, ...slot, department, notes }), {
      success: "Office hours published",
    });
    if (ok) onDone();
  };

  return (
    <form className="panel request-form" onSubmit={submit} noValidate>
      <h3 className="panel-title" tabIndex={-1} ref={ref}>
        Publish office hours
        <span className="request-time">
          {fmt.dayLong(day)}, {formatSlotRange(slot.time)}
        </span>
      </h3>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label htmlFor="oh-notes">Where and what</label>
        <textarea
          id="oh-notes"
          className="textarea"
          rows={3}
          maxLength={1000}
          placeholder="Room 214, questions on the current problem set"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="oh-dept">
          Department <span className="optional">Optional</span>
        </label>
        <input id="oh-dept" className="input" maxLength={120} value={department} onChange={(e) => setDepartment(e.target.value)} />
      </div>
      <div className="request-actions">
        <button type="submit" className="btn btn-primary" disabled={busy === "publish"}>
          {busy === "publish" && <span className="spinner" aria-hidden="true" />}
          {busy === "publish" ? "Publishing" : "Publish"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
