import { MapId } from '../state/GameState';

export interface Rect { x: number; y: number; w: number; h: number }
export type Ground = 'grass' | 'path' | 'water' | 'field' | 'bridge';
export type HouseAtlas = 'house_home' | 'house_shop' | 'house_mark' | 'house_ivy' | 'house_rosa' | 'house_tobias' | 'house_mill';
export type Atlas = 'decor' | 'village' | 'interior' | 'extra' | 'fence' | 'planter' | HouseAtlas;
export type Glow = 'lantern' | 'window' | 'fire' | 'lamp';
export type Face = 'up' | 'down' | 'left' | 'right';

/** A sprite placed by its bottom centre (x, y), sorted by y so she walks behind and in front of it. */
export interface Prop {
  atlas: Atlas;
  frame?: string;
  x: number;
  y: number;
  /** Solid rectangle in world pixels, if any. */
  solid?: Rect;
  /** Draw flat under everything (rugs, floor decorations). */
  flat?: boolean;
  glows?: Array<{ kind: Glow; x: number; y: number }>;
  anim?: string[];
  /** Override the y used for draw order. */
  depth?: number;
}

export type HotspotKind = 'door' | 'ship' | 'shop' | 'sleep' | 'note' | 'apollo-bed' | 'bench' | 'board';

export interface Hotspot {
  kind: HotspotKind;
  rect: Rect;
  /** Doors fire when she walks into them; everything else when she presses Use facing it. */
  auto?: boolean;
  target?: { map: MapId; x: number; y: number; face: Face };
  lines?: string[];
  /** A second set of lines for rainy days. */
  rainLines?: string[];
  /** For hotspots whose words change with the story. */
  id?: string;
}

export interface MapDef {
  id: MapId;
  name: string;
  /** Size in tiles. */
  w: number;
  h: number;
  outdoor: boolean;
  ground?: Ground[][];
  /** Interior rooms: wall rows at the top, then floor. */
  room?: { wallRows: number; exit: { tx: number }; wallTint?: number; floorTint?: number };
  props: Prop[];
  hotspots: Hotspot[];
  solids: Rect[];
  field?: Rect; // in tiles
  /** Areas where fireflies drift. */
  fireflies?: Rect[];
  /** A softer zone with its own music. */
  musicZones?: Array<{ rect: Rect; music: string }>;
  music: { clear: string; rain: string };
  /** Open spots where wild finds may appear each morning. */
  forage?: Array<{ x: number; y: number }>;
}
