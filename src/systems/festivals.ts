import { CROPS, CropId } from '../data/crops';
import { NpcId } from '../data/people';
import { GameState } from '../state/GameState';
import { Festival, festivalKey, festivalOn } from './calendar';
import { friend, hearts, MAX_HEARTS, POINTS_PER_HEART } from './people';

/** Everyone who comes to the square. */
export const FESTIVAL_GUESTS: NpcId[] = ['bram', 'ivy', 'tobias', 'rosa'];
export const FESTIVAL_POINTS = 25;
export const SHARE_POINTS = 20;

export function festivalToday(s: GameState): Festival | undefined {
  return festivalOn(s.day);
}

export function joinedToday(s: GameState): boolean {
  const f = festivalToday(s);
  return !!f && s.festivals.includes(festivalKey(f, s.day));
}

export const canJoin = (s: GameState) => !!festivalToday(s) && !joinedToday(s);

export interface FestivalResult {
  title: string;
  pages: string[];
}

/** The little gift each festival leaves in her basket: seeds for the season ahead, or coins. */
const REWARDS: Record<Festival['id'], { seeds?: [CropId, number]; gold?: number; line: string }> = {
  blossom: { seeds: ['tomato', 3], line: 'Ivy tucks a packet of tomato seeds into your basket. "For summer!"' },
  lantern: { seeds: ['pumpkin', 3], line: 'Tobias presses three pumpkin seeds into your hand. "Autumn comes faster than you think."' },
  supper: { seeds: ['parsnip', 4], line: 'Rosa sends you home with parsnip seeds and a slice of pie.' },
  frost: { gold: 100, line: 'Your raffle ticket wins! Rosa hands over a little purse of 100g.' },
};

function pages(f: Festival, s: GameState, shared?: CropId): string[] {
  const close = hearts(s, 'bram') >= 3;
  const bram = {
    blossom: close
      ? 'Bram holds out a flower crown, slightly lopsided. "I made the frame. Ivy did the flowers. Mostly."'
      : 'Bram is fixing a wobbly picnic bench. He gives you a shy wave with his hammer.',
    lantern: close
      ? 'Bram lights a lantern and hands it to you. "Make a wish. I won\'t ask what it is."'
      : 'Bram has carved little wooden stands for every lantern. He pretends not to be proud of them.',
    supper: close
      ? 'Bram saves you a seat next to him. He passes you the bread before you even ask.'
      : 'Bram built the long table himself. He knocks on it twice, for luck.',
    frost: close
      ? 'Bram gives you a tiny carved snowflake on a ribbon. "For your window. So you think of... winter."'
      : 'Bram is roasting chestnuts and burning about half of them. He offers you a good one.',
  }[f.id];
  const opening = {
    blossom: ['Ribbons are strung between the lamp posts, and the fountain is full of petals.', 'Ivy is making flower crowns as fast as people can wear them.'],
    lantern: ['Paper lanterns glow along the square, warm against the dusky sky.', 'Rosa is pouring lemonade. Tobias is telling everyone about the one fish he nearly caught.'],
    supper: ['A long table fills the square, laden with pies, soups and fresh bread.', 'Everyone has brought something to share.'],
    frost: ['Frost sparkles on the cobbles. The square smells of cider and cinnamon.', 'Rosa is selling raffle tickets for a penny each. You buy one.'],
  }[f.id];
  const share = shared ? [`You add your ${CROPS[shared].name.toLowerCase()} to the table. It vanishes in minutes, and Rosa asks for the recipe.`] : [];
  return [opening.join(' '), ...share, bram, REWARDS[f.id].line, 'A lovely day. You walk home feeling warm all the way through.'];
}

/**
 * Join today's festival. Everyone there grows a little fonder of her; sharing a crop at the
 * Harvest Supper adds a little more. Returns null if there is no festival or she already went.
 */
export function joinFestival(s: GameState, share?: CropId): FestivalResult | null {
  const f = festivalToday(s);
  if (!f || joinedToday(s)) return null;
  const shared = share && f.id === 'supper' && s.produce[share] > 0 ? share : undefined;
  if (shared) s.produce[shared] -= 1;
  const story = pages(f, s, shared);
  for (const id of FESTIVAL_GUESTS) {
    const fr = friend(s, id);
    fr.met = true;
    fr.points = Math.min(MAX_HEARTS * POINTS_PER_HEART, fr.points + FESTIVAL_POINTS + (shared ? SHARE_POINTS : 0));
  }
  const r = REWARDS[f.id];
  if (r.seeds) s.seeds[r.seeds[0]] += r.seeds[1];
  if (r.gold) s.gold += r.gold;
  s.festivals.push(festivalKey(f, s.day));
  return { title: f.name, pages: story };
}
