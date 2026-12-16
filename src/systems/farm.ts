import { refreshRequests } from './requests';
import { CROPS, CROP_ORDER, CropId, seasonCrops } from '../data/crops';
import { ITEM_ORDER, ItemId, itemPrice } from '../data/items';
import { carryWedding, morningGift } from './romance';
import { BuildId, finishBuilding } from './ranch';
import { festivalOn, seasonOf, Season } from './calendar';
import { RAIN_CHANCE } from '../config';
import { GameState, Plot, Weather, plotKey } from '../state/GameState';

export type FarmAction = 'till' | 'plant' | 'water' | 'harvest' | 'none';

/** What she has in hand: the hoe, the watering can, or a bag of seeds. */
export type Held = 'hoe' | 'can' | CropId;
export const TOOLS: Held[] = ['hoe', 'can'];
export const isSeed = (h: Held): h is CropId => h !== 'hoe' && h !== 'can';

/** The tool bar: both tools, this season's seeds, then any other seeds she still has. */
export function heldOrder(s: GameState): Held[] {
  const season = seasonCrops(seasonOf(s.day));
  const others = CROP_ORDER.filter((c) => !season.includes(c) && s.seeds[c] > 0);
  return [...TOOLS, ...season, ...others];
}

/** Summer is drier, autumn and winter wetter. In winter the "rain" falls as snow. */
export const RAIN_BY_SEASON: Record<Season, number> = { Spring: RAIN_CHANCE, Summer: 0.2, Autumn: 0.4, Winter: 0.35 };

export function getPlot(s: GameState, tx: number, ty: number): Plot {
  return s.plots[plotKey(tx, ty)] ?? { tilled: false, watered: false };
}

export function isRipe(p: Plot): boolean {
  return !!p.crop && p.crop.growth >= CROPS[p.crop.id].days;
}

/**
 * What using the held item on a field tile does. The hoe tills, the watering can waters,
 * seeds are planted in tilled soil. Ripe crops are picked by hand whatever she is holding.
 */
export function actionFor(s: GameState, tx: number, ty: number, held: Held): FarmAction {
  const p = getPlot(s, tx, ty);
  if (isRipe(p)) return 'harvest';
  if (held === 'hoe') return p.tilled ? 'none' : 'till';
  if (held === 'can') return p.tilled && !p.watered ? 'water' : 'none';
  if (!p.tilled || p.crop) return 'none';
  return s.seeds[held] > 0 ? 'plant' : 'none';
}

/** A gentle hint when the held item can't be used on this tile. */
export function whyNot(s: GameState, tx: number, ty: number, held: Held, seedName: (id: CropId) => string): string {
  const p = getPlot(s, tx, ty);
  if (held === 'hoe') return p.crop ? 'Something is growing here.' : 'This soil is already tilled.';
  if (held === 'can') {
    if (!p.tilled) return 'Till the soil with your hoe first.';
    return s.weather === 'rain' ? 'The rain has already watered this.' : 'Already watered today.';
  }
  if (!p.tilled) return 'Till the soil with your hoe first (press 1).';
  if (p.crop) return 'Something is already growing here.';
  return `Out of ${seedName(held)} seeds. Rosa sells more at the village shop.`;
}

export function apply(s: GameState, tx: number, ty: number, action: FarmAction, held: Held): boolean {
  const key = plotKey(tx, ty);
  const p = { ...getPlot(s, tx, ty) };
  switch (action) {
    case 'till':
      if (p.tilled) return false;
      p.tilled = true;
      break;
    case 'plant': {
      if (!isSeed(held) || !p.tilled || p.crop || s.seeds[held] <= 0) return false;
      s.seeds[held] -= 1;
      p.crop = { id: held, growth: 0 };
      break;
    }
    case 'water':
      if (!p.tilled || p.watered || isRipe(p)) return false;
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
  // On a rainy day, freshly tilled or planted soil is watered by the rain too.
  if (s.weather === 'rain' && p.tilled && !isRipe(p)) p.watered = true;
  s.plots[key] = p;
  return true;
}

export function shipAll(s: GameState): number {
  let total = 0;
  for (const id of ITEM_ORDER) {
    const n = s.produce[id];
    if (n > 0) {
      total += n * itemPrice(id);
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
  /** Set on the first morning of a new season. */
  newSeason?: Season;
  /** Something Mark finished overnight. */
  built?: BuildId;
  /** A little something her husband left on the table. */
  gift?: ItemId;
  /** A baby born this morning. */
  born?: import('../state/GameState').Child;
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
  const before = seasonOf(s.day - 1);
  s.weather = random() < RAIN_BY_SEASON[seasonOf(s.day)] ? 'rain' : 'clear';
  // Festival days are dry, except for a gentle snowfall at the Frost Fair.
  if (festivalOn(s.day) && seasonOf(s.day) !== 'Winter') s.weather = 'clear';
  if (s.weather === 'rain') {
    for (const p of Object.values(s.plots)) if (p.tilled && !isRipe(p)) p.watered = true;
  }
  const built = finishBuilding(s);
  const gift = morningGift(s, random);
  carryWedding(s);
  refreshRequests(s, random);
  return { income, grew, ripe, weather: s.weather, built, gift, newSeason: seasonOf(s.day) !== before ? seasonOf(s.day) : undefined };
}
