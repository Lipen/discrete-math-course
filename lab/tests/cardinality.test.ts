import { describe, expect, test } from "bun:test";
import { pluralRu } from "../src/domain/counting";
import {
  busGridData,
  busRoom,
  checkRationalQuery,
  checkRoomQuery,
  DECIMAL_RULE,
  DECIMAL_TRAP,
  decimalDiagonal,
  decimalWitness,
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
  randomDecimalTable,
  rationalAt,
  rationalGroup,
  rationalHeightCount,
  rationalIndex,
  rationalWindow,
  rationalWitness,
  realToUnitInterval,
  reducedFraction,
  sampleDecimalTable,
  stateFor,
  stepDetail,
  unitIntervalToReal,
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

  test("diagram reports occupied rooms and tight viewBox", () => {
    const waiting = stateFor("one", 1, 2);
    expect(waiting.rooms.filter((room) => room.kind === "free").length).toBe(1);
    const svg = hotelSvg(waiting, true);
    expect(svg).toContain('viewBox="0 0 920 222"');
    expect(svg).toContain('aria-label="Схема переезда: занято 9 из 10 комнат, свободно 1"');
    expect(svg).toContain("занято 9 / 10 · свободно 1");

    const done = stateFor("one", 2, 2);
    expect(hotelSvg(done, true)).toContain('aria-label="Схема переезда: занято 10 из 10 комнат, свободно 0"');

    const bus = stateFor("bus", 0, 2);
    expect(hotelSvg(bus, true)).toContain('viewBox="0 0 920 266"');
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
    expect(pluralRu(21, "гость", "гостя", "гостей")).toBe("гость");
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
    expect(witness.formulaLine).toBe("T₃ + b + 1 = 6 + 2 + 1 = 9");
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

describe("Rational enumeration by height", () => {
  test("reduced p/q is unique with positive denominator", () => {
    expect(reducedFraction(2, 4)).toEqual({ p: 1, q: 2 });
    expect(reducedFraction(-2, 2)).toEqual({ p: -1, q: 1 });
    expect(reducedFraction(1, -2)).toEqual({ p: -1, q: 2 });
    expect(reducedFraction(-1, -2)).toEqual({ p: 1, q: 2 });
    expect(reducedFraction(0, -5)).toEqual({ p: 0, q: 1 });
    expect(reducedFraction(0, 0)).toBeNull();
    expect(reducedFraction(1.5, 2)).toBeNull();
    expect(reducedFraction(3, 0)).toBeNull();
  });

  test("height |p| + q groups finite blocks in increasing numerator order", () => {
    const labels: string[] = [];
    for (let index = 0; index < 19; index++) labels.push(rationalAt(index)?.label ?? "");
    expect(labels).toEqual([
      "0/1",
      "−1/1",
      "1/1",
      "−2/1",
      "−1/2",
      "1/2",
      "2/1",
      "−3/1",
      "−1/3",
      "1/3",
      "3/1",
      "−4/1",
      "−3/2",
      "−2/3",
      "−1/4",
      "1/4",
      "2/3",
      "3/2",
      "4/1",
    ]);
    expect(rationalAt(4)).toEqual({ index: 4, p: -1, q: 2, height: 3, label: "−1/2" });
    expect(rationalAt(-1)).toBeNull();
    expect(rationalAt(1.5)).toBeNull();
    expect(rationalHeightCount(1)).toBe(1);
    expect(rationalHeightCount(5)).toBe(8);
    expect(rationalHeightCount(6)).toBe(4);
    expect(rationalHeightCount(0)).toBe(0);
  });

  test("non-coprime cells are skipped and reported with their reduced value", () => {
    const first = rationalGroup(1);
    expect(first).toMatchObject({ count: 1, firstIndex: 0, lastIndex: 0 });
    expect(first?.skipped).toEqual([]);

    const fourth = rationalGroup(4);
    expect(fourth?.terms.map((term) => term.label)).toEqual(["−3/1", "−1/3", "1/3", "3/1"]);
    expect(fourth?.skipped.map((skip) => `${skip.label} = ${skip.reducedLabel}`)).toEqual([
      "−2/2 = −1/1",
      "0/4 = 0/1",
      "2/2 = 1/1",
    ]);
    expect(fourth?.firstIndex).toBe(7);
    expect(fourth?.lastIndex).toBe(10);
    expect(rationalGroup(0)).toBeNull();
  });

  test("index mapping is a bijection and normalizes duplicate fractions", () => {
    for (let index = 0; index < 120; index++) {
      const term = rationalAt(index);
      expect(term).not.toBeNull();
      if (!term) continue;
      expect(term.height).toBe(Math.abs(term.p) + term.q);
      const lookup = rationalIndex(term.p, term.q);
      expect(lookup?.term).toEqual(term);
      expect(lookup?.wasReduced).toBe(false);
    }
    const duplicate = rationalIndex(2, 4);
    expect(duplicate?.term).toEqual({ index: 5, p: 1, q: 2, height: 3, label: "1/2" });
    expect(duplicate?.wasReduced).toBe(true);
    expect(rationalIndex(0, 4)?.term.index).toBe(0);
    expect(rationalIndex(-1, -2)?.term.index).toBe(5);
    expect(rationalIndex(1, 0)).toBeNull();
  });

  test("window table and ordered ribbon agree on the same prefix", () => {
    const window = rationalWindow(5);
    expect(window.groups.map((group) => group.count)).toEqual([1, 2, 4, 4, 8]);
    expect(window.count).toBe(19);
    expect(window.distinct).toBe(19);
    expect(window.contiguous).toBe(true);
    expect(window.skippedCount).toBe(6);
    expect(window.ordered.map((term) => term.index)).toEqual(Array.from({ length: 19 }, (_, i) => i));
    expect(rationalWindow(0).maxHeight).toBe(1);
  });

  test("witness explains height bounds and skipped entries", () => {
    const term = rationalAt(4);
    if (!term) throw new Error("Нет дроби с индексом 4");
    const witness = rationalWitness(term);
    expect(witness.fractionLine).toBe("Дробь −1/2: p = −1, q = 2.");
    expect(witness.heightLine).toBe("Высота h = |p| + q = 1 + 2 = 3.");
    expect(witness.indexLine).toBe("Индекс в перечислении: n = 4 (считаем с нуля).");
    expect(witness.beforeLine).toBe("Перед высотой 3 уже 3 дроби: индексы 0–2.");
    expect(witness.groupLine).toBe("На высоте 3 ровно 4 дроби: индексы 3–6 подряд.");
    expect(witness.skippedLine).toBe("Сократимые записи пропущены: 0/3 = 0/1.");
    expect(witness.nextLine).toBe("Следующая высота начинается с индекса 7.");
    expect(witness.status).toBe("Дробь −1/2 стоит на месте n = 4: высота 3.");

    const zero = rationalAt(0);
    if (!zero) throw new Error("Нет нуля");
    const zeroWitness = rationalWitness(zero);
    expect(zeroWitness.beforeLine).toBe("Перед высотой 1 дробей нет.");
    expect(zeroWitness.groupLine).toBe("На высоте 1 ровно 1 дробь: индекс 0.");

    const fourth = rationalAt(8);
    if (!fourth) throw new Error("Нет дроби с индексом 8");
    const fourthWitness = rationalWitness(fourth);
    expect(fourthWitness.beforeLine).toBe("Перед высотой 4 уже 7 дробей: индексы 0–6.");
    expect(fourthWitness.skippedLine).toBe("Сократимые записи пропущены: −2/2 = −1/1, 0/4 = 0/1, 2/2 = 1/1.");
    expect(fourthWitness.nextLine).toBe("Следующая высота начинается с индекса 11.");
  });

  test("fraction query accepts signed rationals and rejects malformed input", () => {
    const duplicate = checkRationalQuery("2/4");
    expect(duplicate.ok).toBe(true);
    if (duplicate.ok) {
      expect(duplicate.raw).toBe("2/4");
      expect(duplicate.lookup.term.index).toBe(5);
      expect(duplicate.lookup.wasReduced).toBe(true);
    }
    const spaced = checkRationalQuery(" −1 / 2 ");
    expect(spaced.ok).toBe(true);
    if (spaced.ok) expect(spaced.lookup.term.index).toBe(4);
    const integer = checkRationalQuery("3");
    expect(integer.ok).toBe(true);
    if (integer.ok) {
      expect(integer.lookup.term.label).toBe("3/1");
      expect(integer.lookup.term.index).toBe(10);
    }
    const negativeDenominator = checkRationalQuery("1/-2");
    expect(negativeDenominator.ok).toBe(true);
    if (negativeDenominator.ok) expect(negativeDenominator.lookup.term.index).toBe(4);
    for (const bad of ["", "1/0", "1.5", "abc", "1/2/3", "/2", "10001/1"]) {
      const result = checkRationalQuery(bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
  });
});

describe("Decimal Cantor diagonal and interval", () => {
  test("sample rows build 0.44544 by the 4/5 diagonal rule", () => {
    const table = sampleDecimalTable();
    expect(table).toHaveLength(5);
    expect(table.every((row) => row.length === 6)).toBe(true);
    table[0][0] = 9;
    expect(sampleDecimalTable()[0][0]).toBe(5);

    const data = decimalDiagonal(sampleDecimalTable());
    expect(data.rowCount).toBe(5);
    expect(data.colCount).toBe(6);
    expect(data.size).toBe(5);
    expect(data.diagonalDigits).toEqual([5, 7, 4, 3, 5]);
    expect(data.constructedDigits).toEqual([4, 4, 5, 4, 4]);
    expect(data.constructed).toBe("0.44544");
    expect(data.differsAt).toEqual([0, 1, 2, 3, 4]);
    expect(data.allDiffer).toBe(true);
    expect(data.usesOnlyFourFive).toBe(true);
    expect(data.trapFree).toBe(true);
    expect(DECIMAL_RULE).toEqual({ safeDigit: 4, alternateDigit: 5 });
    for (let i = 0; i < data.size; i++) {
      const expected = data.diagonalDigits[i] === 4 ? 5 : 4;
      expect(data.constructedDigits[i]).toBe(expected);
      expect(data.constructedDigits[i]).not.toBe(data.diagonalDigits[i]);
    }
  });

  test("diagonal digit equal to 4 flips to 5 and random lists stay unambiguous", () => {
    const small = decimalDiagonal([
      [4, 1],
      [1, 5],
    ]);
    expect(small.diagonalDigits).toEqual([4, 5]);
    expect(small.constructedDigits).toEqual([5, 4]);
    expect(small.constructed).toBe("0.54");
    expect(small.allDiffer).toBe(true);

    const random = randomDecimalTable(3, 4);
    expect(random).toHaveLength(3);
    expect(random.every((row) => row.length === 4)).toBe(true);
    expect(random.flat().every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 8)).toBe(true);
    expect(randomDecimalTable(0, 0)).toHaveLength(1);
    expect(randomDecimalTable(0, 0)[0]).toHaveLength(1);
  });

  test("witness lists differences and explains the 0.4999 trap", () => {
    const witness = decimalWitness(decimalDiagonal(sampleDecimalTable()));
    expect(witness.constructedLine).toBe("Построено число r = 0.44544….");
    expect(witness.diagonalLine).toBe("Диагональные цифры dᵢᵢ: 5, 7, 4, 3, 5.");
    expect(witness.ruleLine).toBe("Правило: eᵢ = 4, если dᵢᵢ ≠ 4, иначе eᵢ = 5.");
    expect(witness.differenceLines[0]).toBe("Строка 1: e₁ = 4 ≠ 5 = d₁₁");
    expect(witness.differenceLines[2]).toBe("Строка 3: e₃ = 5 ≠ 4 = d₃₃");
    expect(witness.resultLine).toBe("r отличается от каждой строки списка в своём разряде: eᵢ ≠ dᵢᵢ.");
    expect(witness.trapLine).toContain("0.4999… = 0.5000…");
    expect(DECIMAL_TRAP.ambiguous).toBe("0.4999… = 0.5000…");
    expect(DECIMAL_TRAP.danger).toContain("хвостом девяток");
    expect(DECIMAL_TRAP.safe).toContain("4 и 5");
  });

  test("real line and open interval are swapped by the monotone bijection", () => {
    expect(realToUnitInterval(0)).toBe(0.5);
    expect(unitIntervalToReal(0.5)).toBe(0);
    const images = [-3, -1, 0, 1, 3].map((x) => realToUnitInterval(x));
    for (let i = 0; i < images.length; i++) {
      expect(images[i]).toBeGreaterThan(0);
      expect(images[i]).toBeLessThan(1);
      if (i > 0) expect(images[i]).toBeGreaterThan(images[i - 1]);
    }
    for (const x of [-5, -1.5, 0, 2, 7]) {
      const y = realToUnitInterval(x);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(1);
      expect(unitIntervalToReal(y)).toBeCloseTo(x, 9);
    }
    for (const y of [0.1, 0.5, 0.9]) {
      expect(realToUnitInterval(unitIntervalToReal(y))).toBeCloseTo(y, 9);
    }
    expect(realToUnitInterval(Infinity)).toBe(1);
    expect(realToUnitInterval(-Infinity)).toBe(0);
    expect(Number.isNaN(realToUnitInterval(NaN))).toBe(true);
    expect(Number.isNaN(unitIntervalToReal(0))).toBe(true);
    expect(Number.isNaN(unitIntervalToReal(1))).toBe(true);
    expect(Number.isNaN(unitIntervalToReal(-0.2))).toBe(true);
  });
});

describe("Infinite buses grid", () => {
  test("steps through only complete diagonals", () => {
    const state = stateFor("buses", 2, 1);
    expect(state.maxStep).toBe(4);
    expect(state.note).toBe("Диагональ 1: B0·2 → 2, B1·1 → 3.");
  });
});
