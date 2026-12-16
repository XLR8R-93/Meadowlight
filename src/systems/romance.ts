import { HeartScene, NpcId, PEOPLE } from '../data/people';
import { FORAGE_ORDER, FORAGE, ItemId } from '../data/items';
import { GameState } from '../state/GameState';
import { festivalOn, seasonOf } from './calendar';
import { friend, stage } from './people';

/** The wedding is held this many days after she says yes (moved off festival days). */
export const WEDDING_DELAY = 3;

export const romance = (s: GameState) => s.family.romance;
export const spouseId = (s: GameState) => (s.family.romance?.stage === 'married' ? (s.family.romance.id as NpcId) : undefined);

/** Her answer to a scene's question. Yes moves the romance on; "not yet" can be answered later. */
export function answer(s: GameState, id: NpcId, leads: 'dating' | 'engaged'): void {
  if (leads === 'dating' && stage(s, id) === 'friend' && !s.family.romance) {
    s.family.romance = { id, stage: 'dating', since: s.day };
  } else if (leads === 'engaged' && stage(s, id) === 'dating') {
    let day = s.day + WEDDING_DELAY;
    while (festivalOn(day)) day += 1;
    s.family.romance = { ...s.family.romance!, stage: 'engaged', weddingDay: day };
  }
}

/**
 * A question she said "not yet" to, which she can answer from a chat whenever she is ready.
 * Returns the scene with the question, or undefined.
 */
export function openQuestion(s: GameState, id: NpcId): HeartScene | undefined {
  const st = stage(s, id), f = friend(s, id);
  return PEOPLE[id].scenes.find((sc) => sc.ask && f.scenes.includes(sc.id)
    && ((sc.ask.leads === 'dating' && st === 'friend' && !s.family.romance) || (sc.ask.leads === 'engaged' && st === 'dating')));
}

/** If the wedding day passes without her (no rush), everyone simply gathers again the next morning. */
export function carryWedding(s: GameState) {
  const r = s.family.romance;
  if (r?.stage !== 'engaged' || (r.weddingDay ?? 0) >= s.day) return;
  let day = s.day;
  while (festivalOn(day)) day += 1;
  r.weddingDay = day;
}

export const isWeddingDay = (s: GameState) => s.family.romance?.stage === 'engaged' && s.family.romance.weddingDay === s.day;
export const daysToWedding = (s: GameState) =>
  s.family.romance?.stage === 'engaged' ? Math.max(0, (s.family.romance.weddingDay ?? s.day) - s.day) : undefined;

export function marry(s: GameState): boolean {
  const r = s.family.romance;
  if (!r || r.stage !== 'engaged' || s.day < (r.weddingDay ?? Infinity)) return false;
  s.family.romance = { ...r, stage: 'married', since: s.day };
  s.family.spouse = r.id;
  return true;
}

/** Once married, he leaves a little something on the table most mornings. */
export function morningGift(s: GameState, random: () => number = Math.random): ItemId | undefined {
  if (!spouseId(s) || random() < 0.3) return undefined;
  const finds = FORAGE_ORDER.filter((id) => FORAGE[id].season === seasonOf(s.day));
  const id = finds[Math.floor(random() * finds.length)];
  s.produce[id] += 1;
  return id;
}
