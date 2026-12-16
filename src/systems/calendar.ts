export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Season = (typeof SEASONS)[number];
export const DAYS_PER_SEASON = 28;

export const seasonOf = (day: number): Season => SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
export const dayOfSeason = (day: number) => ((day - 1) % DAYS_PER_SEASON) + 1;
export const yearOf = (day: number) => Math.floor((day - 1) / (DAYS_PER_SEASON * SEASONS.length)) + 1;

export function dateLabel(day: number): string {
  return `${seasonOf(day)}, day ${dayOfSeason(day)}`;
}

export interface Festival {
  id: 'blossom' | 'lantern' | 'supper' | 'frost';
  name: string;
  season: Season;
  day: number;
  /** One line for the letter and calendar. */
  blurb: string;
}

/** One festival a season, all in the village square. Missing one costs nothing; it comes round again next year. */
export const FESTIVALS: Festival[] = [
  { id: 'blossom', name: 'Blossom Day', season: 'Spring', day: 8, blurb: 'Ribbons, flower crowns and a picnic by the fountain.' },
  { id: 'lantern', name: 'Lantern Night', season: 'Summer', day: 14, blurb: 'Paper lanterns and lemonade in the warm evening air.' },
  { id: 'supper', name: 'Harvest Supper', season: 'Autumn', day: 20, blurb: 'A long table in the square, and everyone brings a dish.' },
  { id: 'frost', name: 'Frost Fair', season: 'Winter', day: 24, blurb: 'Hot cider, roasted chestnuts and carved gifts.' },
];

export function festivalOn(day: number): Festival | undefined {
  return FESTIVALS.find((f) => f.season === seasonOf(day) && f.day === dayOfSeason(day));
}

/** The festival this year's attendance is recorded under, e.g. "blossom-1". */
export const festivalKey = (f: Festival, day: number) => `${f.id}-${yearOf(day)}`;

/** The next festival from today (today counts), and how many days away it is. */
export function nextFestival(day: number): { festival: Festival; inDays: number } {
  for (let d = day; d < day + DAYS_PER_SEASON * SEASONS.length; d++) {
    const f = festivalOn(d);
    if (f) return { festival: f, inDays: d - day };
  }
  return { festival: FESTIVALS[0], inDays: 0 };
}
