import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main id="main" className="container fallback-page">
      <h1 className="condensed">This page isn't on the timetable</h1>
      <p className="muted">The link may be out of date. Start from the home page or open your portal.</p>
      <div className="fallback-actions">
        <Link to="/" className="btn btn-primary">
          Go to the home page
        </Link>
        <Link to="/demo" className="btn btn-secondary">
          Try the demo
        </Link>
      </div>
    </main>
  );
}
