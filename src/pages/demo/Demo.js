import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import { DemoSessionProvider } from "../../context/SessionContext";
import { DataProvider } from "../../data/DataContext";
import { demoAdapter, demoSessions } from "../../data/demoAdapter";
import AdminPortal from "../admin/AdminPortal";
import StudentPortal from "../student/StudentPortal";
import TeacherPortal from "../teacher/TeacherPortal";

const PORTALS = {
  student: {
    label: "Student",
    who: "Riya Kapoor, a second-year student",
    does: "Search the directory, book a slot on a teacher's week, follow your requests.",
    Component: StudentPortal,
  },
  teacher: {
    label: "Teacher",
    who: "Dr. Meera Iyer, Computer Science",
    does: "Approve or decline requests, publish office hours, close past sessions.",
    Component: TeacherPortal,
  },
  admin: {
    label: "Faculty admin",
    who: "the faculty admin",
    does: "Maintain the directory and approve teacher accounts.",
    Component: AdminPortal,
  },
};

/** /demo – explains the demo and lets the visitor pick a portal. */
export function DemoIndex() {
  return (
    <main id="main" className="container demo-index">
      <h1 className="display demo-index-title">Try CampusConnect with sample data</h1>
      <p className="demo-index-lede">
        The demo runs entirely in your browser with made-up people and appointments. Nothing you do here is saved to
        the real database, and a reload resets everything. Switch roles at any time: a request you send as the
        student shows up in the teacher's queue.
      </p>
      <ul className="demo-choices">
        {Object.entries(PORTALS).map(([key, p]) => (
          <li key={key}>
            <Link to={`/demo/${key}`} className="demo-choice">
              <span className="demo-choice-label">
                {p.label}
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M4 9h10M10 5l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="demo-choice-who">Signed in as {p.who}</span>
              <span className="demo-choice-does">{p.does}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** /demo/:role – a real portal component backed by the in-memory adapter. */
export function DemoPortal() {
  const { role } = useParams();
  const portal = PORTALS[role];
  if (!portal) return <Navigate to="/demo" replace />;
  const { Component } = portal;

  return (
    <DataProvider adapter={demoAdapter}>
      <DemoSessionProvider session={demoSessions[role]}>
        <div className="demo-bar" role="region" aria-label="Demo mode">
          <div className="container demo-bar-inner">
            <p className="demo-bar-text">
              <strong>Demo mode.</strong> <span>Sample data, kept in this tab only.</span>
            </p>
            <nav className="demo-bar-roles" aria-label="Switch demo role">
              {Object.entries(PORTALS).map(([key, p]) => (
                <NavLink key={key} to={`/demo/${key}`} className={({ isActive }) => `demo-role${isActive ? " is-active" : ""}`}>
                  {p.label}
                </NavLink>
              ))}
            </nav>
            <Link to="/" className="demo-bar-exit">
              Leave demo
            </Link>
          </div>
        </div>
        <Component key={role} />
      </DemoSessionProvider>
    </DataProvider>
  );
}
