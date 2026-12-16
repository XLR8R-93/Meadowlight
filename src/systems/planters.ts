import type { GameState } from '../state/GameState';

/** Flowers she can grow in the planter boxes by her door. They never wilt. */
export type FlowerId = 'violet' | 'primrose' | 'cornflower' | 'poppy' | 'sunny';
export const FLOWERS: Record<FlowerId, { name: string; plural: string }> = {
  violet: { name: 'Violets', plural: 'violets' },
  primrose: { name: 'Primroses', plural: 'primroses' },
  cornflower: { name: 'Cornflowers', plural: 'cornflowers' },
  poppy: { name: 'Poppies', plural: 'poppies' },
  sunny: { name: 'Little sunflowers', plural: 'little sunflowers' },
};
export const FLOWER_ORDER: FlowerId[] = ['violet', 'primrose', 'cornflower', 'poppy', 'sunny'];
export const FLOWER_PRICE = 10;
/** Days from planting (or picking) until the flowers bloom. */
export const BLOOM_DAYS = 2;
/** Two planter boxes, two flowers each. */
export const PLANTERS = 2;
export const SLOTS_PER_PLANTER = 2;

export interface Bloom { kind: FlowerId; planted: number }
export type Stage = 'seedling' | 'sprout' | 'bloom';

export function stageOf(b: Bloom, day: number): Stage {
  const d = day - b.planted;
  return d >= BLOOM_DAYS ? 'bloom' : d >= 1 ? 'sprout' : 'seedling';
}
export const emptyPlanters = (): Array<Bloom | null> => Array(PLANTERS * SLOTS_PER_PLANTER).fill(null);
export const slotsOf = (box: number) => Array.from({ length: SLOTS_PER_PLANTER }, (_, i) => box * SLOTS_PER_PLANTER + i);

/** What is in one box right now. */
export function boxState(s: GameState, box: number): 'empty' | 'growing' | 'bloom' {
  const slots = slotsOf(box).map((i) => s.planters[i]);
  if (slots.every((b) => !b)) return 'empty';
  return slots.some((b) => b && stageOf(b, s.day) === 'bloom') ? 'bloom' : 'growing';
}

/** Fill a box with one kind of flower, replacing what was there. Costs a little per flower. */
export function plantBox(s: GameState, box: number, kind: FlowerId): boolean {
  const cost = FLOWER_PRICE * SLOTS_PER_PLANTER;
  if (s.gold < cost) return false;
  s.gold -= cost;
  for (const i of slotsOf(box)) s.planters[i] = { kind, planted: s.day };
  return true;
}

/** Pick a posy from a blooming box. The flowers grow back in a couple of days. */
export function pickBox(s: GameState, box: number): number {
  let n = 0;
  for (const i of slotsOf(box)) {
    const b = s.planters[i];
    if (b && stageOf(b, s.day) === 'bloom') { b.planted = s.day; n++; }
  }
  if (n) s.produce.posy = (s.produce.posy ?? 0) + 1;
  return n;
}

export function daysToBloom(s: GameState, box: number): number {
  const left = slotsOf(box).map((i) => s.planters[i]).filter((b): b is Bloom => !!b).map((b) => b.planted + BLOOM_DAYS - s.day);
  return Math.max(0, Math.min(...left));
}
