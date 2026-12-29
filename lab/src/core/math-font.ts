/* Resolve the vendored Mathwright math font next to its element module. */

function vendorBase(): URL {
  if (typeof document === "undefined") return new URL("vendor/mathwright/", "http://localhost/");
  const script = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="vendor/mathwright/element.js"]',
  );
  if (script?.src) return new URL(".", script.src);
  return new URL("./vendor/mathwright/", document.baseURI);
}

export const MATH_FONT_URL = new URL("fonts/STIXTwoMath-Regular.otf", vendorBase()).href;
