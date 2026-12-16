import { TILE } from '../config';
import { GameState } from '../state/GameState';
import { PLACES, Place } from '../world/outdoors';

/** The named place at a spot on the outdoor map (world pixels), if any. */
export function placeAt(x: number, y: number): Place | undefined {
  const tx = x / TILE, ty = y / TILE;
  return PLACES.find((p) => tx >= p.rect.x && tx < p.rect.x + p.rect.w && ty >= p.rect.y && ty < p.rect.y + p.rect.h);
}

/** Marks a place as found the first time she walks into it, and returns it then. */
export function discover(s: GameState, x: number, y: number): Place | undefined {
  const p = placeAt(x, y);
  if (!p || s.places.includes(p.id)) return undefined;
  s.places.push(p.id);
  return p;
}

/** A gentle hint towards the next place she hasn't found yet. */
export function exploreHint(s: GameState): string | undefined {
  return PLACES.find((p) => !s.places.includes(p.id))?.hint;
}
