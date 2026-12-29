/* Stage vendored Mathwright assets for local lab builds without committing binaries. */

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(labRoot, "..");
const outDir = join(labRoot, "public", "vendor", "mathwright");

function worktreePackages(root) {
  if (!root) return [];
  const worktrees = join(root, ".worktrees");
  if (!existsSync(worktrees)) return [];
  return readdirSync(worktrees)
    .map((name) => {
      const dir = join(worktrees, name, "crates", "mathwright-wasm", "pkg");
      const wasm = join(dir, "mathwright_wasm_bg.wasm");
      return existsSync(wasm) ? { dir, mtime: statSync(wasm).mtimeMs } : null;
    })
    .filter(Boolean)
    .sort((left, right) => right.mtime - left.mtime)
    .map((entry) => entry.dir);
}

function findMathwrightRoot(start) {
  let dir = start;
  for (let depth = 0; depth < 6; depth += 1) {
    for (const candidate of [join(dir, "mathwright"), join(dir, "nexus", "mathwright")]) {
      if (existsSync(join(candidate, "crates", "mathwright-wasm"))) return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

const mathwrightRoot = findMathwrightRoot(repoRoot);
const packageCandidates = [
  process.env.MATHWRIGHT_PKG,
  join(labRoot, "node_modules", "@mathwright", "wasm"),
  join(repoRoot, "node_modules", "@mathwright", "wasm"),
  ...worktreePackages(mathwrightRoot),
  join(mathwrightRoot, "crates", "mathwright-wasm", "pkg"),
  join(repoRoot, "..", "mathwright", "crates", "mathwright-wasm", "pkg"),
].filter(Boolean);

const packageDir = packageCandidates.find(
  (dir) => existsSync(join(dir, "element.js")) && existsSync(join(dir, "mathwright_wasm_bg.wasm")),
);
if (!packageDir) {
  console.error(
    "stage-mathwright: cannot find Mathwright package; set MATHWRIGHT_PKG to a built pkg directory",
  );
  process.exit(1);
}

const fontCandidates = [
  process.env.MATHWRIGHT_FONTS,
  join(packageDir, "fonts"),
  join(packageDir, "..", "..", "..", "fonts"),
  mathwrightRoot ? join(mathwrightRoot, "fonts") : null,
  join(repoRoot, "..", "mathwright", "fonts"),
].filter(Boolean);

const findFont = (name) => {
  for (const dir of fontCandidates) {
    const file = join(dir, name);
    if (existsSync(file)) return file;
  }
  console.error(
    `stage-mathwright: cannot find ${name}; set MATHWRIGHT_FONTS to the Mathwright fonts directory`,
  );
  process.exit(1);
};

const sourceFiles = [
  ["element.js", "element.js"],
  ["element-shared.js", "element-shared.js"],
  ["mathwright_wasm.js", "mathwright_wasm.js"],
  ["mathwright_wasm_bg.wasm", "mathwright_wasm_bg.wasm"],
];

rmSync(outDir, { recursive: true, force: true });
mkdirSync(join(outDir, "fonts"), { recursive: true });
for (const [source, target] of sourceFiles) {
  const file = join(packageDir, source);
  if (!existsSync(file)) {
    console.error(`stage-mathwright: missing ${file}`);
    process.exit(1);
  }
  cpSync(file, join(outDir, target));
}

cpSync(findFont("latinmodern-math.otf"), join(outDir, "fonts", "latinmodern-math.otf"));
cpSync(findFont("STIXTwoMath-Regular.otf"), join(outDir, "fonts", "STIXTwoMath-Regular.otf"));

const licenseFiles = [
  ["GUST-FONT-LICENSE.txt", "LICENSE-GUST-FONT"],
  ["OFL-STIX-Two-Math.txt", "LICENSE-OFL-STIX-TWO-MATH"],
];
for (const [source, target] of licenseFiles) {
  const file = join(fontCandidates.find((dir) => existsSync(join(dir, source))) ?? "", source);
  if (existsSync(file)) cpSync(file, join(outDir, "fonts", target));
}

for (const name of ["LICENSE-APACHE", "LICENSE-MIT"]) {
  const file = join(packageDir, name);
  if (existsSync(file)) {
    cpSync(file, join(outDir, name));
  } else {
    const rootFile = join(repoRoot, "..", "nexus", "mathwright", name);
    if (existsSync(rootFile)) cpSync(rootFile, join(outDir, name));
  }
}

console.log(`stage-mathwright: staged ${packageDir} -> ${outDir}`);
