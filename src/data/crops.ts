export type CropId = 'turnip' | 'carrot' | 'pumpkin';

export interface CropDef {
  id: CropId;
  name: string;
  /** Watered days needed to ripen. Unwatered days simply pause growth. */
  days: number;
  seedPrice: number;
  sellPrice: number;
  /** Column in the LPC crops sheet. */
  sheetCol: number;
}

export const CROPS: Record<CropId, CropDef> = {
  turnip: { id: 'turnip', name: 'Turnip', days: 3, seedPrice: 10, sellPrice: 30, sheetCol: 10 },
  carrot: { id: 'carrot', name: 'Carrot', days: 4, seedPrice: 15, sellPrice: 48, sheetCol: 6 },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', days: 6, seedPrice: 25, sellPrice: 95, sheetCol: 27 },
};

export const CROP_ORDER: CropId[] = ['turnip', 'carrot', 'pumpkin'];

/** Growth stage 0..4 used for drawing: 0 planted seed, 1-3 growing, 4 ripe. */
export function cropStage(growth: number, def: CropDef): 0 | 1 | 2 | 3 | 4 {
  if (growth >= def.days) return 4;
  if (growth === 0) return 0;
  const f = growth / def.days;
  return f < 0.34 ? 1 : f < 0.67 ? 2 : 3;
}
