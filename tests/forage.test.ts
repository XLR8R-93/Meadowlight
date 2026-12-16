import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { FINDS_PER_DAY, ensureForage, findsLeft, pickForage, seasonFinds } from '../src/systems/forage';
import { giveGift } from '../src/systems/people';
import { shipAll } from '../src/systems/farm';
import { getMap } from '../src/world/maps';

const spots = getMap('outdoors').forage!;

describe('foraging', () => {
  it('has plenty of open spots in the grove and by the pond', () => {
    expect(spots.length).toBeGreaterThan(20);
  });

  it('places this season’s finds once a day, on different spots', () => {
    const s = newGame();
    expect(ensureForage(s, spots)).toBe(true);
    expect(s.forage.items).toHaveLength(FINDS_PER_DAY);
    expect(new Set(s.forage.items.map((i) => `${i.x},${i.y}`)).size).toBe(FINDS_PER_DAY);
    expect(s.forage.items.every((i) => seasonFinds(1).includes(i.id))).toBe(true);
    expect(ensureForage(s, spots)).toBe(false);
    s.day = 29;
    ensureForage(s, spots);
    expect(s.forage.items.every((i) => ['raspberries', 'sunflower', 'bluebells'].includes(i.id))).toBe(true);
  });

  it('finds go in the basket, can be gifted and sold', () => {
    const s = newGame();
    ensureForage(s, spots, () => 0);
    const id = pickForage(s, 0)!;
    expect(s.produce[id]).toBe(1);
    expect(findsLeft(s)).toBe(FINDS_PER_DAY - 1);
    expect(giveGift(s, 'ivy', id)).not.toBeNull();
    s.produce.morels = 2;
    expect(shipAll(s)).toBe(64);
  });
});
