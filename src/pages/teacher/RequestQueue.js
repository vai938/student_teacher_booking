import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import AppointmentRow from "../../components/AppointmentRow";
import { EmptyState, ErrorState, ListSkeleton } from "../../components/States";
import { STATUS, splitByTime, statusOf } from "../../lib/schedule";

export default function RequestQueue({ schedule, bookings, actions }) {
  const location = useLocation();
  const { upcoming, past } = useMemo(() => splitByTime(bookings), [bookings]);
  const waiting = upcoming.filter((a) => statusOf(a) === STATUS.PENDING);
  const confirmed = upcoming.filter((a) => statusOf(a) === STATUS.APPROVED).slice(0, 6);
  const toClose = past.filter((a) => {
    const s = statusOf(a);
    return s === STATUS.APPROVED || s === STATUS.PENDING;
  });

  if (schedule.loading) return <ListSkeleton rows={3} label="Loading requests" />;
  if (schedule.error) return <ErrorState title="Your requests didn't load" error={schedule.error} onRetry={schedule.retry} />;

  return (
    <div className="queue">
      <section className="queue-section" aria-labelledby="q-waiting">
        <div className="section-head">
          <h2 id="q-waiting" className="section-title">
            Waiting for a reply
          </h2>
          <p className="section-sub">Soonest first. Approving confirms the slot; declining frees it.</p>
        </div>
        {waiting.length ? (
          <ul className="appt-list">
            {waiting.map((a) => (
              <AppointmentRow key={a.id} appt={a} perspective="teacher" actions={actions.renderActions(a)} />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="You're all caught up"
            action={
              <Link className="btn btn-secondary btn-sm" to={`${location.pathname}?view=timetable`}>
                Publish office hours
              </Link>
            }
          >
            New requests appear here the moment a student sends them.
          </EmptyState>
        )}
      </section>

      {toClose.length > 0 && (
        <section className="queue-section" aria-labelledby="q-close">
          <div className="section-head">
            <h2 id="q-close" className="section-title">
              Needs closing
            </h2>
            <p className="section-sub">These times have passed. Mark what happened so the record is accurate.</p>
          </div>
          <ul className="appt-list">
            {toClose.map((a) => (
              <AppointmentRow key={a.id} appt={a} perspective="teacher" actions={actions.renderActions(a)} />
            ))}
          </ul>
        </section>
      )}

      {confirmed.length > 0 && (
        <section className="queue-section" aria-labelledby="q-next">
          <div className="section-head">
            <h2 id="q-next" className="section-title">
              Coming up
            </h2>
          </div>
          <ul className="appt-list">
            {confirmed.map((a) => (
              <AppointmentRow key={a.id} appt={a} perspective="teacher" actions={actions.renderActions(a)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
