import type { ItemId } from './items';
import type { Face } from '../world/types';
import type { MapId, Weather } from '../state/GameState';
import { festivalOn } from '../systems/calendar';

export type NpcId = 'bram' | 'ivy' | 'tobias' | 'rosa';

export interface Spot {
  map: MapId;
  /** Feet position. */
  x: number;
  y: number;
  face: Face;
}

export interface HeartScene {
  /** Hearts needed before it can happen (the next time she talks to them). */
  hearts: number;
  id: string;
  title: string;
  /** Short beats shown one after another. */
  pages: string[];
}

export interface PersonDef {
  id: NpcId;
  name: string;
  /** Shown on the People page. */
  about: string;
  /** Can become her sweetheart and, later, her husband. */
  suitor: boolean;
  /** Sprite sheet key (walk + idle sheets are `${sprite}` and `${sprite}_idle`). */
  sprite: string;
  loves: ItemId[];
  likes: ItemId[];
  /** Where they are today. Null means they are away (only Bram on day 1). */
  where(day: number, weather: Weather): Spot | null;
  /** 1 to 3 lines per chat, grouped by how close they are: [strangers, friends, close]. */
  chats: [string[], string[], string[]];
  rain: string[];
  gift: { loved: string; liked: string; other: string };
  scenes: HeartScene[];
}

// Outdoor spots (feet positions on the outdoor map)
const BRAM_YARD: Spot = { map: 'outdoors', x: 1470, y: 414, face: 'left' };
const OAK_CLEARING: Spot = { map: 'outdoors', x: 1112, y: 1010, face: 'left' };
const POND_EDGE: Spot = { map: 'outdoors', x: 312, y: 752, face: 'left' };
const FOUNTAIN: Spot = { map: 'outdoors', x: 1236, y: 452, face: 'right' };
const MEADOW_FLOWERS: Spot = { map: 'outdoors', x: 620, y: 600, face: 'down' };
// Inside Rosa's shop
const SHOP_LEFT: Spot = { map: 'shop', x: 56, y: 190, face: 'right' };
const SHOP_RIGHT: Spot = { map: 'shop', x: 236, y: 184, face: 'left' };

export const PEOPLE: Record<NpcId, PersonDef> = {
  bram: {
    id: 'bram',
    name: 'Bram',
    about: 'Woodworker. Lives in the cottage east of the square.',
    suitor: true,
    sprite: 'bram',
    loves: ['pumpkin', 'corn', 'hazelnuts'],
    likes: ['carrot', 'squash', 'leek', 'pinecone', 'raspberries'],
    where: (day, weather) => (day === 1 ? null : weather === 'rain' ? SHOP_RIGHT : day % 3 === 0 ? OAK_CLEARING : BRAM_YARD),
    chats: [
      [
        "Oh! You must be the one who took on the old farm. I'm Bram.",
        'I make chairs, mostly. And the odd birdhouse, when the wood asks for it.',
        "Your fence is holding up well. I built it for the last farmer, years ago.",
        "Good morning. I'm off to find some fallen oak, if the grove has any to spare.",
      ],
      [
        "I saved you a curl of pine shaving. Smells like a forest, doesn't it?",
        'How is Apollo? He looks like he would guard a farm with his whole heart.',
        'I tried whistling while I worked today. The chisel did not approve.',
        "The old oak in the grove creaks when the wind changes. I like to listen.",
      ],
      [
        "I keep finding reasons to walk past your field. Don't tell anyone.",
        'You make this village feel brighter. I hope you know that.',
        'Sit with me a moment? The evening is too nice to rush.',
      ],
    ],
    rain: ['Rosa lets me shelter here and steal her tea. Rain makes the wood swell anyway.', 'Rainy days are for sanding and daydreaming.'],
    gift: { loved: "A pumpkin! For me? I'll carve a lantern from it. Thank you, truly.", liked: 'Carrots, lovely. I always forget to eat when I am working.', other: "That's kind of you. Thank you." },
    scenes: [
      {
        hearts: 2,
        id: 'bram-carving',
        title: 'Bram',
        pages: [
          'Bram turns something small over in his hands, then holds it out to you.',
          'It is a little wooden dog, ears up, tail mid-wag. "It is meant to be Apollo," he says. "The tail took three tries."',
          'You thank him, and he looks very pleased, and then very interested in his boots.',
        ],
      },
      {
        hearts: 4,
        id: 'bram-oak',
        title: 'Bram',
        pages: [
          '"Can I show you something?" Bram leads you to the old oak in the grove.',
          'Low on the trunk, half hidden by moss, someone carved two initials long ago. "My grandparents," he says. "They met right here."',
          'You stand together for a while, listening to the leaves, neither of you in any hurry to leave.',
        ],
      },
    ],
  },
  ivy: {
    id: 'ivy',
    name: 'Ivy',
    about: 'Grows and sells flowers. Knows everyone in the village.',
    suitor: false,
    sprite: 'ivy',
    loves: ['carrot', 'melon', 'posy', 'bluebells', 'snowdrops'],
    likes: ['turnip', 'radish', 'tomato', 'sunflower'],
    where: (day, weather) => (weather === 'rain' ? SHOP_LEFT : day % 2 === 0 ? MEADOW_FLOWERS : FOUNTAIN),
    chats: [
      ["Hi! I'm Ivy. I do the flowers around here. Welcome to Meadowlight!", 'If you ever need gossip, I have plenty. Mostly about Bram.', 'The daisies by the fountain open earliest. I check on them every morning.'],
      ['Rosa says your turnips are the best she has seen in years. High praise!', 'I pressed some violets for you. Well, I meant to. They are still in my book.', 'Bram asked me what flowers you like. I did not tell him. Yet.'],
      ['You are my favourite neighbour. Do not tell Rosa.', 'Come by the meadow later. The light there is perfect today.'],
    ],
    rain: ['My flowers are drinking it all up! I am drinking tea.', "Rain days are Rosa's days. She makes the best ginger biscuits."],
    gift: { loved: 'Carrots! My rabbit, Biscuit, will be overjoyed. And so am I!', liked: 'Ooh, a turnip. I will make soup. Thank you!', other: 'For me? You are sweet. Thank you!' },
    scenes: [],
  },
  tobias: {
    id: 'tobias',
    name: 'Tobias',
    about: 'Retired fisherman. Can usually be found by the pond.',
    suitor: false,
    sprite: 'tobias',
    loves: ['turnip', 'parsnip', 'chanterelles'],
    likes: ['pumpkin', 'beet', 'cabbage', 'morels', 'winter_caps'],
    where: () => POND_EDGE,
    chats: [
      ['Hm? Oh, hello. Tobias. Mind the reeds, they are shy.', "I don't fish any more. I just sit where the fish used to tease me.", 'The pond is quiet today. Good. Quiet is good.'],
      ['The old farmer who lived there grew the best turnips. I think you might beat him.', 'A heron came by this morning. We had a nice long stare at each other.', "Sit if you like. The bench doesn't mind."],
      ['You have a kind way about you. The village is lucky.', 'Come back tomorrow. I will save you the good spot.'],
    ],
    rain: ['Fish bite best in the rain, they say. I would not know. I am only here for the sound of it.', "A little rain never hurt anyone. Except my knees."],
    gift: { loved: 'Turnips! Just like the old days. Thank you, my dear.', liked: 'A pumpkin. I will put it on my porch and admire it.', other: 'Very thoughtful of you. Thank you.' },
    scenes: [],
  },
  rosa: {
    id: 'rosa',
    name: 'Rosa',
    about: 'Runs the general store. Sells seeds, gives advice.',
    suitor: false,
    sprite: 'rosa',
    loves: ['pumpkin', 'tomato', 'raspberries', 'rosehips'],
    likes: ['turnip', 'carrot', 'cabbage', 'garlic'],
    where: () => ({ map: 'shop', x: 128, y: 122, face: 'down' }),
    chats: [
      ['Seeds are fresh this morning, dear.', 'Pumpkins love patience. And a little rain.'],
      ['Give that lovely Apollo a scratch behind the ears for me.', 'You are settling in beautifully, you know.'],
      ['I always keep the kettle warm for you now.', 'This village needed someone like you.'],
    ],
    rain: ['Rainy days are for tea and planning, I always say.'],
    gift: { loved: 'A pumpkin! Oh, I will bake a pie. You must come and have a slice.', liked: 'How thoughtful. Thank you, dear.', other: 'You are a dear. Thank you.' },
    scenes: [],
  },
};

/** On festival days everyone gathers around the fountain. */
const FESTIVAL_SPOTS: Record<NpcId, Spot> = {
  ivy: { map: 'outdoors', x: 1262, y: 470, face: 'right' },
  rosa: { map: 'outdoors', x: 1290, y: 528, face: 'up' },
  tobias: { map: 'outdoors', x: 1360, y: 528, face: 'up' },
  bram: { map: 'outdoors', x: 1392, y: 476, face: 'left' },
};

/** Where someone is today: their usual routine, or the square on a festival day. */
export function spotFor(id: NpcId, day: number, weather: Weather): Spot | null {
  return festivalOn(day) ? FESTIVAL_SPOTS[id] : PEOPLE[id].where(day, weather);
}

export const PEOPLE_ORDER: NpcId[] = ['bram', 'ivy', 'tobias', 'rosa'];

/** Where to look for someone today, in words for the journal. */
export function whereText(id: NpcId, day: number, weather: Weather): string {
  const spot = spotFor(id, day, weather);
  if (!spot) return 'away';
  if (festivalOn(day)) return 'at the festival in the square';
  if (spot === OAK_CLEARING) return 'by the old oak';
  if (spot === BRAM_YARD) return 'at the east cottage';
  if (spot.map === 'shop') return "in Rosa's shop";
  return 'in the village';
}
