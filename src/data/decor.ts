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
  d('i_round_table', 'Round table', 90, 'floor', 'Tables and chairs'),
  d('table_long', 'Dining table', 240, 'floor', 'Tables and chairs', 2, 2),
  d('i_long_table', 'Long table', 180, 'floor', 'Tables and chairs', 3, 1),
  d('workbench', 'Farmhouse table', 165, 'floor', 'Tables and chairs', 3, 1),
  d('i_chair', 'Kitchen chair', 45, 'floor', 'Tables and chairs'),
  d('chair_dark', 'Carved chair', 70, 'floor', 'Tables and chairs'),
  d('chair_tan', 'Cushioned chair', 75, 'floor', 'Tables and chairs'),
  d('chair_side', 'Side chair', 70, 'floor', 'Tables and chairs'),
  d('armchair', 'Armchair', 135, 'floor', 'Tables and chairs'),
  d('stool', 'Little stool', 30, 'floor', 'Tables and chairs'),
  // Shelves and storage
  d('i_bookshelf', 'Bookshelf', 120, 'floor', 'Shelves and storage'),
  d('shelf_books', 'Tall bookcase', 180, 'floor', 'Shelves and storage'),
  d('shelf_books2', 'Library shelf', 180, 'floor', 'Shelves and storage'),
  d('shelf_plates', 'Plate rack', 150, 'floor', 'Shelves and storage'),
  d('shelf_drawers', 'Tall drawers', 135, 'floor', 'Shelves and storage'),
  d('i_drawers', 'Little drawers', 90, 'floor', 'Shelves and storage'),
  d('dresser', 'Kitchen dresser', 165, 'floor', 'Shelves and storage'),
  d('i_jar_shelf', 'Jar shelf', 105, 'floor', 'Shelves and storage'),
  d('wardrobe1', 'Wardrobe', 225, 'floor', 'Shelves and storage'),
  d('wardrobe2', 'Panelled wardrobe', 225, 'floor', 'Shelves and storage'),
  d('wardrobe3', 'Linen cupboard', 225, 'floor', 'Shelves and storage'),
  d('wardrobe4', 'Tall wardrobe', 225, 'floor', 'Shelves and storage'),
  d('cabinet1', 'Glass cabinet', 210, 'floor', 'Shelves and storage'),
  d('cabinet2', 'China cabinet', 210, 'floor', 'Shelves and storage'),
  d('cabinet3', 'Display cabinet', 210, 'floor', 'Shelves and storage'),
  d('chest', 'Storage chest', 120, 'floor', 'Shelves and storage', 2, 1),
  // Kitchen
  d('i_stove', 'Kitchen stove', 180, 'floor', 'Kitchen'),
  d('counter_stove', 'Cooking range', 225, 'floor', 'Kitchen'),
  d('stove_iron', 'Iron stove and oven', 270, 'floor', 'Kitchen', 2, 1),
  d('i_sink', 'Sink', 135, 'floor', 'Kitchen'),
  d('i_counter', 'Counter', 90, 'floor', 'Kitchen'),
  d('barrels', 'Barrels', 90, 'floor', 'Kitchen', 2, 1, { outdoorsToo: true }),
  d('i_sacks', 'Flour sacks', 40, 'floor', 'Kitchen', 1, 1, { outdoorsToo: true }),
  d('child_bed', "Child's bed", 200, 'floor', 'Beds', 2, 2, { frame: 'bed_blue' }),
  // Lamps and plants
  d('i_lamp', 'Table lamp', 60, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('lamp_brass', 'Brass lamp', 90, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('lamp_gold', 'Golden lamp', 105, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('candle_stand', 'Candle stand', 75, 'floor', 'Lamps and plants', 1, 1, { glow: 'lamp' }),
  d('i_plant', 'Fern', 45, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('plant_big', 'Potted palm', 105, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('plant_pot', 'Blue pot plant', 90, 'floor', 'Lamps and plants', 1, 1, { outdoorsToo: true }),
  d('vase_blue', 'Little vase', 40, 'floor', 'Lamps and plants'),
  d('vase2', 'Tall vase', 70, 'floor', 'Lamps and plants'),
  // Rugs
  d('i_rug', 'Small rug', 30, 'rug', 'Rugs', 1, 1, { walkable: true }),
  d('rug_red', 'Red rug', 90, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_blue', 'Blue rug', 90, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_green', 'Green rug', 90, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_cream', 'Cream rug', 90, 'rug', 'Rugs', 2, 1, { walkable: true }),
  d('rug_rose', 'Big rose rug', 165, 'rug', 'Rugs', 3, 2, { walkable: true }),
  // On the walls
  d('i_window', 'Window', 120, 'wall', 'On the walls'),
  d('i_clock', 'Wall clock', 90, 'wall', 'On the walls'),
  d('clock_small', 'Pendulum clock', 105, 'wall', 'On the walls'),
  d('curtain', 'Curtain', 60, 'wall', 'On the walls'),
  // Garden: seats and water
  d('bench', 'Park bench', 180, 'yard', 'Garden seats and water', 2, 1),
  d('pond', 'Little pond', 450, 'yard', 'Garden seats and water', 4, 3),
  d('birdbath', 'Bird bath', 135, 'yard', 'Garden seats and water'),
  d('fountain', 'Garden fountain', 600, 'yard', 'Garden seats and water', 2, 1),
  d('well', 'Garden well', 375, 'yard', 'Garden seats and water', 2, 1),
  d('well_roof', 'Covered well', 420, 'yard', 'Garden seats and water', 2, 1),
  d('lamp_post', 'Lamp post', 150, 'yard', 'Garden seats and water', 1, 1, { glow: 'lantern' }),
  d('rowboat', 'Old rowboat', 270, 'yard', 'Garden seats and water', 4, 1),
  // Garden: trees and flowers
  d('cherry_tree', 'Cherry blossom tree', 330, 'yard', 'Trees and flowers'),
  d('cherry_tree2', 'Weeping cherry tree', 330, 'yard', 'Trees and flowers'),
  d('round_tree', 'Round tree', 180, 'yard', 'Trees and flowers'),
  d('small_tree', 'Young tree', 135, 'yard', 'Trees and flowers'),
  d('bush_round', 'Big shrub', 90, 'yard', 'Trees and flowers', 2, 1),
  d('bush1', 'Hedge bush', 45, 'yard', 'Trees and flowers', 2, 1),
  d('bush2', 'Berry bush', 45, 'yard', 'Trees and flowers', 2, 1),
  d('flower1', 'Red flowers', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower2', 'Purple flowers', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower3', 'Yellow flowers', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('flower4', 'Blue flowers', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('sunflower', 'Sunflowers', 20, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  d('reeds', 'Tall grass', 15, 'yard', 'Trees and flowers', 1, 1, { walkable: true }),
  // Garden: country touches
  d('doghouse', "Apollo's dog house", 200, 'yard', 'Country touches', 2, 1),
  d('hives', 'Beehives', 525, 'yard', 'Country touches', 4, 1),
  d('skep', 'Bee skep', 120, 'yard', 'Country touches'),
  d('haystack', 'Haystack', 90, 'yard', 'Country touches', 2, 1),
  d('haybale', 'Hay bale', 75, 'yard', 'Country touches', 2, 1),
  d('scarecrow', 'Scarecrow', 60, 'yard', 'Country touches'),
  d('wheelbarrow', 'Wheelbarrow', 105, 'yard', 'Country touches', 2, 1),
  d('cart', 'Hand cart', 180, 'yard', 'Country touches', 3, 1),
  d('stall_orange', 'Market stall', 375, 'yard', 'Country touches', 2, 1),
  d('firewood', 'Firewood stack', 60, 'yard', 'Country touches', 2, 1),
  d('logs', 'Log pile', 60, 'yard', 'Country touches', 2, 1),
  d('stump', 'Tree stump', 20, 'yard', 'Country touches'),
  d('log', 'Fallen log', 45, 'yard', 'Country touches', 3, 1),
  d('pumpkins', 'Pumpkins', 45, 'yard', 'Country touches', 3, 1),
  d('trough', 'Planter trough', 60, 'yard', 'Country touches', 2, 1),
  d('signpost', 'Little signpost', 30, 'yard', 'Country touches'),
];

/** One-of-a-kind thank-you gifts from villager requests. Not sold in the catalogue. */
export const SPECIAL_DECOR: DecorDef[] = [
  d('birdbath', 'Stone bird bath', 0, 'yard', 'Gifts'),
  d('fountain_small', 'Garden fountain', 0, 'yard', 'Gifts', 2, 2),
  d('dog_statue', 'Stone dog statue', 0, 'yard', 'Gifts'),
  d('flower_barrow', 'Wheelbarrow of flowers', 0, 'yard', 'Gifts', 3, 1),
  d('banner_blue', 'Blue festival banner', 0, 'wall', 'Gifts', 1, 2),
  d('banner_green', 'Green festival banner', 0, 'wall', 'Gifts', 1, 2),
  d('banner_red', 'Red festival banner', 0, 'wall', 'Gifts', 1, 2),
  d('banner_gold', 'Gold festival banner', 0, 'wall', 'Gifts', 1, 2),
];

export const DECOR_BY_ID: Record<string, DecorDef> = Object.fromEntries([...DECOR, ...SPECIAL_DECOR].map((x) => [x.id, x]));

export interface Finish { id: string; name: string; price: number }
export const WALLPAPERS: Finish[] = [
  { id: 'plain', name: 'Cottage plaster', price: 0 },
  { id: 'butter', name: 'Buttercup', price: 180 },
  { id: 'sage', name: 'Sage green', price: 180 },
  { id: 'sky', name: 'Sky blue', price: 180 },
  { id: 'rose', name: 'Rose pink', price: 180 },
  { id: 'lavender', name: 'Lavender', price: 180 },
  { id: 'timber', name: 'Timber frame', price: 300 },
  { id: 'stone', name: 'Stone', price: 300 },
];
export const FLOORS: Finish[] = [
  { id: 'oak', name: 'Oak boards', price: 0 },
  { id: 'honey', name: 'Honey pine', price: 150 },
  { id: 'walnut', name: 'Dark walnut', price: 180 },
  { id: 'rosewood', name: 'Rosewood', price: 180 },
  { id: 'ash', name: 'Pale ash', price: 180 },
  { id: 'pine', name: 'Rustic planks', price: 150 },
  { id: 'checker', name: 'Checked tiles', price: 270 },
  { id: 'stone', name: 'Flagstones', price: 270 },
];

/** Where each kind of piece can go. */
export const fitsIndoors = (x: DecorDef) => x.kind !== 'yard';
export const fitsOutdoors = (x: DecorDef) => x.kind === 'yard' || !!x.outdoorsToo;
