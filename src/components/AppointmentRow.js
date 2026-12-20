import { useEffect, useState } from "react";
import { fmt, formatSlotRange, parseISODate, statusOf } from "../lib/schedule";
import StatusChip from "./StatusChip";

// Last status shown for each appointment, so a row that re-renders (or moves
// to another list) after approve/decline can show what changed.
const lastSeenStatus = new Map();

function useStatusChange(id, status) {
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    const previous = lastSeenStatus.get(id);
    lastSeenStatus.set(id, status);
    if (!previous || previous === status) return undefined;
    setChanged(true);
    const t = setTimeout(() => setChanged(false), 1400);
    return () => clearTimeout(t);
  }, [id, status]);
  return changed;
}

/** Date block + who/what + status, used in every appointment list. */
export default function AppointmentRow({ appt, perspective = "student", actions, muted = false, highlight = false }) {
  const day = parseISODate(appt.date);
  const status = statusOf(appt);
  const changed = useStatusChange(appt.id, status);
  const counterpart =
    perspective === "student"
      ? appt.teacherName || "Teacher not recorded"
      : appt.studentName || appt.createdBy || "Student not recorded";

  const className = [
    "appt-row",
    `is-${status.toLowerCase()}`,
    muted && "is-muted",
    highlight && "is-new",
    changed && "is-changed",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li className={className}>
      <div className="appt-date" aria-hidden="true">
        {day ? (
          <>
            <span className="appt-date-day">{fmt.dayShort(day)}</span>
            <span className="appt-date-num">{day.getDate()}</span>
            <span className="appt-date-month">{fmt.monthShort(day)}</span>
          </>
        ) : (
          <span className="appt-date-day">No date</span>
        )}
      </div>
      <div className="appt-main">
        <p className="appt-when">
          <span className="visually-hidden">{day ? fmt.dayLong(day) : "No date"}, </span>
          {formatSlotRange(appt.time)}
        </p>
        <h3 className="appt-who">{counterpart}</h3>
        <p className="appt-what">
          {[appt.subject, appt.department].filter(Boolean).join(", ")}
          {perspective !== "student" && appt.studentEmail && (
            <>
              {" "}
              <a className="appt-email" href={`mailto:${appt.studentEmail}`}>
                {appt.studentEmail}
              </a>
            </>
          )}
        </p>
        {appt.reason && <p className="appt-note">{appt.reason}</p>}
      </div>
      <div className="appt-side">
        <StatusChip status={appt.status} />
        {actions && <div className="appt-actions">{actions}</div>}
      </div>
    </li>
  );
}
