import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { dogBlocked, dogPath, nextPlan, windowSpots } from '../src/systems/apollo';
import { APOLLO_TILE, DOOR_TILE } from '../src/world/homeLayout';

describe('Apollo at home', () => {
  it('finds a way round the furniture', () => {
    const s = newGame();
    const blocked = dogBlocked(s);
    const p = dogPath(blocked, APOLLO_TILE, [DOOR_TILE[0], DOOR_TILE[1] - 1])!;
    expect(p.length).toBeGreaterThan(0);
    for (const [x, y] of p) expect(blocked.has(`${x},${y}`)).toBe(false);
  });

  it('never walks onto the bed or the workbench', () => {
    const s = newGame();
    expect(dogPath(dogBlocked(s), APOLLO_TILE, [0, 3])).toBeNull();
    expect(dogPath(dogBlocked(s), APOLLO_TILE, [10, 3])).toBeNull();
  });

  it('knows the window spots and picks free tiles', () => {
    const s = newGame();
    expect(windowSpots(s, dogBlocked(s)).length).toBeGreaterThan(0);
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) {
      const plan = nextPlan(s, dogBlocked(s), rand, { rain: false, night: false });
      if ('tile' in plan) expect(dogBlocked(s).has(`${plan.tile[0]},${plan.tile[1]}`)).toBe(false);
    }
  });
});
