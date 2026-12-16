import { MAP_H, MAP_W } from '../config';

export type TileKind = 'grass' | 'path' | 'field' | 'water' | 'tree' | 'house' | 'door' | 'crate' | 'stand';

export const HOUSE = { x: 5, y: 3, w: 6, h: 4 };
export const DOOR = { x: 8, y: 6 };
export const CRATE = { x: 11, y: 7 };
export const STAND = { x: 3, y: 9, w: 2 };
export const FIELD = { x: 14, y: 8, w: 14, h: 12 };
export const POND = { x: 29, y: 20, w: 6, h: 5 };

export const BLOCKING: TileKind[] = ['water', 'tree', 'house', 'door', 'crate', 'stand'];
export const INTERACTIVE: TileKind[] = ['door', 'crate', 'stand'];

const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const SCATTERED_TREES = [
  [4, 15], [6, 22], [11, 25], [30, 5], [34, 9], [24, 25], [36, 15], [19, 4],
];

export function buildMap(): TileKind[][] {
  const m: TileKind[][] = [];
  for (let y = 0; y < MAP_H; y++) {
    const row: TileKind[] = [];
    for (let x = 0; x < MAP_W; x++) {
      let k: TileKind = 'grass';
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) k = 'tree';
      else if (inRect(x, y, FIELD)) k = 'field';
      else if (inRect(x, y, POND)) k = 'water';
      else if (x === DOOR.x && y === DOOR.y) k = 'door';
      else if (inRect(x, y, HOUSE)) k = 'house';
      else if (x === CRATE.x && y === CRATE.y) k = 'crate';
      else if (y === STAND.y && x >= STAND.x && x < STAND.x + STAND.w) k = 'stand';
      else if ((x === DOOR.x && y > DOOR.y && y <= 12) || (y === 12 && x > DOOR.x && x < FIELD.x)) k = 'path';
      else if (y === 10 && x >= 3 && x < DOOR.x) k = 'path';
      row.push(k);
    }
    m.push(row);
  }
  for (const [x, y] of SCATTERED_TREES) m[y][x] = 'tree';
  return m;
}
