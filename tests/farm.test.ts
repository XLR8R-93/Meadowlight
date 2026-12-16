import { newGame, save, load, Storage } from '../src/state/GameState';
import { actionFor, apply, buySeeds, shipAll, sleep, getPlot } from '../src/systems/farm';
import { goals } from '../src/systems/journal';

const memStore = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

describe('farming loop', () => {
  it('goes till, plant, water, grow, harvest, ship, get paid', () => {
    const s = newGame();
    expect(actionFor(s, 15, 10, 'turnip')).toBe('till');
    apply(s, 15, 10, 'till', 'turnip');
    expect(actionFor(s, 15, 10, 'turnip')).toBe('plant');
    apply(s, 15, 10, 'plant', 'turnip');
    expect(s.seeds.turnip).toBe(5);
    for (let d = 0; d < 3; d++) {
      expect(actionFor(s, 15, 10, 'turnip')).toBe('water');
      apply(s, 15, 10, 'water', 'turnip');
      sleep(s);
    }
    expect(actionFor(s, 15, 10, 'turnip')).toBe('harvest');
    apply(s, 15, 10, 'harvest', 'turnip');
    expect(s.produce.turnip).toBe(1);
    expect(shipAll(s)).toBe(30);
    const gold = s.gold;
    const report = sleep(s);
    expect(report.income).toBe(30);
    expect(s.gold).toBe(gold + 30);
    expect(getPlot(s, 15, 10).tilled).toBe(true);
  });

  it('never kills unwatered crops, they just wait', () => {
    const s = newGame();
    apply(s, 1, 1, 'till', 'turnip');
    apply(s, 1, 1, 'plant', 'turnip');
    for (let d = 0; d < 20; d++) sleep(s);
    expect(getPlot(s, 1, 1).crop).toEqual({ id: 'turnip', growth: 0 });
  });

  it('cannot plant without seeds and cannot overspend', () => {
    const s = newGame();
    s.seeds.turnip = 0;
    apply(s, 1, 1, 'till', 'turnip');
    expect(actionFor(s, 1, 1, 'turnip')).toBe('none');
    s.gold = 20;
    expect(buySeeds(s, 'strawberry', 1)).toBe(false);
    expect(buySeeds(s, 'turnip', 2)).toBe(true);
    expect(s.gold).toBe(0);
  });
});

describe('journal', () => {
  it('always suggests something and at most three things', () => {
    const s = newGame();
    const g = goals(s);
    expect(g.length).toBeGreaterThan(0);
    expect(g.length).toBeLessThanOrEqual(3);
    expect(g[0]).toMatch(/Apollo/);
  });
  it('suggests buying seeds when out of everything', () => {
    const s = newGame();
    s.seeds.turnip = 0;
    s.pettedApolloToday = true;
    expect(goals(s)).toContain('Buy seeds at the seed stand');
  });
});

describe('saving', () => {
  it('round-trips and survives garbage', () => {
    const store = memStore();
    const s = newGame();
    s.gold = 777;
    apply(s, 2, 2, 'till', 'turnip');
    save(s, store, 'k');
    const back = load(store, 'k')!;
    expect(back.gold).toBe(777);
    expect(back.plots['2,2'].tilled).toBe(true);
    store.setItem('k', '{not json');
    expect(load(store, 'k')).toBeNull();
  });
});
