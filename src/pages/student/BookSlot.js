import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Timetable from "../../components/Timetable";
import { EmptyState, ErrorState, Skeleton } from "../../components/States";
import { sessionName, useSession } from "../../context/SessionContext";
import { useData, useLive } from "../../data/DataContext";
import { describeError } from "../../lib/auth";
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

export default function BookSlot({ faculty, teacherId, bookings }) {
  const location = useLocation();
  const navigate = useNavigate();
  const teacher = faculty.data.find((t) => t.id === teacherId);

  if (!teacherId) {
    return <ChooseTeacher faculty={faculty} onChoose={(id) => navigate(`${location.pathname}?view=book&teacher=${encodeURIComponent(id)}`)} />;
  }
  if (faculty.loading) return <TimetableSkeleton />;
  if (faculty.error) return <ErrorState error={faculty.error} onRetry={faculty.retry} />;
  if (!teacher) {
    return (
      <EmptyState
        title="This teacher isn't in the directory any more"
        action={
          <Link className="btn btn-secondary btn-sm" to={`${location.pathname}?view=find`}>
            Back to the directory
          </Link>
        }
      >
        They may have been removed by the faculty admin. Pick someone else from the directory.
      </EmptyState>
    );
  }
  return <TeacherWeek key={teacher.id} teacher={teacher} bookings={bookings} />;
}

function ChooseTeacher({ faculty, onChoose }) {
  const id = useId();
  const location = useLocation();
  if (faculty.loading) return <TimetableSkeleton />;
  if (faculty.error) return <ErrorState error={faculty.error} onRetry={faculty.retry} />;
  if (!faculty.data.length) {
    return <EmptyState title="No teachers to book yet">The faculty admin hasn't added anyone to the directory.</EmptyState>;
  }
  return (
    <div className="choose-teacher">
      <h2 className="section-title">Whose timetable do you want to see?</h2>
      <div className="field choose-teacher-field">
        <label htmlFor={id}>Teacher</label>
        <select id={id} className="select" defaultValue="" onChange={(e) => e.target.value && onChoose(e.target.value)}>
          <option value="" disabled>
            Choose a teacher
          </option>
          {[...faculty.data]
            .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.department})
              </option>
            ))}
        </select>
      </div>
      <p className="muted">
        Not sure who to ask? <Link to={`${location.pathname}?view=find`}>Search the directory</Link> by subject.
      </p>
    </div>
  );
}

function TimetableSkeleton() {
  return (
    <div className="book-layout" role="status" aria-live="polite">
      <span className="visually-hidden">Loading the timetable</span>
      <div className="book-grid-col">
        <Skeleton height="2.5rem" width="60%" />
        <Skeleton height="22rem" radius="var(--r-panel)" className="skeleton-block" />
      </div>
      <div className="book-panel-col">
        <Skeleton height="14rem" radius="var(--r-panel)" />
      </div>
    </div>
  );
}

function TeacherWeek({ teacher, bookings }) {
  const session = useSession();
  const adapter = useData();
  const navigate = useNavigate();
  const location = useLocation();
  const compact = useMediaQuery("(max-width: 760px)");
  const availability = useLive(
    (a, ok, err) => a.watchAvailability(teacher.id, ok, err),
    teacher.id,
    { officeHours: [], locks: [] }
  );

  const baseMonday = useMemo(() => firstBookableMonday(), []);
  const [week, setWeek] = useState(0);
  const monday = addDays(baseMonday, week * 7);
  const days = weekdays(monday);
  const [activeDay, setActiveDay] = useState(() => {
    const firstOpen = days.find((d) => SLOTS.some((s) => !isPastSlot(toISODate(d), s)));
    return toISODate(firstOpen || days[0]);
  });
  const [selected, setSelected] = useState(null); // { date, time }
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Keep the compact day strip inside the visible week.
    if (!days.some((d) => toISODate(d) === activeDay)) {
      const firstOpen = days.find((d) => SLOTS.some((s) => !isPastSlot(toISODate(d), s)));
      setActiveDay(toISODate(firstOpen || days[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const maps = useMemo(() => {
    const mine = new Map();
    bookings
      .filter((b) => b.teacherId === teacher.id && holdsSlot(b))
      .forEach((b) => mine.set(slotKey(b.date, b.time), b));
    const taken = new Set(availability.data.locks.map((l) => slotKey(l.date, l.time)));
    const office = new Map(availability.data.officeHours.map((o) => [slotKey(o.date, o.time), o]));
    return { mine, taken, office };
  }, [bookings, availability.data, teacher.id]);

  // If the slot we picked gets taken by someone else while we're filling in the form.
  useEffect(() => {
    if (selected && !confirmed && maps.taken.has(slotKey(selected.date, selected.time)) && !maps.mine.has(slotKey(selected.date, selected.time))) {
      setSelected(null);
      setError(describeError({ code: "slot-taken" }));
    }
  }, [maps, selected, confirmed]);

  const renderCell = (date, time) => {
    const key = slotKey(date, time);
    const own = maps.mine.get(key);
    if (own) {
      const status = statusOf(own);
      const label = statusLabel(status);
      const confirmed = status === STATUS.APPROVED;
      return {
        state: confirmed ? "approved" : "pending",
        title: confirmed ? "Confirmed" : "Your request",
        detail: confirmed ? "Your appointment" : label,
        describe: `your request, ${label.toLowerCase()}`,
      };
    }
    if (isPastSlot(date, time)) return { state: "past", title: "", describe: "past" };
    if (maps.taken.has(key)) return { state: "booked", title: "Booked", describe: "already booked" };
    const isSelected = selected?.date === date && selected?.time === time;
    const choose = () => {
      setError("");
      setConfirmed(null);
      setSelected(isSelected ? null : { date, time });
    };
    if (maps.office.has(key)) {
      return {
        state: "office",
        title: isSelected ? "Selected" : "Office hours",
        selected: isSelected,
        onSelect: choose,
        describe: isSelected ? "office hours, selected" : "office hours, available to request",
      };
    }
    return {
      state: "free",
      title: isSelected ? "Selected" : "",
      selected: isSelected,
      onSelect: choose,
      describe: isSelected ? "selected" : "free, available to request",
    };
  };

  const goTo = (view) => navigate(`${location.pathname}?view=${view}`);

  return (
    <div className="book">
      <div className="book-head">
        <div>
          <Link to={`${location.pathname}?view=find`} className="back-link">
            All teachers
          </Link>
          <h2 className="book-teacher display">{teacher.name}</h2>
          <p className="book-teacher-meta">
            {teacher.department}
            {teacher.subject ? <span className="book-teacher-subjects">{teacher.subject}</span> : null}
          </p>
        </div>
        <div className="week-nav" role="group" aria-label="Change week">
          <button
            type="button"
            className="btn btn-secondary btn-sm week-nav-btn"
            onClick={() => setWeek((w) => w - 1)}
            disabled={week === 0}
            aria-label="Previous week"
          >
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
          {availability.error ? (
            <ErrorState title="Availability didn't load" error={availability.error} onRetry={availability.retry} />
          ) : availability.loading ? (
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
                caption={`${teacher.name}'s timetable, ${fmt.weekRange(monday)}`}
              />
              <Legend />
            </>
          )}
        </div>

        <aside className="book-panel-col" aria-label="Booking details">
          {confirmed ? (
            <Confirmation
              booking={confirmed}
              teacher={teacher}
              onViewAll={() => goTo("appointments")}
              onAnother={() => setConfirmed(null)}
            />
          ) : selected ? (
            <RequestForm
              key={slotKey(selected.date, selected.time)}
              slot={selected}
              teacher={teacher}
              officeHours={maps.office.get(slotKey(selected.date, selected.time))}
              defaultName={sessionName(session)}
              onCancel={() => setSelected(null)}
              onSubmit={async (values) => {
                setError("");
                try {
                  await adapter.requestBooking({ session, teacher, ...selected, ...values });
                  setConfirmed({ ...selected, subject: values.subject });
                  setSelected(null);
                } catch (err) {
                  if (err.code === "slot-taken") setSelected(null);
                  setError(describeError(err, "The request wasn't sent. Try again."));
                }
              }}
              error={error}
            />
          ) : (
            <div className="panel book-hint">
              {error && (
                <div className="alert alert-error" role="alert">
                  {error}
                </div>
              )}
              <h3 className="panel-title">Pick a 30-minute slot</h3>
              <p className="muted">
                Office hours are times {teacher.name} has set aside for students. You can also request any other free
                slot, and they'll approve or decline it.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <span className="legend-swatch tt-office" aria-hidden="true" /> Office hours
      </li>
      <li>
        <span className="legend-swatch tt-free" aria-hidden="true" /> Free to request
      </li>
      <li>
        <span className="legend-swatch tt-booked" aria-hidden="true" /> Booked
      </li>
      <li>
        <span className="legend-swatch tt-pending" aria-hidden="true" /> Your request, pending
      </li>
      <li>
        <span className="legend-swatch tt-approved" aria-hidden="true" /> Confirmed
      </li>
    </ul>
  );
}

function RequestForm({ slot, teacher, officeHours, defaultName, onCancel, onSubmit, error }) {
  const firstSubject = (teacher.subject || "").split(",")[0].trim();
  const [values, setValues] = useState({ studentName: defaultName, subject: firstSubject, message: "" });
  const [submitting, setSubmitting] = useState(false);
  const headingRef = useRef(null);
  const day = parseISODate(slot.date);

  useFocusOnMount(headingRef);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit(values);
    setSubmitting(false);
  };

  return (
    <form className="panel request-form" onSubmit={submit} noValidate>
      <h3 className="panel-title" tabIndex={-1} ref={headingRef}>
        {fmt.dayLong(day)}
        <span className="request-time">{formatSlotRange(slot.time)}</span>
      </h3>
      {officeHours && <p className="request-oh">Office hours: {officeHours.reason}</p>}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor="req-name">Your name</label>
        <input id="req-name" className="input" value={values.studentName} onChange={set("studentName")} maxLength={120} autoComplete="name" />
      </div>
      <div className="field">
        <label htmlFor="req-subject">Course or subject</label>
        <input id="req-subject" className="input" value={values.subject} onChange={set("subject")} maxLength={120} />
      </div>
      <div className="field">
        <label htmlFor="req-message">
          What would you like to discuss? <span className="optional">Optional</span>
        </label>
        <textarea
          id="req-message"
          className="textarea"
          rows={4}
          maxLength={1000}
          value={values.message}
          onChange={set("message")}
          aria-describedby="req-message-hint"
        />
        <p id="req-message-hint" className="field-hint">
          A line or two helps {teacher.name} prepare.
        </p>
      </div>
      <div className="request-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          {submitting ? "Sending request" : "Send request"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Choose another slot
        </button>
      </div>
    </form>
  );
}

function Confirmation({ booking, teacher, onViewAll, onAnother }) {
  const ref = useRef(null);
  useFocusOnMount(ref);
  const day = parseISODate(booking.date);
  return (
    <div className="panel confirmation" role="status">
      <svg className="confirmation-mark" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
        <circle className="confirmation-ring" cx="22" cy="22" r="20" fill="none" strokeWidth="2" />
        <path className="confirmation-tick" d="M13.5 22.5l5.5 5.5 11.5-12" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h3 className="panel-title" tabIndex={-1} ref={ref}>
        Request sent
      </h3>
      <dl className="confirmation-list">
        <div>
          <dt>Teacher</dt>
          <dd>{teacher.name}</dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>
            {fmt.dayLong(day)}, {formatSlotRange(booking.time)}
          </dd>
        </div>
        <div>
          <dt>Subject</dt>
          <dd>{booking.subject}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>Pending until {teacher.name} replies</dd>
        </div>
      </dl>
      <p className="muted">The slot is held for you while the request is pending. You'll see the reply under My appointments.</p>
      <div className="request-actions">
        <button type="button" className="btn btn-primary" onClick={onViewAll}>
          View my appointments
        </button>
        <button type="button" className="btn btn-ghost" onClick={onAnother}>
          Book another slot
        </button>
      </div>
    </div>
  );
}
