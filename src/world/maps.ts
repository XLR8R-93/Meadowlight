import { MapId } from '../state/GameState';
import { buildBramHome, buildHome, buildIvyHome, buildRosaHome, buildShop, buildTobiasHome } from './interiors';
import { buildOutdoors } from './outdoors';
import { MapDef } from './types';

const cache = new Map<MapId, MapDef>();
const builders: Record<MapId, () => MapDef> = {
  outdoors: buildOutdoors, home: buildHome, shop: buildShop,
  bram_home: buildBramHome, ivy_home: buildIvyHome, rosa_home: buildRosaHome, tobias_home: buildTobiasHome,
};

export function getMap(id: MapId): MapDef {
  let m = cache.get(id);
  if (!m) cache.set(id, (m = builders[id]()));
  return m;
}
