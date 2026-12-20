import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import AppointmentLog from "../../components/AppointmentLog";
import PortalLayout from "../../components/PortalLayout";
import { useLive } from "../../data/DataContext";
import { isOfficeHours } from "../../lib/schedule";
import { departmentsOf } from "../student/FacultyDirectory";
import FacultyAdmin from "./FacultyAdmin";
import TeacherAccounts from "./TeacherAccounts";

export default function AdminPortal() {
  const [params] = useSearchParams();
  const faculty = useLive((a, ok, err) => a.watchFaculty(ok, err), "faculty");
  const accounts = useLive((a, ok, err) => a.watchTeacherAccounts(ok, err), "accounts");
  const applicants = useLive((a, ok, err) => a.watchTeacherApplicants(ok, err), "applicants");
  const view = ["directory", "accounts", "appointments"].includes(params.get("view")) ? params.get("view") : "directory";

  const approvedIds = useMemo(() => new Set(accounts.data.map((a) => a.id)), [accounts.data]);
  const waiting = applicants.data.filter((u) => !approvedIds.has(u.uid));

  const facts =
    faculty.loading || accounts.loading
      ? []
      : [
          { label: "Teachers in directory", value: faculty.data.length },
          { label: "Departments", value: departmentsOf(faculty.data).length },
          { label: "Accounts to approve", value: waiting.length, tone: waiting.length ? "pending" : undefined },
        ];

  return (
    <PortalLayout
      title="Faculty admin"
      subtitle="Keep the directory accurate and decide who gets teacher access."
      facts={facts}
      activeView={view}
      views={[
        { key: "directory", label: "Faculty directory" },
        { key: "accounts", label: "Teacher accounts", count: waiting.length || undefined },
        { key: "appointments", label: "All appointments" },
      ]}
    >
      {view === "directory" && <FacultyAdmin faculty={faculty} accounts={accounts} />}
      {view === "accounts" && (
        <TeacherAccounts faculty={faculty} accounts={accounts} applicants={applicants} waiting={waiting} />
      )}
      {view === "appointments" && <AllAppointments />}
    </PortalLayout>
  );
}

function AllAppointments() {
  const all = useLive((a, ok, err) => a.watchAllAppointments(ok, err), "all");
  const bookings = useMemo(() => all.data.filter((a) => !isOfficeHours(a)), [all.data]);
  return (
    <section aria-labelledby="all-heading">
      <div className="section-head">
        <h2 id="all-heading" className="section-title">
          All appointments
        </h2>
        <p className="section-sub">Read-only. Teachers manage their own requests.</p>
      </div>
      <AppointmentLog
        items={bookings}
        loading={all.loading}
        error={all.error}
        onRetry={all.retry}
        perspective="admin"
        searchable
        emptyTitle="No appointments yet"
        emptyText="Bookings students make with any teacher are listed here."
      />
    </section>
  );
}
