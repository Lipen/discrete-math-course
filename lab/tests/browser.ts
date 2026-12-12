/* Use the locally installed Chromium when Playwright's pinned build is absent. */

import { access, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium } from "playwright";

export async function launchBrowser(): Promise<Browser> {
  const cache = join(homedir(), ".cache", "ms-playwright");
  const candidates: string[] = [];
  try {
    const entries = await readdir(cache);
    for (const entry of entries
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse()) {
      candidates.push(join(cache, entry, "chrome-linux64", "chrome"));
      candidates.push(join(cache, entry, "chrome-linux", "chrome"));
    }
    for (const entry of entries
      .filter((name) => name.startsWith("chromium_headless_shell-"))
      .sort()
      .reverse()) {
      candidates.push(join(cache, entry, "chrome-headless-shell-linux64", "chrome-headless-shell"));
    }
  } catch {
    return chromium.launch();
  }

  for (const executablePath of candidates) {
    try {
      await access(executablePath);
      return chromium.launch({ executablePath });
    } catch {
      // Try the next browser build.
    }
  }
  return chromium.launch();
}
