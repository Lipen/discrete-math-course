/* Font asset gates: the committed Golos artifact must match its provenance. */

import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const fontDir = join(import.meta.dir, "..", "src", "static", "fonts");

describe("formula text font", () => {
  test("GolosText-Regular.ttf matches the committed provenance hash", async () => {
    const provenance = await readFile(join(fontDir, "GolosText-PROVENANCE.md"), "utf8");
    const bytes = await readFile(join(fontDir, "GolosText-Regular.ttf"));
    const hash = createHash("sha256").update(bytes).digest("hex");
    const expected = provenance.match(/^- Source SHA-256: `([0-9a-f]{64})`$/m)?.[1];
    expect(expected).toBe(hash);
    expect(bytes.subarray(0, 4).toString("hex")).toBe("00010000");
    expect(provenance).toContain("Version: 2.005");
    expect(provenance).toContain("4675bc94a323a730ffe6d26748e84d4daccca7a0");
  });

  test("Golos license ships next to the static font", async () => {
    const license = await readFile(join(fontDir, "Golos-Text-LICENSE.md"), "utf8");
    expect(license).toContain("SIL Open Font License, Version 1.1");
  });
});

describe("formula math font", () => {
  test("LeteSansMath.otf matches the committed provenance hash", async () => {
    const provenance = await readFile(join(fontDir, "LeteSansMath-PROVENANCE.md"), "utf8");
    const bytes = await readFile(join(fontDir, "LeteSansMath.otf"));
    const hash = createHash("sha256").update(bytes).digest("hex");
    const expected = provenance.match(/^- SHA-256: `([0-9a-f]{64})`$/m)?.[1];
    expect(expected).toBe(hash);
    expect(bytes.subarray(0, 4).toString("hex")).toBe("4f54544f");
    expect(provenance).toContain("version 0.63");
    expect(provenance).toContain("5672e4573903c5658fb74d96b4282bfb4ed2404f");
  });

  test("Lete Sans Math license ships next to the static font", async () => {
    const license = await readFile(join(fontDir, "LeteSansMath-LICENSE.md"), "utf8");
    expect(license).toContain("SIL Open Font License, Version 1.1");
  });
});
