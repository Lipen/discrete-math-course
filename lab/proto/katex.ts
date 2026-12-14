/* KaTeX is already vendored by the lab; the prototype does not add a second math renderer. */

interface KatexApi {
  renderToString: (tex: string, options: object) => string;
}

function katexGlobal(): KatexApi | undefined {
  const host: unknown = globalThis;
  if (typeof host !== "object" || host === null || !("katex" in host)) return undefined;
  const candidate: unknown = host.katex;
  if (typeof candidate !== "object" || candidate === null || !("renderToString" in candidate)) return undefined;
  const render = candidate.renderToString;
  if (typeof render !== "function") return undefined;
  return {
    renderToString: (tex, options) => {
      const result: unknown = Reflect.apply(render, candidate, [tex, options]);
      return typeof result === "string" ? result : tex;
    },
  };
}

export function renderTex(tex: string, display = false): string {
  const katex = katexGlobal();
  if (!katex) return tex;
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false });
  } catch {
    return tex;
  }
}
