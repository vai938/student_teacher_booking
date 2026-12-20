import { useEffect } from "react";

/**
 * Moves keyboard focus to a panel heading when it appears (so screen reader
 * and keyboard users land on what just opened) without jumping the page;
 * the panel is only scrolled into view if it's off screen, e.g. below the
 * timetable on phones.
 */
export function useFocusOnMount(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [ref]);
}
