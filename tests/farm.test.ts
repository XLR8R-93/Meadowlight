import { newGame, save, load, Storage } from '../src/state/GameState';
import { actionFor, apply, buySeeds, shipAll, sleep, getPlot } from '../src/systems/farm';
import { goals } from '../src/systems/journal';

const memStore = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

const dry = () => 0.99;
const wet = () => 0;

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
      sleep(s, dry);
    }
    expect(actionFor(s, 15, 10, 'turnip')).toBe('harvest');
    apply(s, 15, 10, 'harvest', 'turnip');
    expect(s.produce.turnip).toBe(1);
    expect(shipAll(s)).toBe(30);
    const gold = s.gold;
    const report = sleep(s, dry);
    expect(report.income).toBe(30);
    expect(s.gold).toBe(gold + 30);
    expect(getPlot(s, 15, 10).tilled).toBe(true);
  });

  it('never kills unwatered crops, they just wait', () => {
    const s = newGame();
    apply(s, 1, 1, 'till', 'turnip');
    apply(s, 1, 1, 'plant', 'turnip');
    for (let d = 0; d < 20; d++) sleep(s, dry);
    expect(getPlot(s, 1, 1).crop).toEqual({ id: 'turnip', growth: 0 });
  });

  it('cannot plant without seeds and cannot overspend', () => {
    const s = newGame();
    s.seeds.turnip = 0;
    apply(s, 1, 1, 'till', 'turnip');
    expect(actionFor(s, 1, 1, 'turnip')).toBe('none');
    s.gold = 20;
    expect(buySeeds(s, 'pumpkin', 1)).toBe(false);
    expect(buySeeds(s, 'turnip', 2)).toBe(true);
    expect(s.gold).toBe(0);
  });
});

describe('weather', () => {
  it('a rainy morning waters every growing crop', () => {
    const s = newGame();
    apply(s, 1, 1, 'till', 'turnip');
    apply(s, 1, 1, 'plant', 'turnip');
    const r = sleep(s, wet);
    expect(r.weather).toBe('rain');
    expect(getPlot(s, 1, 1).watered).toBe(true);
    expect(goals(s)).toContain('Rain is watering your crops today');
    sleep(s, dry);
    expect(getPlot(s, 1, 1).crop?.growth).toBe(1);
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
    expect(goals(s)).toContain('Buy seeds from Rosa at the village shop');
  });
});

describe('saving', () => {
  it('migrates a first-prototype save, refunding planted seeds', () => {
    const store = memStore();
    store.setItem('k', JSON.stringify({ version: 1, day: 5, gold: 210, pendingIncome: 0,
      seeds: { turnip: 2, carrot: 0, strawberry: 1 }, produce: { turnip: 1, carrot: 0, strawberry: 2 },
      plots: { '15,10': { tilled: true, watered: false, crop: { id: 'strawberry', growth: 2 } } },
      player: { x: 1, y: 2 }, pettedApolloToday: false, lastSavedAt: 0, stats: { harvested: 3, shipped: 1, daysPlayed: 4 } }));
    const s = load(store, 'k')!;
    expect(s.version).toBe(2);
    expect(s.day).toBe(5);
    expect(s.seeds.pumpkin).toBe(2);
    expect(s.produce.pumpkin).toBe(2);
    expect(s.plots).toEqual({});
    expect(s.location.map).toBe('home');
  });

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
