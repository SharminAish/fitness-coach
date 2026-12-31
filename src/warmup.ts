import type { Mode } from './plan';
import type { LooseMove } from './motion';

export interface Loose { move: LooseMove; name: string; cue: string; sides?: boolean }
const L: Record<LooseMove, Loose> = {
  march: { move: 'march', name: 'March in place', cue: 'Lift your knees and swing your arms.' },
  anklerock: { move: 'anklerock', name: 'Ankle rocks', cue: 'Push your front knee past your toes with your heel down.', sides: true },
  hinge: { move: 'hinge', name: 'Hip hinges', cue: 'Hands on hips. Push them back and keep your back flat.' },
  legswing: { move: 'legswing', name: 'Leg swings', cue: 'Swing gently from the hip. Hold a wall if you need to.', sides: true },
  reach: { move: 'reach', name: 'Arm raises', cue: 'Reach forward and up, then lower slowly.' },
  chairsquat: { move: 'chairsquat', name: 'Chair squats', cue: 'Sit back until you touch the chair, then stand.' },
  hipflexor: { move: 'hipflexor', name: 'Hip stretch', cue: 'Back knee on something soft. Ease your hips forward.', sides: true },
  hamstring: { move: 'hamstring', name: 'Hamstring stretch', cue: 'Soft knees. Let your arms hang and breathe.' },
  childpose: { move: 'childpose', name: "Child's pose", cue: 'Sit back on your heels and reach forward.' },
  calf: { move: 'calf', name: 'Calf stretch', cue: 'Press your back heel into the floor.', sides: true }
};
const pick = (seconds: number, ...m: LooseMove[]) => ({ seconds, moves: m.map((k) => L[k]) });
// 5 and 3 minutes in the full version, 2 and 2 in the short one, as shown on Home.
export const LOOSE: Record<'warm' | 'stretch', Record<Mode, { seconds: number; moves: Loose[] }>> = {
  warm: { full: pick(50, 'march', 'anklerock', 'legswing', 'hinge', 'reach', 'chairsquat'), short: pick(40, 'march', 'anklerock', 'chairsquat') },
  stretch: { full: pick(45, 'hipflexor', 'hamstring', 'calf', 'childpose'), short: pick(40, 'hipflexor', 'calf', 'childpose') }
};
