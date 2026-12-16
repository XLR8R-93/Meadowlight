import { ItemId, itemName } from '../data/items';
import { HeartScene, NpcId, PEOPLE } from '../data/people';
import { Friend, GameState } from '../state/GameState';

/** 100 points per heart, up to 10 hearts. Friendship only ever goes up. */
export const POINTS_PER_HEART = 100;
export const MAX_HEARTS = 10;
export const TALK_POINTS = 15;
export const GIFT_POINTS = { loved: 80, liked: 45, other: 20 } as const;

export const newFriend = (): Friend => ({ points: 0, talkedDay: 0, giftedDay: 0, met: false, scenes: [] });

export function friend(s: GameState, id: NpcId): Friend {
  if (!s.friends[id]) s.friends[id] = newFriend();
  return s.friends[id];
}

export function hearts(s: GameState, id: NpcId): number {
  return Math.min(MAX_HEARTS, Math.floor(friend(s, id).points / POINTS_PER_HEART));
}

/** A 0..2 tier for choosing chat lines: getting to know each other, friends, close. */
export function tier(s: GameState, id: NpcId): 0 | 1 | 2 {
  const h = hearts(s, id);
  return h >= 5 ? 2 : h >= 2 ? 1 : 0;
}

/** A suitor's hearts stop at 6 until they are dating, so the later scenes wait for that. */
export const FRIEND_CAP_HEARTS = 6;
export function heartCap(s: GameState, id: NpcId): number {
  const r = s.family.romance;
  return PEOPLE[id].suitor && !(r && r.id === id) ? FRIEND_CAP_HEARTS : MAX_HEARTS;
}

/** Add friendship, never above the cap. Friendship only ever goes up. */
export function addPoints(s: GameState, id: NpcId, n: number) {
  const f = friend(s, id);
  f.points = Math.max(f.points, Math.min(heartCap(s, id) * POINTS_PER_HEART, f.points + n));
}

/** Where things stand with someone. */
export function stage(s: GameState, id: NpcId): 'friend' | 'dating' | 'engaged' | 'married' {
  const r = s.family.romance;
  return r && r.id === id ? r.stage : 'friend';
}

export interface TalkResult {
  lines: string[];
  firstToday: boolean;
  firstEver: boolean;
  /** A heart scene that is ready to play now (it is marked as seen). */
  scene?: HeartScene;
}

/** One short chat. The first chat each day adds a little friendship. */
export function talk(s: GameState, id: NpcId, pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): TalkResult {
  const p = PEOPLE[id], f = friend(s, id);
  const firstEver = !f.met;
  const firstToday = f.talkedDay !== s.day;
  if (firstToday) {
    f.talkedDay = s.day;
    addPoints(s, id, TALK_POINTS);
  }
  f.met = true;
  const st = stage(s, id);
  const scene = p.scenes.find((sc) => hearts(s, id) >= sc.hearts && !f.scenes.includes(sc.id)
    && (sc.needs !== 'dating' || st !== 'friend')
    && !(sc.ask?.leads === 'engaged' && st !== 'dating'));
  if (scene) f.scenes.push(scene.id);
  let line: string;
  if (firstEver) line = p.chats[0][0];
  else if (s.weather === 'rain' && st !== 'married' && pick(2) === 0) line = p.rain[pick(p.rain.length)];
  else {
    const pool = st === 'married' ? p.sweet!.married : st !== 'friend' ? p.sweet!.dating : p.chats[tier(s, id)];
    line = pool[(s.day + pick(pool.length)) % pool.length];
  }
  return { lines: [line], firstToday, firstEver, scene };
}

export type GiftReaction = 'loved' | 'liked' | 'other';

export function canGift(s: GameState, id: NpcId): boolean {
  return friend(s, id).giftedDay !== s.day;
}

/** One gift per person per day, taken from her basket of harvested crops. */
export function giveGift(s: GameState, id: NpcId, crop: ItemId): { reaction: GiftReaction; line: string } | null {
  const f = friend(s, id);
  if (!canGift(s, id) || s.produce[crop] <= 0) return null;
  s.produce[crop] -= 1;
  f.giftedDay = s.day;
  f.met = true;
  const p = PEOPLE[id];
  const reaction: GiftReaction = p.loves.includes(crop) ? 'loved' : p.likes.includes(crop) ? 'liked' : 'other';
  addPoints(s, id, GIFT_POINTS[reaction]);
  return { reaction, line: p.gift[reaction] };
}

export const cropName = (id: ItemId) => itemName(id);
