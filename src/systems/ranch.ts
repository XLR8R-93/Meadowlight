import { GameState } from '../state/GameState';

/** Things Mark can build for her. Ordered today, ready the next morning. */
export type BuildId = 'flowerboxes' | 'garden' | 'coop' | 'shed';

export interface BuildDef {
  id: BuildId;
  name: string;
  price: number;
  blurb: string;
}

export const BUILDS: Record<BuildId, BuildDef> = {
  flowerboxes: { id: 'flowerboxes', name: 'Flower planters', price: 300, blurb: 'Two wooden planter boxes by your door, for growing flowers.' },
  garden: { id: 'garden', name: 'Pond bench and lanterns', price: 500, blurb: 'A bench looking over the pond, lit warm at night.' },
  coop: { id: 'coop', name: 'Chicken coop', price: 1500, blurb: 'A snug thatched coop with two hens. Fresh eggs every morning.' },
  shed: { id: 'shed', name: 'Cow shed', price: 3000, blurb: 'A cosy open shed and a gentle cow. Fresh milk every day.' },
};
export const BUILD_ORDER: BuildId[] = ['flowerboxes', 'garden', 'coop', 'shed'];

export type AnimalKind = 'hen' | 'cow';
export interface Animal {
  kind: AnimalKind;
  name: string;
  /** Day numbers, so each happens once a day. */
  pettedDay: number;
  collectedDay: number;
}

const NEW_ANIMALS: Partial<Record<BuildId, Array<Pick<Animal, 'kind' | 'name'>>>> = {
  coop: [{ kind: 'hen', name: 'Clover' }, { kind: 'hen', name: 'Pip' }],
  shed: [{ kind: 'cow', name: 'Buttercup' }],
};

export const isBuilt = (s: GameState, id: BuildId) => s.farm.built.includes(id);

export type OrderCheck = 'ok' | 'built' | 'busy' | 'gold';
export function canOrder(s: GameState, id: BuildId): OrderCheck {
  if (isBuilt(s, id)) return 'built';
  if (s.farm.building) return 'busy';
  if (s.gold < BUILDS[id].price) return 'gold';
  return 'ok';
}

export function order(s: GameState, id: BuildId): boolean {
  if (canOrder(s, id) !== 'ok') return false;
  s.gold -= BUILDS[id].price;
  s.farm.building = { id, readyDay: s.day + 1 };
  return true;
}

/** Call each morning: finishes whatever Mark was building and brings any new animals home. */
export function finishBuilding(s: GameState): BuildId | undefined {
  const b = s.farm.building;
  if (!b || s.day < b.readyDay) return undefined;
  s.farm.built.push(b.id);
  for (const a of NEW_ANIMALS[b.id] ?? []) s.farm.animals.push({ ...a, pettedDay: 0, collectedDay: 0 });
  s.farm.building = undefined;
  return b.id;
}

/** A pat: once a day it counts, but she can always pat them. Returns true the first time today. */
export function pet(s: GameState, index: number): boolean {
  const a = s.farm.animals[index];
  if (!a || a.pettedDay === s.day) return false;
  a.pettedDay = s.day;
  return true;
}

/** Gather today's eggs from the coop: one per hen, once a day. */
export function collectEggs(s: GameState): number {
  let n = 0;
  for (const a of s.farm.animals)
    if (a.kind === 'hen' && a.collectedDay !== s.day) { a.collectedDay = s.day; n += 1; }
  s.produce.egg += n;
  return n;
}

/** Milk the cow, once a day. */
export function milk(s: GameState, index: number): boolean {
  const a = s.farm.animals[index];
  if (!a || a.kind !== 'cow' || a.collectedDay === s.day) return false;
  a.collectedDay = s.day;
  s.produce.milk += 1;
  return true;
}

export const eggsWaiting = (s: GameState) => s.farm.animals.filter((a) => a.kind === 'hen' && a.collectedDay !== s.day).length;
export const cowsToMilk = (s: GameState) => s.farm.animals.filter((a) => a.kind === 'cow' && a.collectedDay !== s.day);
