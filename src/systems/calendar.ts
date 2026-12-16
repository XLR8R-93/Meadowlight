export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export const DAYS_PER_SEASON = 28;

export function dateLabel(day: number): string {
  const season = SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
  const d = ((day - 1) % DAYS_PER_SEASON) + 1;
  return `${season}, day ${d}`;
}
