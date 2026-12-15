import { describe, expect, test } from "bun:test";
import {
  busGridData,
  busRoom,
  checkRoomQuery,
  hotelSvg,
  integerOf,
  movesFor,
  PAIR_WINDOW_COUNT,
  pairDiagonal,
  pairFromRoom,
  pairIntegerOf,
  pairingState,
  pairingWitness,
  pairWindow,
  plural,
  stateFor,
  stepDetail,
} from "../src/labs/cardinality/model";

function witnessFor(room: number) {
  const state = pairingState(room);
  if (!state) throw new Error(`Нет состояния для комнаты ${room}`);
  return pairingWitness(state);
}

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

describe("Cantor pairing window", () => {
  test("inverse formula recovers every pair and agrees with hotel room numbering", () => {
    for (let room = 1; room <= 200; room++) {
      const pair = pairFromRoom(room);
      expect(pair).not.toBeNull();
      if (!pair) continue;
      expect(pair.room).toBe(room);
      expect(pair.sum).toBe(pair.bus + pair.seat - 1);
      expect(busRoom(pair.bus, pair.seat)).toBe(room);
    }
    expect(pairFromRoom(1)).toEqual({ bus: 0, seat: 1, room: 1, sum: 0 });
    expect(pairFromRoom(10)).toEqual({ bus: 3, seat: 1, room: 10, sum: 3 });
    expect(pairFromRoom(11)).toEqual({ bus: 0, seat: 5, room: 11, sum: 4 });
    expect(pairFromRoom(25)).toEqual({ bus: 3, seat: 4, room: 25, sum: 6 });
    expect(pairFromRoom(41)).toEqual({ bus: 4, seat: 5, room: 41, sum: 8 });
    expect(pairFromRoom(0)).toBeNull();
    expect(pairFromRoom(-3)).toBeNull();
    expect(pairFromRoom(2.5)).toBeNull();
  });

  test("diagonal bounds explain the contiguous block of rooms", () => {
    expect(pairingState(9)).toEqual({
      room: 9,
      bus: 2,
      seat: 2,
      sum: 3,
      before: 6,
      diagonalSize: 4,
      diagonalFirstRoom: 7,
      diagonalLastRoom: 10,
      inWindow: true,
    });
    expect(pairingState(11)).toEqual({
      room: 11,
      bus: 0,
      seat: 5,
      sum: 4,
      before: 10,
      diagonalSize: 5,
      diagonalFirstRoom: 11,
      diagonalLastRoom: 15,
      inWindow: false,
    });
    expect(pairingState(1)).toMatchObject({
      sum: 0,
      before: 0,
      diagonalSize: 1,
      diagonalFirstRoom: 1,
      diagonalLastRoom: 1,
      inWindow: true,
    });
    expect(pairingState(0)).toBeNull();
  });

  test("window grid and ordered ribbon are two views of the same bijection", () => {
    const window = pairWindow(9);
    expect(PAIR_WINDOW_COUNT).toBe(10);
    expect(window.count).toBe(10);
    expect(window.distinct).toBe(10);
    expect(window.contiguous).toBe(true);
    expect(window.rows.map((row) => row.cells.length)).toEqual([4, 3, 2, 1]);
    expect(window.ordered.map((cell) => cell.room)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(window.selected).toMatchObject({ bus: 2, seat: 2, room: 9, sum: 3, state: "current" });
    expect(window.diagonal.map((cell) => cell.room)).toEqual([7, 8, 9, 10]);
    expect(window.ordered.filter((cell) => cell.state === "done")).toHaveLength(8);
    expect(window.ordered.filter((cell) => cell.state === "current")).toHaveLength(1);
    expect(window.ordered.filter((cell) => cell.state === "future")).toHaveLength(1);

    const grid = busGridData(4);
    for (const row of window.rows) {
      const gridRow = grid.rows.find((item) => item.bus === row.bus);
      expect(gridRow).toBeDefined();
      for (const cell of row.cells) {
        const gridCell = gridRow?.cells.find((item) => item.seat === cell.seat);
        expect(gridCell?.room).toBe(cell.room);
        expect(gridCell?.shown).toBe(true);
      }
    }
  });

  test("window handles probe rooms outside the prefix", () => {
    const outside = pairWindow(11);
    expect(outside.selected).toBeNull();
    expect(outside.diagonal).toEqual([]);
    expect(outside.ordered.every((cell) => cell.state === "done")).toBe(true);
  });

  test("witness text proves diagonal completeness and Russian plurals", () => {
    const witness = witnessFor(9);
    expect(witness.pairLabel).toBe("B2·2");
    expect(witness.sumLine).toBe("s = b + n − 1 = 2 + 2 − 1 = 3");
    expect(witness.formulaLine).toBe("T_3 + b + 1 = 6 + 2 + 1 = 9");
    expect(witness.beforeLine).toBe("Перед диагональю уже 6 пар: комнаты 1–6.");
    expect(witness.diagonalLine).toBe("На диагонали s = 3 ровно 4 пары: комнаты 7–10 подряд.");
    expect(witness.nextLine).toBe("Следующая диагональ начинается с комнаты 11.");
    expect(witness.status).toContain("Комната 9 — пара B2·2");
    expect(witness.integerLine).toBe("В нумерации целых: n = 9 − 1 = 8, f(n) = −4.");

    const first = witnessFor(1);
    expect(first.beforeLine).toBe("Перед диагональю пар нет: она первая.");
    expect(first.diagonalLine).toBe("На диагонали s = 0 ровно 1 пара: комната 1.");
    expect(first.nextLine).toBe("Следующая диагональ начинается с комнаты 2.");

    const many = witnessFor(22);
    expect(many.beforeLine).toBe("Перед диагональю уже 21 пара: комнаты 1–21.");
    expect(many.diagonalLine).toBe("На диагонали s = 6 ровно 7 пар: комнаты 22–28 подряд.");
  });

  test("diagonal members list concrete pairs with a safe cap", () => {
    const third = pairDiagonal(3);
    expect(third.total).toBe(4);
    expect(third.truncated).toBe(false);
    expect(third.members).toEqual([
      { bus: 0, seat: 4, room: 7 },
      { bus: 1, seat: 3, room: 8 },
      { bus: 2, seat: 2, room: 9 },
      { bus: 3, seat: 1, room: 10 },
    ]);
    const fourth = pairDiagonal(4);
    expect(fourth.total).toBe(5);
    expect(fourth.members[0]).toEqual({ bus: 0, seat: 5, room: 11 });
    expect(fourth.members[4]).toEqual({ bus: 4, seat: 1, room: 15 });
    const capped = pairDiagonal(6, 3);
    expect(capped.total).toBe(7);
    expect(capped.members).toHaveLength(3);
    expect(capped.truncated).toBe(true);
    expect(capped.members[0].room).toBe(22);
    expect(pairDiagonal(-1).members).toEqual([]);
  });

  test("integer numbering composes with pair rooms into a bijection onto Z", () => {
    expect(pairIntegerOf(1)).toEqual({ n: 0, value: 0 });
    expect(pairIntegerOf(9)).toEqual({ n: 8, value: -4 });
    expect(pairIntegerOf(10)).toEqual({ n: 9, value: 5 });
    expect(pairIntegerOf(0)).toBeNull();
    const values: number[] = [];
    for (let room = 1; room <= 41; room++) {
      const composed = pairIntegerOf(room);
      expect(composed).not.toBeNull();
      if (!composed) continue;
      expect(composed.value).toBe(integerOf(composed.n));
      values.push(composed.value);
    }
    expect(new Set(values).size).toBe(41);
    expect(Math.min(...values)).toBe(-20);
    expect(Math.max(...values)).toBe(20);
  });

  test("room query accepts positive integers and explains invalid input", () => {
    const found = checkRoomQuery("11");
    expect(found.ok).toBe(true);
    if (found.ok) {
      expect(found.state.bus).toBe(0);
      expect(found.state.seat).toBe(5);
      expect(found.state.inWindow).toBe(false);
    }
    const spaced = checkRoomQuery(" 9 ");
    expect(spaced.ok).toBe(true);
    if (spaced.ok) expect(spaced.state.room).toBe(9);
    for (const bad of ["", "0", "-1", "1.5", "abc", "1000001"]) {
      const result = checkRoomQuery(bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
    expect(checkRoomQuery("1000000").ok).toBe(true);
  });
});
