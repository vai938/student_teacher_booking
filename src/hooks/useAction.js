import { useCallback, useState } from "react";
import { describeError } from "../lib/auth";
import { useToast } from "../components/Toast";

/**
 * Runs an async mutation with a busy flag, a success toast and an error
 * message suitable for inline display. Returns true when it succeeded.
 */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const run = useCallback(
    async (key, fn, { success, fallback } = {}) => {
      setBusy(key);
      setError("");
      try {
        await fn();
        if (success) toast.show(success);
        return true;
      } catch (err) {
        const message = describeError(err, fallback || "That didn't go through. Try again.");
        setError(message);
        toast.show(message, "error");
        return false;
      } finally {
        setBusy(null);
      }
    },
    [toast]
  );

  return { run, busy, error, clearError: () => setError("") };
}
