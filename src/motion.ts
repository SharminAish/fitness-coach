type P = [number, number];
type Hand = { abs: P } | { rel: P };
interface Pose { hip: P; lean: number; ankle: P; hand: Hand; sh?: P; foot?: P; farFoot?: P; farHand?: Hand; farAnkle?: P; farElbow?: number; headX?: number; headY?: number; db?: 'v' | 'h' }
interface Drawn { torso: P[]; leg: P[]; head: P; arm: P[]; farArm: P[] | null; far: P[] | null; db: P[] | null }
export type MoveName = 'squat' | 'pushup' | 'row' | 'deadlift' | 'press' | 'deadbug'
  | 'splitsquat' | 'floorpress' | 'bentrow' | 'bridge' | 'frontraise' | 'birddog'
  | 'curl' | 'hammercurl' | 'handlepushup' | 'pullover' | 'plank' | 'halo' | 'triceps';
export type LooseMove = 'march' | 'anklerock' | 'hinge' | 'legswing' | 'reach' | 'chairsquat' | 'hipflexor' | 'hamstring' | 'childpose' | 'calf';
interface Move { secs: number; box?: number[]; both?: boolean; pose: (t: number, u: number) => Drawn }
interface Track { first: string; all: string }
export interface Frames { torso: Track; leg: Track; arm: Track; farArm: Track; far: Track; db: Track; hx: Track; hy: Track; dur: string; both: boolean; box: number[] }

const rad = (d: number) => d * Math.PI / 180, r1 = (n: number) => Math.round(n * 10) / 10;
const mix = (a: number, b: number, t: number) => a + (b - a) * t, mixP = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const TORSO = 42, LEG = 32, ARM = 24;
// Two-segment limb with fixed lengths: finds the elbow or knee between a and b. side picks which way it bends.
function joint(a: P, b: P, len: number, side: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy) || 1, len * 2 - 0.01), k = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(len * len - d * d / 4), ux = dx / k, uy = dy / k;
  return [a[0] + ux * d / 2 - uy * h * side, a[1] + uy * d / 2 + ux * h * side];
}
// lean: degrees forward from upright. hip and lean place the torso; hand and ankle are targets.
function body(o: Pose): Drawn {
  const l = rad(o.lean), up = [Math.sin(l), -Math.cos(l)], sh: P = o.sh || [o.hip[0] + up[0] * TORSO, o.hip[1] + up[1] * TORSO];
  const at = (h: Hand): P => 'rel' in h ? [sh[0] + h.rel[0], sh[1] + h.rel[1]] : h.abs;
  const limb = (a: P, b: P, len: number, side: number): P[] => [a, joint(a, b, len, side), b];
  const foot = (a: P, f: P): P => [a[0] + f[0], a[1] + f[1]], ft: P = o.foot || [13, 2];
  const hand = at(o.hand), leg = limb(o.hip, o.ankle, LEG, -1);
  return { torso: [sh, o.hip], leg: [...leg, foot(o.ankle, ft)], head: [sh[0] + up[0] * 23 + (o.headX || 0), sh[1] + up[1] * 23 + (o.headY || 0)],
    arm: limb(sh, hand, ARM, 1), farArm: o.farHand ? limb(sh, at(o.farHand), ARM, o.farElbow || 1) : null,
    far: o.farAnkle ? [...limb(o.hip, o.farAnkle, LEG, -1), foot(o.farAnkle, o.farFoot || ft)] : null,
    db: o.db === 'v' ? [[hand[0] + 2, hand[1] - 9], [hand[0] + 2, hand[1] + 9]] : o.db === 'h' ? [[hand[0] - 9, hand[1] + 2], [hand[0] + 9, hand[1] + 2]] : null };
}
const swing = (c: P, a0: number, a1: number, len: number, t: number): P => { const a = rad(mix(a0, a1, t)); return [c[0] + Math.cos(a) * len, c[1] - Math.sin(a) * len]; };
// Elbow angle for curls: the upper arm hangs still and the forearm turns about the elbow.
const bend = (deg: number): P => [2 + Math.sin(rad(deg)) * ARM, ARM + Math.cos(rad(deg)) * ARM];
const moves: Record<MoveName | LooseMove, Move> = {
  squat: { secs: 3.6, pose: (t) => body({ hip: mixP([95, 88.4], [71, 120], t), lean: mix(2, 34, t), ankle: [96, 152], hand: { rel: mixP([19, 9], [20, 7], t) }, db: 'v' }) },
  pushup: { secs: 3.6, box: [128, 116, 48, 42], pose: (t) => { const a = rad(mix(43, 27, t)), p = (n: number): P => [30 + Math.cos(a) * n, 148 - Math.sin(a) * n];
    return body({ hip: p(63.9), sh: p(106), lean: 90 - mix(43, 27, t), ankle: [30, 148], foot: [5, 8], hand: { abs: [138, 112] } }); } },
  row: { secs: 3.2, box: [124, 116, 48, 42], pose: (t) => body({ hip: [70, 92], lean: 68, ankle: [78, 152], hand: { rel: mixP([-1, 46], [-22, 20], t) }, farHand: { abs: [137, 112] }, farElbow: -1, db: 'h' }) },
  deadlift: { secs: 4, pose: (t) => body({ hip: mixP([95, 88.4], [74, 95], t), lean: mix(2, 70, t), ankle: [96, 152], hand: { rel: mixP([5, 47], [-5, 47], t) }, db: 'h' }) },
  press: { secs: 3.6, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: mixP([18, -7], [14, -45], t) }, db: 'h' }) },
  deadbug: { secs: 7, both: true, pose: (t, u) => { const sh: P = [62, 143]; const arm = (k: number) => ({ abs: swing(sh, 88, 158, 46, k) }), leg = (k: number) => mixP([136, 112], [164, 138], k);
    return body({ hip: [104, 144], sh, lean: -90, headY: -2, ankle: leg(u), farAnkle: leg(t), hand: arm(t), farHand: arm(u), foot: [5, -12] }); } },
  splitsquat: { secs: 3.8, pose: (t) => body({ hip: mixP([92, 93], [90, 117], t), lean: mix(2, 6, t), ankle: [120, 152], farAnkle: [58, 146], farFoot: [6, 8], hand: { rel: [19, 9] }, db: 'v' }) },
  floorpress: { secs: 3.6, pose: (t) => body({ hip: [104, 146], sh: [62, 145], lean: -90, headY: -2, ankle: [142, 152], hand: { rel: mixP([23, -24], [6, -47], t) }, db: 'h' }) },
  bentrow: { secs: 3.4, pose: (t) => body({ hip: [72, 95], lean: 62, ankle: [92, 152], hand: { rel: mixP([-2, 47], [-20, 22], t) }, db: 'h' }) },
  bridge: { secs: 3.8, pose: (t) => { const sh: P = [54, 146], a = rad(mix(0, 33, t));
    return body({ hip: [sh[0] + Math.cos(a) * TORSO, sh[1] - Math.sin(a) * TORSO], sh, lean: -90, headY: -2, ankle: [126, 152], hand: { abs: [100, 154] } }); } },
  frontraise: { secs: 3.6, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: swing([0, 0], mix(-80, 2, t), mix(-80, 2, t), 47, 0) }, db: 'v' }) },
  birddog: { secs: 7, both: true, pose: (t, u) => { const sh: P = [122, 112]; const arm = (k: number) => ({ abs: swing(sh, -88, 6, mix(46.5, 47, k), k) }), leg = (k: number) => mixP([48, 152], [17, 108], k);
    return body({ hip: [80, 112], sh, lean: 90, headX: 1, ankle: leg(t), farAnkle: leg(u), hand: arm(u), farHand: arm(t), foot: [-11, 3] }); } },
  curl: { secs: 3.4, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: bend(mix(4, 128, t)) }, db: 'h' }) },
  hammercurl: { secs: 3.4, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: bend(mix(4, 122, t)) }, db: 'v' }) },
  handlepushup: { secs: 3.8, box: [131, 145, 16, 13], pose: (t) => { const a = rad(mix(24, 11, t)), p = (n: number): P => [32 + Math.cos(a) * n, 149 - Math.sin(a) * n];
    return body({ hip: p(63.9), sh: p(106), lean: 90 - mix(24, 11, t), ankle: [32, 149], foot: [5, 7], hand: { abs: [139, 143] } }); } },
  pullover: { secs: 4.2, pose: (t) => { const sh: P = [82, 145]; return body({ hip: [124, 146], sh, lean: -90, headY: -2, ankle: [162, 152], hand: { abs: swing(sh, 86, 158, 45, t) }, db: 'v' }); } },
  plank: { secs: 5, pose: (t) => { const a = rad(mix(15, 16, t)), p = (n: number): P => [34 + Math.cos(a) * n, 149 - Math.sin(a) * n];
    return body({ hip: p(63.9), sh: p(106), lean: 90 - mix(15, 16, t), ankle: [34, 149], foot: [5, 7], hand: { abs: [157, 154] } }); } },
  halo: { secs: 4.4, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: [mix(22, -17, t), -20 - 5 * Math.sin(Math.PI * t)] }, db: 'v' }) },
  triceps: { secs: 3.6, pose: (t) => { const a = rad(mix(8, -138, t)); return body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: [5 + Math.sin(a) * ARM, -23.4 - Math.cos(a) * ARM] }, db: 'v' }); } },
  // Warm-up and stretch. Holds move only slightly, like breathing.
  march: { secs: 2.6, both: true, pose: (t, u) => body({ hip: [95, 88.4], lean: 2, ankle: mixP([96, 152], [106, 122], t), farAnkle: mixP([96, 152], [106, 122], u), hand: { rel: mixP([1, 47], [24, 24], u) }, farHand: { rel: mixP([1, 47], [24, 24], t) } }) },
  anklerock: { secs: 3.2, pose: (t) => body({ hip: mixP([84, 97], [99, 104], t), lean: 3, ankle: [112, 152], farAnkle: [52, 146], farFoot: [6, 8], hand: { rel: [8, 34] } }) },
  hinge: { secs: 3.6, pose: (t) => body({ hip: mixP([95, 88.4], [74, 95], t), lean: mix(2, 68, t), ankle: [96, 152], hand: { rel: mixP([6, 36], [-26, 24], t) } }) },
  legswing: { secs: 2.4, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: swing([95, 88.4], -122, -48, 62, t), farAnkle: [96, 152], hand: { rel: [8, 34] } }) },
  reach: { secs: 3.6, pose: (t) => body({ hip: [95, 88.4], lean: 2, ankle: [96, 152], hand: { rel: swing([0, 0], -78, 80, 47, t) } }) },
  chairsquat: { secs: 3.8, box: [44, 126, 36, 32], pose: (t) => body({ hip: mixP([95, 88.4], [70, 116], t), lean: mix(2, 30, t), ankle: [96, 152], hand: { rel: mixP([8, 44], [44, 6], t) } }) },
  hipflexor: { secs: 5, pose: (t) => body({ hip: mixP([87, 116], [93, 118], t), lean: 0, ankle: [124, 152], farAnkle: [44, 150], farFoot: [-11, 3], hand: { rel: [32, 30] } }) },
  hamstring: { secs: 5, pose: (t) => body({ hip: [72, 93], lean: mix(74, 82, t), ankle: [92, 152], hand: { rel: [2, 46] } }) },
  childpose: { secs: 5, pose: (t) => body({ hip: [66, 128], lean: mix(102, 107, t), ankle: [57, 152], foot: [-11, 3], hand: { abs: [150, 154] } }) },
  calf: { secs: 5, box: [150, 40, 10, 118], pose: (t) => body({ hip: mixP([91, 98], [96, 100], t), lean: 14, ankle: [112, 152], farAnkle: [56, 151], hand: { abs: [146, 66] } }) }
};
const ease = (x: number) => x * x * (3 - 2 * x);
// One rep: hold, move, hold, return. Values run 0 to 1 and back.
const rep = (x: number) => x < 0.1 ? 0 : x < 0.45 ? ease((x - 0.1) / 0.35) : x < 0.6 ? 1 : x < 0.95 ? 1 - ease((x - 0.6) / 0.35) : 0;
export function frames(name: MoveName | LooseMove): Frames {
  const m = moves[name], n = m.both ? 80 : 40, out = {} as Frames;
  const at = (i: number) => { const x = i / n; return m.both ? (x < 0.5 ? m.pose(rep(x * 2), 0) : m.pose(0, rep(x * 2 - 1))) : m.pose(rep(x), 0); };
  const all = Array.from({ length: n + 1 }, (_, i) => at(i)), pts = (p: P[] | null) => p ? p.map((q) => r1(q[0]) + ',' + r1(q[1])).join(' ') : '';
  for (const k of ['torso', 'leg', 'arm', 'farArm', 'far', 'db'] as const) out[k] = { first: pts(all[0][k]), all: all[0][k] ? all.map((f) => pts(f[k])).join(';') : '' };
  out.hx = { first: String(r1(all[0].head[0])), all: all.map((f) => r1(f.head[0])).join(';') };
  out.hy = { first: String(r1(all[0].head[1])), all: all.map((f) => r1(f.head[1])).join(';') };
  return { ...out, dur: m.secs + 's', both: !!m.both, box: m.box || [0, 0, 0, 0] };
}
