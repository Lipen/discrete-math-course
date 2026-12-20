/** URL-hash helpers for tab-like modes inside a lab. */
export function initialTab(ids: readonly string[], fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  return ids.includes(hash) ? hash : fallback;
}

export function setTabHash(id: string): void {
  if (typeof window === "undefined") return;
  const next = `#${id}`;
  if (window.location.hash === next) return;
  try {
    window.history.replaceState(null, "", next);
  } catch {
    // History updates can fail in restricted contexts; keep the tab switch working without scrolling.
    if (!document.getElementById(id)) {
      try {
        window.location.hash = id;
      } catch {
        // Hash updates are best-effort; the tab state has already changed.
      }
    }
  }
}

export function listenTabHash(ids: readonly string[], onChange: (id: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handle = () => {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (ids.includes(hash)) onChange(hash);
  };
  window.addEventListener("hashchange", handle);
  return () => window.removeEventListener("hashchange", handle);
}
