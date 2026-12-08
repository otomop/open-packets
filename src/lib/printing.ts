import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/**
 * True while the browser is laying the page out for paper.
 *
 * A moving figure caught mid-loop prints half drawn, so figures switch to their still form for
 * the print. The browser takes its snapshot as soon as the `beforeprint` handlers return, which is
 * why the change is rendered inside the handler instead of on React's usual schedule.
 */
let printing = false;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (printing === value) return;
  printing = value;
  flushSync(() => { for (const listener of listeners) listener(); });
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeprint", () => set(true));
  window.addEventListener("afterprint", () => set(false));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePrinting(): boolean {
  return useSyncExternalStore(subscribe, () => printing, () => false);
}
