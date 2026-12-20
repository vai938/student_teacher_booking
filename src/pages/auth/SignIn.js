import { useState } from "react";
import { Link } from "react-router-dom";
import { describeError, isPopupDismissal, signInWithEmail, signInWithGoogle } from "../../lib/auth";
import { ROLES } from "../../lib/roles";
import ConfigNotice from "../../components/ConfigNotice";
import { PageLoader } from "../../components/States";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import { useAuthPage } from "./useAuthPage";

const NOT_ADMIN = "This account doesn't have admin access. Admin access is granted by the project owner.";

export default function SignIn({ role }) {
  const config = ROLES[role];
  const { busy, complete, status, signOut } = useAuthPage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(null); // "email" | "google" | null
  const [error, setError] = useState("");

  if (status === "unconfigured") return <ConfigNotice />;
  if (status === "loading" && !submitting) return <PageLoader label="Checking your session" />;

  const run = async (kind, action) => {
    setError("");
    setSubmitting(kind);
    busy.current = true;
    try {
      const session = await action();
      if (role === "admin" && session.role !== "admin") {
        await signOut();
        busy.current = false;
        setError(NOT_ADMIN);
        setSubmitting(null);
        return;
      }
      complete(session);
    } catch (err) {
      busy.current = false;
      if (!isPopupDismissal(err)) setError(describeError(err, "Sign-in failed. Try again."));
      setSubmitting(null);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    run("email", () => signInWithEmail(email, password));
  };

  const footer =
    role === "admin" ? (
      <p>Admin accounts are created by the project owner. There's no public sign-up.</p>
    ) : (
      <p>
        No account yet? <Link to={config.register}>Create a {config.label.toLowerCase()} account</Link>
      </p>
    );

  return (
    <AuthLayout role={role} title={config.signInTitle} intro={config.signInIntro} switchTarget="signIn" footer={footer}>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="signin-email">Email</label>
          <input
            id="signin-email"
            className="input"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={config.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <div className="field-row">
            <label htmlFor="signin-password">Password</label>
            <Link to={config.reset} className="field-link">
              Forgot password?
            </Link>
          </div>
          <input
            id="signin-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={Boolean(submitting)}>
          {submitting === "email" && <span className="spinner" aria-hidden="true" />}
          {submitting === "email" ? "Signing in" : "Sign in"}
        </button>
      </form>

      <div className="auth-or">
        <span>or</span>
      </div>

      <GoogleButton onClick={() => run("google", () => signInWithGoogle(role))} disabled={Boolean(submitting)}>
        {submitting === "google" ? "Waiting for Google" : "Continue with Google"}
      </GoogleButton>

      <p className="auth-demo-note">
        Just looking around? <Link to="/demo">Open the demo</Link> to try every portal with sample data.
      </p>
    </AuthLayout>
  );
}
