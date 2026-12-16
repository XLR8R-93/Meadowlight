import type { Season } from '../systems/calendar';
import { CROPS, CROP_ORDER, CropId } from './crops';

/** Wild things she can find in the grove and meadows. Nothing here needs a tool. */
export type ForageId =
  | 'posy' | 'morels' | 'garlic'
  | 'raspberries' | 'sunflower' | 'bluebells'
  | 'hazelnuts' | 'chanterelles' | 'rosehips'
  | 'pinecone' | 'snowdrops' | 'winter_caps';

export interface ForageDef {
  id: ForageId;
  name: string;
  /** "a" or "some", for "You found some hazelnuts." */
  article: string;
  season: Season;
  sellPrice: number;
}

const f = (id: ForageId, name: string, article: string, season: Season, sellPrice: number): ForageDef => ({ id, name, article, season, sellPrice });

export const FORAGE: Record<ForageId, ForageDef> = {
  posy: f('posy', 'Wildflower posy', 'a', 'Spring', 20),
  morels: f('morels', 'Morels', 'some', 'Spring', 32),
  garlic: f('garlic', 'Wild garlic', 'some', 'Spring', 18),
  raspberries: f('raspberries', 'Wild raspberries', 'some', 'Summer', 28),
  sunflower: f('sunflower', 'Sunflower', 'a', 'Summer', 22),
  bluebells: f('bluebells', 'Bluebells', 'some', 'Summer', 20),
  hazelnuts: f('hazelnuts', 'Hazelnuts', 'some', 'Autumn', 26),
  chanterelles: f('chanterelles', 'Chanterelles', 'some', 'Autumn', 34),
  rosehips: f('rosehips', 'Rosehips', 'some', 'Autumn', 24),
  pinecone: f('pinecone', 'Pinecone', 'a', 'Winter', 15),
  snowdrops: f('snowdrops', 'Snowdrops', 'some', 'Winter', 24),
  winter_caps: f('winter_caps', 'Winter mushrooms', 'some', 'Winter', 30),
};
export const FORAGE_ORDER = Object.keys(FORAGE) as ForageId[];

/** Anything that can sit in her basket: crops she grew or things she found. */
export type ItemId = CropId | ForageId;
export const ITEM_ORDER: ItemId[] = [...CROP_ORDER, ...FORAGE_ORDER];

export const isCrop = (id: ItemId): id is CropId => id in CROPS;
export const itemName = (id: ItemId) => (isCrop(id) ? CROPS[id].name : FORAGE[id].name).toLowerCase();
export const itemPrice = (id: ItemId) => (isCrop(id) ? CROPS[id].sellPrice : FORAGE[id].sellPrice);
/** "a pumpkin", "some hazelnuts". */
export const withArticle = (id: ItemId) => `${isCrop(id) ? 'a' : FORAGE[id].article} ${itemName(id)}`;
/** Texture and frame for an icon of this item. */
export const itemIcon = (id: ItemId): [string, string] => (isCrop(id) ? ['crops', `${id}-icon`] : ['forage', id]);
