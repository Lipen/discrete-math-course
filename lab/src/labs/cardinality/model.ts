/* Cardinality lab model: Hilbert hotel layouts, integer numbering, diagonal table. */

export const ROOM_COUNT = 10;
export const BUS_ROWS = 4;
export const BUS_SEATS = 4;
export const PAIR_WINDOW_SUM = 3;
export const PAIR_WINDOW_COUNT = ((PAIR_WINDOW_SUM + 1) * (PAIR_WINDOW_SUM + 2)) / 2;
export const MAX_ROOM_QUERY = 1_000_000;
export function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export const COLORS = {
  old: "var(--blue)",
  new: "var(--green)",
  bus: "var(--amber)",
  free: "var(--red)",
} as const;

export type Kind = keyof typeof COLORS;
export type Scenario = "one" | "group" | "bus" | "buses";
export type Tab = "hotel" | "integers" | "diagonal";

function rowColor(row: string): string {
  return row === "old" ? COLORS.old : row === "new" ? COLORS.new : COLORS.bus;
}

export interface Room {
  guest: string;
  kind: Kind;
}

export interface Source {
  row: string;
  label: string;
}

export interface Transfer {
  row: string;
  label: string;
  room: number;
  kind: Kind;
  fromRoom?: number;
  fromIndex?: number;
}

export interface Move {
  label: string;
  room: number;
  kind: Kind;
}

export interface HotelState {
  rooms: Room[];
  sources: Source[];
  arrows: Transfer[];
  note: string;
  localHint: string;
  equationTex: string;
  formulaTex: string;
  calloutText: string;
  maxStep: number;
  currentStep: number;
}

function roomList(n: number): Room[] {
  return Array.from({ length: n }, (_, i): Room => ({ guest: "G" + (i + 1), kind: "old" }));
}

export function stateFor(s: Scenario, currentStep: number, groupSize: number): HotelState {
  const rooms = roomList(ROOM_COUNT);
  let sources: Source[] = [];
  let arrows: Transfer[] = [];
  let note = "";
  let localHint = "";
  let equationTex = "";
  let calloutText = "";
  let formulaTex = "";
  let maxStep = 0;

  if (s === "one") {
    maxStep = 2;
    sources = currentStep === 2 ? [] : [{ row: "new", label: "новый" }];
    localHint = "Все комнаты заняты. Сдвиг освобождает первую комнату.";
    if (currentStep === 0) {
      note = "Комнат и гостей одинаково много. Свободных комнат нет.";
      equationTex = "\\left|\\mathbb{N}\\right| + 1 = \\left|\\mathbb{N}\\right|";
      formulaTex = "g(n) = n + 1";
    } else {
      rooms[0] = { guest: "", kind: currentStep === 1 ? "free" : "new" };
      for (let i = 1; i < ROOM_COUNT; i++) rooms[i] = { guest: "G" + i, kind: "old" };
      for (let i = 1; i < ROOM_COUNT; i++)
        arrows.push({ row: "old", label: "G" + i, fromRoom: i, room: i + 1, kind: "old" });
      if (currentStep === 1) {
        note = "Каждый жилец переезжает на одну комнату вправо. Комната 1 пуста, новый гость ждёт снаружи.";
        equationTex = "\\left|\\mathbb{N}\\right| + 1 = \\left|\\mathbb{N}\\right|";
        formulaTex = "g(n) = n + 1";
      } else {
        rooms[0] = { guest: "новый", kind: "new" };
        const newGuest: Transfer = { row: "new", label: "новый", fromIndex: 0, room: 1, kind: "new" };
        arrows = [newGuest];
        note = "Новый гость занимает комнату 1. Никто не потерян: старый гость n теперь в комнате n+1.";
        equationTex = "\\left|\\mathbb{N}\\right| + 1 = \\left|\\mathbb{N}\\right|";
        formulaTex = "G_n \\mapsto n + 1, \\quad \\text{новый} \\mapsto 1";
      }
    }
    calloutText =
      "В конечном отеле сдвиг не помогает: четыре гостя не помещаются в три комнаты. В бесконечном отеле гостей и комнат одинаково много, поэтому сдвиг освобождает место.";
  } else if (s === "group") {
    maxStep = 2;
    const k = groupSize;
    sources = currentStep < 2 ? Array.from({ length: k }, (_, i) => ({ row: "new", label: "N" + (i + 1) })) : [];
    localHint = "Сдвиг освобождает начало ряда.";
    if (currentStep === 0) {
      const guestForms = k + " " + plural(k, "новый гость", "новых гостя", "новых гостей");
      note = "Все комнаты заняты. Снаружи " + plural(k, "ждёт", "ждут", "ждут") + " " + guestForms + ".";
      equationTex = "\\left|\\mathbb{N}\\right| + " + k + " = \\left|\\mathbb{N}\\right|";
      formulaTex = "g(n) = n + " + k;
    } else if (currentStep === 1) {
      for (let i = 0; i < k; i++) rooms[i] = { guest: "", kind: "free" };
      for (let i = k; i < ROOM_COUNT; i++) rooms[i] = { guest: "G" + (i - k + 1), kind: "old" };
      for (let i = 1; i <= ROOM_COUNT - k; i++)
        arrows.push({ row: "old", label: "G" + i, fromRoom: i, room: i + k, kind: "old" });
      const freeRooms = k + " " + plural(k, "комната", "комнаты", "комнат");
      note =
        "Жильцы сдвигаются вправо. " +
        (k === 1 ? "Первая " + freeRooms + " свободна" : "Первые " + freeRooms + " свободны") +
        ", новые гости ждут снаружи.";
      equationTex = "\\left|\\mathbb{N}\\right| + " + k + " = \\left|\\mathbb{N}\\right|";
      formulaTex = "g(n) = n + " + k;
    } else {
      for (let i = 0; i < k; i++) rooms[i] = { guest: "N" + (i + 1), kind: "new" };
      for (let i = k; i < ROOM_COUNT; i++) rooms[i] = { guest: "G" + (i - k + 1), kind: "old" };
      for (let i = 1; i <= k; i++) {
        const guest: Transfer = { row: "new", label: "N" + i, fromIndex: i - 1, room: i, kind: "new" };
        arrows.push(guest);
      }
      const occupiedRooms = k + " " + plural(k, "комнату", "комнаты", "комнат");
      note = "Новые гости занимают первые " + occupiedRooms + ". Жильцы остаются в сдвинутых комнатах.";
      equationTex = "\\left|\\mathbb{N}\\right| + " + k + " = \\left|\\mathbb{N}\\right|";
      formulaTex = "G_n \\mapsto n + " + k + ", \\quad N_j \\mapsto j";
    }
    calloutText =
      "Сдвиг на конечное k ничего не меняет: натуральный ряд сдвигом на k снова покрывает всё, кроме первых k мест, а эти места заняли новые гости.";
  } else if (s === "bus") {
    maxStep = 2;
    const shown = 5;
    sources = Array.from({ length: shown }, (_, i) => ({ row: "bus", label: "B" + (i + 1) }));
    localHint = "Сначала жильцы переезжают в чётные комнаты, затем пассажиры занимают нечётные.";
    if (currentStep === 0) {
      note = "В отеле заняты все комнаты. У автобуса бесконечно много пассажиров.";
      equationTex = "\\left|\\mathbb{N}\\right| + \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|";
      formulaTex = "G_n \\mapsto 2n, \\quad B_n \\mapsto 2n - 1";
    } else if (currentStep === 1) {
      for (let i = 1; i <= shown; i++) {
        rooms[2 * i - 2] = { guest: "", kind: "free" };
        rooms[2 * i - 1] = { guest: "G" + i, kind: "old" };
        arrows.push({ row: "old", label: "G" + i, fromRoom: i, room: 2 * i, kind: "old" });
      }
      note = "Жильцы переезжают на чётные места: G_n → 2n. Нечётные комнаты свободны, автобус ждёт.";
      equationTex = "\\left|\\mathbb{N}\\right| + \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|";
      formulaTex = "G_n \\mapsto 2n, \\quad B_n \\mapsto 2n - 1";
    } else {
      for (let i = 1; i <= shown; i++) {
        rooms[2 * i - 2] = { guest: "B" + i, kind: "bus" };
        rooms[2 * i - 1] = { guest: "G" + i, kind: "old" };
        arrows.push({ row: "bus", label: "B" + i, fromIndex: i - 1, room: 2 * i - 1, kind: "bus" });
      }
      note = "Пассажиры занимают нечётные комнаты: B_n → 2n − 1. Каждая комната снова занята ровно одним гостем.";
      equationTex = "\\left|\\mathbb{N}\\right| + \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|";
      formulaTex = "G_n \\mapsto 2n, \\quad B_n \\mapsto 2n - 1";
    }
    calloutText =
      "Два счётных множества вместе снова счётны. Новая бесконечность не появилась: чётные и нечётные номера задают две копии N внутри одного N.";
  } else {
    maxStep = BUS_ROWS + BUS_SEATS - 1;
    localHint = "Автобусов счётно много. Каждая пара (автобус, место) получает свой номер комнаты.";
    sources = [];
    if (currentStep === 0) {
      note = "Ничего не размещено.";
    } else {
      const diagonal = currentStep - 1;
      const pairs: string[] = [];
      for (let bus = 0; bus < BUS_ROWS; bus++) {
        for (let seat = 1; seat <= BUS_SEATS; seat++) {
          if (bus + seat - 1 === diagonal) pairs.push("B" + bus + "·" + seat + " → " + busRoom(bus, seat));
        }
      }
      note = "Диагональ " + diagonal + ": " + pairs.join(", ") + ".";
    }
    equationTex = "\\left|\\mathbb{N}\\right| \\times \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|";
    formulaTex = "\\operatorname{room}(b,n) = \\frac{s(s+1)}{2} + b + 1, \\quad s = b+n-1";
    calloutText =
      "Старых жильцов можно отправить в чётные комнаты, а пары (автобус, место) в нечётные. Счётное объединение счётных множеств счётно: диагональная нумерация превращает двумерную таблицу в один список.";
  }

  return {
    rooms,
    sources,
    arrows,
    note,
    localHint,
    equationTex,
    formulaTex,
    calloutText,
    maxStep,
    currentStep,
  };
}

function sourceY(row: string): number {
  return row === "bus" ? 268 : 222;
}

function sourceX(index: number): number {
  return 88 + index * 148;
}

function roomX(index: number): number {
  return 32 + index * 87;
}

function summaryLabel(arrows: Transfer[]): string {
  const deltas = arrows.map((arrow) => arrow.room - (arrow.fromRoom ?? 0));
  if (deltas.every((delta) => delta === deltas[0])) return `Gₙ → n + ${deltas[0]}`;
  if (arrows.every((arrow) => arrow.room === 2 * (arrow.fromRoom ?? 0))) return "Gₙ → 2n";
  return "старые жильцы";
}

export function hotelSvg(state: HotelState, reduceMotion: boolean): string {
  const parts: string[] = [];
  parts.push('<svg class="hotel-svg" viewBox="0 0 920 380" role="img" aria-label="Схема переезда гостей в отеле">');
  parts.push("<defs>");
  for (const kind of ["old", "new", "bus"] as const) {
    parts.push(
      '<marker id="hotel-arrow-' +
        kind +
        '" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="' +
        COLORS[kind] +
        '"></path></marker>',
    );
  }
  parts.push("</defs>");
  parts.push(
    '<rect x="16" y="12" width="888" height="100" rx="14" fill="#fcfbf8" stroke="#d9d3c6" stroke-width="1.2"></rect>',
  );
  parts.push('<text x="30" y="31" font-size="10" font-weight="700" letter-spacing=".12em" fill="#5e6a75">ОТЕЛЬ</text>');

  for (let i = 0; i < state.rooms.length; i++) {
    const room = state.rooms[i];
    const x = roomX(i);
    const isFree = room.kind === "free";
    const fill = isFree ? "#fff5f3" : room.kind === "new" ? "#e3f2eb" : room.kind === "bus" ? "#faeed9" : "#ffffff";
    const stroke = isFree
      ? COLORS.free
      : room.kind === "new"
        ? COLORS.new
        : room.kind === "bus"
          ? COLORS.bus
          : "#cfc7b8";
    parts.push('<g class="h-room">');
    parts.push(
      '<rect x="' +
        x +
        '" y="40" width="74" height="58" rx="9" fill="' +
        fill +
        '" stroke="' +
        stroke +
        '" stroke-width="1.4"' +
        (isFree ? ' stroke-dasharray="5 4"' : "") +
        "></rect>",
    );
    parts.push(
      '<text x="' +
        (x + 37) +
        '" y="57" text-anchor="middle" font-size="9" fill="#5e6a75">комната ' +
        (i + 1) +
        "</text>",
    );
    parts.push(
      '<text x="' +
        (x + 37) +
        '" y="80" text-anchor="middle" font-size="12" font-weight="700" fill="' +
        (isFree ? COLORS.free : "#18222d") +
        '">' +
        (isFree ? "пусто" : room.guest) +
        "</text>",
    );
    parts.push("</g>");
  }

  const oldArrows = state.arrows.filter((arrow) => arrow.fromRoom !== undefined);
  const newArrows = state.arrows.filter((arrow) => arrow.fromRoom === undefined);
  const rows: Record<string, Source[]> = {};
  for (const source of state.sources) {
    if (!rows[source.row]) rows[source.row] = [];
    rows[source.row].push(source);
  }

  const externalRows = new Set(state.sources.map((source) => source.row));
  const entryKeys = new Set<string>();
  for (const arrow of newArrows) {
    externalRows.add(arrow.row);
    const rowSources = rows[arrow.row] || [];
    let fromIndex = arrow.fromIndex;
    if (fromIndex === undefined) fromIndex = rowSources.findIndex((source) => source.label === arrow.label);
    if (fromIndex >= 0 && !rowSources[fromIndex]) entryKeys.add(arrow.row + ":" + fromIndex);
  }

  const sourceParts: string[] = [];
  for (const rowName of externalRows) {
    const y = sourceY(rowName);
    const label = rowName === "bus" ? "автобус" : "снаружи";
    sourceParts.push('<text x="14" y="' + (y + 21) + '" font-size="10" fill="#5e6a75">' + label + "</text>");
    (rows[rowName] || []).forEach((source, index) => {
      const x = sourceX(index);
      const fill = rowName === "bus" ? "#faeed9" : "#e3f2eb";
      const stroke = rowColor(rowName);
      sourceParts.push(
        '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="72" height="34" rx="7" fill="' +
          fill +
          '" stroke="' +
          stroke +
          '" stroke-width="1.1"></rect>',
      );
      sourceParts.push(
        '<text x="' +
          (x + 36) +
          '" y="' +
          (y + 21) +
          '" text-anchor="middle" font-size="11" font-weight="700" fill="#18222d">' +
          source.label +
          "</text>",
      );
    });
    for (const key of entryKeys) {
      if (!key.startsWith(rowName + ":")) continue;
      const index = Number(key.split(":")[1]);
      const x = sourceX(index);
      sourceParts.push(
        '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="72" height="34" rx="7" fill="#fff" stroke="' +
          rowColor(rowName) +
          '" stroke-width="1" stroke-dasharray="4 4" opacity=".55"></rect>',
      );
      sourceParts.push(
        '<text x="' +
          (x + 36) +
          '" y="' +
          (y + 21) +
          '" text-anchor="middle" font-size="10" fill="#5e6a75">вход</text>',
      );
    }
  }

  const arrowParts: string[] = [];
  const addArrow = (path: string, kind: Kind, token: string, extraClass = "") => {
    arrowParts.push(
      '<path class="hotel-arrow' +
        (extraClass ? " " + extraClass : "") +
        '" pathLength="1" d="' +
        path +
        '" stroke="' +
        COLORS[kind] +
        '" marker-end="url(#hotel-arrow-' +
        kind +
        ')"></path>',
    );
    if (!reduceMotion) {
      arrowParts.push(
        '<g class="hotel-token" aria-hidden="true"><circle r="8" fill="' +
          COLORS[kind] +
          '"></circle><text x="0" y="3" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' +
          token +
          '</text><animateMotion dur="0.9s" begin="0s" fill="freeze" path="' +
          path +
          '"></animateMotion><animate attributeName="opacity" values="1;1;0" keyTimes="0;0.9;1" dur="1s" fill="freeze"></animate></g>',
      );
    }
  };

  if (oldArrows.length > 0) {
    const firstSource = Math.min(...oldArrows.map((arrow) => arrow.fromRoom ?? 1));
    const lastTarget = Math.max(...oldArrows.map((arrow) => arrow.room));
    const x1 = roomX(firstSource - 1) + 37;
    const x2 = roomX(lastTarget - 1) + 37;
    const lane = 132;
    const path = `M ${x1} 98 L ${x1} ${lane} L ${x2} ${lane} L ${x2} 102`;
    addArrow(path, oldArrows[0].kind, "G", "hotel-summary-arrow");
    arrowParts.push(
      '<text class="hotel-summary-label" x="' +
        (x1 + x2) / 2 +
        '" y="' +
        (lane - 7) +
        '" text-anchor="middle" font-size="10" fill="#5e6a75">' +
        summaryLabel(oldArrows) +
        "</text>",
    );
  }

  for (const arrow of newArrows) {
    const rowSources = rows[arrow.row] || [];
    let fromIndex = arrow.fromIndex;
    if (fromIndex === undefined) fromIndex = rowSources.findIndex((source) => source.label === arrow.label);
    if (fromIndex < 0) continue;
    const x1 = sourceX(fromIndex) + 36;
    const y1 = sourceY(arrow.row);
    const x2 = roomX(arrow.room - 1) + 37;
    const y2 = 100;
    const path = `M ${x1} ${y1} L ${x2} ${y2}`;
    const token = arrow.label === "новый" ? "N" : arrow.label;
    addArrow(path, arrow.kind, token, "hotel-input-arrow");
  }

  parts.push('<text x="900" y="80" text-anchor="middle" font-size="20" fill="#5e6a75">…</text>');
  parts.push(arrowParts.join(""));
  parts.push(sourceParts.join(""));
  parts.push("</svg>");
  return parts.join("");
}

export function busRoom(bus: number, seat: number): number {
  const s = bus + seat - 1;
  return (s * (s + 1)) / 2 + bus + 1;
}

export interface BusCellData {
  seat: number;
  room: number;
  shown: boolean;
  current: boolean;
}

export interface BusRoomData {
  room: number;
  assigned: boolean;
  current: boolean;
  label: string;
}

export interface BusGridData {
  rows: Array<{ bus: number; cells: BusCellData[] }>;
  rooms: BusRoomData[];
}

export function busGridData(step: number): BusGridData {
  const diagonal = step - 1;
  const assignment = new Map<number, { label: string; sum: number }>();
  for (let bus = 0; bus < BUS_ROWS; bus++) {
    for (let seat = 1; seat <= BUS_SEATS; seat++) {
      assignment.set(busRoom(bus, seat), { label: "B" + bus + "·" + seat, sum: bus + seat - 1 });
    }
  }

  const rows: BusGridData["rows"] = [];
  for (let bus = 0; bus < BUS_ROWS; bus++) {
    const cells: BusCellData[] = [];
    for (let seat = 1; seat <= BUS_SEATS; seat++) {
      const room = busRoom(bus, seat);
      const sum = bus + seat - 1;
      cells.push({
        seat,
        room,
        shown: step > 0 && sum <= diagonal,
        current: step > 0 && sum === diagonal,
      });
    }
    rows.push({ bus, cells });
  }

  const rooms: BusRoomData[] = [];
  for (let room = 1; room <= 10; room++) {
    const info = assignment.get(room);
    const assigned = step > 0 && info !== undefined && info.sum <= diagonal;
    const current = assigned && info !== undefined && info.sum === diagonal;
    rooms.push({
      room,
      assigned,
      current,
      label: assigned && info ? info.label : "…",
    });
  }

  return { rows, rooms };
}

export function movesFor(state: HotelState, scenario: Scenario, step: number): Move[] {
  if (scenario === "buses" && step > 0) {
    const diagonal = step - 1;
    const moves: Move[] = [];
    for (let bus = 0; bus < BUS_ROWS; bus++) {
      for (let seat = 1; seat <= BUS_SEATS; seat++) {
        if (bus + seat - 1 === diagonal) {
          moves.push({ label: "B" + bus + "·" + seat, room: busRoom(bus, seat), kind: "bus" });
        }
      }
    }
    return moves;
  }
  return state.arrows.map((arrow) => ({ label: arrow.label, room: arrow.room, kind: arrow.kind }));
}

export function stepTitle(scenario: Scenario, index: number): string {
  if (scenario === "buses") return index === 0 ? "Старт" : "Диагональ " + (index - 1);
  if (scenario === "bus") return ["Занято", "Чётные", "Нечётные"][index] ?? "";
  return ["Занято", "Сдвиг", "Заселение"][index] ?? "";
}

export function stepDetail(scenario: Scenario, groupSize: number, index: number): string {
  if (scenario === "one") {
    return ["свободных комнат нет", "жилец n переезжает в n+1", "новый гость в комнате 1"][index] ?? "";
  }
  if (scenario === "group") {
    return (
      [
        "снаружи " + groupSize + " " + plural(groupSize, "гость", "гостя", "гостей"),
        "сдвиг на " + groupSize,
        "первые " + groupSize + " " + plural(groupSize, "комната", "комнаты", "комнат") + " заняты",
      ][index] ?? ""
    );
  }
  if (scenario === "bus") {
    return ["автобус ждёт", "жильцы в чётные: G_n → 2n", "пассажиры в нечётные: B_n → 2n − 1"][index] ?? "";
  }
  return index === 0 ? "ничего не размещено" : "пары диагонали получают комнаты";
}

export function integerOf(n: number): number {
  if (n === 0) return 0;
  return n % 2 === 1 ? (n + 1) / 2 : -n / 2;
}

function triangular(n: number): number {
  return (n * (n + 1)) / 2;
}

export interface PairCoord {
  bus: number;
  seat: number;
  room: number;
  sum: number;
}

export function pairFromRoom(room: number): PairCoord | null {
  if (!Number.isInteger(room) || room < 1) return null;
  let sum = Math.floor((Math.sqrt(8 * room - 1) - 1) / 2);
  while (triangular(sum) >= room) sum -= 1;
  while (triangular(sum + 1) < room) sum += 1;
  const bus = room - triangular(sum) - 1;
  const seat = sum - bus + 1;
  return { bus, seat, room, sum };
}

export interface PairingState {
  room: number;
  bus: number;
  seat: number;
  sum: number;
  before: number;
  diagonalSize: number;
  diagonalFirstRoom: number;
  diagonalLastRoom: number;
  inWindow: boolean;
}

export function pairingState(room: number): PairingState | null {
  const pair = pairFromRoom(room);
  if (!pair) return null;
  const before = triangular(pair.sum);
  return {
    room: pair.room,
    bus: pair.bus,
    seat: pair.seat,
    sum: pair.sum,
    before,
    diagonalSize: pair.sum + 1,
    diagonalFirstRoom: before + 1,
    diagonalLastRoom: before + pair.sum + 1,
    inWindow: pair.sum <= PAIR_WINDOW_SUM,
  };
}

export type PairCellState = "done" | "current" | "future";

export interface PairWindowCell {
  bus: number;
  seat: number;
  room: number;
  sum: number;
  state: PairCellState;
  onDiagonal: boolean;
}

export interface PairWindow {
  maxSum: number;
  count: number;
  rows: Array<{ bus: number; cells: PairWindowCell[] }>;
  ordered: PairWindowCell[];
  diagonal: PairWindowCell[];
  selected: PairWindowCell | null;
  distinct: number;
  contiguous: boolean;
}

export function pairWindow(selectedRoom: number): PairWindow {
  const selectedState = pairingState(selectedRoom);
  const selectedSum = selectedState?.inWindow ? selectedState.sum : null;
  const rows: PairWindow["rows"] = [];
  const ordered: PairWindowCell[] = [];

  for (let bus = 0; bus < BUS_ROWS; bus++) {
    const cells: PairWindowCell[] = [];
    for (let seat = 1; seat <= BUS_SEATS; seat++) {
      const sum = bus + seat - 1;
      if (sum > PAIR_WINDOW_SUM) continue;
      const room = busRoom(bus, seat);
      const state: PairCellState = !selectedState
        ? "future"
        : !selectedState.inWindow
          ? "done"
          : room < selectedState.room
            ? "done"
            : room === selectedState.room
              ? "current"
              : "future";
      const cell: PairWindowCell = {
        bus,
        seat,
        room,
        sum,
        state,
        onDiagonal: selectedSum !== null && sum === selectedSum,
      };
      cells.push(cell);
      ordered.push(cell);
    }
    rows.push({ bus, cells });
  }

  ordered.sort((a, b) => a.room - b.room);
  const distinct = new Set(ordered.map((cell) => cell.room)).size;
  const contiguous = ordered.every((cell, index) => cell.room === index + 1);
  const selected = ordered.find((cell) => cell.room === selectedRoom) ?? null;
  const diagonal = ordered.filter((cell) => cell.onDiagonal);

  return {
    maxSum: PAIR_WINDOW_SUM,
    count: ordered.length,
    rows,
    ordered,
    diagonal,
    selected,
    distinct,
    contiguous,
  };
}

export interface PairDiagonalMember {
  bus: number;
  seat: number;
  room: number;
}

export interface PairDiagonalData {
  sum: number;
  total: number;
  members: PairDiagonalMember[];
  truncated: boolean;
}

export function pairDiagonal(sum: number, limit = 8): PairDiagonalData {
  if (!Number.isInteger(sum) || sum < 0) {
    return { sum, total: 0, members: [], truncated: false };
  }
  const total = sum + 1;
  const cap = Math.max(0, Math.min(Number.isFinite(limit) ? Math.floor(limit) : total, total));
  const members: PairDiagonalMember[] = [];
  for (let bus = 0; bus < cap; bus++) {
    const seat = sum - bus + 1;
    members.push({ bus, seat, room: busRoom(bus, seat) });
  }
  return { sum, total, members, truncated: cap < total };
}

export interface PairInteger {
  n: number;
  value: number;
}

export function pairIntegerOf(room: number): PairInteger | null {
  if (!Number.isInteger(room) || room < 1) return null;
  const n = room - 1;
  return { n, value: integerOf(n) };
}

export interface PairingWitness {
  pairLabel: string;
  sumLine: string;
  formulaLine: string;
  beforeLine: string;
  diagonalLine: string;
  nextLine: string;
  status: string;
  integerLine: string;
}

export function pairingWitness(state: PairingState): PairingWitness {
  const pairs = (n: number) => `${n} ${plural(n, "пара", "пары", "пар")}`;
  const pairLabel = `B${state.bus}·${state.seat}`;
  const sumLine = `s = b + n − 1 = ${state.bus} + ${state.seat} − 1 = ${state.sum}`;
  const formulaLine = `T_${state.sum} + b + 1 = ${state.before} + ${state.bus} + 1 = ${state.room}`;
  const beforeLine =
    state.before === 0
      ? "Перед диагональю пар нет: она первая."
      : `Перед диагональю уже ${pairs(state.before)}: комнаты 1–${state.before}.`;
  const diagonalLine =
    state.diagonalSize === 1
      ? `На диагонали s = ${state.sum} ровно 1 пара: комната ${state.diagonalFirstRoom}.`
      : `На диагонали s = ${state.sum} ровно ${pairs(state.diagonalSize)}: комнаты ${state.diagonalFirstRoom}–${state.diagonalLastRoom} подряд.`;
  const nextLine = `Следующая диагональ начинается с комнаты ${state.diagonalLastRoom + 1}.`;
  const status = `Комната ${state.room} — пара ${pairLabel}: s = ${state.sum}.`;
  const integer = pairIntegerOf(state.room);
  const signed = integer && integer.value < 0 ? `−${Math.abs(integer.value)}` : String(integer?.value ?? "");
  const integerLine = integer ? `В нумерации целых: n = ${state.room} − 1 = ${integer.n}, f(n) = ${signed}.` : "";
  return { pairLabel, sumLine, formulaLine, beforeLine, diagonalLine, nextLine, status, integerLine };
}

export type RoomQueryResult = { ok: true; state: PairingState } | { ok: false; error: string };

export function checkRoomQuery(raw: string): RoomQueryResult {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) {
    return { ok: false, error: "Номер комнаты — целое число от 1 до 1 000 000." };
  }
  const room = Number(text);
  if (!Number.isSafeInteger(room) || room < 1 || room > MAX_ROOM_QUERY) {
    return { ok: false, error: "Номер комнаты — целое число от 1 до 1 000 000." };
  }
  const state = pairingState(room);
  if (!state) return { ok: false, error: "Номер комнаты — целое число от 1 до 1 000 000." };
  return { ok: true, state };
}

export function makeDiagonalTable(): number[][] {
  const table: number[][] = [];
  for (let i = 0; i < 5; i++) {
    const row: number[] = [];
    for (let j = 0; j < 6; j++) row.push(Math.random() < 0.5 ? 0 : 1);
    table.push(row);
  }
  return table;
}

export interface ArithmeticRow {
  tex: string;
  label: string;
  target: Scenario | "diagonal";
}

export const ARITHMETIC_ROWS: ArithmeticRow[] = [
  { tex: "\\left|\\mathbb{N}\\right| + 1 = \\left|\\mathbb{N}\\right|", label: "один гость", target: "one" },
  {
    tex: "\\left|\\mathbb{N}\\right| + k = \\left|\\mathbb{N}\\right|",
    label: "конечная группа",
    target: "group",
  },
  {
    tex: "\\left|\\mathbb{N}\\right| + \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|",
    label: "бесконечный автобус",
    target: "bus",
  },
  {
    tex: "\\left|\\mathbb{N}\\right| \\times \\left|\\mathbb{N}\\right| = \\left|\\mathbb{N}\\right|",
    label: "бесконечно много автобусов",
    target: "buses",
  },
  {
    tex: "2^{\\left|\\mathbb{N}\\right|} > \\left|\\mathbb{N}\\right|",
    label: "диагональ Кантора",
    target: "diagonal",
  },
];
