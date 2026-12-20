import { useState } from "react";
import { Link } from "react-router-dom";
import { describeError, isPopupDismissal, registerWithEmail, signInWithGoogle } from "../../lib/auth";
import { ROLES } from "../../lib/roles";
import ConfigNotice from "../../components/ConfigNotice";
import { PageLoader } from "../../components/States";
import AuthLayout from "./AuthLayout";
import GoogleButton from "./GoogleButton";
import { useAuthPage } from "./useAuthPage";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ name, email, password }) {
  const errors = {};
  if (!name.trim()) errors.name = "Enter your name.";
  else if (name.trim().length > 80) errors.name = "Keep your name under 80 characters.";
  if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

/** Self sign-up for students and teachers. Teacher accounts start unapproved. */
export default function Register({ role }) {
  const config = ROLES[role];
  const { busy, complete, status } = useAuthPage();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(null);

  if (status === "unconfigured") return <ConfigNotice />;
  if (status === "loading" && !submitting) return <PageLoader label="Checking your session" />;

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (fieldErrors[key]) setFieldErrors((f) => ({ ...f, [key]: undefined }));
  };

  const run = async (kind, action) => {
    setError("");
    setSubmitting(kind);
    busy.current = true;
    try {
      complete(await action());
    } catch (err) {
      busy.current = false;
      if (!isPopupDismissal(err)) setError(describeError(err, "The account couldn't be created. Try again."));
      setSubmitting(null);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    run("email", () => registerWithEmail({ ...values, portal: role }));
  };

  const describedBy = (key) =>
    fieldErrors[key] ? `reg-${key}-error` : key === "password" ? "reg-password-hint" : undefined;

  return (
    <AuthLayout
      role={role}
      title={config.registerTitle}
      intro={config.registerIntro}
      switchTarget="register"
      footer={
        <p>
          Already registered? <Link to={config.signIn}>Sign in</Link>
        </p>
      }
    >
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="reg-name">Full name</label>
          <input
            id="reg-name"
            className="input"
            autoComplete="name"
            placeholder={config.namePlaceholder}
            value={values.name}
            onChange={set("name")}
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={describedBy("name")}
          />
          {fieldErrors.name && (
            <p id="reg-name-error" className="field-error">
              {fieldErrors.name}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            className="input"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={config.emailPlaceholder}
            value={values.email}
            onChange={set("email")}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={describedBy("email")}
          />
          {fieldErrors.email && (
            <p id="reg-email-error" className="field-error">
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="reg-password">Password</label>
          <input
            id="reg-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={values.password}
            onChange={set("password")}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={describedBy("password")}
          />
          {fieldErrors.password ? (
            <p id="reg-password-error" className="field-error">
              {fieldErrors.password}
            </p>
          ) : (
            <p id="reg-password-hint" className="field-hint">
              At least 8 characters.
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={Boolean(submitting)}>
          {submitting === "email" && <span className="spinner" aria-hidden="true" />}
          {submitting === "email" ? "Creating account" : "Create account"}
        </button>
      </form>

      <div className="auth-or">
        <span>or</span>
      </div>

      <GoogleButton onClick={() => run("google", () => signInWithGoogle(role))} disabled={Boolean(submitting)}>
        {submitting === "google" ? "Waiting for Google" : "Sign up with Google"}
      </GoogleButton>
    </AuthLayout>
  );
}
