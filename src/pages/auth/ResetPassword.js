import { useState } from "react";
import { Link } from "react-router-dom";
import { describeError, resetPassword } from "../../lib/auth";
import { ROLES } from "../../lib/roles";
import ConfigNotice from "../../components/ConfigNotice";
import AuthLayout from "./AuthLayout";
import { useAuthPage } from "./useAuthPage";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ResetPassword({ role }) {
  const config = ROLES[role];
  const { status } = useAuthPage();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "unconfigured") return <ConfigNotice />;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter the email address you signed up with.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await resetPassword(email);
      setSentTo(email.trim());
    } catch (err) {
      setError(describeError(err, "The reset email couldn't be sent. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      role={role}
      title="Reset your password"
      intro="We'll email you a link to choose a new password."
      footer={
        <p>
          Remembered it? <Link to={config.signIn}>Back to sign in</Link>
        </p>
      }
    >
      {sentTo ? (
        <div className="alert alert-success" role="status">
          <span>
            If an account exists for <strong>{sentTo}</strong>, a reset link is on its way. Check your inbox and spam
            folder.
          </span>
        </div>
      ) : (
        <>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <form className="auth-form" onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="reset-email">Email</label>
              <input
                id="reset-email"
                className="input"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder={config.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting && <span className="spinner" aria-hidden="true" />}
              {submitting ? "Sending link" : "Send reset link"}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
