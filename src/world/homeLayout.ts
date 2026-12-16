/** Her cottage inside: a bigger room so there is space to decorate (and, one day, for little ones). */
export const HOME_W = 13;
export const HOME_H = 9;
export const HOME_WALL_ROWS = 3;
export const HOME_EXIT_TX = 6;
const T = 32;

/** Tiles taken by the fixed bed. */
export const BED_TILES: Array<[number, number]> = [[0, 3], [1, 3], [0, 4], [1, 4]];
/** Her workbench against the back wall, where she plans how to decorate. */
export const BENCH_TILES: Array<[number, number]> = [[10, 3], [11, 3]];
/** Fixed things nothing can be put on: the bed and the workbench. */
export const FIXED_TILES: Array<[number, number]> = [...BED_TILES, ...BENCH_TILES];
/** The garden workbench outside, to the right of her cottage (outdoor tiles). */
export const GARDEN_BENCH_TILES: Array<[number, number]> = [[11, 7], [12, 7]];
/** Spots kept clear so nobody gets boxed in: Apollo by the fire, her husband, the children, the bedside, where she wakes. */
export const APOLLO_TILE: [number, number] = [6, 3];
export const SPOUSE_TILE: [number, number] = [8, 6];
export const CHILD_TILES: Array<[number, number]> = [[10, 4], [11, 6]];
export const BEDSIDE_TILE: [number, number] = [2, 4];
export const WAKE_TILE: [number, number] = [3, 6];
export const DOOR_TILE: [number, number] = [HOME_EXIT_TX, HOME_H - 1];
export const KEEP_CLEAR: Array<[number, number]> = [APOLLO_TILE, SPOUSE_TILE, ...CHILD_TILES, BEDSIDE_TILE, WAKE_TILE, DOOR_TILE];

/** Feet position in the middle of a tile. */
export const tileFeet = ([tx, ty]: [number, number]) => ({ x: tx * T + 16, y: ty * T + 26 });
