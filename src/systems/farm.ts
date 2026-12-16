import { CROPS, CROP_ORDER, CropId } from '../data/crops';
import { RAIN_CHANCE } from '../config';
import { GameState, Plot, Weather, plotKey } from '../state/GameState';

export type FarmAction = 'till' | 'plant' | 'water' | 'harvest' | 'none';

export function getPlot(s: GameState, tx: number, ty: number): Plot {
  return s.plots[plotKey(tx, ty)] ?? { tilled: false, watered: false };
}

export function isRipe(p: Plot): boolean {
  return !!p.crop && p.crop.growth >= CROPS[p.crop.id].days;
}

/** The one sensible thing to do on a field tile. Keeps controls to a single button. */
export function actionFor(s: GameState, tx: number, ty: number, seed: CropId): FarmAction {
  const p = getPlot(s, tx, ty);
  if (!p.tilled) return 'till';
  if (!p.crop) return s.seeds[seed] > 0 ? 'plant' : 'none';
  if (isRipe(p)) return 'harvest';
  if (!p.watered) return 'water';
  return 'none';
}

export function apply(s: GameState, tx: number, ty: number, action: FarmAction, seed: CropId): boolean {
  const key = plotKey(tx, ty);
  const p = { ...getPlot(s, tx, ty) };
  switch (action) {
    case 'till':
      if (p.tilled) return false;
      p.tilled = true;
      break;
    case 'plant':
      if (!p.tilled || p.crop || s.seeds[seed] <= 0) return false;
      s.seeds[seed] -= 1;
      p.crop = { id: seed, growth: 0 };
      break;
    case 'water':
      if (!p.crop || p.watered || isRipe(p)) return false;
      p.watered = true;
      break;
    case 'harvest':
      if (!isRipe(p) || !p.crop) return false;
      s.produce[p.crop.id] += 1;
      s.stats.harvested += 1;
      p.crop = undefined;
      p.watered = false;
      break;
    default:
      return false;
  }
  s.plots[key] = p;
  return true;
}

export function shipAll(s: GameState): number {
  let total = 0;
  for (const id of CROP_ORDER) {
    const n = s.produce[id];
    if (n > 0) {
      total += n * CROPS[id].sellPrice;
      s.stats.shipped += n;
      s.produce[id] = 0;
    }
  }
  s.pendingIncome += total;
  return total;
}

export function buySeeds(s: GameState, id: CropId, count: number): boolean {
  const cost = CROPS[id].seedPrice * count;
  if (s.gold < cost) return false;
  s.gold -= cost;
  s.seeds[id] += count;
  return true;
}

export interface MorningReport {
  income: number;
  grew: number;
  ripe: number;
  weather: Weather;
}

/** Ends the day. Watered crops grow one step. Nothing ever withers. A rainy morning waters everything. */
export function sleep(s: GameState, random: () => number = Math.random): MorningReport {
  let grew = 0;
  let ripe = 0;
  for (const p of Object.values(s.plots)) {
    if (p.crop && p.watered && !isRipe(p)) {
      p.crop.growth += 1;
      grew += 1;
    }
    p.watered = false;
    if (isRipe(p)) ripe += 1;
  }
  const income = s.pendingIncome;
  s.gold += income;
  s.pendingIncome = 0;
  s.day += 1;
  s.stats.daysPlayed += 1;
  s.pettedApolloToday = false;
  s.weather = random() < RAIN_CHANCE ? 'rain' : 'clear';
  if (s.weather === 'rain') {
    for (const p of Object.values(s.plots)) if (p.crop && !isRipe(p)) p.watered = true;
  }
  return { income, grew, ripe, weather: s.weather };
}
