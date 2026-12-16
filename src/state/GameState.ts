import { clearFixedSpots, newHome } from '../systems/decor';
import { emptyPlanters, type Bloom } from '../systems/planters';
import { newRequests, type RequestState } from '../systems/requests';
import { CROP_ORDER, CropId } from '../data/crops';
import { ITEM_ORDER, ItemId, ForageId } from '../data/items';
import type { Animal, BuildId } from '../systems/ranch';

export interface Plot {
  tilled: boolean;
  watered: boolean;
  crop?: { id: CropId; growth: number };
}

export type Weather = 'clear' | 'rain';

/** How she gets on with one villager. Room to grow: dating, engagement and marriage come later. */
export interface Friend {
  points: number;
  /** Day numbers, so each counts once per day. */
  talkedDay: number;
  giftedDay: number;
  met: boolean;
  /** Heart scenes already seen. */
  scenes: string[];
}
export type MapId = 'outdoors' | 'home' | 'shop' | 'mark_home' | 'ivy_home' | 'tobias_home' | 'rosa_home';

/** A piece of furniture or garden decor she has put down. x, y are the top-left tile of its footprint. */
export interface Placed { id: string; map: 'home' | 'outdoors'; x: number; y: number }

export interface Child {
  id: string;
  name: string;
  sex: 'girl' | 'boy';
  /** Day number. */
  born: number;
  /** The last day she played with them. */
  playedDay?: number;
}

export interface Romance {
  id: string;
  stage: 'dating' | 'engaged' | 'married';
  /** Day numbers. */
  since: number;
  weddingDay?: number;
}

export interface GameState {
  version: 9;
  day: number;
  gold: number;
  /** Paid out the next morning, like a shipping bin. */
  pendingIncome: number;
  seeds: Record<CropId, number>;
  /** Her basket: crops and wild finds. */
  produce: Record<ItemId, number>;
  /** Today's wild finds lying about, placed fresh each morning. */
  forage: { day: number; items: Array<{ id: ForageId; x: number; y: number }> };
  plots: Record<string, Plot>;
  weather: Weather;
  location: { map: MapId; x: number; y: number };
  pettedApolloToday: boolean;
  /** Keyed by villager id. */
  friends: Record<string, Friend>;
  /** Married life is a later milestone; kept open for a spouse and, one day, children. */
  /**
   * Her love story. `romance` follows one suitor from dating to married; `spouse` is set at the
   * wedding. Children are not in the game yet, but the list is kept so they can be added later.
   */
  family: {
    spouse?: string;
    children: Child[];
    romance?: Romance;
    /** A baby on the way: born on the morning of `due`. */
    expecting?: { due: number };
    /** The last day her husband asked about a family, so he never asks twice in a row. */
    familyAskedDay?: number;
  };
  /** Her cottage and garden: wallpaper, floor, furniture placed, things in storage, finishes she owns. */
  home: { wall: string; floor: string; placed: Placed[]; stored: Record<string, number>; walls: string[]; floors: string[] };
  /** Festivals she has joined, like "blossom-1" (festival and year). */
  festivals: string[];
  /** Things Mark has built, the one he is building now, and her animals. */
  farm: { built: BuildId[]; building?: { id: BuildId; readyDay: number }; animals: Animal[] };
  /** Places around the valley she has found, by id. */
  places: string[];
  /** Flowers in the two planter boxes by her door (two each). */
  planters: Array<Bloom | null>;
  /** Little requests from the neighbours: what's open, what's done, lost things she's carrying. */
  requests: RequestState;
  lastSavedAt: number;
  stats: { harvested: number; shipped: number; daysPlayed: number; foraged?: number };
}

export const plotKey = (tx: number, ty: number) => `${tx},${ty}`;

const zeroCrops = (): Record<CropId, number> =>
  Object.fromEntries(CROP_ORDER.map((c) => [c, 0])) as Record<CropId, number>;
const zeroItems = (): Record<ItemId, number> =>
  Object.fromEntries(ITEM_ORDER.map((c) => [c, 0])) as Record<ItemId, number>;

/** Where she wakes up: beside her bed. */
export const HOME_SPAWN = { map: 'home' as MapId, x: 112, y: 196 };

export function newGame(now = Date.now()): GameState {
  const seeds = zeroCrops();
  seeds.turnip = 6;
  return {
    version: 9,
    day: 1,
    gold: 100,
    pendingIncome: 0,
    seeds,
    produce: zeroItems(),
    forage: { day: 0, items: [] },
    plots: {},
    weather: 'clear',
    location: { ...HOME_SPAWN },
    pettedApolloToday: false,
    friends: {},
    family: { children: [] },
    festivals: [],
    farm: { built: [], animals: [] },
    places: [],
    planters: emptyPlanters(),
    requests: newRequests(),
    home: newHome(),
    lastSavedAt: now,
    stats: { harvested: 0, shipped: 0, daysPlayed: 0 },
  };
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function save(state: GameState, store: Storage, key: string, now = Date.now()) {
  state.lastSavedAt = now;
  store.setItem(key, JSON.stringify(state));
}

/** Version 1 (the first prototype) used a different map and a strawberry crop. */
function migrateV1(data: Record<string, unknown>): Partial<GameState> {
  const rename = (rec: unknown) => {
    const r = { ...((rec as Record<string, number>) ?? {}) };
    if ('strawberry' in r) {
      r.pumpkin = (r.pumpkin ?? 0) + r.strawberry;
      delete r.strawberry;
    }
    return r;
  };
  // Field positions changed with the new map, so old plots are cleared but seeds are refunded.
  const seeds = rename(data.seeds);
  for (const p of Object.values((data.plots as Record<string, Plot>) ?? {})) {
    const id = (p.crop?.id as string) === 'strawberry' ? 'pumpkin' : p.crop?.id;
    if (id) seeds[id] = (seeds[id] ?? 0) + 1;
  }
  return {
    ...(data as Partial<GameState>),
    version: 2 as unknown as 9,
    seeds: seeds as Record<CropId, number>,
    produce: rename(data.produce) as Record<ItemId, number>,
    plots: {},
    weather: 'clear',
    location: { ...HOME_SPAWN },
  };
}

/** Returns null when there is no save or it cannot be read. Fills any missing fields from a new game. */
export function load(store: Storage, key: string): GameState | null {
  let raw = store.getItem(key);
  if (!raw) return null;
  try {
    // v6 -> v7: Bram is now called Mark (his id, his home and his heart scenes too).
    if (/"version":\s*[1-6][,}]/.test(raw)) raw = raw.replace(/bram/g, 'mark').replace(/Bram/g, 'Mark');
    let data = JSON.parse(raw) as Partial<GameState> & Record<string, unknown>;
    if ((data.version as number) === 1) data = migrateV1(data) as typeof data;
    if ((data.version as number) === 2) data = { ...data, version: 3 } as unknown as typeof data; // v2 -> v3 only adds friends and family
    if ((data.version as number) === 3) data = { ...data, version: 4 } as unknown as typeof data; // v3 -> v4 adds seasonal crops and festivals
    if ((data.version as number) === 4) data = { ...data, version: 5 } as unknown as typeof data; // v4 -> v5 adds buildings and animals
    if ((data.version as number) === 5) data = { ...data, version: 6, places: [] } as unknown as typeof data; // v5 -> v6 adds places found
    if ((data.version as number) === 6) data = { ...data, version: 7 } as unknown as typeof data; // v6 -> v7 adds home decor and children
    if ((data.version as number) === 7) data = { ...data, version: 8 } as unknown as typeof data; // v7 -> v8 adds flower planters and workbenches
    if ((data.version as number) === 8) data = { ...data, version: 9 } as unknown as typeof data; // v8 -> v9 adds neighbours' requests
    if (data.version !== 9) return null;
    const base = newGame();
    const st = {
      ...base,
      ...data,
      seeds: { ...base.seeds, ...data.seeds },
      produce: { ...base.produce, ...data.produce },
      stats: { ...base.stats, ...data.stats },
      plots: data.plots ?? {},
      location: data.location ?? base.location,
      friends: data.friends ?? {},
      family: { ...base.family, ...data.family },
      festivals: data.festivals ?? [],
      forage: data.forage ?? base.forage,
      farm: { ...base.farm, ...data.farm },
      places: data.places ?? [],
      home: { ...base.home, ...data.home },
      planters: data.planters ?? emptyPlanters(),
      requests: { ...newRequests(), ...data.requests },
    } as GameState;
    clearFixedSpots(st);
    return st;
  } catch {
    return null;
  }
}

/** localStorage when the browser allows it, otherwise an in-memory store so the game still runs. */
export function browserStorage(): Storage {
  try {
    const ls = window.localStorage;
    const probe = '__meadowlight_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}
