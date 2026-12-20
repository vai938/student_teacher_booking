import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <div className="site-footer-brand">
          <Logo />
          <p className="muted">Student–teacher appointment booking, built with React and Firebase.</p>
        </div>
        <nav className="site-footer-links" aria-label="Footer">
          <Link to="/slogin">Student sign in</Link>
          <Link to="/tlogin">Teacher sign in</Link>
          <Link to="/login">Admin sign in</Link>
          <a href="https://github.com/vai938/student_teacher_booking" target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
