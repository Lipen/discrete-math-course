/* Split mixed prose into text and `$...$` inline math segments. */

export type MathTextPart = { kind: "text"; value: string } | { kind: "math"; value: string };

export function splitInlineMath(source: string): MathTextPart[] {
  const parts: MathTextPart[] = [];
  let cursor = 0;
  for (const match of source.matchAll(/\$([^$]+)\$/g)) {
    if (match.index === undefined) continue;
    if (match.index > cursor) parts.push({ kind: "text", value: source.slice(cursor, match.index) });
    parts.push({ kind: "math", value: match[1] });
    cursor = match.index + match[0].length;
  }
  if (cursor < source.length) parts.push({ kind: "text", value: source.slice(cursor) });
  return parts;
}
