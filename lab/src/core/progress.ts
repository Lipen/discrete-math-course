/* Browser-local progress: visited labs, last lab and solved mini-challenges. */

const VISITED_KEY = "dm-lab-visited";
const SOLVED_KEY = "dm-lab-solved";
const LAST_KEY = "dm-lab-last";

function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeList(key: string, values: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Storage can be unavailable; progress still works without persistence.
  }
}

export function readVisitedLabs(): Set<string> {
  return new Set(readList(VISITED_KEY));
}

export function readSolvedLabs(): Set<string> {
  return new Set(readList(SOLVED_KEY));
}

export function readLastLabId(): string {
  try {
    return localStorage.getItem(LAST_KEY) ?? "";
  } catch {
    return "";
  }
}

export function markLabVisited(id: string): void {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {
    // Storage can be unavailable; visiting a lab still works without progress memory.
  }
  const ids = readList(VISITED_KEY);
  if (!ids.includes(id)) writeList(VISITED_KEY, [...ids, id]);
}

export function markChallengeSolved(file: string): void {
  const ids = readList(SOLVED_KEY);
  if (!ids.includes(file)) writeList(SOLVED_KEY, [...ids, file]);
}

export function markCurrentChallengeSolved(): void {
  if (typeof location === "undefined") return;
  const file = location.pathname.split("/").pop();
  if (file) markChallengeSolved(file);
}
