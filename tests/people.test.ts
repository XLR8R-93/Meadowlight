import { newGame, save, load, Storage } from '../src/state/GameState';
import { canGift, giveGift, hearts, talk, friend } from '../src/systems/people';
import { PEOPLE } from '../src/data/people';

const first = () => 0;

describe('friendship', () => {
  it('counts one chat per day and never goes down', () => {
    const s = newGame();
    const a = talk(s, 'bram', first);
    expect(a.firstEver).toBe(true);
    expect(a.lines[0]).toMatch(/Bram/);
    const pts = friend(s, 'bram').points;
    talk(s, 'bram', first);
    expect(friend(s, 'bram').points).toBe(pts);
    s.day += 1;
    talk(s, 'bram', first);
    expect(friend(s, 'bram').points).toBeGreaterThan(pts);
  });

  it('gifts: one a day, loved gifts count most, taken from the basket', () => {
    const s = newGame();
    s.produce.pumpkin = 2;
    const r = giveGift(s, 'bram', 'pumpkin');
    expect(r?.reaction).toBe('loved');
    expect(s.produce.pumpkin).toBe(1);
    expect(canGift(s, 'bram')).toBe(false);
    expect(giveGift(s, 'bram', 'pumpkin')).toBe(null);
    expect(giveGift(s, 'tobias', 'carrot')).toBe(null); // no carrots in the basket
  });

  it('plays a heart scene once when enough hearts are reached', () => {
    const s = newGame();
    friend(s, 'bram').points = 210;
    expect(hearts(s, 'bram')).toBe(2);
    expect(talk(s, 'bram', first).scene?.id).toBe('bram-carving');
    s.day += 1;
    expect(talk(s, 'bram', first).scene).toBeUndefined();
  });

  it('Bram is away on the first day and indoors when it rains', () => {
    expect(PEOPLE.bram.where(1, 'clear')).toBe(null);
    expect(PEOPLE.bram.where(4, 'rain')?.map).toBe('shop');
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
    expect(s.version).toBe(3);
    expect(s.friends).toEqual({});
    expect(s.family.children).toEqual([]);
    save(s, store, 'k');
  });
});

describe('journal nudges', () => {
  it('points her to Bram from day 2, at most 3 ideas', async () => {
    const { goals } = await import('../src/systems/journal');
    const s = newGame();
    expect(goals(s).some((g) => g.includes('Bram'))).toBe(false);
    s.day = 2;
    const g = goals(s);
    expect(g.length).toBeLessThanOrEqual(3);
    expect(g.at(-1)).toMatch(/Meet Bram at the east cottage/);
    s.weather = 'rain';
    expect(goals(s).at(-1)).toMatch(/Rosa's shop/);
    talk(s, 'bram', first);
    expect(goals(s).some((x) => x.includes('neighbour') || x.includes('Bram'))).toBe(false);
  });
});
