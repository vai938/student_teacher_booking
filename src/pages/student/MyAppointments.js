import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AppointmentLog from "../../components/AppointmentLog";
import { ConfirmDialog } from "../../components/Dialog";
import { useData } from "../../data/DataContext";
import { useAction } from "../../hooks/useAction";
import { STATUS, fmt, formatSlotRange, parseISODate, statusOf } from "../../lib/schedule";

export default function MyAppointments({ bookings }) {
  const adapter = useData();
  const location = useLocation();
  const { run, busy, error, clearError } = useAction();
  const [pending, setPending] = useState(null); // { appt, kind: "withdraw" | "cancel" }

  const close = () => {
    setPending(null);
    clearError();
  };

  const confirm = async () => {
    const { appt, kind } = pending;
    const ok =
      kind === "withdraw"
        ? await run("confirm", () => adapter.withdrawBooking(appt), { success: "Request withdrawn" })
        : await run("confirm", () => adapter.setBookingStatus(appt, STATUS.CANCELLED, "student"), {
            success: "Appointment cancelled",
          });
    if (ok) setPending(null);
  };

  const renderActions = (appt, when) => {
    if (when !== "upcoming") return null;
    const s = statusOf(appt);
    if (s === STATUS.PENDING) {
      return (
        <button type="button" className="btn btn-danger-quiet btn-sm" onClick={() => setPending({ appt, kind: "withdraw" })}>
          Withdraw request
        </button>
      );
    }
    if (s === STATUS.APPROVED) {
      return (
        <button type="button" className="btn btn-danger-quiet btn-sm" onClick={() => setPending({ appt, kind: "cancel" })}>
          Cancel appointment
        </button>
      );
    }
    return null;
  };

  const day = pending && parseISODate(pending.appt.date);
  const when = pending ? `${day ? fmt.dayLong(day) : pending.appt.date}, ${formatSlotRange(pending.appt.time)}` : "";

  return (
    <>
      <AppointmentLog
        items={bookings.data}
        loading={bookings.loading}
        error={bookings.error}
        onRetry={bookings.retry}
        perspective="student"
        renderActions={renderActions}
        emptyTitle="No appointments yet"
        emptyText="Requests you send appear here with their status, so you know when a teacher has replied."
        emptyAction={
          <Link className="btn btn-primary btn-sm" to={`${location.pathname}?view=find`}>
            Find a teacher
          </Link>
        }
      />
      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.kind === "withdraw" ? "Withdraw this request?" : "Cancel this appointment?"}
        description={
          pending &&
          `${pending.appt.teacherName || "The teacher"}, ${when}. ${
            pending.kind === "withdraw"
              ? "The request is removed and the slot opens up for other students."
              : "The teacher will see it as cancelled and the slot opens up again."
          }`
        }
        confirmLabel={pending?.kind === "withdraw" ? "Withdraw request" : "Cancel appointment"}
        busy={busy === "confirm"}
        error={error}
        onConfirm={confirm}
        onCancel={close}
      />
    </>
  );
}
