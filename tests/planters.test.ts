import { describe, expect, it } from 'vitest';
import { load, newGame } from '../src/state/GameState';
import { BLOOM_DAYS, boxState, daysToBloom, pickBox, plantBox, stageOf } from '../src/systems/planters';
import { canPlaceIndoors } from '../src/systems/decor';
import { DECOR_BY_ID } from '../src/data/decor';

describe('flower planters', () => {
  it('plants a pair, grows, blooms and never wilts', () => {
    const s = newGame();
    expect(boxState(s, 0)).toBe('empty');
    expect(plantBox(s, 0, 'poppy')).toBe(true);
    expect(s.gold).toBe(80);
    expect(boxState(s, 0)).toBe('growing');
    expect(stageOf(s.planters[0]!, s.day)).toBe('seedling');
    expect(daysToBloom(s, 0)).toBe(BLOOM_DAYS);
    s.day += 1;
    expect(stageOf(s.planters[0]!, s.day)).toBe('sprout');
    s.day += 100;
    expect(boxState(s, 0)).toBe('bloom');
    expect(boxState(s, 1)).toBe('empty');
  });

  it('picking gives a posy and the flowers grow back', () => {
    const s = newGame();
    plantBox(s, 1, 'violet');
    s.day += BLOOM_DAYS;
    const before = s.produce.posy;
    expect(pickBox(s, 1)).toBe(2);
    expect(s.produce.posy).toBe(before + 1);
    expect(boxState(s, 1)).toBe('growing');
  });

  it('costs gold she has', () => {
    const s = newGame();
    s.gold = 5;
    expect(plantBox(s, 0, 'daisy' as never)).toBe(false);
    expect(s.planters.every((b) => b === null)).toBe(true);
  });
});

describe('workbench', () => {
  it('nothing can be placed on the indoor workbench', () => {
    const s = newGame();
    expect(canPlaceIndoors(s, DECOR_BY_ID.i_plant, 10, 3)).toBe('taken');
  });

  it('an old save puts away furniture standing where the workbench now is', () => {
    const s = newGame() as unknown as Record<string, unknown>;
    const home = (s as { home: { placed: Array<{ id: string; map: string; x: number; y: number }> } }).home;
    home.placed.push({ id: 'i_plant', map: 'home', x: 11, y: 3 }, { id: 'bench', map: 'outdoors', x: 11, y: 7 });
    s.version = 7;
    delete s.planters;
    const m = new Map([['k', JSON.stringify(s)]]);
    const st = load({ getItem: (k) => m.get(k) ?? null, setItem: () => {}, removeItem: () => {} }, 'k')!;
    expect(st.version).toBe(9);
    expect(st.planters).toHaveLength(4);
    expect(st.home.placed.some((p) => p.x === 11 && p.y === 3)).toBe(false);
    expect(st.home.placed.some((p) => p.map === 'outdoors' && p.x === 11 && p.y === 7)).toBe(false);
    expect(st.home.stored.i_plant).toBe(1);
  });
});
