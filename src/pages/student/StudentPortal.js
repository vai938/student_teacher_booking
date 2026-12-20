import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import PortalLayout from "../../components/PortalLayout";
import { sessionName, useSession } from "../../context/SessionContext";
import { useLive } from "../../data/DataContext";
import { STATUS, fmt, formatSlotStart, parseISODate, splitByTime, statusOf } from "../../lib/schedule";
import BookSlot from "./BookSlot";
import FacultyDirectory from "./FacultyDirectory";
import MyAppointments from "./MyAppointments";

export default function StudentPortal() {
  const session = useSession();
  const [params] = useSearchParams();
  const uid = session.user.uid;

  const faculty = useLive((a, ok, err) => a.watchFaculty(ok, err), "faculty");
  const bookings = useLive((a, ok, err) => a.watchStudentBookings(uid, ok, err), uid);

  const view = ["find", "book", "appointments"].includes(params.get("view")) ? params.get("view") : "find";
  const teacherId = params.get("teacher");

  const { upcoming } = useMemo(() => splitByTime(bookings.data), [bookings.data]);
  const awaiting = upcoming.filter((a) => statusOf(a) === STATUS.PENDING).length;
  const next = upcoming.find((a) => statusOf(a) === STATUS.APPROVED);
  const nextDay = next && parseISODate(next.date);

  const facts = bookings.loading
    ? []
    : [
        { label: "Upcoming", value: upcoming.length },
        { label: "Waiting for a reply", value: awaiting, tone: awaiting ? "pending" : undefined },
        {
          label: "Next confirmed",
          value: nextDay ? `${fmt.dayMedium(nextDay)}, ${formatSlotStart(next.time)}` : "None yet",
        },
      ];

  return (
    <PortalLayout
      title={`Hello, ${sessionName(session).split(" ")[0] || "there"}`}
      subtitle="Find a teacher, pick a slot on their timetable, and follow your requests here."
      facts={facts}
      activeView={view}
      views={[
        { key: "find", label: "Find a teacher" },
        { key: "book", label: "Book a slot" },
        { key: "appointments", label: "My appointments", count: upcoming.length || undefined },
      ]}
    >
      {view === "find" && <FacultyDirectory faculty={faculty} />}
      {view === "book" && <BookSlot faculty={faculty} teacherId={teacherId} bookings={bookings.data} />}
      {view === "appointments" && <MyAppointments bookings={bookings} />}
    </PortalLayout>
  );
}
