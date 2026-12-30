import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  markChallengeSolved,
  markLabVisited,
  readLastLabId,
  readSolvedLabs,
  readVisitedLabs,
} from "../src/core/progress";

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

describe("lab progress", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true });
  });

  afterEach(() => {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });

  test("visited labs keep insertion order and the last lab id", () => {
    markLabVisited("order");
    markLabVisited("sets");
    markLabVisited("order");
    expect(readLastLabId()).toBe("order");
    expect([...readVisitedLabs()]).toEqual(["order", "sets"]);
  });

  test("solved mini-challenges are stored once per page", () => {
    markChallengeSolved("order.html");
    markChallengeSolved("sets.html");
    markChallengeSolved("order.html");
    expect([...readSolvedLabs()]).toEqual(["order.html", "sets.html"]);
  });

  test("corrupted progress values are ignored", () => {
    localStorage.setItem("dm-lab-solved", "{broken");
    expect(readSolvedLabs().size).toBe(0);
  });
});
