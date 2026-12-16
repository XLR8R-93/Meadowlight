import { MapId } from '../state/GameState';
import { buildHome, buildShop } from './interiors';
import { buildOutdoors } from './outdoors';
import { MapDef } from './types';

const cache = new Map<MapId, MapDef>();
const builders: Record<MapId, () => MapDef> = { outdoors: buildOutdoors, home: buildHome, shop: buildShop };

export function getMap(id: MapId): MapDef {
  let m = cache.get(id);
  if (!m) cache.set(id, (m = builders[id]()));
  return m;
}
