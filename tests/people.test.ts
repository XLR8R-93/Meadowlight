import { newGame, save, load, Storage } from '../src/state/GameState';
import { canGift, giveGift, hearts, talk, friend } from '../src/systems/people';
import { PEOPLE } from '../src/data/people';

const first = () => 0;

describe('friendship', () => {
  it('counts one chat per day and never goes down', () => {
    const s = newGame();
    const a = talk(s, 'mark', first);
    expect(a.firstEver).toBe(true);
    expect(a.lines[0]).toMatch(/Mark/);
    const pts = friend(s, 'mark').points;
    talk(s, 'mark', first);
    expect(friend(s, 'mark').points).toBe(pts);
    s.day += 1;
    talk(s, 'mark', first);
    expect(friend(s, 'mark').points).toBeGreaterThan(pts);
  });

  it('gifts: one a day, loved gifts count most, taken from the basket', () => {
    const s = newGame();
    s.produce.pumpkin = 2;
    const r = giveGift(s, 'mark', 'pumpkin');
    expect(r?.reaction).toBe('loved');
    expect(s.produce.pumpkin).toBe(1);
    expect(canGift(s, 'mark')).toBe(false);
    expect(giveGift(s, 'mark', 'pumpkin')).toBe(null);
    expect(giveGift(s, 'tobias', 'carrot')).toBe(null); // no carrots in the basket
  });

  it('plays a heart scene once when enough hearts are reached', () => {
    const s = newGame();
    friend(s, 'mark').points = 210;
    expect(hearts(s, 'mark')).toBe(2);
    expect(talk(s, 'mark', first).scene?.id).toBe('mark-carving');
    s.day += 1;
    expect(talk(s, 'mark', first).scene).toBeUndefined();
  });

  it('Mark is away on the first day and indoors when it rains', () => {
    expect(PEOPLE.mark.where(1, 'clear')).toBe(null);
    expect(PEOPLE.mark.where(4, 'rain')?.map).toBe('shop');
  });

  it('old saves load with empty friendships', () => {
    const m = new Map<string, string>();
    const store: Storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
    const old = newGame() as unknown as Record<string, unknown>;
    old.version = 2;
    delete old.friends;
    delete old.family;
    m.set('k', JSON.stringify(old));
    const s = load(store, 'k')!;
    expect(s.version).toBe(7);
    expect(s.friends).toEqual({});
    expect(s.family.children).toEqual([]);
    save(s, store, 'k');
  });
});

describe('journal nudges', () => {
  it('points her to Mark from day 2, at most 3 ideas', async () => {
    const { goals } = await import('../src/systems/journal');
    const s = newGame();
    expect(goals(s).some((g) => g.includes('Mark'))).toBe(false);
    s.day = 2;
    const g = goals(s);
    expect(g.length).toBeLessThanOrEqual(3);
    expect(g.at(-1)).toMatch(/Meet Mark outside his cottage/);
    s.weather = 'rain';
    expect(goals(s).at(-1)).toMatch(/Rosa's shop/);
    talk(s, 'mark', first);
    expect(goals(s).some((x) => x.includes('neighbour') || x.includes('Mark'))).toBe(false);
  });
});
