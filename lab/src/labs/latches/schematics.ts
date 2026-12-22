/* Schematic layouts for the sequential-memory lab built from circuit primitives. */

import {
  blockPorts,
  type CircuitScene,
  type GateKind,
  gateGeometry,
  type Point,
  type SceneBlock,
  type SceneGate,
  type SceneWire,
  type Signal,
} from "../shared/circuit/geometry";
import type { Bit, Mode, Sample } from "./model";

function bitText(value: Signal): string {
  if (value === "X") return "X";
  return value === 1 || value === true ? "1" : "0";
}

function gate(kind: GateKind, x: number, y: number, w: number, h: number): SceneGate {
  return { kind, x, y, w, h };
}

function wire(points: Point[], value: Signal): SceneWire {
  return { points, value };
}

function hline(x1: number, x2: number, y: number, value: Signal): SceneWire {
  return wire(
    [
      { x: x1, y },
      { x: x2, y },
    ],
    value,
  );
}

function term(x: number, y: number, text: string) {
  return { x, y, text, kind: "term" as const };
}

function small(x: number, y: number, text: string) {
  return { x, y, text, kind: "small" as const };
}

function bitValue(value: Bit | boolean): Signal {
  return value;
}

function srScene(sample: Sample): CircuitScene {
  const g1 = gateGeometry("nor", 250, 54, 66, 44);
  const g2 = gateGeometry("nor", 250, 160, 66, 44);
  const sIn = g1.inputs[0];
  const qFbIn = g1.inputs[1];
  const qbarFbIn = g2.inputs[0];
  const rIn = g2.inputs[1];
  const qbarOut = g1.output;
  const qOut = g2.output;
  const qbarLane = 380;
  const qLane = 410;

  const wires: SceneWire[] = [
    hline(78, sIn.x, sIn.y, bitValue(sample.inputs.s)),
    hline(78, rIn.x, rIn.y, bitValue(sample.inputs.r)),
    hline(qbarOut.x, 560, qbarOut.y, bitValue(sample.qbar)),
    wire(
      [
        { x: qbarLane, y: qbarOut.y },
        { x: qbarLane, y: 142 },
        { x: 232, y: 142 },
        { x: 232, y: qbarFbIn.y },
        { x: qbarFbIn.x, y: qbarFbIn.y },
      ],
      bitValue(sample.qbar),
    ),
    hline(qOut.x, 560, qOut.y, bitValue(sample.q)),
    wire(
      [
        { x: qLane, y: qOut.y },
        { x: qLane, y: 112 },
        { x: 220, y: 112 },
        { x: 220, y: qFbIn.y },
        { x: qFbIn.x, y: qFbIn.y },
      ],
      bitValue(sample.q),
    ),
  ];

  const action =
    sample.inputs.s && sample.inputs.r
      ? "S=R=1: запрещено"
      : sample.inputs.s
        ? "S поднимает Q"
        : sample.inputs.r
          ? "R опускает Q"
          : sample.q === "X"
            ? "S=R=0: гонка"
            : "S=R=0: хранение";
  const feedback =
    !sample.inputs.s && !sample.inputs.r
      ? sample.q === "X"
        ? "обратная связь: гонка"
        : "обратная связь держит Q"
      : null;

  return {
    width: 660,
    height: 270,
    label: "Схема SR-защёлки из двух перекрёстных NOR",
    wires,
    junctions: [
      { x: qbarLane, y: qbarOut.y, value: bitValue(sample.qbar) },
      { x: qLane, y: qOut.y, value: bitValue(sample.q) },
    ],
    gates: [gate("nor", 250, 54, 66, 44), gate("nor", 250, 160, 66, 44)],
    blocks: [],
    labels: [
      term(12, sIn.y + 4, `S = ${bitText(sample.inputs.s)}`),
      term(12, rIn.y + 4, `R = ${bitText(sample.inputs.r)}`),
      term(568, qbarOut.y + 4, `Q̄ = ${bitText(sample.qbar)}`),
      term(568, qOut.y + 4, `Q = ${bitText(sample.q)}`),
      small(250, 42, action),
      ...(feedback ? [small(418, 134, feedback)] : []),
    ],
  };
}

function dlatchScene(sample: Sample): CircuitScene {
  const inv = gateGeometry("not", 156, 120, 44, 36);
  const and1 = gateGeometry("and", 252, 62, 66, 44);
  const and2 = gateGeometry("and", 252, 166, 66, 44);
  const blockX = 402;
  const blockY = 52;
  const blockW = 170;
  const blockH = 116;
  const block = blockPorts(blockX, blockW, [and1.output.y, 140], [and1.output.y, 140]);
  const dIn = and1.inputs[0];
  const cIn = and2.inputs[1];
  const cBranchX = 228;
  const dBranchX = 120;
  const notIn = inv.inputs[0];
  const notOut = inv.output;
  const and1Out = and1.output;
  const and2Out = and2.output;
  const rLaneX = 360;

  const sceneBlock: SceneBlock = {
    x: blockX,
    y: blockY,
    w: blockW,
    h: blockH,
    title: "SR-защёлка",
    sub: "два NOR",
    inputs: block.inputs,
    outputs: block.outputs,
  };

  const wires: SceneWire[] = [
    hline(78, dIn.x, dIn.y, sample.inputs.d),
    wire(
      [
        { x: dBranchX, y: dIn.y },
        { x: dBranchX, y: notIn.y },
        { x: notIn.x, y: notIn.y },
      ],
      sample.inputs.d,
    ),
    wire(
      [
        { x: notOut.x, y: notOut.y },
        { x: 236, y: notOut.y },
        { x: 236, y: and2.inputs[0].y },
        { x: and2.inputs[0].x, y: and2.inputs[0].y },
      ],
      !sample.inputs.d,
    ),
    hline(78, cIn.x, cIn.y, sample.inputs.c),
    wire(
      [
        { x: cBranchX, y: cIn.y },
        { x: cBranchX, y: and1.inputs[1].y },
        { x: and1.inputs[1].x, y: and1.inputs[1].y },
      ],
      sample.inputs.c,
    ),
    hline(and1Out.x, block.inputs[0].x, and1Out.y, sample.sGate),
    wire(
      [
        { x: and2Out.x, y: and2Out.y },
        { x: rLaneX, y: and2Out.y },
        { x: rLaneX, y: block.inputs[1].y },
        { x: block.inputs[1].x, y: block.inputs[1].y },
      ],
      sample.rGate,
    ),
    hline(block.outputs[0].x, 650, block.outputs[0].y, sample.q),
    hline(block.outputs[1].x, 650, block.outputs[1].y, sample.qbar),
  ];

  return {
    width: 760,
    height: 276,
    label: "Схема D-защёлки: два AND, NOT и SR-защёлка",
    wires,
    junctions: [
      { x: dBranchX, y: dIn.y, value: sample.inputs.d },
      { x: cBranchX, y: cIn.y, value: sample.inputs.c },
    ],
    gates: [gate("not", 156, 120, 44, 36), gate("and", 252, 62, 66, 44), gate("and", 252, 166, 66, 44)],
    blocks: [sceneBlock],
    labels: [
      term(12, dIn.y + 4, `D = ${bitText(sample.inputs.d)}`),
      term(12, cIn.y + 4, `C = ${bitText(sample.inputs.c)}`),
      small(338, 76, `S′ = ${bitText(sample.sGate)}`),
      small(338, 210, `R′ = ${bitText(sample.rGate)}`),
      term(658, block.outputs[0].y + 4, `Q = ${bitText(sample.q)}`),
      term(658, block.outputs[1].y + 4, `Q̄ = ${bitText(sample.qbar)}`),
    ],
  };
}

function dffScene(sample: Sample): CircuitScene {
  const inv = gateGeometry("not", 140, 150, 44, 36);
  const masterX = 240;
  const slaveX = 480;
  const blockY = 60;
  const blockW = 160;
  const blockH = 80;
  const master = blockPorts(masterX, blockW, [92, 124], [100]);
  const slave = blockPorts(slaveX, blockW, [100, 124], [100]);
  const notIn = inv.inputs[0];
  const notOut = inv.output;
  const cBranchX = 100;
  const slaveLaneX = 460;

  const blocks: SceneBlock[] = [
    {
      x: masterX,
      y: blockY,
      w: blockW,
      h: blockH,
      title: "Master",
      sub: "D-защёлка",
      inputs: master.inputs,
      outputs: master.outputs,
    },
    {
      x: slaveX,
      y: blockY,
      w: blockW,
      h: blockH,
      title: "Slave",
      sub: "D-защёлка",
      inputs: slave.inputs,
      outputs: slave.outputs,
    },
  ];

  const wires: SceneWire[] = [
    hline(78, master.inputs[0].x, master.inputs[0].y, sample.inputs.d),
    hline(78, cBranchX, 220, sample.inputs.c),
    wire(
      [
        { x: cBranchX, y: 220 },
        { x: cBranchX, y: notIn.y },
        { x: notIn.x, y: notIn.y },
      ],
      sample.inputs.c,
    ),
    wire(
      [
        { x: cBranchX, y: 220 },
        { x: cBranchX, y: 245 },
        { x: slaveLaneX, y: 245 },
        { x: slaveLaneX, y: slave.inputs[1].y },
        { x: slave.inputs[1].x, y: slave.inputs[1].y },
      ],
      sample.inputs.c,
    ),
    wire(
      [
        { x: notOut.x, y: notOut.y },
        { x: 218, y: notOut.y },
        { x: 218, y: master.inputs[1].y },
        { x: master.inputs[1].x, y: master.inputs[1].y },
      ],
      !sample.inputs.c,
    ),
    hline(master.outputs[0].x, slave.inputs[0].x, master.outputs[0].y, sample.master),
    hline(slave.outputs[0].x, 680, slave.outputs[0].y, sample.q),
  ];

  return {
    width: 760,
    height: 290,
    label: "Схема master-slave D-триггера из двух D-защёлок",
    wires,
    junctions: [{ x: cBranchX, y: 220, value: sample.inputs.c }],
    gates: [gate("not", 140, 150, 44, 36)],
    blocks,
    labels: [
      term(12, master.inputs[0].y + 4, `D = ${bitText(sample.inputs.d)}`),
      term(12, 224, `C = ${bitText(sample.inputs.c)}`),
      small(408, 86, `M = ${bitText(sample.master)}`),
      small(196, 140, `C̄ = ${bitText(!sample.inputs.c)}`),
      term(688, slave.outputs[0].y + 4, `Q = ${bitText(sample.q)}`),
    ],
  };
}

export function buildSchematic(mode: Mode, sample: Sample): CircuitScene {
  if (mode === "sr") return srScene(sample);
  if (mode === "dlatch") return dlatchScene(sample);
  return dffScene(sample);
}
