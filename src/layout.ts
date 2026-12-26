import { useSyncExternalStore } from "react";

// One breakpoint for both presentation and date interactions.
const split = window.matchMedia(
  "(orientation: landscape) and (min-width: 740px)",
);
const subscribe = (notify: () => void) => {
  split.addEventListener("change", notify);
  return () => split.removeEventListener("change", notify);
};
export function useSplitLayout() {
  return useSyncExternalStore(subscribe, () => split.matches);
}
