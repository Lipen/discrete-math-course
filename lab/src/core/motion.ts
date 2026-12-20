/* Global animation preference shared by labs and canvas widgets. */

const STORAGE_KEY = "dm-motion";
const EVENT_NAME = "dm-motion-change";

function storedPreference(): boolean | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "on") return true;
    if (stored === "off") return false;
  } catch {
    // Storage can be unavailable in private mode or with strict privacy settings.
  }
  return null;
}

const prefersReduced =
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
let enabled = storedPreference() ?? !prefersReduced;

function apply(): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.motion = enabled ? "on" : "off";
}

export function getMotion(): boolean {
  return enabled;
}

export function setMotion(next: boolean): void {
  enabled = next;
  apply();
  try {
    localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
  } catch {
    // Preference still applies for the current page.
  }
  window.dispatchEvent(new CustomEvent<boolean>(EVENT_NAME, { detail: enabled }));
}

export function initMotion(): void {
  apply();
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = event.newValue === "on" ? true : event.newValue === "off" ? false : null;
    if (next === null || next === enabled) return;
    enabled = next;
    apply();
    window.dispatchEvent(new CustomEvent<boolean>(EVENT_NAME, { detail: enabled }));
  });
}

export function onMotion(callback: (enabled: boolean) => void): () => void {
  const handler = (event: Event) => {
    callback((event as CustomEvent<boolean>).detail ?? getMotion());
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
