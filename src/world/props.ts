import { Prop, Rect } from './types';

/** Solid footprints for each sprite, measured from its bottom centre: [width, height, lift above bottom]. */
const FOOTPRINT: Record<string, [number, number, number]> = {
  oak1: [36, 16, 22], oak2: [36, 16, 22], oak3: [36, 16, 22], oak4: [36, 16, 20],
  elder_tree: [64, 22, 40], tall_tree: [30, 14, 18], pine: [16, 10, 8], round_tree: [18, 12, 14],
  small_tree: [20, 12, 12], bush_round: [70, 22, 10], bush1: [44, 16, 6], bush2: [44, 16, 6], bush3: [44, 16, 6],
  log: [90, 22, 14], stump: [34, 14, 10], well: [56, 30, 4], haybale: [56, 30, 6], doghouse: [56, 30, 4],
  scarecrow: [12, 8, 2], woodpile: [40, 22, 2], cart: [80, 26, 8], fountain: [56, 36, 6], signpost: [10, 8, 2], sign_board: [10, 8, 2],
  chest: [56, 30, 4], lamp_post: [12, 10, 2], bench: [56, 14, 2],
};

export function footprint(frame: string, x: number, y: number): Rect | undefined {
  const f = FOOTPRINT[frame];
  if (!f) return undefined;
  const [w, h, lift] = f;
  return { x: x - w / 2, y: y - lift - h, w, h };
}

export function prop(atlas: Prop['atlas'], frame: string, x: number, y: number, extra: Partial<Prop> = {}): Prop {
  return { atlas, frame, x, y, solid: footprint(frame, x, y), ...extra };
}

/** Deterministic random numbers so the world looks the same every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
