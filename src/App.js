import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import RequireRole from "./components/RequireRole";
import SiteHeader from "./components/SiteHeader";
import { ToastProvider } from "./components/Toast";
import { AuthProvider } from "./context/SessionContext";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import AdminPortal from "./pages/admin/AdminPortal";
import Register from "./pages/auth/Register";
import ResetPassword from "./pages/auth/ResetPassword";
import SignIn from "./pages/auth/SignIn";
import { DemoIndex, DemoPortal } from "./pages/demo/Demo";
import StudentPortal from "./pages/student/StudentPortal";
import TeacherPortal from "./pages/teacher/TeacherPortal";

const TITLES = {
  "/": "CampusConnect · Book office hours on one timetable",
  "/student": "Student portal · CampusConnect",
  "/teacher": "Teacher portal · CampusConnect",
  "/page": "Faculty admin · CampusConnect",
  "/demo": "Demo · CampusConnect",
};

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = Object.keys(TITLES)
      .filter((p) => pathname === p || (p !== "/" && pathname.startsWith(p)))
      .sort((a, b) => b.length - a.length)[0];
    document.title = TITLES[match] || "Sign in · CampusConnect";
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <DocumentTitle />
          <SiteHeader />
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<Landing />} />

              {/* Student */}
              <Route path="/slogin" element={<SignIn role="student" />} />
              <Route path="/sregister" element={<Register role="student" />} />
              <Route path="/sreset" element={<ResetPassword role="student" />} />
              <Route path="/student" element={<RequireRole role="student"><StudentPortal /></RequireRole>} />
              <Route path="/sdashboard" element={<Navigate to="/student" replace />} />

              {/* Teacher */}
              <Route path="/tlogin" element={<SignIn role="teacher" />} />
              <Route path="/tregister" element={<Register role="teacher" />} />
              <Route path="/treset" element={<ResetPassword role="teacher" />} />
              <Route path="/teacher" element={<RequireRole role="teacher"><TeacherPortal /></RequireRole>} />
              <Route path="/tdashboard" element={<Navigate to="/teacher" replace />} />

              {/* Faculty admin (no public sign-up) */}
              <Route path="/login" element={<SignIn role="admin" />} />
              <Route path="/register" element={<Navigate to="/login" replace />} />
              <Route path="/reset" element={<ResetPassword role="admin" />} />
              <Route path="/page" element={<RequireRole role="admin"><AdminPortal /></RequireRole>} />
              <Route path="/admin" element={<Navigate to="/page" replace />} />
              <Route path="/dashboard" element={<Navigate to="/page" replace />} />

              {/* Demo with in-memory data */}
              <Route path="/demo" element={<DemoIndex />} />
              <Route path="/demo/:role" element={<DemoPortal />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
