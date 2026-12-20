/* Netlist model and simulator for combinational, high-level and sequential circuits. */

export type NodeKind =
  | "input"
  | "output"
  | "and"
  | "or"
  | "not"
  | "xor"
  | "nand"
  | "nor"
  | "mux2"
  | "ha"
  | "fa"
  | "dff"
  | "dlatch";

export type Bit = 0 | 1;

export interface PortInfo {
  id: string;
  label: string;
}

export interface NodePorts {
  inputs: PortInfo[];
  outputs: PortInfo[];
}

export interface CircuitNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  label: string;
  clock?: boolean;
}

export interface PortRef {
  node: string;
  port: string;
}

export interface Wire {
  id: string;
  from: PortRef;
  to: PortRef;
}

export interface Circuit {
  nodes: CircuitNode[];
  wires: Wire[];
}

export type PortValues = Record<string, Bit>;

export interface MemoryCell {
  q: Bit;
  prevClock: Bit;
}

export interface SimState {
  cells: Record<string, MemoryCell>;
}

export interface SettleResult {
  values: PortValues;
  converged: boolean;
  iterations: number;
}

export interface StepResult {
  state: SimState;
  values: PortValues;
  converged: boolean;
}

export interface TruthRow {
  inputs: Bit[];
  outputs: Bit[];
}

export interface TruthTableResult {
  ok: boolean;
  reason?: string;
  inputs: Array<{ id: string; label: string }>;
  outputs: Array<{ id: string; label: string }>;
  rows: TruthRow[];
}

export interface TraceSignal {
  id: string;
  label: string;
  kind: "input" | "output";
}

export interface TraceSample {
  time: number;
  values: Record<string, Bit>;
}

const PORTS: Record<NodeKind, NodePorts> = {
  input: { inputs: [], outputs: [{ id: "y", label: "Y" }] },
  output: { inputs: [{ id: "a", label: "A" }], outputs: [] },
  not: { inputs: [{ id: "a", label: "A" }], outputs: [{ id: "y", label: "Y" }] },
  and: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  or: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  xor: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  nand: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  nor: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  mux2: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "s", label: "S" },
    ],
    outputs: [{ id: "y", label: "Y" }],
  },
  ha: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    outputs: [
      { id: "s", label: "S" },
      { id: "c", label: "C" },
    ],
  },
  fa: {
    inputs: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "cin", label: "Cin" },
    ],
    outputs: [
      { id: "s", label: "S" },
      { id: "cout", label: "Cout" },
    ],
  },
  dff: {
    inputs: [
      { id: "d", label: "D" },
      { id: "clk", label: "C" },
    ],
    outputs: [
      { id: "q", label: "Q" },
      { id: "qbar", label: "Q̄" },
    ],
  },
  dlatch: {
    inputs: [
      { id: "d", label: "D" },
      { id: "c", label: "C" },
    ],
    outputs: [
      { id: "q", label: "Q" },
      { id: "qbar", label: "Q̄" },
    ],
  },
};

export function nodePorts(kind: NodeKind): NodePorts {
  return PORTS[kind];
}

export function isSequentialKind(kind: NodeKind): boolean {
  return kind === "dff" || kind === "dlatch";
}

export function isCombinational(kind: NodeKind): boolean {
  return !isSequentialKind(kind);
}

export function isCombinationalCircuit(circuit: Circuit): boolean {
  return circuit.nodes.every((node) => isCombinational(node.kind));
}

export function portKey(node: string, port: string): string {
  return `${node}:${port}`;
}

export function cloneCircuit(circuit: Circuit): Circuit {
  return {
    nodes: circuit.nodes.map((node) => ({ ...node })),
    wires: circuit.wires.map((wire) => ({ ...wire, from: { ...wire.from }, to: { ...wire.to } })),
  };
}

export function resetState(circuit: Circuit): SimState {
  const cells: Record<string, MemoryCell> = {};
  for (const node of circuit.nodes) {
    if (isSequentialKind(node.kind)) cells[node.id] = { q: 0, prevClock: 0 };
  }
  return { cells };
}

export function defaultInputs(circuit: Circuit): Record<string, Bit> {
  const inputs: Record<string, Bit> = {};
  for (const node of circuit.nodes) {
    if (node.kind === "input") inputs[node.id] = 0;
  }
  return inputs;
}

function wireMap(circuit: Circuit): Record<string, Wire> {
  const incoming: Record<string, Wire> = {};
  for (const wire of circuit.wires) {
    incoming[`${wire.to.node}:${wire.to.port}`] = wire;
  }
  return incoming;
}

function readInput(values: PortValues, incoming: Record<string, Wire>, node: string, port: string): Bit {
  const wire = incoming[`${node}:${port}`];
  if (!wire) return 0;
  return values[portKey(wire.from.node, wire.from.port)] ?? 0;
}

function bit(value: number): Bit {
  return value ? 1 : 0;
}

function evalComb(kind: NodeKind, inputs: Record<string, Bit>): Record<string, Bit> {
  const a = inputs.a ?? 0;
  const b = inputs.b ?? 0;
  switch (kind) {
    case "not":
      return { y: bit(a ^ 1) };
    case "and":
      return { y: bit(a & b) };
    case "or":
      return { y: bit(a | b) };
    case "xor":
      return { y: bit(a ^ b) };
    case "nand":
      return { y: bit((a & b) ^ 1) };
    case "nor":
      return { y: bit((a | b) ^ 1) };
    case "mux2":
      return { y: bit(inputs.s ? b : a) };
    case "ha":
      return { s: bit(a ^ b), c: bit(a & b) };
    case "fa": {
      const c = inputs.cin ?? 0;
      return { s: bit(a ^ b ^ c), cout: bit((a & b) | (a & c) | (b & c)) };
    }
    default:
      return {};
  }
}

export function settle(circuit: Circuit, inputs: Record<string, Bit>, state: SimState): SettleResult {
  const values: PortValues = {};
  const incoming = wireMap(circuit);
  for (const node of circuit.nodes) {
    if (node.kind === "input") {
      values[portKey(node.id, "y")] = inputs[node.id] ?? 0;
    } else if (node.kind === "dff" || node.kind === "dlatch") {
      const q = state.cells[node.id]?.q ?? 0;
      values[portKey(node.id, "q")] = q;
      values[portKey(node.id, "qbar")] = (q ^ 1) as Bit;
    }
  }

  const maxIterations = 64;
  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    let changed = false;
    for (const node of circuit.nodes) {
      if (node.kind === "input" || node.kind === "output" || isSequentialKind(node.kind)) continue;
      const ports = nodePorts(node.kind);
      const ins: Record<string, Bit> = {};
      for (const port of ports.inputs) {
        ins[port.id] = readInput(values, incoming, node.id, port.id);
      }
      const outs = evalComb(node.kind, ins);
      for (const port of ports.outputs) {
        const key = portKey(node.id, port.id);
        const next = outs[port.id] ?? 0;
        if (values[key] !== next) {
          values[key] = next;
          changed = true;
        }
      }
    }
    if (!changed) return { values, converged: true, iterations: iteration };
  }
  return { values, converged: false, iterations: maxIterations };
}

export function outputValue(circuit: Circuit, values: PortValues, outputNodeId: string): Bit {
  const incoming = wireMap(circuit);
  return readInput(values, incoming, outputNodeId, "a");
}

export function nodeValue(circuit: Circuit, values: PortValues, nodeId: string): Bit {
  const node = circuit.nodes.find((item) => item.id === nodeId);
  if (!node) return 0;
  if (node.kind === "input") return values[portKey(node.id, "y")] ?? 0;
  if (node.kind === "output") return outputValue(circuit, values, node.id);
  const firstOutput = nodePorts(node.kind).outputs[0];
  if (!firstOutput) return 0;
  return values[portKey(node.id, firstOutput.id)] ?? 0;
}

export function stepSequential(circuit: Circuit, inputs: Record<string, Bit>, state: SimState): StepResult {
  const before = settle(circuit, inputs, state);
  const incoming = wireMap(circuit);
  const cells: Record<string, MemoryCell> = { ...state.cells };
  for (const node of circuit.nodes) {
    if (!isSequentialKind(node.kind)) continue;
    const previous = state.cells[node.id] ?? { q: 0 as Bit, prevClock: 0 as Bit };
    if (node.kind === "dff") {
      const d = readInput(before.values, incoming, node.id, "d");
      const clk = readInput(before.values, incoming, node.id, "clk");
      const q = previous.prevClock === 0 && clk === 1 ? d : previous.q;
      cells[node.id] = { q, prevClock: clk };
    } else {
      const d = readInput(before.values, incoming, node.id, "d");
      const c = readInput(before.values, incoming, node.id, "c");
      cells[node.id] = { q: c === 1 ? d : previous.q, prevClock: c };
    }
  }
  const nextState: SimState = { cells };
  const after = settle(circuit, inputs, nextState);
  return { state: nextState, values: after.values, converged: before.converged && after.converged };
}

const TRANSIENT_MIN_SLOTS = 4;
const TRANSIENT_MAX_SLOTS = 6;

function withFreshInputs(
  circuit: Circuit,
  previous: PortValues,
  state: SimState,
  inputs: Record<string, Bit>,
): PortValues {
  const values: PortValues = { ...previous };
  for (const node of circuit.nodes) {
    if (node.kind === "input") values[portKey(node.id, "y")] = inputs[node.id] ?? 0;
    else if (isSequentialKind(node.kind)) {
      const q = state.cells[node.id]?.q ?? 0;
      values[portKey(node.id, "q")] = q;
      values[portKey(node.id, "qbar")] = (q ^ 1) as Bit;
    }
  }
  return values;
}

function propagateLevel(
  circuit: Circuit,
  incoming: Record<string, Wire>,
  previous: PortValues,
  state: SimState,
  inputs: Record<string, Bit>,
): PortValues {
  const values: PortValues = {};
  for (const node of circuit.nodes) {
    if (node.kind === "input") {
      values[portKey(node.id, "y")] = inputs[node.id] ?? 0;
    } else if (isSequentialKind(node.kind)) {
      const q = state.cells[node.id]?.q ?? 0;
      values[portKey(node.id, "q")] = q;
      values[portKey(node.id, "qbar")] = (q ^ 1) as Bit;
    } else if (node.kind !== "output") {
      const ports = nodePorts(node.kind);
      const ins: Record<string, Bit> = {};
      for (const port of ports.inputs) ins[port.id] = readInput(previous, incoming, node.id, port.id);
      const outs = evalComb(node.kind, ins);
      for (const port of ports.outputs) values[portKey(node.id, port.id)] = outs[port.id] ?? 0;
    }
  }
  return values;
}

export interface CircuitSequenceStepResult {
  inputs: Record<string, Bit>;
  values: PortValues;
  converged: boolean;
  /** Выходы по под-слотам переходного процесса; последний слой равен установившемуся значению. */
  outputTransients: Record<string, Bit[]>;
}

export interface CircuitSequenceResult {
  steps: CircuitSequenceStepResult[];
  state: SimState;
}

export function simulateCircuitSequence(
  circuit: Circuit,
  sequence: Array<Record<string, Bit | undefined>>,
): CircuitSequenceResult {
  let state = resetState(circuit);
  const base = defaultInputs(circuit);
  const incoming = wireMap(circuit);
  const depths = nodeDepths(circuit);
  const maxDepth = Math.max(0, ...Object.values(depths));
  const slots = Math.min(TRANSIENT_MAX_SLOTS, Math.max(TRANSIENT_MIN_SLOTS, maxDepth + 1));
  const outputs = circuit.nodes.filter((node) => node.kind === "output");
  let previous = settle(circuit, base, state).values;
  const steps: CircuitSequenceStepResult[] = [];
  for (const raw of sequence) {
    const inputs: Record<string, Bit> = { ...base };
    for (const key of Object.keys(base)) {
      const value = raw[key];
      if (value === 0 || value === 1) inputs[key] = value;
    }
    const oldState = state;
    const result = stepSequential(circuit, inputs, oldState);
    state = result.state;
    const levels: PortValues[] = [withFreshInputs(circuit, previous, oldState, inputs)];
    let current = levels[0];
    for (let level = 1; level < slots - 1; level++) {
      current = propagateLevel(circuit, incoming, current, state, inputs);
      levels.push(current);
    }
    levels.push(result.values);
    const outputTransients: Record<string, Bit[]> = {};
    for (const output of outputs) {
      outputTransients[output.id] = levels.map((values) => readInput(values, incoming, output.id, "a"));
    }
    steps.push({ inputs, values: result.values, converged: result.converged, outputTransients });
    previous = result.values;
  }
  return { steps, state };
}

/* Longest combinational path in gates from inputs or state to every node. */
export function nodeDepths(circuit: Circuit): Record<string, number> {
  const incoming = wireMap(circuit);
  const byId: Record<string, CircuitNode> = {};
  const depths: Record<string, number> = {};
  const pending = new Set<string>();
  for (const node of circuit.nodes) {
    byId[node.id] = node;
    if (node.kind === "input") depths[node.id] = 0;
    else if (isSequentialKind(node.kind)) depths[node.id] = 1;
    else pending.add(node.id);
  }

  const sourceDepth = (nodeId: string, port: string): number | undefined => {
    const wire = incoming[`${nodeId}:${port}`];
    if (!wire) return 0;
    return depths[wire.from.node];
  };

  let changed = true;
  while (changed) {
    changed = false;
    for (const id of Array.from(pending)) {
      const node = byId[id];
      const ports = nodePorts(node.kind);
      let max = 0;
      let ready = true;
      for (const port of ports.inputs) {
        const depth = sourceDepth(id, port.id);
        if (depth === undefined) {
          ready = false;
          break;
        }
        if (depth > max) max = depth;
      }
      if (!ready) continue;
      depths[id] = node.kind === "output" ? max : max + 1;
      pending.delete(id);
      changed = true;
    }
  }

  for (const id of pending) {
    const node = byId[id];
    const ports = nodePorts(node.kind);
    let max = 0;
    for (const port of ports.inputs) {
      const depth = sourceDepth(id, port.id);
      if (depth !== undefined && depth > max) max = depth;
    }
    depths[id] = node.kind === "output" ? max : max + 1;
  }
  return depths;
}

export function buildTruthTable(circuit: Circuit): TruthTableResult {
  const inputs = circuit.nodes.filter((node) => node.kind === "input");
  const outputs = circuit.nodes.filter((node) => node.kind === "output");
  const inputInfos = inputs.map((node) => ({ id: node.id, label: node.label }));
  const outputInfos = outputs.map((node) => ({ id: node.id, label: node.label }));
  if (!isCombinationalCircuit(circuit)) {
    return {
      ok: false,
      reason:
        "В схеме есть память: таблица истинности зависит от предыдущего состояния — смотрите временную диаграмму.",
      inputs: inputInfos,
      outputs: outputInfos,
      rows: [],
    };
  }
  if (inputs.length > 8) {
    return {
      ok: false,
      reason: "Для таблицы истинности доступно не более 8 входов.",
      inputs: inputInfos,
      outputs: outputInfos,
      rows: [],
    };
  }
  if (outputs.length === 0) {
    return {
      ok: false,
      reason: "Добавьте выходной узел, чтобы построить таблицу истинности.",
      inputs: inputInfos,
      outputs: outputInfos,
      rows: [],
    };
  }

  const state = resetState(circuit);
  const rows: TruthRow[] = [];
  const count = 1 << inputs.length;
  for (let mask = 0; mask < count; mask++) {
    const inputMap: Record<string, Bit> = {};
    const bits: Bit[] = [];
    for (let index = 0; index < inputs.length; index++) {
      const bit = ((mask >> (inputs.length - 1 - index)) & 1) as Bit;
      inputMap[inputs[index].id] = bit;
      bits.push(bit);
    }
    const { values } = settle(circuit, inputMap, state);
    const outs = outputs.map((node) => outputValue(circuit, values, node.id));
    rows.push({ inputs: bits, outputs: outs });
  }
  return { ok: true, inputs: inputInfos, outputs: outputInfos, rows };
}

export function traceSignals(circuit: Circuit): TraceSignal[] {
  const inputs = circuit.nodes
    .filter((node) => node.kind === "input")
    .map((node) => ({ id: node.id, label: node.label, kind: "input" as const }));
  const outputs = circuit.nodes
    .filter((node) => node.kind === "output")
    .map((node) => ({ id: node.id, label: node.label, kind: "output" as const }));
  return [...inputs, ...outputs];
}

export function captureTraceSample(
  circuit: Circuit,
  inputs: Record<string, Bit>,
  values: PortValues,
  time: number,
): TraceSample {
  const sample: Record<string, Bit> = {};
  for (const node of circuit.nodes) {
    if (node.kind === "input") sample[node.id] = inputs[node.id] ?? 0;
    else if (node.kind === "output") sample[node.id] = outputValue(circuit, values, node.id);
  }
  return { time, values: sample };
}

export function validateWire(circuit: Circuit, wire: Wire): boolean {
  const fromNode = circuit.nodes.find((node) => node.id === wire.from.node);
  const toNode = circuit.nodes.find((node) => node.id === wire.to.node);
  if (!fromNode || !toNode) return false;
  const fromOk = nodePorts(fromNode.kind).outputs.some((port) => port.id === wire.from.port);
  const toOk = nodePorts(toNode.kind).inputs.some((port) => port.id === wire.to.port);
  return fromOk && toOk;
}
