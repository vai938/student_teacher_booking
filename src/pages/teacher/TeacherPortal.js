import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import AppointmentLog from "../../components/AppointmentLog";
import PortalLayout from "../../components/PortalLayout";
import { sessionName, useSession } from "../../context/SessionContext";
import { useLive } from "../../data/DataContext";
import { STATUS, addDays, isOfficeHours, splitByTime, statusOf, toISODate } from "../../lib/schedule";
import RequestQueue from "./RequestQueue";
import TeacherTimetable from "./TeacherTimetable";
import { useTeacherActions } from "./useTeacherActions";

export default function TeacherPortal() {
  const session = useSession();
  const [params] = useSearchParams();
  const directoryId = session.teacherAccount?.directoryId;
  const schedule = useLive((a, ok, err) => a.watchTeacherSchedule(directoryId, ok, err), directoryId);
  const faculty = useLive((a, ok, err) => a.watchFaculty(ok, err), "faculty");
  const actions = useTeacherActions();

  const entry = faculty.data.find((f) => f.id === directoryId);
  const view = ["requests", "timetable", "history"].includes(params.get("view")) ? params.get("view") : "requests";

  const { bookings, officeHours } = useMemo(() => {
    const b = [];
    const o = [];
    schedule.data.forEach((a) => (isOfficeHours(a) ? o : b).push(a));
    return { bookings: b, officeHours: o };
  }, [schedule.data]);

  const { upcoming } = useMemo(() => splitByTime(bookings), [bookings]);
  const waiting = upcoming.filter((a) => statusOf(a) === STATUS.PENDING);
  const horizon = toISODate(addDays(new Date(), 7));
  const nextSevenDays = upcoming.filter((a) => statusOf(a) === STATUS.APPROVED && a.date <= horizon).length;
  const openHours = splitByTime(officeHours).upcoming.length;

  const facts = schedule.loading
    ? []
    : [
        { label: "Waiting for you", value: waiting.length, tone: waiting.length ? "pending" : undefined },
        { label: "Confirmed, next 7 days", value: nextSevenDays },
        { label: "Office hours ahead", value: openHours },
      ];

  return (
    <PortalLayout
      title={sessionName(session) || "Teacher portal"}
      subtitle={entry ? `${entry.department}. ${entry.subject}` : "Your requests, timetable and history."}
      facts={facts}
      activeView={view}
      views={[
        { key: "requests", label: "Requests", count: waiting.length || undefined },
        { key: "timetable", label: "Timetable" },
        { key: "history", label: "All appointments" },
      ]}
    >
      {view === "requests" && <RequestQueue schedule={schedule} bookings={bookings} actions={actions} />}
      {view === "timetable" && (
        <TeacherTimetable schedule={schedule} entry={entry} actions={actions} />
      )}
      {view === "history" && (
        <AppointmentLog
          items={bookings}
          loading={schedule.loading}
          error={schedule.error}
          onRetry={schedule.retry}
          perspective="teacher"
          searchable
          renderActions={(a) => actions.renderActions(a)}
          emptyTitle="No appointments yet"
          emptyText="Requests students send you, and what happened to them, are kept here."
        />
      )}
      {actions.dialog}
    </PortalLayout>
  );
}
