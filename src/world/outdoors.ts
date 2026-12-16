import { TILE } from '../config';
import { prop, rng } from './props';
import { HOME_EXIT_TX, HOME_H } from './homeLayout';
import { Ground, Hotspot, HouseAtlas, MapDef, Prop, Rect } from './types';

export const W = 76;
export const H = 50;
const T = TILE;
const tiles = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const px = (r: Rect): Rect => ({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T });
const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const grow = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });

export const FIELD = tiles(13, 9, 10, 7);
export const POND = tiles(3, 21, 6, 5);
/** The stream runs down from the north past the mill, under the bridge and into the lake. */
export const RIVER = tiles(58, 0, 2, 33);
export const LAKE = tiles(57, 33, 13, 8);
/** Wooden planks over water: the bridge on the road, and Tobias's pier. */
const BRIDGES: Rect[] = [tiles(58, 17, 2, 2), tiles(63, 37, 7, 2)];
export const ORCHARD = tiles(4, 37, 18, 9);
const HOLLOW = tiles(38, 36, 8, 4);
const MEADOW = tiles(16, 24, 9, 9);
const LOOKOUT = tiles(64, 3, 9, 3);
const PATHS: Rect[] = [
  tiles(7, 9, 2, 10), // from her door
  tiles(9, 11, 3, 2), // to the field gate
  tiles(7, 17, 39, 2), // the main road
  tiles(37, 11, 2, 7), // to the shop
  tiles(44, 11, 2, 7), // to the cottage
  tiles(36, 12, 11, 5), // village square
  tiles(31, 19, 2, 10), // into the grove
  tiles(28, 28, 9, 5), // the grove clearing
  tiles(46, 17, 27, 2), // the road on east, over the bridge
  tiles(50, 11, 2, 6), // to Ivy's cottage
  tiles(54, 7, 2, 10), // up to the mill
  tiles(63, 13, 2, 4), // to Rosa's house
  tiles(68, 6, 2, 11), // up the hill to the lookout
  LOOKOUT,
  tiles(71, 19, 2, 19), // down to Tobias's hut and the lake
  tiles(70, 37, 1, 2), // onto the pier
  tiles(12, 19, 2, 19), // south to the orchard
  tiles(9, 37, 8, 2), // the orchard gate
  tiles(37, 30, 5, 2), tiles(40, 32, 2, 4), // a little trail east from the old oak...
  tiles(39, 37, 6, 2), // ...to a hidden hollow
];
const FOREST = tiles(26, 20, 31, 27);

/** Her garden: the grass around her cottage where she can put benches, a pond, trees and more. */
export const YARD: Rect[] = [tiles(1, 2, 5, 7), tiles(11, 2, 2, 5), tiles(1, 9, 5, 9), tiles(9, 13, 3, 4)];

/** Named places around the valley. She finds each one by walking into it. */
export interface Place { id: string; name: string; rect: Rect; hint: string }
export const PLACES: Place[] = [
  { id: 'square', name: 'The village square', rect: tiles(35, 10, 13, 8), hint: 'Walk east along the road to the village square' },
  { id: 'pond', name: 'Willow pond', rect: grow(POND, 2), hint: 'Find the pond south-west of your farm' },
  { id: 'grove', name: 'The old oak grove', rect: tiles(27, 26, 11, 8), hint: 'Follow the signpost south to the old oak' },
  { id: 'meadow', name: 'The bee meadow', rect: MEADOW, hint: 'Look for beehives in the wildflower meadow south of the road' },
  { id: 'orchard', name: 'The old orchard', rect: ORCHARD, hint: 'Take the little path south of the road to the orchard' },
  { id: 'bridge', name: 'Millbrook bridge', rect: tiles(57, 16, 4, 4), hint: 'Cross the stream at the east end of the village' },
  { id: 'mill', name: 'The old mill', rect: tiles(52, 2, 9, 8), hint: 'Follow the stream north to the old mill' },
  { id: 'lookout', name: 'Hilltop lookout', rect: tiles(63, 2, 11, 5), hint: 'Climb the hill path past the bridge for the view' },
  { id: 'lake', name: 'Stillwater lake', rect: tiles(57, 32, 17, 10), hint: 'Follow the path south past the bridge to the lake' },
  { id: 'hollow', name: 'Bluebell hollow', rect: grow(HOLLOW, 1), hint: 'A trail leads east from the old oak. Where does it go?' },
];

/** House sprites are 136 x 186 with the door 60px from their left edge. */
function house(atlas: HouseAtlas, left: number, top: number): { prop: Prop; door: Rect } {
  const p: Prop = {
    atlas, x: left + 68, y: top + 186,
    solid: { x: left + 4, y: top + 96, w: 112, h: 84 },
    glows: [{ kind: 'window', x: left + 26, y: top + 130 }, { kind: 'window', x: left + 94, y: top + 130 }],
  };
  return { prop: p, door: { x: left + 46, y: top + 170, w: 28, h: 22 } };
}

/** A wooden fence one tile outside the field, with a gate on the left facing her house. */
export const FIELD_GATE_ROWS = [FIELD.y + 2, FIELD.y + 3];
function addFence(props: Prop[], solids: Rect[]) {
  const x0 = FIELD.x - 1, x1 = FIELD.x + FIELD.w, y0 = FIELD.y - 1, y1 = FIELD.y + FIELD.h;
  // Frames in fence.png (3 columns): 3 = post, 4 = post with rail down, 1 = rail, 6/8 = top corners, 12/14 = bottom corners.
  const put = (tx: number, ty: number, frame: number) =>
    props.push({ atlas: 'fence', frame: String(frame), x: tx * T + 16, y: ty * T + 32 });
  for (let tx = x0; tx <= x1; tx++) {
    put(tx, y0, tx === x0 ? 6 : tx === x1 ? 8 : 1);
    put(tx, y1, tx === x0 ? 12 : tx === x1 ? 14 : 1);
  }
  for (let ty = y0 + 1; ty < y1; ty++) {
    put(x1, ty, 4);
    if (FIELD_GATE_ROWS.includes(ty)) continue;
    put(x0, ty, FIELD_GATE_ROWS.includes(ty + 1) ? 3 : 4);
  }
  const top = y0 * T + 18, bottom = y1 * T + 18;
  solids.push(
    { x: x0 * T + 8, y: top, w: (x1 - x0) * T + 16, h: 10 },
    { x: x0 * T + 8, y: bottom, w: (x1 - x0) * T + 16, h: 10 },
    { x: x1 * T + 10, y: top, w: 12, h: bottom - top },
    { x: x0 * T + 10, y: top, w: 12, h: FIELD_GATE_ROWS[0] * T - top },
    { x: x0 * T + 10, y: (FIELD_GATE_ROWS[1] + 1) * T, w: 12, h: bottom - (FIELD_GATE_ROWS[1] + 1) * T },
  );
}

/** Kept open for the coop and cow shed Mark can build, east of the field. */
export const FARMYARD: Rect = { x: 770, y: 96, w: 290, h: 400 };
/** The hen house stands at the back of a small fenced run; the cow shed sits below it. */
export const COOP_AT = { x: 880, y: 222 };
export const SHED_AT = { x: 880, y: 520 };
/** The hens' run, in tiles: fence corners and the gap in the bottom rail where she walks in. */
export const HEN_RUN = { x0: 25, y0: 5, x1: 31, y1: 9, gate: 28 };
/** Where the hens potter about inside the run (pixels). */
export const HEN_YARD: Rect = { x: 842, y: 236, w: 140, h: 44 };

/** Each house: its sprite, top-left corner and the room inside. Step-out spots are just below the door. */
export const HOUSES = {
  home: { atlas: 'house_home', left: 192, top: 96 },
  shop: { atlas: 'house_shop', left: 1152, top: 160 },
  mark_home: { atlas: 'house_mark', left: 1376, top: 160 },
  ivy_home: { atlas: 'house_ivy', left: 1568, top: 180 },
  rosa_home: { atlas: 'house_rosa', left: 1984, top: 224 },
  tobias_home: { atlas: 'house_tobias', left: 2240, top: 880 },
} as const;
export type HouseId = keyof typeof HOUSES;
export const doorOut = (id: HouseId) => ({ x: HOUSES[id].left + 60, y: HOUSES[id].top + 208 });
export const HOME_DOOR_OUT = doorOut('home');
export const SHOP_DOOR_OUT = doorOut('shop');
const MILL = { left: 1696, top: 40 };

export function buildOutdoors(): MapDef {
  const ground: Ground[][] = [];
  for (let y = 0; y < H; y++) {
    const row: Ground[] = [];
    for (let x = 0; x < W; x++) {
      let g: Ground = 'grass';
      if (PATHS.some((r) => inside(r, x, y))) g = 'path';
      if (inside(FIELD, x, y)) g = 'field';
      if (inside(POND, x, y) || inside(RIVER, x, y) || inside(LAKE, x, y)) g = 'water';
      if (BRIDGES.some((r) => inside(r, x, y))) g = 'bridge';
      row.push(g);
    }
    ground.push(row);
  }

  const props: Prop[] = [];
  const hotspots: Hotspot[] = [];
  const solids: Rect[] = [
    { x: -40, y: 0, w: 72, h: H * T }, { x: W * T - 32, y: 0, w: 72, h: H * T },
    { x: 0, y: -40, w: W * T, h: 100 }, { x: 0, y: H * T - 48, w: W * T, h: 88 },
  ];
  // Water is solid, row by row, except where planks cross it.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; ) {
      if (ground[y][x] !== 'water') { x++; continue; }
      let e = x;
      while (e < W && ground[y][e] === 'water') e++;
      solids.push({ x: x * T, y: y * T, w: (e - x) * T, h: T });
      x = e;
    }

  // Buildings
  for (const [id, h] of Object.entries(HOUSES)) {
    const b = house(h.atlas, h.left, h.top);
    props.push(b.prop);
    hotspots.push({ kind: 'door', auto: true, rect: b.door, target: id === 'home' ? { map: 'home', x: HOME_EXIT_TX * T + 16, y: HOME_H * T - 30, face: 'up' } : { map: id as HouseId, x: 144, y: 226, face: 'up' } });
  }
  // The old mill: its door is shut, but the wheel still turns.
  const mill = house('house_mill', MILL.left, MILL.top);
  props.push(mill.prop);
  hotspots.push({ kind: 'note', rect: { ...mill.door, y: mill.door.y - 6, h: 30 },
    lines: ['The old mill. The miller retired years ago, but the wheel still turns, just for the joy of it.'],
    rainLines: ['The stream is running fast with rain. The mill wheel spins and splashes.'] });

  // The farm
  const add = (p: Prop, lines?: string[], rainLines?: string[]) => {
    props.push(p);
    if (lines && p.solid) hotspots.push({ kind: 'note', rect: grow(p.solid, 10), lines, rainLines });
    return p;
  };
  // Her garden workbench, to the right of the cottage: where she plans the garden.
  props.push({ atlas: 'planter', frame: 'workbench', x: 384, y: 256, solid: { x: 356, y: 232, w: 56, h: 22 } });
  hotspots.push({ kind: 'bench', rect: { x: 354, y: 216, w: 60, h: 44 } });
  // The flower planters Mark builds stand either side of her door (drawn in WorldScene once built).
  const chest = add(prop('village', 'chest', 160, 290));
  hotspots.push({ kind: 'ship', rect: grow(chest.solid!, 10) });
  add(prop('village', 'woodpile', 168, 232));
  add(prop('village', 'scarecrow', 800, 300), ["Your scarecrow's hat has seen better days. The crows don't seem to mind."]);
  add(prop('village', 'haybale', 978, 506));
  // Mark's yard: a stump he works at, beside his woodpile
  add(prop('village', 'woodpile', 1500, 372), ['Neatly stacked oak and pine, sorted by some system only Mark understands.']);
  addFence(props, solids);
  add(prop('village', 'sign_board', 11 * T + 6, 11 * T - 4), ['Your field. Till, plant and water anything inside the fence.', 'Crops grow a little every night.']);

  // Road lamps and the village
  for (const tx of [10, 24, 34, 42]) {
    add(prop('village', 'lamp_post', tx * T + 16, 16 * T + 10, { glows: [{ kind: 'lantern', x: tx * T + 16, y: 16 * T - 92 }] }));
  }
  add(prop('village', 'lamp_post', 36 * T, 12 * T - 6, { glows: [{ kind: 'lantern', x: 36 * T, y: 12 * T - 108 }] }));
  // The village notice board, where neighbours pin little requests.
  const board = add(prop('village', 'sign_board', 44 * T + 16, 12 * T + 24));
  hotspots.push({ kind: 'board', rect: grow(board.solid ?? { x: 44 * T, y: 12 * T, w: 32, h: 24 }, 12) });
  add(prop('village', 'fountain', 41 * T + 16, 15 * T + 8), ['Coins glint at the bottom of the fountain.', 'Someone in this village makes a lot of wishes.']);
  add(prop('village', 'well', 34 * T, 13 * T), ['You peer into the old well.', 'Far below, something glimmers like a star.']);
  add(prop('village', 'bench', 41 * T + 16, 13 * T - 2));
  add(prop('village', 'cart', 47 * T, 15 * T));
  add(prop('village', 'signpost', 29 * T + 16, 20 * T + 8), ['East: Meadowlight village.', 'South: the old oak grove.']);
  add(prop('village', 'signpost', 14 * T + 16, 20 * T + 8), ['South: the old orchard.', 'Help yourself to anything that falls.']);
  add(prop('village', 'signpost', 66 * T + 16, 16 * T + 8), ['North: the hilltop lookout.', 'South: Stillwater lake.']);
  add(prop('village', 'lamp_post', 52 * T + 16, 16 * T + 10, { glows: [{ kind: 'lantern', x: 52 * T + 16, y: 16 * T - 92 }] }));
  add(prop('village', 'lamp_post', 62 * T, 16 * T + 10, { glows: [{ kind: 'lantern', x: 62 * T, y: 16 * T - 92 }] }));
  add(prop('village', 'lamp_post', 70 * T + 16, 20 * T + 10, { glows: [{ kind: 'lantern', x: 70 * T + 16, y: 20 * T - 92 }] }));

  // Market stalls by the road, waiting for market day
  add(prop('extra', 'stall_orange', 1632, 760, { solid: { x: 1602, y: 700, w: 60, h: 54 } }),
    ["Ivy's flower stall. A bucket of tulips waits for market day."]);
  add(prop('extra', 'stall_blue', 1728, 760, { solid: { x: 1698, y: 700, w: 60, h: 54 } }),
    ['A cloth stall. Someone has left a half-knitted scarf folded on the counter.']);

  // Ivy's garden: flowers all along the front of her cottage, and her covered well
  for (const [fx, f] of [[1578, 'flower1'], [1592, 'flower2'], [1690, 'flower3'], [1706, 'flower1'], [1722, 'flower2']] as const)
    add(prop('decor', f, fx, 392, { solid: undefined }));
  add(prop('decor', 'sunflower', 1548, 360, { solid: undefined }));
  add(prop('extra', 'well_roof', 1520, 470, { solid: { x: 1496, y: 440, w: 48, h: 26 } }), ['Ivy waters her whole garden from this well.', 'The bucket has a painted daisy on it.']);

  // The mill, its wheel in the stream, and a yard of sacks and troughs
  props.push({ atlas: 'extra', frame: 'wheel1', x: 59 * T, y: 236, depth: 236, anim: ['wheel1', 'wheel2', 'wheel3', 'wheel4'] });
  add(prop('extra', 'water_trough', 1660, 260, { solid: { x: 1636, y: 238, w: 48, h: 18 } }));
  add(prop('extra', 'wheelbarrow', 1810, 282, { solid: { x: 1776, y: 258, w: 70, h: 20 } }), ['An old wheelbarrow, dusty with flour from years ago.']);

  // The bridge rails
  for (const tx of [58, 59]) {
    props.push({ atlas: 'fence', frame: '1', x: tx * T + 16, y: 17 * T });
    props.push({ atlas: 'fence', frame: '1', x: tx * T + 16, y: 20 * T });
  }

  // Rosa's house: a bench by her door, and a lamp she leaves on
  add(prop('village', 'bench', 2112, 420), ["Rosa's porch bench. There is a teacup ring on the armrest."]);

  // The lookout: a bench with the whole valley below
  add(prop('village', 'bench', 2160, 150), ['From up here you can see the whole valley:', 'your farm, the square, and the mill wheel turning.'],
    ['Rain drifts across the valley like a soft grey curtain.', 'Somewhere below, a lamp is already lit.']);
  add(prop('village', 'bench', 2256, 150));
  add(prop('decor', 'flower2', 2080, 140, { solid: undefined }));
  add(prop('decor', 'flower3', 2310, 160, { solid: undefined }));

  // Tobias's hut by the lake: his old boat shelter and a stack of logs
  add(prop('extra', 'shelter', 2196, 1010, { solid: { x: 2166, y: 960, w: 60, h: 44 } }), ['Tobias\'s old boat sits under here, upside down. Someone has painted "Marigold" on the side.']);
  add(prop('extra', 'logs', 2408, 1040, { solid: { x: 2386, y: 1010, w: 44, h: 24 } }));
  props.push({ atlas: 'decor', frame: 'lily', x: 60 * T, y: 35 * T, flat: true });
  props.push({ atlas: 'decor', frame: 'lily', x: 66 * T, y: 40 * T + 8, flat: true });
  props.push({ atlas: 'decor', frame: 'lily', x: 59 * T + 16, y: 39 * T, flat: true });
  add(prop('decor', 'reeds', 57 * T + 8, 41 * T, { solid: undefined }));
  add(prop('decor', 'reeds', 69 * T + 4, 40 * T + 20, { solid: undefined }));
  hotspots.push({ kind: 'note', rect: { x: 63 * T - 10, y: 37 * T, w: 30, h: 2 * T }, lines: ['The water is so still the clouds look like they are swimming.'],
    rainLines: ['Raindrops make a thousand little rings across the lake.'] });

  // The old orchard: rows of fruit trees, a bench and a wheelbarrow
  for (const [i, oy] of [1260, 1356, 1452].entries())
    for (let ox = 168 + (i % 2) * 40; ox < 700; ox += 96) {
      if (ox > 350 && ox < 480) continue; // keep the middle aisle open
      add(prop('decor', i === 1 ? 'small_tree' : 'round_tree', ox, oy));
    }
  add(prop('village', 'bench', 416, 1280), ['A bench under the apple trees, worn smooth by years of picnics.']);
  add(prop('extra', 'wheelbarrow', 540, 1222, { solid: { x: 506, y: 1198, w: 70, h: 20 } }));
  add(prop('extra', 'trough', 300, 1220, { solid: { x: 276, y: 1196, w: 48, h: 20 } }));

  // Bluebell hollow: a quiet clearing deep in the woods
  add(prop('decor', 'log', 42 * T, 38 * T + 4), ['Two sets of initials are carved into the log.', 'One of them is an M. The other has worn away.']);
  add(prop('decor', 'stump', 39 * T + 8, 39 * T + 20));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    add(prop('decor', ['flower1', 'flower3', 'flower2'][i % 3], 42 * T + Math.cos(a) * 130, 38 * T + Math.sin(a) * 60, { solid: undefined }));
  }

  // The bee meadow: the village hives among the wildflowers
  add(prop('extra', 'hives', 20 * T + 16, 28 * T, { solid: { x: 20 * T + 16 - 60, y: 28 * T - 40, w: 120, h: 36 } }),
    ['The village beehives, humming away.', 'A little sign: "Honey at Rosa\'s, when the bees allow."'],
    ['The bees are tucked up inside today, waiting for the sun.']);
  add(prop('extra', 'haystack', 24 * T, 31 * T, { solid: { x: 24 * T - 22, y: 31 * T - 26, w: 44, h: 22 } }));
  add(prop('extra', 'sheaf', 17 * T, 31 * T + 8, { solid: { x: 17 * T - 10, y: 31 * T - 6, w: 20, h: 12 } }));
  for (let i = 0; i < 26; i++) {
    const fx = MEADOW.x * T + 20 + ((i * 97) % (MEADOW.w * T - 40)), fy = MEADOW.y * T + 30 + ((i * 53) % (MEADOW.h * T - 60));
    if (Math.abs(fx - (20 * T + 16)) < 80 && Math.abs(fy - 27 * T) < 50) continue;
    add(prop('decor', ['flower1', 'flower2', 'flower3', 'flower4'][i % 4], fx, fy, { solid: undefined }));
  }

  // The pond
  add(prop('decor', 'reeds', POND.x * T + 8, (POND.y + 1) * T, { solid: undefined }));
  add(prop('decor', 'reeds', (POND.x + POND.w) * T - 4, (POND.y + 4) * T, { solid: undefined }));
  props.push({ atlas: 'decor', frame: 'lily', x: (POND.x + 2) * T, y: (POND.y + 3) * T, flat: true });
  props.push({ atlas: 'decor', frame: 'lily', x: (POND.x + 4) * T, y: (POND.y + 2) * T + 10, flat: true });

  // The great old oak in the grove, with mushrooms in its shade
  const elder = add(prop('decor', 'elder_tree', 32 * T + 4, 31 * T + 20),
    ['This old oak has stood here for hundreds of years.', 'Birds are nesting high in its branches.'],
    ['Rain drips softly through the leaves of the old oak.', 'It is dry and quiet underneath.']);
  void elder;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const mx = 32 * T + Math.cos(a) * 120, my = 30 * T + Math.sin(a) * 50;
    props.push({ atlas: 'decor', frame: `mush${(i % 4) + 1}`, x: mx, y: my });
  }

  // Trees: a forest wall around the edge, a grove in the south-east, a few around the farm
  const r = rng(7);
  const keepClear = [...PATHS.map((p) => grow(px(p), 40)), grow(px(FIELD), 72), grow(px(POND), 30),
    { x: 150, y: 60, w: 260, h: 260 }, { x: 1120, y: 120, w: 400, h: 260 }, { x: 880, y: 760, w: 300, h: 400 }, FARMYARD,
    ...Object.values(HOUSES).map((h) => ({ x: h.left - 30, y: h.top - 20, w: 196, h: 250 })),
    { x: MILL.left - 60, y: 0, w: 280, h: 320 }, { x: 1470, y: 400, w: 120, h: 100 }, { x: 1560, y: 560, w: 240, h: 340 }, { x: 1090, y: 600, w: 420, h: 150 },
    grow(px(RIVER), 24), grow(px(LAKE), 36), grow(px(ORCHARD), 16), grow(px(HOLLOW), 80), grow(px(MEADOW), 20), { x: 56 * T, y: 40 * T, w: 15 * T, h: 4 * T }, grow(px(LOOKOUT), 50), { x: 2140, y: 900, w: 300, h: 180 }];
  const blocked = (x: number, y: number) => keepClear.some((k) => x > k.x && x < k.x + k.w && y > k.y && y < k.y + k.h);
  const placed: Array<{ x: number; y: number }> = [];
  const tryTree = (x: number, y: number, frames: string[], minGap: number) => {
    if (blocked(x, y) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) return false;
    placed.push({ x, y });
    add(prop('decor', frames[Math.floor(r() * frames.length)], x, y));
    return true;
  };
  const OAKS = ['oak1', 'oak2', 'oak3', 'oak4'];
  for (let x = 20; x < W * T; x += 90 + r() * 40) tryTree(x, 78 + r() * 20, OAKS, 70);
  for (let x = 60; x < W * T; x += 110 + r() * 40) tryTree(x, 24 + r() * 10, OAKS, 60);
  for (let x = 20; x < W * T; x += 90 + r() * 40) tryTree(x, H * T - 10 - r() * 20, OAKS, 70);
  for (let y = 120; y < H * T - 60; y += 70 + r() * 30) {
    tryTree(26 + r() * 16, y, ['pine', 'oak1', 'tall_tree'], 55);
    tryTree(W * T - 26 - r() * 16, y, ['pine', 'oak3', 'tall_tree'], 55);
  }
  const fz = px(FOREST);
  for (let i = 0; i < 260; i++) tryTree(fz.x + r() * fz.w, fz.y + r() * fz.h, [...OAKS, 'pine', 'pine', 'tall_tree', 'round_tree'], 78);
  // Woods east of the stream, around the lake path, and a few trees on the hill
  for (let i = 0; i < 70; i++) tryTree(60 * T + r() * 15 * T, 19 * T + r() * 13 * T, [...OAKS, 'pine', 'round_tree'], 80);
  for (let i = 0; i < 30; i++) tryTree(60 * T + r() * 15 * T, 6 * T + r() * 9 * T, ['small_tree', 'round_tree', 'oak2', 'pine'], 110);
  for (let i = 0; i < 40; i++) tryTree(2 * T + r() * 24 * T, 36 * T + r() * 13 * T, ['pine', 'round_tree', 'oak1', 'oak3'], 80);
  for (let i = 0; i < 30; i++) tryTree(57 * T + r() * 18 * T, 41 * T + r() * 8 * T, [...OAKS, 'pine'], 80);
  for (let i = 0; i < 40; i++) tryTree(60 + r() * 300, 27 * T + r() * 7 * T, ['pine', 'round_tree', 'small_tree', 'oak2'], 80);
  for (let i = 0; i < 30; i++) tryTree(13 * T + r() * 18 * T, 3 * T + r() * 4 * T, ['small_tree', 'round_tree', 'bush_round'], 110);

  // Forest floor and meadow details
  const decor = (frames: string[], n: number, area: Rect, solid = false) => {
    for (let i = 0; i < n; i++) {
      const x = area.x + r() * area.w, y = area.y + r() * area.h;
      const tx = Math.floor(x / T), ty = Math.floor(y / T);
      if (blocked(x, y) || ground[ty]?.[tx] !== 'grass') continue;
      const f = frames[Math.floor(r() * frames.length)];
      add(prop('decor', f, x, y, solid ? {} : { solid: undefined }));
    }
  };
  decor(['mush1', 'mush2', 'mush3', 'mush4'], 40, fz);
  decor(['bush1', 'bush2', 'bush3', 'stump', 'log'], 16, fz, true);
  decor(['flower1', 'flower2', 'flower3'], 140, { x: 64, y: 120, w: W * T - 128, h: 19 * T });
  decor(['flower1', 'flower2', 'flower3', 'flower4'], 30, px(ORCHARD));
  decor(['bush1', 'bush2', 'bush3', 'stump'], 10, { x: 60 * T, y: 19 * T, w: 15 * T, h: 22 * T }, true);
  decor(['flower4', 'sunflower'], 10, { x: 64, y: 200, w: 26 * T, h: 16 * T });
  decor(['bush1', 'bush2', 'bush3'], 12, { x: 64, y: 120, w: W * T - 128, h: 19 * T }, true);

  // Open ground in the grove and around the pond where wild finds can turn up: grass, not under
  // a tree, not against anything solid, and not on top of other little props.
  const forage: Array<{ x: number; y: number }> = [];
  const allSolids = [...solids, ...props.flatMap((p) => (p.solid ? [p.solid] : []))].map((r) => grow(r, 12));
  const isTree = (p: Prop) => p.atlas === 'decor' && /oak|pine|tree/.test(p.frame ?? '');
  for (const zone of [FOREST, grow(POND, 3), ORCHARD, grow(LAKE, 2)])
    for (let ty = Math.max(2, zone.y); ty < Math.min(H - 2, zone.y + zone.h); ty++)
      for (let tx = Math.max(2, zone.x); tx < Math.min(W - 2, zone.x + zone.w); tx++) {
        if (ground[ty]?.[tx] !== 'grass') continue;
        const x = tx * T + 16, y = ty * T + 22;
        if (allSolids.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)) continue;
        if (props.some((p) => (isTree(p) ? Math.abs(p.x - x) < 60 && y > p.y - 160 && y < p.y + 8 : Math.hypot(p.x - x, p.y - y) < 20))) continue;
        if (forage.some((f) => Math.hypot(f.x - x, f.y - y) < 40)) continue;
        forage.push({ x, y });
      }

  return {
    id: 'outdoors', name: 'Meadowlight', w: W, h: H, outdoor: true, ground, props, hotspots, solids, forage,
    field: FIELD,
    fireflies: [px(FOREST), grow(px(POND), 40), grow(px(LAKE), 40), px(ORCHARD)],
    musicZones: [{ rect: px(FOREST), music: 'woodland_fantasy' }],
    music: { clear: 'town_theme', rain: 'early_rain' },
  };
}

/** The two flower planters either side of her door (bottom-centre of each box). */
export const PLANTER_AT = [{ x: 216, y: 312 }, { x: 288, y: 312 }];
export const planterRect = (box: number): Rect => ({ x: PLANTER_AT[box].x - 20, y: PLANTER_AT[box].y - 44, w: 40, h: 44 });

/** Mark's garden bench and its two lanterns, looking out over the pond (once he has built them). */
export const POND_BENCH = { x: 240, y: 664 };
