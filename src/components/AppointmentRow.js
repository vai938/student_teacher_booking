import { fmt, formatSlotRange, parseISODate } from "../lib/schedule";
import StatusChip from "./StatusChip";

/** Date block + who/what + status, used in every appointment list. */
export default function AppointmentRow({ appt, perspective = "student", actions, muted = false }) {
  const day = parseISODate(appt.date);
  const counterpart =
    perspective === "student"
      ? appt.teacherName || "Teacher not recorded"
      : appt.studentName || appt.createdBy || "Student not recorded";

  return (
    <li className={`appt-row${muted ? " is-muted" : ""}`}>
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
