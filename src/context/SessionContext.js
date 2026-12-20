import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";
import { resolveSession, signOutUser } from "../lib/auth";

const SessionContext = createContext(null);

const SIGNED_OUT = { status: "signed-out", user: null, role: null, teacherAccount: null, profile: null, error: null };

/**
 * Real Firebase session.
 * status: "unconfigured" | "loading" | "signed-out" | "signed-in" | "error"
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState(() =>
    isFirebaseConfigured ? { ...SIGNED_OUT, status: "loading" } : { ...SIGNED_OUT, status: "unconfigured" }
  );

  const load = useCallback(async (fbUser) => {
    setState((s) => ({ ...s, status: "loading", error: null }));
    try {
      const session = await resolveSession(fbUser);
      if (auth.currentUser?.uid !== fbUser.uid) return;
      setState({ status: "signed-in", error: null, ...session });
    } catch (err) {
      console.warn("Session lookup failed", err.code || err);
      setState({ ...SIGNED_OUT, status: "error", user: { uid: fbUser.uid, email: fbUser.email || "" }, error: err });
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    return onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) load(fbUser);
      else setState(SIGNED_OUT);
    });
  }, [load]);

  /** Sign-in pages pass the session they already resolved, avoiding a second lookup flash. */
  const applySession = useCallback((session) => setState({ status: "signed-in", error: null, ...session }), []);
  const reload = useCallback(() => auth.currentUser && load(auth.currentUser), [load]);
  const signOut = useCallback(() => signOutUser(), []);

  const value = useMemo(
    () => ({ ...state, isDemo: false, applySession, reload, signOut }),
    [state, applySession, reload, signOut]
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** Static session used by the demo portals. Nothing here talks to Firebase. */
export function DemoSessionProvider({ session, children }) {
  const value = useMemo(
    () => ({
      status: "signed-in",
      error: null,
      isDemo: true,
      ...session,
      applySession: () => {},
      reload: () => {},
      signOut: async () => {},
    }),
    [session]
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside a session provider");
  return ctx;
}

export function sessionName(session) {
  return session?.profile?.name || session?.user?.displayName || session?.user?.email?.split("@")[0] || "";
}
