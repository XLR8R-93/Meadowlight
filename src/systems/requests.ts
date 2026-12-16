import type { NpcId } from '../data/people';
import { CROPS, CropId } from '../data/crops';
import { itemPrice, type ItemId } from '../data/items';
import type { GameState } from '../state/GameState';
import { seasonOf, type Season } from './calendar';
import { addPoints } from './people';
import { isBuilt } from './ranch';

/** Little things lost around the valley, found for a neighbour. Positions are outdoor pixels. */
export type LostId = 'lure' | 'shears' | 'mallet';
export const LOST: Record<LostId, { name: string; frame: string; x: number; y: number; where: string }> = {
  lure: { name: "Tobias's lucky lure", frame: 'lost_lure', x: 2120, y: 1080, where: 'somewhere along the lake shore' },
  shears: { name: "Ivy's garden shears", frame: 'lost_shears', x: 520, y: 960, where: 'somewhere in the bee meadow' },
  mallet: { name: "Mark's favourite mallet", frame: 'lost_mallet', x: 1060, y: 975, where: 'somewhere near the old oak' },
};

export interface RequestDef {
  id: string;
  from: NpcId;
  title: string;
  /** What they say when asking: one or two short lines. */
  ask: string;
  want: { item: ItemId; n: number; what: string } | { lost: LostId };
  reward: { decor?: string; gold?: number };
  thanks: string;
  /** Only asked when she could reasonably manage it (the right season, the animals built). */
  available?: (s: GameState) => boolean;
}

const inSeasonOrHas = (season: Season, item: ItemId) => (s: GameState) => seasonOf(s.day) === season || s.produce[item] > 0;

export const REQUESTS: RequestDef[] = [
  { id: 'rosa_soup', from: 'rosa', title: 'Turnips for soup', ask: 'I promised the village a big pot of turnip soup. Could you spare 6 turnips?',
    want: { item: 'turnip', n: 6, what: '6 turnips' }, reward: { decor: 'banner_red', gold: 60 }, thanks: 'Perfect! Soup for everyone. Here, this banner used to hang in my shop window.' },
  { id: 'ivy_shears', from: 'ivy', title: 'Lost shears', ask: 'I put my garden shears down in the bee meadow and now I can\'t find them anywhere!',
    want: { lost: 'shears' }, reward: { decor: 'flower_barrow' }, thanks: 'My shears! You\'re a treasure. Take my old wheelbarrow, I\'ve filled it with flowers for you.' },
  { id: 'tobias_lure', from: 'tobias', title: 'The lucky lure', ask: 'Lost my lucky lure on the lake shore. Red, with a yellow tail. Keep an eye out?',
    want: { lost: 'lure' }, reward: { decor: 'banner_blue' }, thanks: 'That\'s the one! Forty years of luck in that lure. Have this old boat banner.' },
  { id: 'mark_mallet', from: 'mark', title: 'A missing mallet', ask: 'I left my favourite mallet somewhere near the old oak. My hands feel strange without it.',
    want: { lost: 'mallet' }, reward: { decor: 'dog_statue' }, thanks: 'You found it! I carved something for you. Well, I bought the stone. It looks a bit like Apollo, doesn\'t it?' },
  { id: 'rosa_eggs', from: 'rosa', title: 'Eggs for baking', ask: 'My ginger biscuits need fresh eggs. Could you bring me 6 from your hens?',
    want: { item: 'egg', n: 6, what: '6 eggs' }, reward: { decor: 'birdbath', gold: 40 }, thanks: 'Lovely and fresh! Here, a bird bath for your garden. The robins will adore you.',
    available: (s) => isBuilt(s, 'coop') },
  { id: 'ivy_posies', from: 'ivy', title: 'Posies for the square', ask: 'I want to brighten up the fountain. Could you bring me 2 little posies?',
    want: { item: 'posy', n: 2, what: '2 wildflower posies' }, reward: { decor: 'banner_green' }, thanks: 'Oh, they\'re darling. This green banner matches them, take it.',
    available: (s) => isBuilt(s, 'flowerboxes') || seasonOf(s.day) === 'Spring' || s.produce.posy > 0 },
  { id: 'tobias_milk', from: 'tobias', title: 'Milk for tea', ask: 'Tea\'s not tea without milk. Could you bring me 3 lots of fresh milk?',
    want: { item: 'milk', n: 3, what: '3 lots of milk' }, reward: { decor: 'fountain_small' }, thanks: 'Ahh, proper tea. I had a little fountain sitting in my shed doing nothing. It\'s yours.',
    available: (s) => isBuilt(s, 'shed') },
  { id: 'mark_carrots', from: 'mark', title: 'Carrots for lunch', ask: 'I keep forgetting lunch. Could you bring me 5 carrots? I\'ll eat them, I promise.',
    want: { item: 'carrot', n: 5, what: '5 carrots' }, reward: { gold: 150 }, thanks: 'Crunchy. Thank you. Let me pay you for them, properly.',
    available: inSeasonOrHas('Spring', 'carrot') },
  { id: 'rosa_pumpkins', from: 'rosa', title: 'Pumpkin pies', ask: 'Pie season! Could you grow me 3 pumpkins?',
    want: { item: 'pumpkin', n: 3, what: '3 pumpkins' }, reward: { decor: 'banner_gold', gold: 80 }, thanks: 'Three beauties. Here, a gold banner for your cottage, and a slice of pie later.',
    available: inSeasonOrHas('Autumn', 'pumpkin') },
  { id: 'ivy_bluebells', from: 'ivy', title: 'Bluebells', ask: 'I\'m pressing flowers for a book. Could you find me 3 bunches of bluebells?',
    want: { item: 'bluebells', n: 3, what: '3 bunches of bluebells' }, reward: { gold: 180 }, thanks: 'They\'re perfect for pressing. Here, for your trouble.',
    available: inSeasonOrHas('Summer', 'bluebells') },
  { id: 'tobias_hazelnuts', from: 'tobias', title: 'Hazelnuts', ask: 'I like a few hazelnuts by the fire. Could you gather 4 for me?',
    want: { item: 'hazelnuts', n: 4, what: '4 hazelnuts' }, reward: { gold: 160 }, thanks: 'Lovely. Roasting these tonight. Here, take this.',
    available: inSeasonOrHas('Autumn', 'hazelnuts') },
  { id: 'mark_pinecones', from: 'mark', title: 'A winter wreath', ask: 'I\'m making a wreath for your door. Well, it was meant to be a surprise. Could you find 4 pinecones?',
    want: { item: 'pinecone', n: 4, what: '4 pinecones' }, reward: { gold: 120 }, thanks: 'Right, now the surprise is ruined and also finished. Thank you!',
    available: inSeasonOrHas('Winter', 'pinecone') },
];
export const REQUEST_BY_ID: Record<string, RequestDef> = Object.fromEntries(REQUESTS.map((r) => [r.id, r]));

/** An open request: one of the set ones above, or a small favour made up on the day. */
export interface OpenRequest { id: string; item?: ItemId; n?: number; gold?: number }
export interface RequestState { open: Partial<Record<NpcId, OpenRequest>>; done: string[]; carrying: LostId[]; lastDone: Partial<Record<NpcId, number>>; refreshed: number }
export const newRequests = (): RequestState => ({ open: {}, done: [], carrying: [], lastDone: {}, refreshed: 0 });

export const NPCS: NpcId[] = ['rosa', 'ivy', 'tobias', 'mark'];
/** Days a neighbour waits after a request is done before asking another. */
export const REST_DAYS = 2;
export const FAVOUR_POINTS = 40;
export const REQUEST_POINTS = 80;

const PLURAL: Partial<Record<ItemId, string>> = { egg: 'eggs', milk: 'lots of milk', radish: 'radishes', tomato: 'tomatoes', squash: 'squashes', corn: 'cobs of corn', beet: 'beetroots' };
export const plural = (item: ItemId, n: number) => `${n} ${PLURAL[item] ?? `${CROPS[item as CropId]?.name.toLowerCase() ?? item}s`}`;

/** What this open request asks for, in plain words. */
export function describe(o: OpenRequest): { from: NpcId; title: string; ask: string; what: string; item?: ItemId; n?: number; lost?: LostId; def?: RequestDef } {
  const def = REQUEST_BY_ID[o.id];
  if (def) {
    const w = def.want;
    return 'lost' in w
      ? { from: def.from, title: def.title, ask: def.ask, what: `find ${LOST[w.lost].name} (${LOST[w.lost].where})`, lost: w.lost, def }
      : { from: def.from, title: def.title, ask: def.ask, what: `bring ${w.what}`, item: w.item, n: w.n, def };
  }
  const from = o.id.split(':')[1] as NpcId;
  const what = plural(o.item!, o.n!);
  return { from, title: 'A small favour', ask: `Could you bring me ${what} when you have a moment? No hurry at all.`, what: `bring ${what}`, item: o.item, n: o.n };
}

/** Things a neighbour could ask for as a small favour today. */
function favourItems(s: GameState): ItemId[] {
  const season = seasonOf(s.day);
  const crops = (Object.keys(CROPS) as CropId[]).filter((c) => CROPS[c].season === season);
  return [...crops, ...(isBuilt(s, 'coop') ? ['egg' as ItemId] : []), ...(isBuilt(s, 'shed') ? ['milk' as ItemId] : [])];
}

/** Each morning, neighbours with nothing open (and a couple of days' rest) may ask for something. */
export function refreshRequests(s: GameState, random: () => number = Math.random) {
  const r = s.requests;
  if (r.refreshed === s.day) return;
  r.refreshed = s.day;
  if (s.day < 2) return;
  for (const npc of NPCS) {
    if (r.open[npc]) continue;
    if (s.day - (r.lastDone[npc] ?? -99) < REST_DAYS) continue;
    const next = REQUESTS.find((d) => d.from === npc && !r.done.includes(d.id) && (!d.available || d.available(s)));
    if (next) { r.open[npc] = { id: next.id }; continue; }
    // When their own list is done (or waiting for the season), an occasional small favour.
    if (REQUESTS.some((d) => d.from === npc && !r.done.includes(d.id)) && random() < 0.5) continue;
    if (random() < 0.4) continue;
    const items = favourItems(s);
    const item = items[Math.floor(random() * items.length)];
    const n = item === 'milk' ? 2 : 3 + Math.floor(random() * 3);
    r.open[npc] = { id: `favour:${npc}:${s.day}`, item, n, gold: Math.round((itemPrice(item) * n * 1.5) / 5) * 5 };
  }
}

export function canFulfil(s: GameState, npc: NpcId): boolean {
  const o = s.requests.open[npc];
  if (!o) return false;
  const d = describe(o);
  return d.lost ? s.requests.carrying.includes(d.lost) : s.produce[d.item!] >= d.n!;
}

/** Hand over what was asked for. Returns the thank-you and what she got. */
export function fulfil(s: GameState, npc: NpcId): { thanks: string; decor?: string; gold: number } | null {
  if (!canFulfil(s, npc)) return null;
  const o = s.requests.open[npc]!;
  const d = describe(o);
  if (d.lost) s.requests.carrying = s.requests.carrying.filter((l) => l !== d.lost);
  else s.produce[d.item!] -= d.n!;
  const decor = d.def?.reward.decor;
  const gold = d.def ? d.def.reward.gold ?? 0 : o.gold ?? 0;
  if (decor) s.home.stored[decor] = (s.home.stored[decor] ?? 0) + 1;
  s.gold += gold;
  addPoints(s, npc, d.def ? REQUEST_POINTS : FAVOUR_POINTS);
  if (d.def) s.requests.done.push(d.def.id);
  delete s.requests.open[npc];
  s.requests.lastDone[npc] = s.day;
  return { thanks: d.def?.thanks ?? 'Oh, thank you! That\'s just what I needed.', decor, gold };
}

/** Lost things lying about right now, waiting to be found. */
export function lostToFind(s: GameState): LostId[] {
  return Object.values(s.requests.open).map((o) => o && describe(o).lost)
    .filter((l): l is LostId => !!l && !s.requests.carrying.includes(l));
}

export function pickUpLost(s: GameState, id: LostId) {
  if (!s.requests.carrying.includes(id)) s.requests.carrying.push(id);
}
