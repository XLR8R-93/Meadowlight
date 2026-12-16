import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { DECOR, DECOR_BY_ID } from '../src/data/decor';
import { buy, canPlaceIndoors, canPlaceOutdoors, place, setFinish, store } from '../src/systems/decor';
import { KEEP_CLEAR } from '../src/world/homeLayout';

describe('decorating', () => {
  it('has a big catalogue for inside and the garden', () => {
    expect(DECOR.filter((d) => d.kind !== 'yard').length).toBeGreaterThan(40);
    expect(DECOR.filter((d) => d.kind === 'yard').length).toBeGreaterThan(30);
    expect(DECOR_BY_ID.pond && DECOR_BY_ID.bench).toBeTruthy();
  });

  it('starts with the old furniture, all placed legally', () => {
    const s = newGame();
    for (const p of s.home.placed) {
      const others = { ...s, home: { ...s.home, placed: s.home.placed.filter((q) => q !== p) } };
      expect(canPlaceIndoors(others, DECOR_BY_ID[p.id], p.x, p.y), p.id).toBe('ok');
    }
  });

  it('buys into storage, places, moves and puts away', () => {
    const s = newGame();
    s.gold = 500;
    expect(buy(s, 'armchair')).toBe(true);
    expect(s.gold).toBe(365);
    expect(canPlaceIndoors(s, DECOR_BY_ID.armchair, 10, 7)).toBe('ok');
    const p = place(s, 'armchair', 'home', 10, 7)!;
    expect(s.home.stored.armchair).toBeUndefined();
    expect(canPlaceIndoors(s, DECOR_BY_ID.armchair, 10, 7)).toBe('taken');
    store(s, p);
    expect(s.home.stored.armchair).toBe(1);
  });

  it('never blocks the door, the kept-clear spots, or the way through', () => {
    const s = newGame();
    for (const [x, y] of KEEP_CLEAR) expect(canPlaceIndoors(s, DECOR_BY_ID.stool, x, y)).not.toBe('ok');
    // a row of stools right across the room, with one gap: filling the gap would cut the room in half
    s.home.placed = [];
    for (let x = 0; x < 13; x++) if (x !== 4) s.home.placed.push({ id: 'stool', map: 'home', x, y: 5 });
    expect(canPlaceIndoors(s, DECOR_BY_ID.stool, 4, 5)).toBe('boxed-in');
    expect(canPlaceIndoors(s, DECOR_BY_ID.i_rug, 4, 5)).toBe('ok');
  });

  it('keeps garden things outside and indoor things inside', () => {
    const s = newGame();
    expect(canPlaceIndoors(s, DECOR_BY_ID.pond, 2, 5)).toBe('wrong-place');
    expect(canPlaceOutdoors(s, DECOR_BY_ID.armchair, 2, 5, () => true)).toBe('wrong-place');
    expect(canPlaceOutdoors(s, DECOR_BY_ID.pond, 2, 10, () => true)).toBe('ok');
    expect(canPlaceOutdoors(s, DECOR_BY_ID.pond, 2, 10, (x) => x < 4)).toBe('outside');
  });

  it('wallpaper and floors are bought once, then free to switch', () => {
    const s = newGame();
    s.gold = 190;
    expect(setFinish(s, 'wall', 'sage')).toBe('bought');
    expect(s.gold).toBe(10);
    expect(setFinish(s, 'wall', 'plain')).toBe('switched');
    expect(setFinish(s, 'wall', 'sage')).toBe('switched');
    expect(setFinish(s, 'floor', 'checker')).toBe('poor');
  });
});
