import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { BABY_WAIT, canTalkFamily, isBaby, morningBirth, playWith, startExpecting } from '../src/systems/family';

const married = () => {
  const s = newGame();
  s.day = 40;
  s.family.romance = { id: 'mark', stage: 'married', since: 30 };
  s.family.spouse = 'mark';
  return s;
};

describe('children', () => {
  it('only comes up once married for a week', () => {
    const s = married();
    s.family.romance!.since = 36;
    expect(canTalkFamily(s)).toBe(false);
    s.family.romance!.since = 30;
    expect(canTalkFamily(s)).toBe(true);
    s.family.romance!.stage = 'engaged';
    expect(canTalkFamily(s)).toBe(false);
  });

  it('a baby arrives on the due morning, in the cradle for three weeks, then up and about', () => {
    const s = married();
    expect(startExpecting(s)).toBe(true);
    expect(startExpecting(s)).toBe(false);
    s.day += BABY_WAIT - 1;
    expect(morningBirth(s)).toBeUndefined();
    s.day += 1;
    const c = morningBirth(s, () => 0.1)!;
    expect(c.sex).toBe('girl');
    expect(s.family.children).toHaveLength(1);
    expect(isBaby(s, c)).toBe(true);
    expect(playWith(s, c, () => 0)).toContain(c.name);
    s.day += 21;
    expect(isBaby(s, c)).toBe(false);
  });

  it('waits a while before a second, and stops at two', () => {
    const s = married();
    startExpecting(s); s.day += BABY_WAIT; morningBirth(s, () => 0.9);
    expect(canTalkFamily(s)).toBe(false);
    s.day += 28;
    expect(startExpecting(s)).toBe(true);
    s.day += BABY_WAIT; const second = morningBirth(s, () => 0.9)!;
    expect(second.name).not.toBe(s.family.children[0].name);
    s.day += 60;
    expect(canTalkFamily(s)).toBe(false);
  });
});

describe('saves from before Mark', () => {
  it('turns Bram into Mark and gives the cottage default furniture', async () => {
    const { load } = await import('../src/state/GameState');
    const old = { ...newGame(), version: 6, friends: { bram: { points: 300, talkedDay: 0, giftedDay: 0, met: true, scenes: ['bram-2'] } },
      family: { children: [], romance: { id: 'bram', stage: 'dating', since: 3 } }, location: { map: 'bram_home', x: 1, y: 2 } } as Record<string, unknown>;
    delete old.home;
    const m = new Map<string, string>([['k', JSON.stringify(old)]]);
    const s = load({ getItem: (k) => m.get(k) ?? null, setItem: () => {}, removeItem: () => {} }, 'k')!;
    expect(s.version).toBe(7);
    expect(s.friends.mark.points).toBe(300);
    expect(s.family.romance?.id).toBe('mark');
    expect(s.location.map).toBe('mark_home');
    expect(s.home.placed.length).toBeGreaterThan(3);
  });
});
