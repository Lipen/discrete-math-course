/* Locks page scrolling while a modal is open without shifting the layout. */

let locks = 0;
let saved = { bodyOverflow: "", htmlOverflow: "", paddingRight: "" };

export function lockBodyScroll(): () => void {
  if (typeof document === "undefined" || typeof window === "undefined") return () => {};
  let released = false;
  if (locks === 0) {
    const html = document.documentElement;
    const body = document.body;
    saved = {
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const scrollbar = window.innerWidth - html.clientWidth;
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
  }
  locks++;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) {
      document.body.style.overflow = saved.bodyOverflow;
      document.documentElement.style.overflow = saved.htmlOverflow;
      document.body.style.paddingRight = saved.paddingRight;
    }
  };
}
