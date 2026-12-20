import { useState } from "react";
import { ConfirmDialog } from "../../components/Dialog";
import { useData } from "../../data/DataContext";
import { useAction } from "../../hooks/useAction";
import { STATUS, appointmentStart, fmt, formatSlotRange, isOfficeHours, parseISODate, statusOf } from "../../lib/schedule";

const CONFIRMS = {
  decline: {
    title: "Decline this request?",
    body: "The student sees it as declined and the slot opens up again.",
    label: "Decline request",
    success: "Request declined",
  },
  cancel: {
    title: "Cancel this appointment?",
    body: "The student sees it as cancelled and the slot opens up again.",
    label: "Cancel appointment",
    success: "Appointment cancelled",
  },
  delete: {
    title: "Delete this record?",
    body: "It's removed from your history and from the student's list. This can't be undone.",
    label: "Delete record",
    success: "Record deleted",
  },
  removeHours: {
    title: "Remove these office hours?",
    body: "Students will no longer see this block on your timetable.",
    label: "Remove office hours",
    success: "Office hours removed",
  },
};

/** Approve / decline / complete / cancel / delete, with confirmation for anything destructive. */
export function useTeacherActions() {
  const adapter = useData();
  const { run, busy, error, clearError } = useAction();
  const [pending, setPending] = useState(null); // { appt, kind }

  const approve = (appt) =>
    run(`approve-${appt.id}`, () => adapter.setBookingStatus(appt, STATUS.APPROVED, "teacher"), {
      success: `Approved ${appt.studentName || "request"}`,
    });

  const complete = (appt) =>
    run(`complete-${appt.id}`, () => adapter.setBookingStatus(appt, STATUS.COMPLETED, "teacher"), {
      success: "Marked as completed",
    });

  const ask = (appt, kind) => {
    clearError();
    setPending({ appt, kind });
  };

  const confirm = async () => {
    const { appt, kind } = pending;
    const action = {
      decline: () => adapter.setBookingStatus(appt, STATUS.DECLINED, "teacher"),
      cancel: () => adapter.setBookingStatus(appt, STATUS.CANCELLED, "teacher"),
      delete: () => adapter.deleteRecord(appt),
      removeHours: () => adapter.deleteRecord(appt),
    }[kind];
    if (await run("confirm", action, { success: CONFIRMS[kind].success })) setPending(null);
  };

  /** Buttons for one appointment. `size` lets the timetable panel use larger buttons. */
  const renderActions = (appt, { size = "sm" } = {}) => {
    const cls = size === "sm" ? " btn-sm" : "";
    if (isOfficeHours(appt)) {
      return (
        <button type="button" className={`btn btn-danger-quiet${cls}`} onClick={() => ask(appt, "removeHours")}>
          Remove
        </button>
      );
    }
    const s = statusOf(appt);
    const started = (appointmentStart(appt)?.getTime() || 0) <= Date.now();
    if (s === STATUS.PENDING) {
      return (
        <>
          {!started && (
            <button
              type="button"
              className={`btn btn-primary${cls}`}
              onClick={() => approve(appt)}
              disabled={busy === `approve-${appt.id}`}
            >
              {busy === `approve-${appt.id}` ? "Approving" : "Approve"}
            </button>
          )}
          <button type="button" className={`btn btn-secondary${cls}`} onClick={() => ask(appt, "decline")}>
            Decline
          </button>
        </>
      );
    }
    if (s === STATUS.APPROVED) {
      return started ? (
        <button
          type="button"
          className={`btn btn-secondary${cls}`}
          onClick={() => complete(appt)}
          disabled={busy === `complete-${appt.id}`}
        >
          Mark completed
        </button>
      ) : (
        <button type="button" className={`btn btn-danger-quiet${cls}`} onClick={() => ask(appt, "cancel")}>
          Cancel
        </button>
      );
    }
    return (
      <button type="button" className={`btn btn-ghost${cls}`} onClick={() => ask(appt, "delete")}>
        Delete record
      </button>
    );
  };

  const appt = pending?.appt;
  const day = appt && parseISODate(appt.date);
  const who = appt && (isOfficeHours(appt) ? "Office hours" : appt.studentName || "Student");
  const dialog = (
    <ConfirmDialog
      open={Boolean(pending)}
      title={pending ? CONFIRMS[pending.kind].title : ""}
      description={
        appt
          ? `${who}, ${day ? fmt.dayLong(day) : appt.date}, ${formatSlotRange(appt.time)}. ${CONFIRMS[pending.kind].body}`
          : ""
      }
      confirmLabel={pending ? CONFIRMS[pending.kind].label : ""}
      busy={busy === "confirm"}
      error={error}
      onConfirm={confirm}
      onCancel={() => setPending(null)}
    />
  );

  return { renderActions, dialog };
}
