import { HOME_DOOR_OUT, SHOP_DOOR_OUT } from './outdoors';
import { MapDef, Prop, Rect } from './types';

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
