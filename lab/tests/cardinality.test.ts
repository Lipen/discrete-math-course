import { describe, expect, test } from "bun:test";
import { hotelSvg, movesFor, plural, stateFor, stepDetail } from "../src/labs/cardinality/model";

describe("Hilbert hotel diagram", () => {
  test("shift is one clean summary arrow instead of crossing guest chords", () => {
    const state = stateFor("one", 1, 2);
    const svg = hotelSvg(state, true);
    expect(svg).toContain("hotel-summary-arrow");
    expect(svg).toContain("Gₙ → n + 1");
    expect(svg.match(/hotel-input-arrow/g)?.length ?? 0).toBe(0);
    expect(svg).not.toContain("hotel-token");
  });

  test("new guests get individual straight arrows and numbered moves", () => {
    const state = stateFor("group", 2, 3);
    const svg = hotelSvg(state, true);
    expect(svg.match(/hotel-input-arrow/g)?.length).toBe(3);
    expect(svg.match(/class="hotel-arrow/g)?.length).toBe(3);
    expect(svg).not.toContain("hotel-summary-arrow");
    expect(movesFor(state, "group", 2).map((move) => move.room)).toEqual([1, 2, 3]);
  });

  test("bus input arrows are rendered for all shown passengers", () => {
    const state = stateFor("bus", 2, 2);
    const svg = hotelSvg(state, false);
    expect(svg.match(/hotel-input-arrow/g)?.length).toBe(5);
    expect(svg).toContain("<animateMotion");
    expect(svg).toContain("hotel-token");
  });

  test("group texts use correct Russian numeral agreement", () => {
    expect(stateFor("group", 0, 2).note).toBe("Все комнаты заняты. Снаружи ждут 2 новых гостя.");
    expect(stateFor("group", 1, 2).note).toContain("Первые 2 комнаты свободны");
    expect(stateFor("group", 1, 3).note).toContain("Первые 3 комнаты свободны");
    expect(stateFor("group", 1, 4).note).toContain("Первые 4 комнаты свободны");
    expect(stateFor("group", 1, 5).note).toContain("Первые 5 комнат свободны");
    expect(stateFor("group", 2, 2).note).toContain("первые 2 комнаты.");
    expect(stepDetail("group", 2, 0)).toBe("снаружи 2 гостя");
    expect(stepDetail("group", 2, 2)).toBe("первые 2 комнаты заняты");
    expect(stepDetail("group", 5, 0)).toBe("снаружи 5 гостей");
    expect(stepDetail("group", 5, 2)).toBe("первые 5 комнат заняты");
    expect(plural(21, "гость", "гостя", "гостей")).toBe("гость");
  });
});
