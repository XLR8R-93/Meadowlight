import { CROP_ORDER, CropId } from '../data/crops';

export interface Plot {
  tilled: boolean;
  watered: boolean;
  crop?: { id: CropId; growth: number };
}

export interface GameState {
  version: 1;
  day: number;
  gold: number;
  /** Paid out the next morning, like a shipping bin. */
  pendingIncome: number;
  seeds: Record<CropId, number>;
  produce: Record<CropId, number>;
  plots: Record<string, Plot>;
  player: { x: number; y: number };
  pettedApolloToday: boolean;
  lastSavedAt: number;
  stats: { harvested: number; shipped: number; daysPlayed: number };
}

export const plotKey = (tx: number, ty: number) => `${tx},${ty}`;

const zeroCrops = (): Record<CropId, number> =>
  Object.fromEntries(CROP_ORDER.map((c) => [c, 0])) as Record<CropId, number>;

export function newGame(now = Date.now()): GameState {
  const seeds = zeroCrops();
  seeds.turnip = 6;
  return {
    version: 1,
    day: 1,
    gold: 100,
    pendingIncome: 0,
    seeds,
    produce: zeroCrops(),
    plots: {},
    player: { x: 8 * 16 + 8, y: 9 * 16 + 8 },
    pettedApolloToday: false,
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

/** Returns null when there is no save or it cannot be read. Fills any missing fields from a new game. */
export function load(store: Storage, key: string): GameState | null {
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<GameState>;
    if (data.version !== 1) return null;
    const base = newGame();
    return {
      ...base,
      ...data,
      seeds: { ...base.seeds, ...data.seeds },
      produce: { ...base.produce, ...data.produce },
      stats: { ...base.stats, ...data.stats },
      plots: data.plots ?? {},
      player: data.player ?? base.player,
    } as GameState;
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
