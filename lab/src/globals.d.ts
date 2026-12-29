/* Globals provided by the theme bootstrap. */

export {};

declare global {
  interface ThemeApi {
    get(): "light" | "dark";
    set(next: "light" | "dark"): void;
  }

  interface Window {
    __theme?: ThemeApi;
  }
}
