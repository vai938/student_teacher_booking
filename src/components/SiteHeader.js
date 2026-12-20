import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { sessionName, useSession } from "../context/SessionContext";
import { ROLES, homeForRole } from "../lib/roles";
import Logo from "./Logo";

const NAV = [
  { to: "/student", label: "Students", match: ["/student", "/slogin", "/sregister", "/sreset"] },
  { to: "/teacher", label: "Teachers", match: ["/teacher", "/tlogin", "/tregister", "/treset"] },
  { to: "/page", label: "Faculty admin", match: ["/page", "/login", "/register", "/reset"] },
];

export default function SiteHeader() {
  const session = useSession();
  const { status, user, role, signOut } = session;
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const toggleRef = useRef(null);

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const signedIn = status === "signed-in";
  const name = sessionName(session);

  const handleSignOut = async () => {
    await signOut();
    navigate("/", { replace: true });
  };

  const isActive = (item) => item.match.some((p) => location.pathname === p);

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link to="/" className="site-brand" aria-label="CampusConnect home">
          <Logo />
        </Link>

        <nav className="site-nav" aria-label="Portals">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={() => `site-nav-link${isActive(item) ? " is-active" : ""}`}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="site-account">
          {signedIn ? (
            <>
              <Link to={homeForRole(role)} className="account-chip" title={user.email}>
                <span className="account-initial" aria-hidden="true">
                  {(name || "?").charAt(0).toUpperCase()}
                </span>
                <span className="account-text">
                  <span className="account-name">{name}</span>
                  {role && <span className="account-role">{ROLES[role].label}</span>}
                </span>
              </Link>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/demo" className="btn btn-ghost btn-sm">
                Try the demo
              </Link>
              <Link to="/slogin" className="btn btn-secondary btn-sm">
                Sign in
              </Link>
            </>
          )}
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="visually-hidden">{open ? "Close menu" : "Open menu"}</span>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            {open ? (
              <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.8" />
            ) : (
              <path d="M2 6h16M2 10h16M2 14h16" stroke="currentColor" strokeWidth="1.8" />
            )}
          </svg>
        </button>
      </div>

      <div id="mobile-menu" className="mobile-menu" hidden={!open}>
        <nav className="container mobile-menu-inner" aria-label="Portals">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} className={`mobile-link${isActive(item) ? " is-active" : ""}`}>
              {item.label}
            </Link>
          ))}
          <div className="mobile-account">
            {signedIn ? (
              <>
                <p className="mobile-account-who">
                  Signed in as <strong>{name}</strong>
                  {role ? ` (${ROLES[role].label.toLowerCase()})` : ""}
                </p>
                <button type="button" className="btn btn-secondary btn-block" onClick={handleSignOut}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/slogin" className="btn btn-primary btn-block">
                  Sign in
                </Link>
                <Link to="/demo" className="btn btn-secondary btn-block">
                  Try the demo
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
