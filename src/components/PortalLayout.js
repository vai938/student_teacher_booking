import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

/**
 * Shared frame for the three portals: a heading block with live facts and a
 * view switcher whose state lives in the URL (?view=…), so refresh and the
 * back button behave.
 */
export default function PortalLayout({ title, subtitle, facts = [], views, activeView, actions, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [notice, setNotice] = useState(location.state?.notice || null);

  useEffect(() => {
    if (location.state?.notice) {
      setNotice(location.state.notice);
      // Drop the notice from history so it doesn't reappear on refresh.
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.state, location.pathname, location.search, navigate]);

  const hrefFor = (view) => {
    const params = new URLSearchParams(location.search);
    params.set("view", view);
    params.delete("teacher");
    return `${location.pathname}?${params.toString()}`;
  };

  return (
    <main id="main" className="portal">
      <div className="portal-head">
        <div className="container portal-head-inner">
          <div className="portal-title-block">
            <h1 className="portal-title condensed">{title}</h1>
            {subtitle && <p className="portal-subtitle">{subtitle}</p>}
          </div>
          {facts.length > 0 && (
            <dl className="portal-facts">
              {facts.map((f) => (
                <div key={f.label} className={`portal-fact${f.tone ? ` tone-${f.tone}` : ""}`}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {actions && <div className="portal-actions">{actions}</div>}
        </div>
        <div className="container">
          <nav className="portal-views" aria-label="Sections">
            {views.map((v) => (
              <Link
                key={v.key}
                to={hrefFor(v.key)}
                className={`portal-view${activeView === v.key ? " is-active" : ""}`}
                aria-current={activeView === v.key ? "page" : undefined}
              >
                {v.label}
                {typeof v.count === "number" && <span className="portal-view-count">{v.count}</span>}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="container portal-body">
        {notice && (
          <div className="alert alert-info portal-notice" role="status">
            <span>{notice}</span>
            <button type="button" className="link-button" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        )}
        {children}
      </div>
    </main>
  );
}
