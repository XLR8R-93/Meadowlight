import { DECOR_BY_ID, DecorDef, FLOORS, WALLPAPERS, fitsIndoors, fitsOutdoors } from '../data/decor';
import type { GameState, Placed } from '../state/GameState';
import { BENCH_TILES, DOOR_TILE, FIXED_TILES, GARDEN_BENCH_TILES, HOME_EXIT_TX, HOME_H, HOME_W, HOME_WALL_ROWS, KEEP_CLEAR } from '../world/homeLayout';

/** What a new cottage starts with: the same cosy things as before, now movable. */
export const DEFAULT_HOME: Placed[] = [
  { id: 'i_bookshelf', map: 'home', x: 7, y: 3 },
  { id: 'i_plant', map: 'home', x: 8, y: 3 },
  { id: 'i_round_table', map: 'home', x: 4, y: 5 },
  { id: 'i_chair', map: 'home', x: 5, y: 5 },
  { id: 'i_drawers', map: 'home', x: 12, y: 5 },
  { id: 'i_lamp', map: 'home', x: 12, y: 4 },
  { id: 'i_rug', map: 'home', x: 6, y: 7 },
  { id: 'i_window', map: 'home', x: 3, y: 1 },
  { id: 'i_window', map: 'home', x: 9, y: 1 },
  { id: 'i_clock', map: 'home', x: 11, y: 1 },
];

export const newHome = (): GameState['home'] => ({
  wall: 'plain', floor: 'oak', placed: DEFAULT_HOME.map((p) => ({ ...p })), stored: {}, walls: ['plain'], floors: ['oak'],
});

const key = (x: number, y: number) => `${x},${y}`;
export const tilesOf = (def: DecorDef, x: number, y: number) => {
  const out: Array<[number, number]> = [];
  for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) out.push([x + dx, y + dy]);
  return out;
};

/** Tiles that block walking indoors: the bed and every solid piece. */
export function blockedIndoors(s: GameState, except?: Placed): Set<string> {
  const b = new Set(FIXED_TILES.map(([x, y]) => key(x, y)));
  for (const p of s.home.placed) {
    if (p === except || p.map !== 'home') continue;
    const def = DECOR_BY_ID[p.id];
    if (!def || def.walkable || def.kind === 'wall') continue;
    for (const [x, y] of tilesOf(def, p.x, p.y)) b.add(key(x, y));
  }
  return b;
}

/** Can every kept-clear spot still be reached from the door? */
export function allReachable(blocked: Set<string>): boolean {
  const seen = new Set<string>([key(...DOOR_TILE)]);
  const queue: Array<[number, number]> = [DOOR_TILE];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (nx < 0 || nx >= HOME_W || ny < HOME_WALL_ROWS || ny >= HOME_H || seen.has(k) || blocked.has(k)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return KEEP_CLEAR.every(([x, y]) => seen.has(key(x, y)));
}

export type Why = 'ok' | 'outside' | 'taken' | 'keep-clear' | 'boxed-in' | 'wrong-place';

/** Indoors: on the floor (or the wall, for wall pieces), not on anything else, and never boxing anyone in. */
export function canPlaceIndoors(s: GameState, def: DecorDef, x: number, y: number, moving?: Placed, standing?: [number, number]): Why {
  if (!fitsIndoors(def)) return 'wrong-place';
  const tiles = tilesOf(def, x, y);
  if (def.kind === 'wall') {
    if (y !== 1 || x < 0 || x + def.w > HOME_W) return 'outside';
    const clash = s.home.placed.some((p) => p !== moving && p.map === 'home' && DECOR_BY_ID[p.id]?.kind === 'wall'
      && tilesOf(DECOR_BY_ID[p.id], p.x, p.y).some(([a, b]) => tiles.some(([c, e]) => a === c && b === e)));
    // the fireplace chimney sits in the wall above tile 5
    return clash || tiles.some(([tx]) => tx === 5) ? 'taken' : 'ok';
  }
  if (tiles.some(([tx, ty]) => tx < 0 || tx >= HOME_W || ty < HOME_WALL_ROWS || ty >= HOME_H)) return 'outside';
  if (tiles.some(([tx, ty]) => tx === HOME_EXIT_TX && ty === HOME_H - 1)) return 'keep-clear';
  const sameLayer = s.home.placed.filter((p) => p !== moving && p.map === 'home' && DECOR_BY_ID[p.id]
    && (DECOR_BY_ID[p.id].kind === 'rug') === (def.kind === 'rug') && DECOR_BY_ID[p.id].kind !== 'wall');
  const used = new Set(sameLayer.flatMap((p) => tilesOf(DECOR_BY_ID[p.id], p.x, p.y).map(([a, b]) => key(a, b))));
  if (def.kind !== 'rug') FIXED_TILES.forEach(([a, b]) => used.add(key(a, b)));
  if (tiles.some(([a, b]) => used.has(key(a, b)))) return 'taken';
  if (def.walkable) return 'ok';
  if (tiles.some(([a, b]) => KEEP_CLEAR.some(([c, e]) => a === c && b === e))) return 'keep-clear';
  if (standing && tiles.some(([a, b]) => a === standing[0] && b === standing[1])) return 'taken';
  const blocked = blockedIndoors(s, moving);
  tiles.forEach(([a, b]) => blocked.add(key(a, b)));
  return allReachable(blocked) ? 'ok' : 'boxed-in';
}

/** Outdoors: only in her garden, on open grass, not on anything else. `open(tx, ty)` says if a garden tile is free grass. */
export function canPlaceOutdoors(s: GameState, def: DecorDef, x: number, y: number, open: (tx: number, ty: number) => boolean, moving?: Placed, standing?: [number, number]): Why {
  if (!fitsOutdoors(def)) return 'wrong-place';
  const tiles = tilesOf(def, x, y);
  if (tiles.some(([a, b]) => !open(a, b))) return 'outside';
  const used = new Set(s.home.placed.filter((p) => p !== moving && p.map === 'outdoors' && DECOR_BY_ID[p.id])
    .flatMap((p) => tilesOf(DECOR_BY_ID[p.id], p.x, p.y).map(([a, b]) => key(a, b))));
  if (tiles.some(([a, b]) => used.has(key(a, b)))) return 'taken';
  if (!def.walkable && standing && tiles.some(([a, b]) => a === standing[0] && b === standing[1])) return 'taken';
  return 'ok';
}

export const WHY_TEXT: Record<Why, string> = {
  ok: '', outside: "That doesn't fit there.", taken: 'Something is already there.',
  'keep-clear': 'Keep that spot clear so everyone can get about.', 'boxed-in': 'That would block the way through the room.',
  'wrong-place': "That doesn't belong there.",
};

/** Buy a piece: it goes into storage, ready to place. */
export function buy(s: GameState, id: string): boolean {
  const def = DECOR_BY_ID[id];
  if (!def || s.gold < def.price) return false;
  s.gold -= def.price;
  s.home.stored[id] = (s.home.stored[id] ?? 0) + 1;
  return true;
}

export function place(s: GameState, id: string, map: Placed['map'], x: number, y: number): Placed | null {
  if (!s.home.stored[id]) return null;
  s.home.stored[id] -= 1;
  if (!s.home.stored[id]) delete s.home.stored[id];
  const p = { id, map, x, y };
  s.home.placed.push(p);
  return p;
}

/** Pick a piece back up into storage. */
export function store(s: GameState, p: Placed) {
  const i = s.home.placed.indexOf(p);
  if (i < 0) return;
  s.home.placed.splice(i, 1);
  s.home.stored[p.id] = (s.home.stored[p.id] ?? 0) + 1;
}

/** Older saves: put away anything standing where the workbenches now are. */
export function clearFixedSpots(s: GameState) {
  const hits = (p: Placed, spots: Array<[number, number]>) => {
    const def = DECOR_BY_ID[p.id];
    return !!def && def.kind !== 'wall' && tilesOf(def, p.x, p.y).some(([a, b]) => spots.some(([c, e]) => a === c && b === e));
  };
  for (const p of [...s.home.placed]) {
    const def = DECOR_BY_ID[p.id];
    if (p.map === 'home' ? def?.kind !== 'rug' && hits(p, BENCH_TILES) : hits(p, GARDEN_BENCH_TILES)) store(s, p);
  }
}

/** Wallpaper and floors: buy once, switch any time. */
export function setFinish(s: GameState, what: 'wall' | 'floor', id: string): 'bought' | 'switched' | 'poor' | 'unknown' {
  const list = what === 'wall' ? WALLPAPERS : FLOORS, owned = what === 'wall' ? s.home.walls : s.home.floors;
  const f = list.find((x) => x.id === id);
  if (!f) return 'unknown';
  if (!owned.includes(id)) {
    if (s.gold < f.price) return 'poor';
    s.gold -= f.price;
    owned.push(id);
    s.home[what] = id;
    return 'bought';
  }
  s.home[what] = id;
  return 'switched';
}

/** The placed piece covering a tile (solid pieces first, then rugs; wall pieces only on the wall). */
export function pieceAt(s: GameState, map: Placed['map'], tx: number, ty: number): Placed | undefined {
  const here = s.home.placed.filter((p) => p.map === map && DECOR_BY_ID[p.id]
    && tilesOf(DECOR_BY_ID[p.id], p.x, p.y).some(([a, b]) => a === tx && b === ty));
  return here.find((p) => DECOR_BY_ID[p.id].kind !== 'rug') ?? here[0];
}
