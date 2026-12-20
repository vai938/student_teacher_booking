import { useId, useMemo, useState } from "react";
import { STATUS, splitByTime, statusLabel, statusOf } from "../lib/schedule";
import AppointmentRow from "./AppointmentRow";
import { EmptyState, ErrorState, ListSkeleton } from "./States";

const FILTERS = ["all", STATUS.PENDING, STATUS.APPROVED, STATUS.COMPLETED, STATUS.DECLINED, STATUS.CANCELLED];

/**
 * Upcoming / past appointment list with status filter and optional search.
 * Used by the student's "My appointments", the teacher's history and the
 * admin's read-only overview.
 */
export default function AppointmentLog({
  items,
  loading,
  error,
  onRetry,
  perspective,
  renderActions,
  searchable = false,
  emptyTitle,
  emptyText,
  emptyAction,
}) {
  const [filter, setFilter] = useState("all");
  const [term, setTerm] = useState("");
  const searchId = useId();

  const counts = useMemo(() => {
    const c = { all: items.length };
    items.forEach((a) => {
      const s = statusOf(a);
      c[s] = (c[s] || 0) + 1;
    });
    return c;
  }, [items]);

  const { upcoming, past } = useMemo(() => {
    const t = term.trim().toLowerCase();
    const visible = items.filter((a) => {
      if (filter !== "all" && statusOf(a) !== filter) return false;
      if (!t) return true;
      return [a.studentName, a.studentEmail, a.teacherName, a.subject, a.department, a.reason]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(t));
    });
    return splitByTime(visible);
  }, [items, filter, term]);

  if (loading) return <ListSkeleton rows={4} label="Loading appointments" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!items.length) {
    return (
      <EmptyState title={emptyTitle} action={emptyAction}>
        {emptyText}
      </EmptyState>
    );
  }

  const nothingMatches = !upcoming.length && !past.length;

  return (
    <div className="log">
      <div className="log-toolbar">
        <div className="segmented" role="group" aria-label="Filter by status">
          {FILTERS.filter((f) => f === "all" || counts[f]).map((f) => (
            <button
              key={f}
              type="button"
              className={`segmented-item${filter === f ? " is-active" : ""}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "All" : statusLabel(f)}
              <span className="segmented-count">{counts[f] || 0}</span>
            </button>
          ))}
        </div>
        {searchable && (
          <div className="search-field">
            <label htmlFor={searchId} className="visually-hidden">
              Search appointments
            </label>
            <input
              id={searchId}
              type="search"
              className="input"
              placeholder="Search by name, subject or note"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
        )}
      </div>

      {nothingMatches ? (
        <EmptyState
          title="Nothing matches"
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setFilter("all");
                setTerm("");
              }}
            >
              Clear filters
            </button>
          }
        >
          No appointments match the current filter{term ? " and search" : ""}.
        </EmptyState>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="log-section" aria-labelledby={`${searchId}-up`}>
              <h2 id={`${searchId}-up`} className="log-heading">
                Upcoming <span className="log-heading-count">{upcoming.length}</span>
              </h2>
              <ul className="appt-list">
                {upcoming.map((a) => (
                  <AppointmentRow key={a.id} appt={a} perspective={perspective} actions={renderActions?.(a, "upcoming")} />
                ))}
              </ul>
            </section>
          )}
          {past.length > 0 && (
            <section className="log-section" aria-labelledby={`${searchId}-past`}>
              <h2 id={`${searchId}-past`} className="log-heading">
                Past and closed <span className="log-heading-count">{past.length}</span>
              </h2>
              <ul className="appt-list">
                {past.map((a) => (
                  <AppointmentRow key={a.id} appt={a} perspective={perspective} muted actions={renderActions?.(a, "past")} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
