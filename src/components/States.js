import { describeError } from "../lib/auth";

export function Skeleton({ width = "100%", height = "1rem", radius, className = "" }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

/** Placeholder rows shaped like the list that will replace them. */
export function ListSkeleton({ rows = 4, label = "Loading" }) {
  return (
    <div className="list-skeleton" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div className="list-skeleton-row" key={i}>
          <Skeleton width="3.25rem" height="3.25rem" radius="var(--r-cell)" />
          <div className="list-skeleton-lines">
            <Skeleton width={`${55 - i * 6}%`} height="0.95rem" />
            <Skeleton width={`${35 + i * 5}%`} height="0.8rem" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <svg className="empty-state-art" width="72" height="48" viewBox="0 0 72 48" aria-hidden="true" focusable="false">
        <rect x="0.5" y="0.5" width="71" height="47" rx="7" fill="#fff" stroke="#d9d2cd" />
        <path d="M18 1v46M36 1v46M54 1v46M1 16h70M1 32h70" stroke="#ece7e3" />
        <rect x="38.5" y="18.5" width="13" height="11" rx="2.5" fill="#f7ecec" stroke="#7b1e2b" />
      </svg>
      <h3 className="empty-state-title">{title}</h3>
      {children && <p className="empty-state-text">{children}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "This didn't load", error, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <h3 className="error-state-title">{title}</h3>
      <p className="error-state-text">
        {describeError(error, "The data couldn't be loaded. Check your connection and try again.")}
      </p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function PageLoader({ label = "Loading" }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
