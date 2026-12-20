import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="container fallback-page" id="main">
        <h1 className="condensed">This page hit an error</h1>
        <p className="muted">
          Reloading usually fixes it. If it keeps happening, sign out and back in.
        </p>
        <div className="fallback-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload page
          </button>
          <a className="btn btn-secondary" href="/">
            Go to the home page
          </a>
        </div>
      </main>
    );
  }
}
