import { DECOR_BY_ID } from '../data/decor';
import type { GameState } from '../state/GameState';
import { APOLLO_TILE, CHILD_TILES, HOME_H, HOME_W, HOME_WALL_ROWS } from '../world/homeLayout';
import { blockedIndoors } from './decor';

export type Tile = [number, number];
const key = (x: number, y: number) => `${x},${y}`;

/** Floor tiles Apollo can't walk on: the bed, the workbench and solid furniture. */
export const dogBlocked = (s: GameState) => blockedIndoors(s);

export const isFloor = ([x, y]: Tile) => x >= 0 && x < HOME_W && y >= HOME_WALL_ROWS && y < HOME_H;

/** Shortest walk between two floor tiles, avoiding furniture (the start tile may be anything). */
export function dogPath(blocked: Set<string>, from: Tile, to: Tile): Tile[] | null {
  if (!isFloor(to) || blocked.has(key(...to))) return null;
  const prev = new Map<string, string | null>([[key(...from), null]]);
  const queue: Tile[] = [from];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (x === to[0] && y === to[1]) {
      const path: Tile[] = [];
      let k: string | null = key(x, y);
      while (k) { const [a, b] = k.split(',').map(Number); path.unshift([a, b]); k = prev.get(k) ?? null; }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: Tile = [x + dx, y + dy];
      if (!isFloor(n) || blocked.has(key(...n)) || prev.has(key(...n))) continue;
      prev.set(key(...n), key(x, y));
      queue.push(n);
    }
  }
  return null;
}

/** Floor tiles just under each window, where he likes to watch the garden. */
export function windowSpots(s: GameState, blocked: Set<string>): Tile[] {
  const out: Tile[] = [];
  for (const p of s.home.placed) {
    if (p.map !== 'home' || p.id !== 'i_window') continue;
    const def = DECOR_BY_ID[p.id];
    const t: Tile = [p.x + Math.floor((def?.w ?? 1) / 2), HOME_WALL_ROWS];
    if (!blocked.has(key(...t))) out.push(t);
  }
  return out;
}

export type DogPlan =
  | { kind: 'nap'; tile: Tile }
  | { kind: 'window'; tile: Tile }
  | { kind: 'sniff'; tile: Tile }
  | { kind: 'cradle'; tile: Tile }
  | { kind: 'spin' }
  | { kind: 'stretch' }
  | { kind: 'sit' };

/** What Apollo feels like doing next. Mostly dozing by the fire, sometimes a little adventure. */
export function nextPlan(s: GameState, blocked: Set<string>, rand: () => number, opts: { rain: boolean; night: boolean }): DogPlan {
  const free = (t: Tile) => isFloor(t) && !blocked.has(key(...t));
  const r = rand();
  const sleepy = opts.rain || opts.night ? 0.25 : 0;
  if (r < 0.3 + sleepy) return { kind: 'nap', tile: APOLLO_TILE };
  const baby = s.family.children.find((c) => s.day - c.born < 21);
  if (baby && r < 0.42 + sleepy && free(CHILD_TILES[0])) {
    const near: Tile = [CHILD_TILES[0][0] - 1, CHILD_TILES[0][1]];
    return { kind: 'cradle', tile: free(near) ? near : CHILD_TILES[0] };
  }
  const windows = windowSpots(s, blocked);
  if (windows.length && r < 0.55 + sleepy) return { kind: 'window', tile: windows[Math.floor(rand() * windows.length)] };
  if (r < 0.65 + sleepy) return { kind: 'spin' };
  if (r < 0.75 + sleepy) return { kind: 'stretch' };
  if (r < 0.82 + sleepy) return { kind: 'sit' };
  for (let i = 0; i < 12; i++) {
    const t: Tile = [Math.floor(rand() * HOME_W), HOME_WALL_ROWS + Math.floor(rand() * (HOME_H - HOME_WALL_ROWS))];
    if (free(t)) return { kind: 'sniff', tile: t };
  }
  return { kind: 'nap', tile: APOLLO_TILE };
}
