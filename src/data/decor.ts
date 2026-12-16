import type { Glow } from '../world/types';

/** Where a piece goes: on the floor indoors, flat on the floor (rugs), on the wall, or outside in her garden. */
export type DecorKind = 'floor' | 'rug' | 'wall' | 'yard';

export interface DecorDef {
  id: string;
  name: string;
  price: number;
  kind: DecorKind;
  /** Catalogue section. */
  group: string;
  /** Frame in the furnish atlas. */
  frame: string;
  /** Footprint in tiles. */
  w: number;
  h: number;
  /** Most things are solid; flowers and rugs are not. */
  walkable?: boolean;
  glow?: Glow;
  /** Floor pieces that may also go outside. */
  outdoorsToo?: boolean;
}

const d = (id: string, name: string, price: number, kind: DecorKind, group: string, w = 1, h = 1, extra: Partial<DecorDef> = {}): DecorDef =>
  ({ id, name, price, kind, group, frame: extra.frame ?? id, w, h, ...extra });

export const DECOR: DecorDef[] = [
  // Tables and chairs
  d('i_round_table', 'Round table', 60, 'floor', 'Tables and chairs'),
  d('table_long', 'Dining table', 160, 'floor', 'Tables and chairs', 2, 2),
  d('i_long_table', 'Long table', 120, 'floor', 'Tables and chairs', 3, 1),
  d('workbench', 'Farmhouse table', 110, 'floor', 'Tables and chairs', 3, 1),
  d('i_chair', 'Kitchen chair', 30, 'floor', 'Tables and chairs'),
  d('chair_dark', 'Carved chair', 45, 'floor', 'Tables and chairs'),
  d('chair_tan', 'Cushioned chair', 50, 'floor', 'Tables and chairs'),
  d('chair_side', 'Side chair', 45, 'floor', 'Tables and chairs'),
  d('armchair', 'Armchair', 90, 'floor', 'Tables and chairs'),
  d('stool', 'Little stool', 20, 'floor', 'Tables and chairs'),
  // Shelves and storage
  d('i_bookshelf', 'Bookshelf', 80, 'floor', 'Shelves and storage'),
  d('shelf_books', 'Tall bookcase', 120, 'floor', 'Shelves and storage'),
  d('shelf_books2', 'Library shelf', 120, 'floor', 'Shelves and storage'),
  d('shelf_plates', 'Plate rack', 100, 'floor', 'Shelves and storage'),
  d('shelf_drawers', 'Tall drawers', 90, 'floor', 'Shelves and storage'),
  d('i_drawers', 'Little drawers', 60, 'floor', 'Shelves and storage'),
  d('dresser', 'Kitchen dresser', 110, 'floor', 'Shelves and storage'),
  d('i_jar_shelf', 'Jar shelf', 70, 'floor', 'Shelves and storage'),
  d('wardrobe1', 'Wardrobe', 150, 'floor', 'Shelves and storage'),
  d('wardrobe2', 'Panelled wardrobe', 150, 'floor', 'Shelves and storage'),
  d('wardrobe3', 'Linen cupboard', 150, 'floor', 'Shelves and storage'),
  d('wardrobe4', 'Tall wardrobe', 150, 'floor', 'Shelves and storage'),
  d('cabinet1', 'Glass cabinet', 140, 'floor', 'Shelves and storage'),
  d('cabinet2', 'China cabinet', 140, 'floor', 'Shelves and storage'),
  d('cabinet3', 'Display cabinet', 140, 'floor', 'Shelves and storage'),
  d('chest', 'Storage chest', 80, 'floor', 'Shelves and storage', 2, 1),
  // Kitchen
  d('i_stove', 'Kitchen stove', 120, 'floor', 'Kitchen'),
  d('counter_stove', 'Cooking range', 150, 'floor', 'Kitchen'),
  d('stove_iron', 'Iron stove and oven', 180, 'floor', 'Kitchen', 2, 1),
  d('i_sink', 'Sink', 90, 'floor', 'Kitchen'),
  d('i_counter', 'Counter', 60, 'floor', 'Kitchen'),
  d('barrels', 'Barrels', 60, 'floor', 'Kitchen', 2, 1, { outdoorsToo: true }),
  d('i_sacks', 'Flour sacks', 25, 'floor', 'Kitchen', 1, 1, { outdoorsToo: true }),
  d('child_bed', "Child's bed", 200, 'floor', 'Beds', 2, 2, { frame: 'bed_blue' }),
  // Lamps and plants
  d('i_lamp', 'Table lamp', 40, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('lamp_brass', 'Brass lamp', 60, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('lamp_gold', 'Golden lamp', 70, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('candle_stand', 'Candle stand', 50, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('i_plant', 'Fern', 30, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('plant_big', 'Potted palm', 70, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('plant_pot', 'Blue pot plant', 60, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('vase_blue', 'Little vase', 25, 'floor', 'Lamps and plants'),
  d('vase2', 'Tall vase', 45, 'floor', 'Lamps and plants'),
  // Rugs
  d('i_rug', 'Small rug', 20, 'rug', 'Rugs', 1, 1, { walkable: true }),
  d('rug_red', 'Red rug', 60, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_blue', 'Blue rug', 60, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_green', 'Green rug', 60, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_cream', 'Cream rug', 60, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_rose', 'Big rose rug', 110, 'rug', 'Rugs', 3, 2, { walkable: true }),
  // On the walls
  d('i_window', 'Window', 80, 'wall', 'On the walls'),
  d('i_clock', 'Wall clock', 60, 'wall', 'On the walls'),
  d('clock_small', 'Pendulum clock', 70, 'wall', 'On the walls'),
  d('curtain', 'Curtain', 40, 'wall', 'On the walls'),
  // Garden: seats and water
  d('bench', 'Park bench', 120, 'yard', 'Garden seats and water', 2, 1),
  d('pond', 'Little pond', 300, 'yard', 'Garden seats and water', 4, 3),
  d('birdbath', 'Bird bath', 90, 'yard', 'Garden seats and water'),
  d('fountain', 'Garden fountain', 400, 'yard', 'Garden seats and water', 2, 1),
  d('well', 'Garden well', 250, 'yard', 'Garden seats and water', 2, 1),
  d('well_roof', 'Covered well', 280, 'yard', 'Garden seats and water', 2, 1),
  d('lamp_post', 'Lamp post', 100, 'yard', 'Garden seats and water', 1, 1, { glow: 'lantern' }),
  d('rowboat', 'Old rowboat', 180, 'yard', 'Garden seats and water', 4, 1),
  // Garden: trees and flowers
  d('cherry_tree', 'Cherry blossom tree', 220, 'yard', 'Trees and flowers'),
  d('cherry_tree2', 'Weeping cherry tree', 220, 'yard', 'Trees and flowers'),
  d('round_tree', 'Round tree', 120, 'yard', 'Trees and flowers'),
  d('small_tree', 'Young tree', 90, 'yard', 'Trees and flowers'),
  d('bush_round', 'Big shrub', 60, 'yard', 'Trees and flowers', 2, 1),
  d('bush1', 'Hedge bush', 30, 'yard', 'Trees and flowers', 2, 1),
  d('bush2', 'Berry bush', 30, 'yard', 'Trees and flowers', 2, 1),
  d('flower1', 'Red flowers', 10, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower2', 'Purple flowers', 10, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower3', 'Yellow flowers', 10, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower4', 'Blue flowers', 10, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('sunflower', 'Sunflowers', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('reeds', 'Tall grass', 10, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  // Garden: country touches
  d('doghouse', "Apollo's dog house", 200, 'yard', 'Country touches', 2, 1),
  d('hives', 'Beehives', 350, 'yard', 'Country touches', 4, 1),
  d('skep', 'Bee skep', 80, 'yard', 'Country touches'),
  d('haystack', 'Haystack', 60, 'yard', 'Country touches', 2, 1),
  d('haybale', 'Hay bale', 50, 'yard', 'Country touches', 2, 1),
  d('scarecrow', 'Scarecrow', 40, 'yard', 'Country touches'),
  d('wheelbarrow', 'Wheelbarrow', 70, 'yard', 'Country touches', 2, 1),
  d('cart', 'Hand cart', 120, 'yard', 'Country touches', 3, 1),
  d('stall_orange', 'Market stall', 250, 'yard', 'Country touches', 2, 1),
  d('firewood', 'Firewood stack', 40, 'yard', 'Country touches', 2, 1),
  d('logs', 'Log pile', 40, 'yard', 'Country touches', 2, 1),
  d('stump', 'Tree stump', 15, 'yard', 'Country touches'),
  d('log', 'Fallen log', 30, 'yard', 'Country touches', 3, 1),
  d('pumpkins', 'Pumpkins', 30, 'yard', 'Country touches', 3, 1),
  d('trough', 'Planter trough', 40, 'yard', 'Country touches', 2, 1),
  d('signpost', 'Little signpost', 20, 'yard', 'Country touches'),
];

export const DECOR_BY_ID: Record<string, DecorDef> = Object.fromEntries(DECOR.map((x) => [x.id, x]));

export interface Finish { id: string; name: string; price: number }
export const WALLPAPERS: Finish[] = [
  { id: 'plain', name: 'Cottage plaster', price: 0 },
  { id: 'butter', name: 'Buttercup', price: 120 },
  { id: 'sage', name: 'Sage green', price: 120 },
  { id: 'sky', name: 'Sky blue', price: 120 },
  { id: 'rose', name: 'Rose pink', price: 120 },
  { id: 'lavender', name: 'Lavender', price: 120 },
  { id: 'timber', name: 'Timber frame', price: 200 },
  { id: 'stone', name: 'Stone', price: 200 },
];
export const FLOORS: Finish[] = [
  { id: 'oak', name: 'Oak boards', price: 0 },
  { id: 'honey', name: 'Honey pine', price: 100 },
  { id: 'walnut', name: 'Dark walnut', price: 120 },
  { id: 'rosewood', name: 'Rosewood', price: 120 },
  { id: 'ash', name: 'Pale ash', price: 120 },
  { id: 'pine', name: 'Rustic planks', price: 100 },
  { id: 'checker', name: 'Checked tiles', price: 180 },
  { id: 'stone', name: 'Flagstones', price: 180 },
];

/** Where each kind of piece can go. */
export const fitsIndoors = (x: DecorDef) => x.kind !== 'yard';
export const fitsOutdoors = (x: DecorDef) => x.kind === 'yard' || !!x.outdoorsToo;
