import { HOME_DOOR_OUT, HouseId, SHOP_DOOR_OUT, doorOut } from './outdoors';
import { Hotspot, MapDef, Prop, Rect } from './types';

const ROOM_W = 9, ROOM_H = 8, T = 32;
const p = (frame: string, x: number, y: number, solid?: Rect, extra: Partial<Prop> = {}): Prop =>
  ({ atlas: 'interior', frame, x, y, solid, ...extra });

function roomSolids(): Rect[] {
  return [
    { x: 0, y: 0, w: ROOM_W * T, h: 92 },
    { x: -32, y: 0, w: 32, h: ROOM_H * T },
    { x: ROOM_W * T, y: 0, w: 32, h: ROOM_H * T },
    { x: 0, y: ROOM_H * T - 4, w: 4 * T, h: 32 },
    { x: 5 * T, y: ROOM_H * T - 4, w: 4 * T, h: 32 },
  ];
}

export function buildHome(): MapDef {
  const props: Prop[] = [
    p('bed', 48, 160, { x: 18, y: 100, w: 60, h: 58 }),
    p('chimney', 176, 64),
    p('fire1', 176, 96, { x: 162, y: 70, w: 28, h: 26 }, { anim: ['fire1', 'fire2'], glows: [{ kind: 'fire', x: 176, y: 88 }] }),
    p('window', 112, 64, undefined, { flat: true }),
    p('clock', 240, 60, undefined, { flat: true }),
    p('bookshelf', 240, 96, { x: 226, y: 80, w: 28, h: 16 }),
    p('plant', 272, 112, { x: 260, y: 98, w: 24, h: 14 }),
    p('drawers', 272, 196, { x: 258, y: 172, w: 28, h: 24 }),
    p('lamp', 272, 158, undefined, { depth: 197, glows: [{ kind: 'lamp', x: 272, y: 146 }] }),
    p('chair', 178, 180, { x: 166, y: 164, w: 24, h: 14 }),
    p('round_table', 144, 180, { x: 130, y: 156, w: 28, h: 22 }),
    p('rug', 144, 256, undefined, { flat: true }),
  ];
  return {
    id: 'home', name: 'Your cottage', w: ROOM_W, h: ROOM_H, outdoor: false,
    room: { wallRows: 3, exit: { tx: 4 } },
    props,
    solids: [...roomSolids(), { x: 194, y: 120, w: 26, h: 12 }],
    hotspots: [
      { kind: 'door', auto: true, rect: { x: 128, y: 246, w: 32, h: 20 }, target: { map: 'outdoors', ...HOME_DOOR_OUT, face: 'down' } },
      { kind: 'sleep', rect: { x: 14, y: 92, w: 68, h: 72 } },
      { kind: 'note', rect: { x: 156, y: 64, w: 40, h: 40 }, lines: ["The fire crackles and pops. It's Apollo's favourite spot."], rainLines: ['Rain patters on the roof while the fire keeps you warm.'] },
      { kind: 'note', rect: { x: 96, y: 40, w: 32, h: 56 }, lines: ['Sunlight spills across the floorboards.'], rainLines: ['Raindrops race each other down the glass.'] },
      { kind: 'note', rect: { x: 222, y: 60, w: 32, h: 40 }, lines: ['Seed almanacs, a cookbook, and a well-loved book of fairy tales.'] },
    ],
    music: { clear: 'warm_fireplace', rain: 'warm_fireplace' },
  };
}

export const ROSA = { x: 128, y: 122 };
/** Apollo's spot by the fire (feet position). He stays at home. */
export const APOLLO_HOME = { x: 206, y: 130 };

export function buildShop(): MapDef {
  const props: Prop[] = [
    p('long_table', 112, 160, { x: 64, y: 128, w: 96, h: 32 }),
    p('counter', 176, 160, { x: 160, y: 128, w: 32, h: 32 }),
    p('jar_shelf', 48, 96, { x: 34, y: 80, w: 28, h: 16 }),
    p('jar_shelf', 80, 96, { x: 66, y: 80, w: 28, h: 16 }),
    p('bookshelf', 208, 96, { x: 194, y: 80, w: 28, h: 16 }),
    p('window', 144, 64, undefined, { flat: true }),
    p('clock', 240, 60, undefined, { flat: true }),
    p('plant', 272, 112, { x: 260, y: 98, w: 24, h: 14 }),
    p('barrels', 240, 228, { x: 212, y: 204, w: 56, h: 24 }),
    p('sacks', 40, 232, { x: 26, y: 214, w: 28, h: 18 }),
    p('sacks', 72, 236, { x: 58, y: 218, w: 28, h: 18 }),
    p('lamp', 176, 136, undefined, { depth: 161, glows: [{ kind: 'lamp', x: 176, y: 124 }] }),
    p('rug', 144, 256, undefined, { flat: true }),
  ];
  return {
    id: 'shop', name: "Rosa's general store", w: ROOM_W, h: ROOM_H, outdoor: false,
    room: { wallRows: 3, exit: { tx: 4 } },
    props,
    solids: [...roomSolids(), { x: 60, y: 96, w: 140, h: 64 }],
    hotspots: [
      { kind: 'door', auto: true, rect: { x: 128, y: 246, w: 32, h: 20 }, target: { map: 'outdoors', ...SHOP_DOOR_OUT, face: 'down' } },
      { kind: 'shop', rect: { x: 60, y: 120, w: 140, h: 48 } },
    ],
    music: { clear: 'woodland_fantasy', rain: 'woodland_fantasy' },
  };
}

const fire = (x: number): Prop[] => [
  p('chimney', x, 64),
  p('fire1', x, 96, { x: x - 14, y: 70, w: 28, h: 26 }, { anim: ['fire1', 'fire2'], glows: [{ kind: 'fire', x, y: 88 }] }),
];
const note = (x: number, y: number, w: number, h: number, lines: string[], rainLines?: string[]): Hotspot =>
  ({ kind: 'note', rect: { x, y, w, h }, lines, rainLines });

/** A villager's cottage: one cosy room, its own furniture, and a few things to look at. */
function cottage(id: HouseId, name: string, props: Prop[], notes: Hotspot[], tints: { wall?: number; floor?: number } = {}): MapDef {
  return {
    id, name, w: ROOM_W, h: ROOM_H, outdoor: false,
    room: { wallRows: 3, exit: { tx: 4 }, wallTint: tints.wall, floorTint: tints.floor },
    props: [...props, p('rug', 144, 256, undefined, { flat: true })],
    solids: roomSolids(),
    hotspots: [
      { kind: 'door', auto: true, rect: { x: 128, y: 246, w: 32, h: 20 }, target: { map: 'outdoors', ...doorOut(id), face: 'down' } },
      ...notes,
    ],
    music: { clear: 'warm_fireplace', rain: 'warm_fireplace' },
  };
}

/** Bram's cottage doubles as his workshop. */
export function buildBramHome(): MapDef {
  return cottage('bram_home', "Bram's cottage", [
    p('long_table', 96, 160, { x: 50, y: 130, w: 92, h: 30 }),
    p('window', 96, 64, undefined, { flat: true }),
    ...fire(176),
    p('bed', 248, 160, { x: 218, y: 100, w: 60, h: 58 }),
    p('chair', 40, 200, { x: 28, y: 184, w: 24, h: 14 }),
    p('sacks', 40, 240, { x: 26, y: 222, w: 28, h: 18 }),
    p('barrels', 248, 236, { x: 220, y: 212, w: 56, h: 24 }),
    p('lamp', 144, 150, undefined, { depth: 161, glows: [{ kind: 'lamp', x: 144, y: 138 }] }),
    p('clock', 240, 60, undefined, { flat: true }),
  ], [
    note(48, 120, 96, 44, ['His workbench: a half-finished chair, a jar of pegs,', 'and a tiny carved dog that looks a lot like Apollo.']),
    note(212, 196, 72, 44, ['Offcuts of oak and pine, sorted by some system only Bram understands.']),
    note(156, 64, 40, 40, ['The fire smells of pine shavings.'], ['Rain on the roof, a crackling fire. No wonder Bram likes it here.']),
  ], { wall: 0xe8d2b8, floor: 0xd8c0a0 });
}

export function buildIvyHome(): MapDef {
  return cottage('ivy_home', "Ivy's cottage", [
    p('bed', 48, 160, { x: 18, y: 100, w: 60, h: 58 }),
    p('window', 112, 64, undefined, { flat: true }),
    p('window', 176, 64, undefined, { flat: true }),
    p('plant', 144, 112, { x: 132, y: 98, w: 24, h: 14 }),
    p('plant', 208, 112, { x: 196, y: 98, w: 24, h: 14 }),
    p('jar_shelf', 240, 96, { x: 226, y: 80, w: 28, h: 16 }),
    p('plant', 272, 112, { x: 260, y: 98, w: 24, h: 14 }),
    p('round_table', 176, 190, { x: 162, y: 166, w: 28, h: 22 }),
    p('chair', 210, 190, { x: 198, y: 174, w: 24, h: 14 }),
    p('drawers', 272, 200, { x: 258, y: 176, w: 28, h: 24 }),
    p('plant', 24, 240, { x: 12, y: 226, w: 24, h: 14 }),
    p('plant', 264, 244, { x: 252, y: 230, w: 24, h: 14 }),
    p('lamp', 176, 168, undefined, { depth: 191, glows: [{ kind: 'lamp', x: 176, y: 156 }] }),
  ], [
    note(96, 40, 96, 56, ['Pressed flowers dry on every windowsill.'], ['Rain on the windows, and the whole room smells of wet roses.']),
    note(222, 60, 32, 40, ['Jars of seeds, each one labelled in Ivy\'s loopy handwriting.']),
    note(156, 160, 40, 34, ['A vase of fresh daisies and a note: "Water the ferns. Talk to the ferns."']),
  ], { wall: 0xf4dce0, floor: 0xf0e2d0 });
}

export function buildRosaHome(): MapDef {
  return cottage('rosa_home', "Rosa's house", [
    p('bookshelf', 48, 96, { x: 34, y: 80, w: 28, h: 16 }),
    p('bookshelf', 80, 96, { x: 66, y: 80, w: 28, h: 16 }),
    p('window', 144, 64, undefined, { flat: true }),
    ...fire(208),
    p('bed', 256, 160, { x: 226, y: 100, w: 60, h: 58 }),
    p('round_table', 112, 190, { x: 98, y: 166, w: 28, h: 22 }),
    p('chair', 146, 190, { x: 134, y: 174, w: 24, h: 14 }),
    p('drawers', 24, 200, { x: 10, y: 176, w: 28, h: 24 }),
    p('plant', 264, 244, { x: 252, y: 230, w: 24, h: 14 }),
    p('clock', 112, 60, undefined, { flat: true }),
    p('lamp', 112, 168, undefined, { depth: 191, glows: [{ kind: 'lamp', x: 112, y: 156 }] }),
  ], [
    note(32, 60, 64, 40, ['Ledgers going back forty years,', 'and a recipe book that falls open at "ginger biscuits".']),
    note(96, 160, 40, 34, ['A teapot under a knitted cosy, still warm.']),
    note(188, 64, 40, 40, ['A photo on the mantel: a much younger Rosa, outside a brand new shop.']),
  ], { wall: 0xdfe6f0, floor: 0xe6d8c8 });
}

export function buildTobiasHome(): MapDef {
  return cottage('tobias_home', "Tobias's hut", [
    ...fire(48),
    p('stove', 96, 96, { x: 82, y: 80, w: 28, h: 16 }),
    p('sink', 128, 96, { x: 114, y: 80, w: 28, h: 16 }),
    p('window', 176, 64, undefined, { flat: true }),
    p('bed', 248, 160, { x: 218, y: 100, w: 60, h: 58 }),
    p('long_table', 112, 200, { x: 66, y: 170, w: 92, h: 30 }),
    p('chair', 176, 200, { x: 164, y: 184, w: 24, h: 14 }),
    p('barrels', 40, 240, { x: 12, y: 216, w: 56, h: 24 }),
    p('bookshelf', 272, 216, { x: 258, y: 200, w: 28, h: 16 }),
    p('clock', 208, 60, undefined, { flat: true }),
    p('lamp', 112, 178, undefined, { depth: 201, glows: [{ kind: 'lamp', x: 112, y: 166 }] }),
  ], [
    note(12, 196, 60, 44, ['Old fishing nets, mended and folded with great care.', 'He says he does not fish any more.']),
    note(160, 40, 32, 56, ['You can see the whole lake from this window.'], ['Rain dimples the lake outside. Tobias has left the window open to hear it.']),
    note(64, 166, 96, 36, ['A chess game, half played. Tobias is winning against himself.']),
  ], { wall: 0xd8e2d6, floor: 0xcdb8a0 });
}
