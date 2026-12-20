import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { firestoreAdapter } from "./firestoreAdapter";

const DataContext = createContext(firestoreAdapter);

/** Swaps the data source for a subtree (the demo uses the in-memory adapter). */
export function DataProvider({ adapter, children }) {
  return <DataContext.Provider value={adapter}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}

/**
 * Live subscription helper: `subscribe(adapter, onData, onError)` must return
 * an unsubscribe function, or null to skip. `key` lists the inputs that should
 * re-subscribe when they change. Returns { data, loading, error, retry }.
 */
export function useLive(subscribe, key, initial = []) {
  const adapter = useData();
  const [state, setState] = useState({ data: initial, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    const unsubscribe = subscribe(
      adapter,
      (data) => active && setState({ data, loading: false, error: null }),
      (error) => {
        console.warn("Live data failed", error?.code || error);
        if (active) setState({ data: initial, loading: false, error });
      }
    );
    if (!unsubscribe) setState({ data: initial, loading: false, error: null });
    return () => {
      active = false;
      unsubscribe?.();
    };
    // `subscribe` and `initial` are recreated each render; `key` captures their inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
