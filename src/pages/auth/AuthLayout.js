import { Link } from "react-router-dom";
import { LogoMark } from "../../components/Logo";
import { ROLES, ROLE_ORDER } from "../../lib/roles";

const CAPABILITIES = {
  student: [
    "Search the faculty directory by name, department or subject.",
    "See a teacher's week and request a free 30-minute slot.",
    "Follow each request from pending to approved, and cancel if plans change.",
  ],
  teacher: [
    "Approve or decline student requests from one queue.",
    "Publish office hours straight onto your weekly timetable.",
    "Mark sessions completed and keep a searchable record.",
  ],
  admin: [
    "Add teachers to the directory students book from.",
    "Keep departments and subjects up to date.",
    "Approve teacher sign-ups and link them to their directory entry.",
  ],
};

export function RoleSwitch({ role, target = "signIn" }) {
  return (
    <nav className="role-switch" aria-label="Choose account type">
      {ROLE_ORDER.filter((key) => ROLES[key][target]).map((key) => (
        <Link
          key={key}
          to={ROLES[key][target]}
          className={`role-switch-item${key === role ? " is-active" : ""}`}
          aria-current={key === role ? "page" : undefined}
        >
          {ROLES[key].label}
        </Link>
      ))}
    </nav>
  );
}

export default function AuthLayout({ role, title, intro, children, footer, switchTarget }) {
  return (
    <main id="main" className="auth">
      <div className="container auth-inner">
        <section className="auth-form-col" aria-labelledby="auth-title">
          {switchTarget && <RoleSwitch role={role} target={switchTarget} />}
          <h1 id="auth-title" className="auth-title display">
            {title}
          </h1>
          {intro && <p className="auth-intro">{intro}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </section>
        <aside className="auth-aside" aria-label={`What you can do in the ${ROLES[role].portalName.toLowerCase()}`}>
          <LogoMark size={36} className="auth-aside-mark" />
          <p className="auth-aside-title">{ROLES[role].portalName}</p>
          <ul className="auth-aside-list">
            {CAPABILITIES[role].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="auth-aside-foot">
            Want to look around first? <Link to={`/demo/${role}`} className="text-link">Open the {ROLES[role].label.toLowerCase()} demo</Link>.
          </p>
        </aside>
      </div>
    </main>
  );
}
