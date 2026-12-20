import { Link, Navigate, useLocation } from "react-router-dom";
import { sessionName, useSession } from "../context/SessionContext";
import { ROLES } from "../lib/roles";
import { ErrorState, PageLoader } from "./States";
import ConfigNotice from "./ConfigNotice";

/**
 * Gates a portal by role. The role comes from the session, which derives it
 * from admins/{uid} and teacherAccounts/{uid}: documents the signed-in user
 * cannot create. This is navigation only; firestore.rules enforces the same
 * boundaries on the data itself.
 */
export default function RequireRole({ role, children }) {
  const session = useSession();
  const { status, error, reload } = session;
  const location = useLocation();
  const config = ROLES[role];

  if (status === "unconfigured") return <ConfigNotice />;
  if (status === "loading") return <PageLoader label={`Opening the ${config.portalName.toLowerCase()}`} />;

  if (status === "signed-out") {
    return <Navigate to={config.signIn} replace state={{ from: location.pathname + location.search }} />;
  }

  if (status === "error") {
    return (
      <main className="container gate-page" id="main">
        <ErrorState title="Your account details didn't load" error={error} onRetry={reload} />
      </main>
    );
  }

  if (session.role === role) return children;

  // Signed up as a teacher but not yet linked by an admin.
  if (role === "teacher" && session.role === "student" && session.profile?.requestedRole === "teacher") {
    return <PendingTeacher session={session} />;
  }

  return (
    <Navigate
      to={ROLES[session.role].home}
      replace
      state={{
        notice: `The ${config.portalName.toLowerCase()} is only for ${config.label.toLowerCase()} accounts, so you're in the ${ROLES[session.role].portalName.toLowerCase()}.`,
      }}
    />
  );
}

function PendingTeacher({ session }) {
  return (
    <main className="container gate-page" id="main">
      <div className="gate-card">
        <h1 className="condensed">Your teacher account is waiting for approval</h1>
        <p className="muted">
          A faculty admin links each teacher account to its entry in the faculty directory. Once they approve{" "}
          <strong>{sessionName(session)}</strong> ({session.user.email}), this page becomes your request queue and
          timetable.
        </p>
        <p className="muted">Nothing to do in the meantime. You can still browse the directory as a student.</p>
        <div className="gate-actions">
          <Link to="/student" className="btn btn-secondary">
            Open the student portal
          </Link>
          <button type="button" className="btn btn-ghost" onClick={() => session.signOut()}>
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
