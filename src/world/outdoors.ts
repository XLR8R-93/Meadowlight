import { TILE } from '../config';
import { prop, rng } from './props';
import { Ground, Hotspot, MapDef, Prop, Rect } from './types';

export const W = 50;
export const H = 36;
const T = TILE;
const tiles = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const px = (r: Rect): Rect => ({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T });
const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const grow = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });

export const FIELD = tiles(13, 9, 10, 7);
export const POND = tiles(3, 21, 6, 5);
const PATHS: Rect[] = [
  tiles(7, 9, 2, 10), // from her door
  tiles(9, 11, 3, 2), // to the field gate
  tiles(7, 17, 39, 2), // the main road
  tiles(37, 11, 2, 7), // to the shop
  tiles(44, 11, 2, 7), // to the cottage
  tiles(36, 12, 11, 5), // village square
  tiles(31, 19, 2, 10), // into the grove
  tiles(28, 28, 9, 5), // the grove clearing
];
const FOREST = tiles(26, 20, 23, 16);

/** House sprites are 136 x 186 with the door 60px from their left edge. */
function house(atlas: 'house_home' | 'house_shop', left: number, top: number): { prop: Prop; door: Rect } {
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

/** Kept open for the coop and cow shed Bram can build, east of the field. */
export const FARMYARD: Rect = { x: 770, y: 96, w: 290, h: 400 };
export const COOP_AT = { x: 880, y: 290 };
export const SHED_AT = { x: 975, y: 476 };

export const HOME_DOOR_OUT = { x: 252, y: 304 };
export const SHOP_DOOR_OUT = { x: 1212, y: 368 };

export function buildOutdoors(): MapDef {
  const ground: Ground[][] = [];
  for (let y = 0; y < H; y++) {
    const row: Ground[] = [];
    for (let x = 0; x < W; x++) {
      let g: Ground = 'grass';
      if (PATHS.some((r) => inside(r, x, y))) g = 'path';
      if (inside(FIELD, x, y)) g = 'field';
      if (inside(POND, x, y)) g = 'water';
      row.push(g);
    }
    ground.push(row);
  }

  const props: Prop[] = [];
  const hotspots: Hotspot[] = [];
  const solids: Rect[] = [
    { x: -40, y: 0, w: 72, h: H * T }, { x: W * T - 32, y: 0, w: 72, h: H * T },
    { x: 0, y: -40, w: W * T, h: 100 }, { x: 0, y: H * T - 48, w: W * T, h: 88 },
    px(POND),
  ];

  // Buildings
  const home = house('house_home', 192, 96);
  const shop = house('house_shop', 1152, 160);
  const cottage = house('house_home', 1376, 160);
  props.push(home.prop, shop.prop, cottage.prop);
  hotspots.push(
    { kind: 'door', auto: true, rect: home.door, target: { map: 'home', x: 144, y: 226, face: 'up' } },
    { kind: 'door', auto: true, rect: shop.door, target: { map: 'shop', x: 144, y: 226, face: 'up' } },
    { kind: 'note', id: 'cottage-door', rect: { ...cottage.door, y: cottage.door.y - 6, h: 30 }, lines: ['The door is locked. A note is pinned to it:', '"Out gathering wood. Back soon. - B."'] },
  );

  // The farm
  const add = (p: Prop, lines?: string[], rainLines?: string[]) => {
    props.push(p);
    if (lines && p.solid) hotspots.push({ kind: 'note', rect: grow(p.solid, 10), lines, rainLines });
    return p;
  };
  const chest = add(prop('village', 'chest', 160, 290));
  hotspots.push({ kind: 'ship', rect: grow(chest.solid!, 10) });
  add(prop('village', 'woodpile', 168, 232));
  add(prop('village', 'scarecrow', 800, 300), ["Your scarecrow's hat has seen better days. The crows don't seem to mind."]);
  add(prop('village', 'haybale', 804, 470));
  // Bram's yard: a stump he works at, beside his woodpile
  add(prop('village', 'woodpile', 1500, 372), ['Neatly stacked oak and pine, sorted by some system only Bram understands.']);
  addFence(props, solids);
  add(prop('village', 'sign_board', 11 * T + 6, 11 * T - 4), ['Your field. Till, plant and water anything inside the fence.', 'Crops grow a little every night.']);
  add(prop('decor', 'sunflower', 120, 300, { solid: undefined }));
  add(prop('decor', 'flower4', 330, 330, { solid: undefined }));

  // Road lamps and the village
  for (const tx of [10, 26, 34, 42]) {
    add(prop('village', 'lamp_post', tx * T + 16, 16 * T + 10, { glows: [{ kind: 'lantern', x: tx * T + 16, y: 16 * T - 92 }] }));
  }
  add(prop('village', 'lamp_post', 36 * T, 12 * T - 6, { glows: [{ kind: 'lantern', x: 36 * T, y: 12 * T - 108 }] }));
  add(prop('village', 'fountain', 41 * T + 16, 15 * T + 8), ['Coins glint at the bottom of the fountain.', 'Someone in this village makes a lot of wishes.']);
  add(prop('village', 'well', 34 * T, 13 * T), ['You peer into the old well.', 'Far below, something glimmers like a star.']);
  add(prop('village', 'bench', 41 * T + 16, 13 * T - 2));
  add(prop('village', 'cart', 47 * T, 15 * T));
  add(prop('village', 'signpost', 29 * T + 16, 20 * T + 8), ['East: Meadowlight village.', 'South: the old oak grove.']);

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
    { x: 150, y: 60, w: 260, h: 260 }, { x: 1120, y: 120, w: 400, h: 260 }, { x: 880, y: 760, w: 300, h: 400 }, FARMYARD];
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
  for (let i = 0; i < 160; i++) tryTree(fz.x + r() * fz.w, fz.y + r() * fz.h, [...OAKS, 'pine', 'pine', 'tall_tree', 'round_tree'], 78);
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
  decor(['flower1', 'flower2', 'flower3'], 90, { x: 64, y: 120, w: W * T - 128, h: 19 * T });
  decor(['flower4', 'sunflower'], 10, { x: 64, y: 200, w: 26 * T, h: 16 * T });
  decor(['bush1', 'bush2', 'bush3'], 12, { x: 64, y: 120, w: W * T - 128, h: 19 * T }, true);

  // Open ground in the grove and around the pond where wild finds can turn up: grass, not under
  // a tree, not against anything solid, and not on top of other little props.
  const forage: Array<{ x: number; y: number }> = [];
  const allSolids = [...solids, ...props.flatMap((p) => (p.solid ? [p.solid] : []))].map((r) => grow(r, 12));
  const isTree = (p: Prop) => p.atlas === 'decor' && /oak|pine|tree/.test(p.frame ?? '');
  for (const zone of [FOREST, grow(POND, 3)])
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
    fireflies: [px(FOREST), grow(px(POND), 40)],
    musicZones: [{ rect: px(FOREST), music: 'woodland_fantasy' }],
    music: { clear: 'town_theme', rain: 'early_rain' },
  };
}
