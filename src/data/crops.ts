import type { Season } from '../systems/calendar';

export type CropId =
  | 'turnip' | 'carrot' | 'radish'
  | 'tomato' | 'corn' | 'melon'
  | 'pumpkin' | 'beet' | 'squash'
  | 'leek' | 'cabbage' | 'parsnip';

export interface CropDef {
  id: CropId;
  name: string;
  /** The season Rosa sells its seeds in. Once planted it grows in any season and never wilts. */
  season: Season;
  /** Watered days needed to ripen. Unwatered days simply pause growth. */
  days: number;
  seedPrice: number;
  sellPrice: number;
  /** Column in the LPC crops sheet. */
  sheetCol: number;
}

const c = (id: CropId, name: string, season: Season, days: number, seedPrice: number, sellPrice: number, sheetCol: number): CropDef =>
  ({ id, name, season, days, seedPrice, sellPrice, sheetCol });

export const CROPS: Record<CropId, CropDef> = {
  turnip: c('turnip', 'Turnip', 'Spring', 3, 10, 30, 10),
  radish: c('radish', 'Radish', 'Spring', 3, 12, 36, 8),
  carrot: c('carrot', 'Carrot', 'Spring', 4, 15, 48, 6),
  tomato: c('tomato', 'Tomato', 'Summer', 4, 18, 55, 19),
  corn: c('corn', 'Corn', 'Summer', 5, 22, 72, 31),
  melon: c('melon', 'Melon', 'Summer', 7, 35, 125, 23),
  beet: c('beet', 'Beetroot', 'Autumn', 3, 12, 38, 9),
  squash: c('squash', 'Squash', 'Autumn', 5, 20, 68, 28),
  pumpkin: c('pumpkin', 'Pumpkin', 'Autumn', 6, 25, 95, 27),
  parsnip: c('parsnip', 'Parsnip', 'Winter', 3, 12, 36, 7),
  leek: c('leek', 'Leek', 'Winter', 4, 15, 50, 12),
  cabbage: c('cabbage', 'Cabbage', 'Winter', 5, 20, 66, 5),
};

export const CROP_ORDER: CropId[] = Object.keys(CROPS) as CropId[];

export const seasonCrops = (season: Season): CropId[] => CROP_ORDER.filter((id) => CROPS[id].season === season);

/** Growth stage 0..4 used for drawing: 0 planted seed, 1-3 growing, 4 ripe. */
export function cropStage(growth: number, def: CropDef): 0 | 1 | 2 | 3 | 4 {
  if (growth >= def.days) return 4;
  if (growth === 0) return 0;
  const f = growth / def.days;
  return f < 0.34 ? 1 : f < 0.67 ? 2 : 3;
}
