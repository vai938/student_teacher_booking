import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSession } from "../../context/SessionContext";
import { ROLES } from "../../lib/roles";

/**
 * Shared behaviour for sign-in / register / reset pages:
 * - an already signed-in visitor is sent to their portal
 * - after a successful submit, go where they were heading (if it belongs to
 *   their portal) or to their portal's home.
 */
export function useAuthPage() {
  const session = useSession();
  const { status, role, applySession } = session;
  const navigate = useNavigate();
  const location = useLocation();
  const busy = useRef(false);

  const destinationFor = useCallback(
    (resolved) => {
      const home =
        resolved.role === "student" && resolved.profile?.requestedRole === "teacher"
          ? ROLES.teacher.home // shows the "waiting for approval" page
          : ROLES[resolved.role].home;
      const from = location.state?.from;
      return typeof from === "string" && from.startsWith(home) ? from : home;
    },
    [location.state]
  );

  useEffect(() => {
    if (status === "signed-in" && !busy.current) {
      navigate(destinationFor(session), { replace: true });
    }
    // Only react to the session settling, not to every field on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, role]);

  const complete = useCallback(
    (resolved) => {
      applySession(resolved);
      busy.current = false;
      navigate(destinationFor(resolved), { replace: true });
    },
    [applySession, navigate, destinationFor]
  );

  return { busy, complete, status, signOut: session.signOut };
}
