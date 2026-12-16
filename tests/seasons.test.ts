import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { dateLabel, festivalOn, nextFestival, seasonOf } from '../src/systems/calendar';
import { canJoin, joinFestival } from '../src/systems/festivals';
import { heldOrder, sleep } from '../src/systems/farm';
import { goals } from '../src/systems/journal';
import { friend } from '../src/systems/people';

describe('seasons', () => {
  it('turns every 28 days and loops back to spring', () => {
    expect(seasonOf(1)).toBe('Spring');
    expect(seasonOf(29)).toBe('Summer');
    expect(dateLabel(57)).toBe('Autumn, Day 1');
    expect(seasonOf(113)).toBe('Spring');
  });

  it('tool bar shows this season’s seeds plus any leftovers', () => {
    const s = newGame();
    expect(heldOrder(s)).toEqual(['hoe', 'can', 'turnip', 'radish', 'carrot']);
    s.day = 29;
    expect(heldOrder(s)).toEqual(['hoe', 'can', 'tomato', 'corn', 'melon', 'turnip']);
  });

  it('says when a new season starts', () => {
    const s = newGame();
    s.day = 28;
    expect(sleep(s, () => 0.9).newSeason).toBe('Summer');
    expect(sleep(s, () => 0.9).newSeason).toBeUndefined();
  });
});

describe('festivals', () => {
  it('one a season, found by nextFestival', () => {
    expect(festivalOn(8)?.name).toBe('Blossom Day');
    expect(festivalOn(28 + 14)?.name).toBe('Lantern Night');
    expect(nextFestival(1)).toMatchObject({ inDays: 7 });
    expect(nextFestival(8)).toMatchObject({ inDays: 0 });
  });

  it('festival days are dry outside winter', () => {
    const s = newGame();
    s.day = 7;
    sleep(s, () => 0);
    expect(s.weather).toBe('clear');
  });

  it('joining warms everyone up once, with a little gift', () => {
    const s = newGame();
    s.day = 8;
    expect(goals(s)[0]).toMatch(/Join Blossom Day/);
    const r = joinFestival(s);
    expect(r?.pages.length).toBeGreaterThan(2);
    expect(friend(s, 'bram').met).toBe(true);
    expect(friend(s, 'ivy').points).toBe(25);
    expect(s.seeds.tomato).toBe(3);
    expect(canJoin(s)).toBe(false);
    expect(joinFestival(s)).toBeNull();
  });

  it('sharing a crop at the supper is optional and adds a little more', () => {
    const s = newGame();
    s.day = 56 + 20;
    s.produce.pumpkin = 1;
    joinFestival(s, 'pumpkin');
    expect(s.produce.pumpkin).toBe(0);
    expect(friend(s, 'rosa').points).toBe(45);
  });

  it('the day before, the journal gives a heads-up', () => {
    const s = newGame();
    s.day = 7;
    expect(goals(s)[0]).toMatch(/Blossom Day is tomorrow/);
  });
});
