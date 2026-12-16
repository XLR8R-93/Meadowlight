import { describe, expect, it } from 'vitest';
import { load, newGame, save } from '../src/state/GameState';
import { sleep, shipAll } from '../src/systems/farm';
import { canOrder, collectEggs, eggsWaiting, milk, order, pet } from '../src/systems/ranch';
import { goals } from '../src/systems/journal';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe('Mark builds things', () => {
  it('one job at a time, paid up front, ready next morning', () => {
    const s = newGame();
    s.gold = 2000;
    expect(order(s, 'coop')).toBe(true);
    expect(s.gold).toBe(1400);
    expect(canOrder(s, 'shed')).toBe('busy');
    const r = sleep(s, () => 0.9);
    expect(r.built).toBe('coop');
    expect(s.farm.animals.map((a) => a.name)).toEqual(['Clover', 'Pip']);
    expect(canOrder(s, 'coop')).toBe('built');
    expect(canOrder(s, 'shed')).toBe('ok');
    s.gold = 100;
    expect(canOrder(s, 'shed')).toBe('gold');
  });

  it('hens lay an egg each a day, the cow gives milk once a day', () => {
    const s = newGame();
    s.gold = 5000;
    order(s, 'coop'); sleep(s, () => 0.9);
    order(s, 'shed'); sleep(s, () => 0.9);
    expect(eggsWaiting(s)).toBe(2);
    expect(goals(s).join(' ')).toMatch(/eggs|Milk Buttercup/);
    expect(collectEggs(s)).toBe(2);
    expect(collectEggs(s)).toBe(0);
    const cow = s.farm.animals.findIndex((a) => a.kind === 'cow');
    expect(milk(s, cow)).toBe(true);
    expect(milk(s, cow)).toBe(false);
    expect(pet(s, 0)).toBe(true);
    expect(pet(s, 0)).toBe(false);
    expect(shipAll(s)).toBe(2 * 25 + 45);
    sleep(s, () => 0.9);
    expect(eggsWaiting(s)).toBe(2);
  });

  it('old saves load with an empty farmyard', () => {
    const st = mem();
    const s = newGame() as unknown as Record<string, unknown>;
    s.version = 4; delete s.farm;
    st.setItem('k', JSON.stringify(s));
    expect(load(st, 'k')?.farm).toEqual({ built: [], animals: [] });
    const t = newGame(); t.gold = 999; save(t, st, 'k2');
    expect(load(st, 'k2')?.gold).toBe(999);
  });
});
