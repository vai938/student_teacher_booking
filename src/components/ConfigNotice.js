import { Link } from "react-router-dom";

/** Shown in place of the portals when the build has no Firebase config. */
export default function ConfigNotice() {
  return (
    <main className="container gate-page" id="main">
      <div className="config-notice">
        <h1 className="condensed">Sign-in isn't set up on this deployment</h1>
        <p className="muted">
          The portals need a Firebase project. Add the <code>REACT_APP_FIREBASE_*</code> variables listed in{" "}
          <code>.env.example</code> to the hosting environment and redeploy.
        </p>
        <Link to="/" className="btn btn-secondary">
          Back to the home page
        </Link>
      </div>
    </main>
  );
}
