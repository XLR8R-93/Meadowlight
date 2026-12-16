import type { Child, GameState } from '../state/GameState';

/** A baby arrives two weeks after the couple decide; nothing about it can go wrong or run late. */
export const BABY_WAIT = 14;
/** Babies sleep in the cradle for three weeks, then they are up and about. */
export const BABY_DAYS = 21;
export const MAX_CHILDREN = 2;
/** The next little one is only talked about once the youngest is four weeks old. */
const GAP_DAYS = 28;

export const GIRL_NAMES = ['Lily', 'Hazel', 'Clara', 'Willow', 'Poppy', 'Elsie'];
export const BOY_NAMES = ['Oliver', 'Theo', 'Felix', 'Arlo', 'Jasper', 'Finn'];

/** Married for a week, no baby on the way, and room for one more. */
export function canTalkFamily(s: GameState): boolean {
  const r = s.family.romance, kids = s.family.children;
  if (r?.stage !== 'married' || s.family.expecting || kids.length >= MAX_CHILDREN) return false;
  if (s.day - r.since < 7) return false;
  return kids.length === 0 || s.day - kids[kids.length - 1].born >= GAP_DAYS;
}

export function startExpecting(s: GameState) {
  if (!canTalkFamily(s)) return false;
  s.family.expecting = { due: s.day + BABY_WAIT };
  return true;
}

export const daysUntilBaby = (s: GameState) => (s.family.expecting ? Math.max(0, s.family.expecting.due - s.day) : undefined);

/** Call each morning. On the due day the baby is born, with a first name she can change straight away. */
export function morningBirth(s: GameState, random: () => number = Math.random): Child | undefined {
  const e = s.family.expecting;
  if (!e || s.day < e.due) return undefined;
  delete s.family.expecting;
  const sex: Child['sex'] = random() < 0.5 ? 'girl' : 'boy';
  const taken = new Set(s.family.children.map((c) => c.name));
  const name = (sex === 'girl' ? GIRL_NAMES : BOY_NAMES).find((n) => !taken.has(n))!;
  const child: Child = { id: `child${s.family.children.length + 1}`, name, sex, born: s.day };
  s.family.children.push(child);
  return child;
}

export const ageDays = (s: GameState, c: Child) => s.day - c.born;
export const isBaby = (s: GameState, c: Child) => ageDays(s, c) < BABY_DAYS;

const BABY_LINES = ['gurgles and grabs your finger.', 'yawns a tiny yawn and goes back to sleep.', 'kicks happily under the blanket.', 'gives you a gummy smile.'];
const CHILD_LINES = [
  '"Can Apollo sleep in my room tonight? Please?"',
  '"I found a snail! I named him Gerald."',
  '"Papa says I can help sand the next chair."',
  '"Will you tell me the fairy tale again? The one with the fox?"',
  '"I watered the turnips. And my shoes. Mostly my shoes."',
  '"Hug!"',
];

/** One cuddle or game a day; it is never needed, just lovely. */
export function playWith(s: GameState, c: Child, pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  const first = c.playedDay !== s.day;
  c.playedDay = s.day;
  if (isBaby(s, c)) return `${c.name} ${BABY_LINES[pick(BABY_LINES.length)]}`;
  return first ? `${c.name}: ${CHILD_LINES[(s.day + pick(CHILD_LINES.length)) % CHILD_LINES.length]}` : `${c.name} is busy playing and waves at you.`;
}
