import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { discover, exploreHint, placeAt } from '../src/systems/places';
import { goals } from '../src/systems/journal';
import { PLACES, buildOutdoors } from '../src/world/outdoors';
import { PEOPLE, spotFor } from '../src/data/people';
import { getMap } from '../src/world/maps';

describe('places to find', () => {
  it('finds each place once, the first time she walks in', () => {
    const s = newGame();
    const mill = PLACES.find((p) => p.id === 'mill')!;
    const x = (mill.rect.x + 1) * 32, y = (mill.rect.y + 1) * 32;
    expect(placeAt(x, y)?.id).toBe('mill');
    expect(discover(s, x, y)?.id).toBe('mill');
    expect(discover(s, x, y)).toBeUndefined();
    expect(s.places).toEqual(['mill']);
  });

  it('hints at the next place, and the journal suggests it when there is room', () => {
    const s = newGame();
    s.day = 2;
    s.friends.bram = { points: 0, talkedDay: 2, giftedDay: 0, met: true, scenes: [] };
    expect(exploreHint(s)).toBe(PLACES[0].hint);
    s.places = PLACES.map((p) => p.id);
    expect(exploreHint(s)).toBeUndefined();
    expect(goals(s).length).toBeLessThanOrEqual(3);
  });
});

describe('the bigger valley', () => {
  it('has a walkable door for every house, leading inside and back out again', () => {
    const out = buildOutdoors();
    const doors = out.hotspots.filter((h) => h.kind === 'door');
    for (const id of ['home', 'shop', 'bram_home', 'ivy_home', 'rosa_home', 'tobias_home'] as const) {
      const d = doors.find((h) => h.target?.map === id);
      expect(d, id).toBeTruthy();
      const back = getMap(id).hotspots.find((h) => h.kind === 'door')!.target!;
      expect(back.map).toBe('outdoors');
      // stepping out lands just below the door, not inside anything solid
      const solid = out.solids.some((r) => back.x > r.x && back.x < r.x + r.w && back.y > r.y && back.y < r.y + r.h);
      expect(solid, id).toBe(false);
    }
  });

  it('gives each villager days at home', () => {
    const days = Array.from({ length: 14 }, (_, i) => i + 2);
    for (const id of ['bram', 'ivy', 'tobias', 'rosa'] as const) {
      const homes = days.flatMap((d) => [spotFor(id, d, 'clear'), spotFor(id, d, 'rain')]).filter((s) => s?.map === `${id}_home`);
      expect(homes.length, id).toBeGreaterThan(0);
      expect(PEOPLE[id].about.length).toBeGreaterThan(0);
    }
  });
});
