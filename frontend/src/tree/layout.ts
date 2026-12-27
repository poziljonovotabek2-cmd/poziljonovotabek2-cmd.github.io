/**
 * Geometry for the decision tree.
 *
 * Every skill and every project is one continuous fibre running from the root
 * to its own leaf or fruit, so the thickness of the trunk and of each branch
 * is the number of things on it.
 *
 * Both layouts are pure functions of the stage size and `grown`, a 0..1 value
 * per branch. Animating a choice is just moving those numbers.
 */
import type { Branch } from "../content";

export interface Organ { x: number; y: number; angle: number; scale: number }
export interface Fibre extends Organ { key: string; branch: number; kind: "skill" | "project"; index: number; d: string }
export interface Point { x: number; y: number }
export interface SkillLabel extends Point { side: "left" | "right" }
export interface BranchLayout {
  label: Point;
  /** Pointer target over the whole branch. */
  area: { x: number; y: number; w: number; h: number };
  skills: SkillLabel[];
  projects: Point[];
  question: Point;
}
export interface TreeLayout { mode: "crown" | "vine"; height: number; fibres: Fibre[]; branches: BranchLayout[]; rootQuestion: Point }

const CROWN_MIN_WIDTH = 680;
/** Share of the stage between the first and the last resting branch. */
const SPREAD = 0.72;

// shortcut: label widths are estimated from their length and script, measure them if a wider script overlaps.
const labelWidth = (b: Branch) => b.label.length * (/\p{Script=Cyrillic}/u.test(b.label) ? 10.4 : 8.8) + 36;

/** Whether the upright tree has room for its labels, which are HTML and grow with the text size `u`. */
export function fitsCrown(branches: Branch[], W: number, u: number): boolean {
  const w = W / u;
  const projects = Math.max(0, ...branches.map((b) => b.leaves.length));
  const labels = branches.map(labelWidth);
  const gap = (w * SPREAD) / Math.max(1, branches.length - 1);
  return w >= CROWN_MIN_WIDTH && w * 0.8 >= projects * (projects > 2 ? 166 : 188) && labels.every((l, i) => i === 0 || (l + labels[i - 1]!) / 2 + 8 <= gap);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const f = (n: number) => n.toFixed(1);

/** [x0,y0, then six numbers per cubic] */
function toPath(p: number[]): string {
  let d = `M${f(p[0]!)} ${f(p[1]!)}`;
  for (let i = 2; i < p.length; i += 6) d += `C${p.slice(i, i + 6).map(f).join(" ")}`;
  return d;
}
/** A cubic that leaves and arrives vertically. */
const rise = (x0: number, y0: number, x1: number, y1: number) => {
  const m = (y0 + y1) / 2;
  return [x0, m, x1, m, x1, y1];
};
const line = (x0: number, y0: number, x1: number, y1: number) => [
  lerp(x0, x1, 1 / 3), lerp(y0, y1, 1 / 3), lerp(x0, x1, 2 / 3), lerp(y0, y1, 2 / 3), x1, y1,
];

const sizeOf = (b: Branch) => b.skills.length + b.leaves.length;

/** Resting x (0..1) of every branch when `chosen` is the one being followed. */
function spreadAround(chosen: number, n: number): number[] {
  const left = chosen;
  const right = n - 1 - chosen;
  const centre = 0.5 + (left - right) * 0.04;
  // The nearest neighbour stays 0.28 away, clear of the chosen branch's skill labels.
  const stepL = Math.min(0.2, (centre - 0.38) / Math.max(1, left - 1));
  const stepR = Math.min(0.2, (0.62 - centre) / Math.max(1, right - 1));
  return Array.from({ length: n }, (_, i) => {
    if (i === chosen) return centre;
    return i < chosen ? 0.1 + i * stepL : 0.9 - (n - 1 - i) * stepR;
  });
}

/** Wide screens: the tree grows up from the ground. */
export function crown(branches: Branch[], W: number, H: number, grown: number[]): TreeLayout {
  const n = branches.length;
  const idle = 1 - Math.min(1, sum(grown));
  const mid = (n - 1) / 2;
  const total = sum(branches.map(sizeOf));
  const splitY = H * 0.83;
  const groundY = H - 30;
  const trunkGap = Math.min(3, 74 / Math.max(1, total));
  /** Shrinks resting crowns when there are too many branches for full-size ones. */
  const room = n > 1 ? Math.min(1, Math.max(0.45, (W * SPREAD) / (n - 1) / 230)) : 1;
  const spreads = branches.map((_, i) => spreadAround(i, n));

  const fibres: Fibre[] = [];
  const out: BranchLayout[] = [];
  let order = 0;

  branches.forEach((b, i) => {
    const on = grown[i] ?? 0;
    const off = 1 - idle - on;
    const blend = (rest: number, chosen: number, aside: number) => rest * idle + chosen * on + aside * off;

    const fromMid = n > 1 ? (i - mid) / Math.max(1, mid) : 0;
    let nx = W * (0.5 + (fromMid * SPREAD) / 2) * idle;
    grown.forEach((g, j) => (nx += W * (spreads[j]?.[i] ?? 0.5) * g));
    const chosenIdx = grown.indexOf(Math.max(...grown));
    // Outer branches leave the trunk first, so bundles never cross.
    const beyond = i < chosenIdx ? i : n - 1 - i;
    const ny = blend(H * (0.6 + Math.abs(fromMid) * 0.03), H * 0.655, H * Math.max(0.6, 0.76 - 0.075 * beyond));
    const topY = blend(H * (0.2 + Math.abs(fromMid) * 0.075), Math.max(204, H * 0.23), ny - 62);
    const lean = fromMid * 26 * idle;
    const stemX = (y: number) => nx + lean * Math.pow((ny - y) / Math.max(1, ny - topY), 2);

    const size = sizeOf(b);
    const ns = b.skills.length;
    const lefts = Math.ceil(ns / 2);
    const gap = Math.min(3, 40 / Math.max(1, size));
    const firstRow = ny - blend(44, 52, 22);

    const add = (kind: Fibre["kind"], index: number, slot: number, peelY: number, organ: Organ, side: -1 | 0 | 1) => {
      const trunkX = W / 2 + (order + slot - (total - 1) / 2) * trunkGap;
      const off2 = (slot - (size - 1) / 2) * gap;
      const bx = nx + off2;
      const sx = stemX(peelY) + off2;
      const rootT = (order + slot) / Math.max(1, total - 1) - 0.5;
      const rootX = W / 2 + Math.sign(rootT) * Math.pow(Math.abs(rootT) * 2, 1.4) * Math.min(170, W * 0.2) + rootT * 30;
      const p = [rootX, H + 6, ...rise(rootX, H + 6, trunkX, groundY - 34), ...line(trunkX, groundY - 34, trunkX, splitY), ...rise(trunkX, splitY, bx, ny)];
      p.push(bx, lerp(ny, peelY, 0.45), sx - (sx - bx) * 0.35, lerp(ny, peelY, 0.7), sx, peelY);
      if (side === 0) p.push(...rise(sx, peelY, organ.x, organ.y));
      else p.push(sx, peelY - Math.abs(peelY - organ.y) * 0.7, lerp(sx, organ.x, 0.45), organ.y + (peelY - organ.y) * 0.25, organ.x, organ.y);
      fibres.push({ key: `${b.id}:${kind}:${index}`, branch: i, kind, index, d: toPath(p), ...organ });
    };

    const labels: SkillLabel[] = [];
    b.skills.forEach((_, k) => {
      const side = k % 2 === 0 ? -1 : 1;
      const t = ns > 1 ? k / (ns - 1) : 0.5;
      const peelY = lerp(firstRow, topY + blend(12, 34, 6), t);
      const reach = blend((34 + 26 * Math.sin(Math.PI * (0.25 + t * 0.6))) * room, 40, 12);
      const lift = blend(24, 16, 8);
      const tilt = blend(34 + t * 16, 14, 34);
      const x = stemX(peelY) + side * reach;
      const y = peelY - lift;
      const slot = side < 0 ? k / 2 : size - 1 - (k - 1) / 2;
      add("skill", k, slot, peelY, { x, y, angle: side > 0 ? -tilt : 180 + tilt, scale: blend((1.5 - t * 0.25) * room, 1, 0.5) }, side);
      labels.push({ x: x + side * 42, y: y - 8, side: side < 0 ? "left" : "right" });
    });

    const m = b.leaves.length;
    const projects: Point[] = [];
    b.leaves.forEach((_, j) => {
      const from = j - (m - 1) / 2;
      const x = stemX(topY) + from * blend(58, Math.min(196, (W * 0.8) / Math.max(1, m)), 18);
      const y = topY - blend(46, 62, 16);
      add("project", j, lefts + j, topY, { x, y, angle: from * 14 * idle, scale: blend(1.15, 1.35, 0.5) }, 0);
      projects.push({ x, y });
    });

    // A long label may lean out of the stage, but not as far as the text beside it.
    const reach = Math.min(W / 2, labelWidth(b) / 2 - 20);
    out.push({
      label: { x: Math.min(W - reach, Math.max(reach, nx)), y: ny },
      area: { x: nx - blend(W * 0.15, W * 0.2, 62), y: topY - 70, w: blend(W * 0.3, W * 0.4, 124), h: ny - topY + 90 },
      skills: labels,
      projects,
      question: { x: stemX(topY), y: topY - 26 },
    });
    order += size;
  });

  return { mode: "crown", height: H, fibres, branches: out, rootQuestion: { x: W / 2 + (total * trunkGap) / 2 + 20, y: lerp(splitY, groundY, 0.5) } };
}

/** Narrow screens: a vine that hangs down the left edge, one sprig per branch. `u` scales with the text size. */
export function vine(branches: Branch[], W: number, u: number, grown: number[]): TreeLayout {
  const total = sum(branches.map(sizeOf));
  const idle = 1 - Math.min(1, sum(grown));
  const trunkGap = Math.min(1.7, 34 / Math.max(1, total));
  const fibres: Fibre[] = [];
  const out: BranchLayout[] = [];
  let y = 8 * u;
  let order = 0;

  branches.forEach((b, i) => {
    const on = grown[i] ?? 0;
    const size = sizeOf(b);
    const ns = b.skills.length;
    const m = b.leaves.length;
    const skillRow = 34 * u;
    const leafRow = 72 * u;
    const qRow = b.question ? 40 * u : 0;
    const listTop = 62 * u;
    const openHeight = listTop + ns * skillRow + qRow + m * leafRow + 18 * u;
    const height = lerp(lerp(108, 92, 1 - idle) * u, openHeight, on);

    const sprigY = y + 76 * u;
    const sprigEnd = W - 34;
    const x0 = 62;
    const stemX = 56;
    const labels: SkillLabel[] = [];
    const projects: Point[] = [];

    const add = (kind: Fibre["kind"], index: number, slot: number, shut: Organ, peelX: number, open: Organ) => {
      const trunkX = 24 + (total / 2 - order - slot) * trunkGap;
      const o = (slot - (size - 1) / 2) * 1.5;
      const start = [trunkX, 0, ...line(trunkX, 0, trunkX, y)];
      const sy = sprigY + o;
      const a = [...start, trunkX, sy - 12, trunkX + 10, sy, x0, sy, ...line(x0, sy, peelX, sy),
        lerp(peelX, shut.x, 0.6), sy, shut.x - 3, lerp(sy, shut.y, 0.4), shut.x, shut.y];
      const sx = stemX - o;
      const turnY = y + listTop - 8 * u;
      const peelY = open.y - 14 * u;
      const c = [...start, trunkX, y + 44 * u, sx, y + 22 * u, sx, turnY, ...line(sx, turnY, sx, Math.max(turnY, peelY)),
        sx, open.y, lerp(sx, open.x, 0.4), open.y, open.x, open.y];
      const mix = (from: number, to: number) => lerp(from, to, on);
      fibres.push({
        key: `${b.id}:${kind}:${index}`, branch: i, kind, index, d: toPath(a.map((v, q) => mix(v, c[q]!))),
        x: mix(shut.x, open.x), y: mix(shut.y, open.y), angle: mix(shut.angle, open.angle), scale: mix(shut.scale, open.scale),
      });
    };

    const step = (sprigEnd - 30 - x0 - m * 22) / Math.max(1, ns);
    b.skills.forEach((_, k) => {
      const up = k % 2 === 0;
      const peelX = x0 + step * k + 4;
      const openY = y + listTop + skillRow * (k + 0.5);
      add("skill", k, k, { x: peelX + 14, y: sprigY + (up ? -7 : 7), angle: up ? -32 : 32, scale: 0.66 }, peelX,
        { x: stemX + 24, y: openY, angle: -10, scale: 0.8 });
      labels.push({ x: stemX + 60, y: openY - 2, side: "right" });
    });
    b.leaves.forEach((_, j) => {
      const fx = sprigEnd - (m - 1 - j) * 26;
      const openY = y + listTop + ns * skillRow + qRow + leafRow * (j + 0.5);
      add("project", j, ns + j, { x: fx, y: sprigY - (j % 2 ? 0 : 5), angle: 70, scale: 0.72 }, fx - 24,
        { x: stemX + 28, y: openY, angle: 90, scale: 1 });
      projects.push({ x: stemX + 28, y: openY });
    });

    out.push({
      label: { x: 54, y: y + 26 * u },
      area: { x: 0, y, w: W, h: lerp(height, 0, on) },
      skills: labels,
      projects,
      question: { x: stemX + 22, y: y + listTop + ns * skillRow + qRow / 2 },
    });
    y += height;
    order += size;
  });

  return { mode: "vine", height: y + 8 * u, fibres, branches: out, rootQuestion: { x: 0, y: 0 } };
}
