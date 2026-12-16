import { FORAGE, FORAGE_ORDER, ForageId } from '../data/items';
import { GameState } from '../state/GameState';
import { seasonOf } from './calendar';

/** How many wild finds turn up each morning. There is no rush: they stay until she sleeps. */
export const FINDS_PER_DAY = 7;

export const seasonFinds = (day: number): ForageId[] => FORAGE_ORDER.filter((id) => FORAGE[id].season === seasonOf(day));

/** Scatter today's finds over the open spots, once per day. Returns true if it placed new ones. */
export function ensureForage(s: GameState, spots: Array<{ x: number; y: number }>, random: () => number = Math.random): boolean {
  if (s.forage.day === s.day) return false;
  const ids = seasonFinds(s.day);
  const pool = [...spots];
  const items: GameState['forage']['items'] = [];
  for (let i = 0; i < FINDS_PER_DAY && pool.length; i++) {
    const [spot] = pool.splice(Math.floor(random() * pool.length), 1);
    items.push({ id: ids[Math.floor(random() * ids.length)], x: spot.x, y: spot.y });
  }
  s.forage = { day: s.day, items };
  return true;
}

/** Pick up the find at this index into her basket. */
export function pickForage(s: GameState, index: number): ForageId | null {
  const item = s.forage.items[index];
  if (!item) return null;
  s.forage.items.splice(index, 1);
  s.produce[item.id] = (s.produce[item.id] ?? 0) + 1;
  s.stats.foraged = (s.stats.foraged ?? 0) + 1;
  return item.id;
}

export const findsLeft = (s: GameState) => (s.forage.day === s.day ? s.forage.items.length : FINDS_PER_DAY);
