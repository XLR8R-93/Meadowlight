export type CropId = 'turnip' | 'carrot' | 'strawberry';

export interface CropDef {
  id: CropId;
  name: string;
  /** Watered days needed to ripen. Unwatered days simply pause growth. */
  days: number;
  seedPrice: number;
  sellPrice: number;
  colour: number;
}

export const CROPS: Record<CropId, CropDef> = {
  turnip: { id: 'turnip', name: 'Turnip', days: 3, seedPrice: 10, sellPrice: 30, colour: 0xf2e6f0 },
  carrot: { id: 'carrot', name: 'Carrot', days: 4, seedPrice: 15, sellPrice: 48, colour: 0xf08a3c },
  strawberry: { id: 'strawberry', name: 'Strawberry', days: 6, seedPrice: 25, sellPrice: 95, colour: 0xe8455a },
};

export const CROP_ORDER: CropId[] = ['turnip', 'carrot', 'strawberry'];

/** Growth stage 0..3 used for drawing. 3 means ripe. */
export function cropStage(growth: number, def: CropDef): 0 | 1 | 2 | 3 {
  if (growth >= def.days) return 3;
  const f = growth / def.days;
  if (f === 0) return 0;
  return f < 0.5 ? 1 : 2;
}
