import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { canFulfil, describe as about, fulfil, lostToFind, pickUpLost, refreshRequests, REQUESTS } from '../src/systems/requests';
import { DECOR_BY_ID } from '../src/data/decor';
import { goals } from '../src/systems/journal';

const fixed = () => 0;

describe('neighbour requests', () => {
  it('nobody asks on the first day, then each neighbour pins one up', () => {
    const s = newGame();
    refreshRequests(s, fixed);
    expect(Object.keys(s.requests.open)).toHaveLength(0);
    s.day = 2;
    refreshRequests(s, fixed);
    expect(s.requests.open.rosa?.id).toBe('rosa_soup');
    expect(s.requests.open.ivy?.id).toBe('ivy_shears');
    expect(lostToFind(s)).toContain('shears');
  });

  it('bringing what was asked gives a one-of-a-kind decoration and friendship', () => {
    const s = newGame();
    s.day = 2;
    refreshRequests(s, fixed);
    expect(canFulfil(s, 'rosa')).toBe(false);
    s.produce.turnip = 7;
    expect(goals(s).some((g) => g.includes('6 turnips') && g.includes('Rosa'))).toBe(true);
    const gold = s.gold;
    const r = fulfil(s, 'rosa')!;
    expect(r.decor).toBe('banner_red');
    expect(s.home.stored.banner_red).toBe(1);
    expect(s.gold).toBe(gold + 60);
    expect(s.produce.turnip).toBe(1);
    expect(s.friends.rosa.points).toBeGreaterThan(0);
    expect(s.requests.open.rosa).toBeUndefined();
  });

  it('lost things are picked up, then handed back', () => {
    const s = newGame();
    s.day = 2;
    refreshRequests(s, fixed);
    pickUpLost(s, 'lure');
    expect(canFulfil(s, 'tobias')).toBe(true);
    expect(fulfil(s, 'tobias')!.decor).toBe('banner_blue');
    expect(lostToFind(s)).not.toContain('lure');
  });

  it('waits a couple of days, and skips requests she cannot do yet', () => {
    const s = newGame();
    s.day = 2;
    refreshRequests(s, fixed);
    s.produce.turnip = 6;
    fulfil(s, 'rosa');
    s.day = 3; refreshRequests(s, fixed);
    expect(s.requests.open.rosa).toBeUndefined();
    s.day = 4; refreshRequests(s, fixed);
    // No coop yet, so Rosa skips the eggs; pumpkins are out of season: she asks nothing set yet.
    expect(s.requests.open.rosa?.id ?? '').not.toBe('rosa_eggs');
    s.farm.built.push('coop');
    s.requests.open = {};
    s.day = 10; refreshRequests(s, fixed);
    expect(s.requests.open.rosa?.id).toBe('rosa_eggs');
  });

  it('every reward is a real decoration, and asks read well', () => {
    for (const r of REQUESTS) {
      if (r.reward.decor) expect(DECOR_BY_ID[r.reward.decor], r.id).toBeTruthy();
      expect(about({ id: r.id }).what.length).toBeGreaterThan(5);
    }
  });

  it('small favours appear once the list is done', () => {
    const s = newGame();
    s.requests.done = REQUESTS.map((r) => r.id);
    s.day = 5;
    refreshRequests(s, () => 0.9);
    const o = s.requests.open.ivy!;
    expect(o.id.startsWith('favour:ivy')).toBe(true);
    expect(o.gold).toBeGreaterThan(0);
  });
});

import { canPlaceIndoors, canPlaceOutdoors } from '../src/systems/decor';
describe('thank-you gifts can be placed', () => {
  it('banners go on the wall, the fountain in the garden', () => {
    const s = newGame();
    expect(canPlaceIndoors(s, DECOR_BY_ID.banner_blue, 1, 1)).toBe('ok');
    expect(canPlaceOutdoors(s, DECOR_BY_ID.fountain_small, 2, 10, () => true)).toBe('ok');
  });
});
