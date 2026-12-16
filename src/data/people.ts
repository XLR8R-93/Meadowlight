import type { ItemId } from './items';
import type { Face } from '../world/types';
import type { MapId, Romance, Weather } from '../state/GameState';
import { festivalOn } from '../systems/calendar';
import { SPOUSE_TILE, tileFeet } from '../world/homeLayout';

export type NpcId = 'mark' | 'ivy' | 'tobias' | 'rosa';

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
  /** Only once they are dating (for the later scenes). */
  needs?: 'dating';
  /** A question at the end. Saying yes moves the romance on; "not yet" can be answered later in a chat. */
  ask?: { question: string; yes: string; no: string; leads: 'dating' | 'engaged' };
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
  /** Where they are today. Null means they are away (only Mark on day 1). */
  where(day: number, weather: Weather): Spot | null;
  /** 1 to 3 lines per chat, grouped by how close they are: [strangers, friends, close]. */
  chats: [string[], string[], string[]];
  /** Suitors only: lines while dating and once married. */
  sweet?: { dating: string[]; married: string[] };
  rain: string[];
  gift: { loved: string; liked: string; other: string };
  scenes: HeartScene[];
}

// Outdoor spots (feet positions on the outdoor map)
const MARK_YARD: Spot = { map: 'outdoors', x: 1470, y: 414, face: 'left' };
const OAK_CLEARING: Spot = { map: 'outdoors', x: 1112, y: 1010, face: 'left' };
const POND_EDGE: Spot = { map: 'outdoors', x: 312, y: 752, face: 'left' };
const FOUNTAIN: Spot = { map: 'outdoors', x: 1236, y: 452, face: 'right' };
const MEADOW_FLOWERS: Spot = { map: 'outdoors', x: 620, y: 600, face: 'down' };
const IVY_GARDEN: Spot = { map: 'outdoors', x: 1560, y: 420, face: 'right' };
const LAKE_PIER: Spot = { map: 'outdoors', x: 2064, y: 1222, face: 'left' };
// At home, inside their own cottages
const AT_HOME: Record<NpcId, Spot> = {
  mark: { map: 'mark_home', x: 196, y: 176, face: 'left' },
  ivy: { map: 'ivy_home', x: 112, y: 200, face: 'right' },
  tobias: { map: 'tobias_home', x: 200, y: 150, face: 'left' },
  rosa: { map: 'rosa_home', x: 176, y: 140, face: 'down' },
};
// Inside Rosa's shop
const SHOP_LEFT: Spot = { map: 'shop', x: 56, y: 190, face: 'right' };
const SHOP_RIGHT: Spot = { map: 'shop', x: 236, y: 184, face: 'left' };

export const PEOPLE: Record<NpcId, PersonDef> = {
  mark: {
    id: 'mark',
    name: 'Mark',
    about: 'Woodworker. Lives in the stone cottage east of the square.',
    suitor: true,
    sprite: 'mark',
    loves: ['pumpkin', 'corn', 'hazelnuts'],
    likes: ['carrot', 'squash', 'leek', 'pinecone', 'raspberries'],
    where: (day, weather) => (day === 1 ? null : weather === 'rain' ? (day % 2 === 0 ? SHOP_RIGHT : AT_HOME.mark) : day % 3 === 0 ? OAK_CLEARING : MARK_YARD),
    chats: [
      [
        "Oh! You must be the one who took on the old farm. I'm Mark.",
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
    sweet: {
      dating: [
        'I finished the chair I was making. I kept thinking about you sitting in it.',
        "Walk with me later? Only if you're not busy. Even if you are, a little.",
        'Ivy keeps winking at me. I think the whole village knows.',
        'I saved the best apple from the tree by the shop. It is yours.',
      ],
      married: [
        "Morning, love. I put the kettle on. Apollo already had his breakfast. Twice, I think.",
        "I fixed the squeaky step. You won't hear me sneaking in late from the workshop now.",
        'Sit by the fire with me tonight? I want to hear about your day.',
        "I still can't believe I get to come home to you.",
        'The rain sounds lovely on our roof. Stay in a while?',
      ],
    },
    gift: { loved: "A pumpkin! For me? I'll carve a lantern from it. Thank you, truly.", liked: 'Carrots, lovely. I always forget to eat when I am working.', other: "That's kind of you. Thank you." },
    scenes: [
      {
        hearts: 2,
        id: 'mark-carving',
        title: 'Mark',
        pages: [
          'Mark turns something small over in his hands, then holds it out to you.',
          'It is a little wooden dog, ears up, tail mid-wag. "It is meant to be Apollo," he says. "The tail took three tries."',
          'You thank him, and he looks very pleased, and then very interested in his boots.',
        ],
      },
      {
        hearts: 4,
        id: 'mark-oak',
        title: 'Mark',
        pages: [
          '"Can I show you something?" Mark leads you to the old oak in the grove.',
          'Low on the trunk, half hidden by moss, someone carved two initials long ago. "My grandparents," he says. "They met right here."',
          'You stand together for a while, listening to the leaves, neither of you in any hurry to leave.',
        ],
      },
      {
        hearts: 6,
        id: 'mark-walk',
        title: 'Mark',
        pages: [
          'Mark is waiting by the gate with his hands in his pockets, as if he happened to be passing. He was not.',
          '"I wondered," he says, then starts again. "Would you walk with me some evening? Just the two of us. Properly, I mean."',
        ],
        ask: { question: 'What do you say?', yes: "I'd love to", no: "Let's stay friends for now", leads: 'dating' },
      },
      {
        hearts: 8,
        id: 'mark-rain',
        needs: 'dating',
        title: 'Mark',
        pages: [
          'A sudden shower catches you both on the road. Mark pulls off his coat and holds it over your heads.',
          'You run, laughing, all the way to his workshop porch. He is soaked. He does not seem to mind at all.',
          '"I would build you a hundred roofs," he says quietly, "if it meant more days like this one."',
        ],
      },
      {
        hearts: 10,
        id: 'mark-ring',
        needs: 'dating',
        title: 'Mark',
        pages: [
          'Mark asks you to meet him at the old oak. The evening light is gold through the leaves.',
          'Beneath his grandparents\' initials, there is a fresh carving: yours and his.',
          'He opens his hand. Inside is a ring, carved from a fallen branch of the oak and polished until it shines.',
          '"I don\'t have fancy words," he says. "Only this: I want every season with you. Will you marry me?"',
        ],
        ask: { question: 'Will you marry Mark?', yes: 'Yes, with all my heart', no: 'Not yet', leads: 'engaged' },
      },
    ],
  },
  ivy: {
    id: 'ivy',
    name: 'Ivy',
    about: 'Grows and sells flowers. Lives in the pink cottage by the mill path.',
    suitor: false,
    sprite: 'ivy',
    loves: ['carrot', 'melon', 'posy', 'bluebells', 'snowdrops'],
    likes: ['turnip', 'radish', 'tomato', 'sunflower'],
    where: (day, weather) => (weather === 'rain' ? (day % 2 === 0 ? AT_HOME.ivy : SHOP_LEFT) : day % 4 === 3 ? IVY_GARDEN : day % 2 === 0 ? MEADOW_FLOWERS : FOUNTAIN),
    chats: [
      ["Hi! I'm Ivy. I do the flowers around here. Welcome to Meadowlight!", 'If you ever need gossip, I have plenty. Mostly about Mark.', 'The daisies by the fountain open earliest. I check on them every morning.'],
      ['Rosa says your turnips are the best she has seen in years. High praise!', 'I pressed some violets for you. Well, I meant to. They are still in my book.', 'Mark asked me what flowers you like. I did not tell him. Yet.'],
      ['You are my favourite neighbour. Do not tell Rosa.', 'Come by the meadow later. The light there is perfect today.'],
    ],
    rain: ['My flowers are drinking it all up! I am drinking tea.', "Rain days are Rosa's days. She makes the best ginger biscuits."],
    gift: { loved: 'Carrots! My rabbit, Biscuit, will be overjoyed. And so am I!', liked: 'Ooh, a turnip. I will make soup. Thank you!', other: 'For me? You are sweet. Thank you!' },
    scenes: [],
  },
  tobias: {
    id: 'tobias',
    name: 'Tobias',
    about: 'Retired fisherman. Lives in the hut by Stillwater lake.',
    suitor: false,
    sprite: 'tobias',
    loves: ['turnip', 'parsnip', 'chanterelles'],
    likes: ['pumpkin', 'beet', 'cabbage', 'morels', 'winter_caps'],
    where: (day, weather) => (weather === 'rain' ? AT_HOME.tobias : day % 2 === 1 ? LAKE_PIER : POND_EDGE),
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
    about: 'Runs the general store. Lives across the bridge, and rests every seventh day.',
    suitor: false,
    sprite: 'rosa',
    loves: ['pumpkin', 'tomato', 'raspberries', 'rosehips'],
    likes: ['turnip', 'carrot', 'cabbage', 'garlic'],
    where: (day) => (day % 7 === 0 ? AT_HOME.rosa : { map: 'shop', x: 128, y: 122, face: 'down' }),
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
  mark: { map: 'outdoors', x: 1392, y: 476, face: 'left' },
};

/** On her wedding day everyone gathers under the old oak. */
const WEDDING_SPOTS: Record<NpcId, Spot> = {
  mark: { map: 'outdoors', x: 1088, y: 1006, face: 'left' },
  ivy: { map: 'outdoors', x: 960, y: 1046, face: 'up' },
  rosa: { map: 'outdoors', x: 1000, y: 1054, face: 'up' },
  tobias: { map: 'outdoors', x: 1040, y: 1058, face: 'up' },
};
/** Her husband at home, by the table. */
const HOME_SPOT: Spot = { map: 'home', ...tileFeet(SPOUSE_TILE), face: 'left' };

/** Where someone is today: their usual routine, the square on a festival day, or the oak on her wedding day. */
export function spotFor(id: NpcId, day: number, weather: Weather, romance?: Romance): Spot | null {
  if (romance?.stage === 'engaged' && romance.weddingDay === day) return WEDDING_SPOTS[id];
  if (festivalOn(day)) return FESTIVAL_SPOTS[id];
  if (romance?.stage === 'married' && romance.id === id && (weather === 'rain' || day % 3 === 1)) return HOME_SPOT;
  return PEOPLE[id].where(day, weather);
}

export const PEOPLE_ORDER: NpcId[] = ['mark', 'ivy', 'tobias', 'rosa'];

/** Where to look for someone today, in words for the journal. */
export function whereText(id: NpcId, day: number, weather: Weather, romance?: Romance): string {
  const spot = spotFor(id, day, weather, romance);
  if (spot === WEDDING_SPOTS[id]) return 'at the old oak';
  if (spot === HOME_SPOT) return 'at home';
  if (!spot) return 'away';
  if (festivalOn(day)) return 'at the festival in the square';
  if (spot === OAK_CLEARING) return 'by the old oak';
  if (spot === MARK_YARD) return 'outside his cottage';
  if (spot === AT_HOME[id]) return id === 'mark' || id === 'tobias' ? 'at his cottage' : 'at her cottage';
  if (spot === IVY_GARDEN) return 'in her flower garden';
  if (spot === LAKE_PIER) return 'on the lake pier';
  if (spot === POND_EDGE) return 'by the pond';
  if (spot.map === 'shop') return "in Rosa's shop";
  return 'in the village';
}
