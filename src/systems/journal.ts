import { daysUntilBaby } from './family';
import { exploreHint } from './places';
import { CROP_ORDER } from '../data/crops';
import { ITEM_ORDER } from '../data/items';
import { GameState } from '../state/GameState';
import { isRipe } from './farm';
import { NpcId, PEOPLE, whereText } from '../data/people';
import { daysToWedding, isWeddingDay } from './romance';

const name = (id: string) => PEOPLE[id as NpcId].name;
import { festivalOn } from './calendar';
import { canJoin } from './festivals';
import { findsLeft } from './forage';
import { BUILD_ORDER, cowsToMilk, eggsWaiting } from './ranch';

/** Up to three gentle suggestions, in the order they are most useful. Never deadlines. */
export function goals(s: GameState): string[] {
  const plots = Object.values(s.plots);
  const tilled = plots.filter((p) => p.tilled);
  const planted = plots.filter((p) => p.crop);
  const thirsty = planted.filter((p) => !p.watered && !isRipe(p));
  const ripe = planted.filter(isRipe);
  const emptySoil = tilled.filter((p) => !p.crop);
  const seeds = CROP_ORDER.reduce((n, c) => n + s.seeds[c], 0);
  const produce = ITEM_ORDER.reduce((n, c) => n + s.produce[c], 0);

  const out: string[] = [];
  if (!s.pettedApolloToday) out.push('Say good morning to Apollo by the fire');
  const eggs = eggsWaiting(s);
  if (eggs) out.push(`Collect ${eggs === 1 ? 'the egg' : `${eggs} eggs`} from the coop`);
  for (const c of cowsToMilk(s)) out.push(`Milk ${c.name} in the cow shed`);
  if (ripe.length) out.push(`Harvest your ripe crops (${ripe.length})`);
  if (produce) out.push('Put your harvest in the shipping crate');
  if (s.weather === 'rain' && planted.length) out.push('Rain is watering your crops today');
  if (thirsty.length) out.push(`Water your crops with the watering can (${thirsty.length} thirsty)`);
  if (seeds > 0 && emptySoil.length === 0) out.push('Till soil in the field with your hoe');
  if (seeds > 0 && emptySoil.length > 0) out.push('Plant seeds in your tilled soil');
  if (seeds === 0 && planted.length === 0) out.push('Buy seeds from Rosa at the village shop');
  const finds = findsLeft(s);
  if (finds > 0 && s.stats.daysPlayed >= 1) out.push(`Look for wild finds in the grove and by the pond (${finds} today)`);
  if (s.friends.mark?.met && !s.farm.building && s.farm.built.length < BUILD_ORDER.length && s.gold >= 150)
    out.push(s.farm.built.length ? 'Mark can build more for your farm' : 'Ask Mark to build something for your farm');
  const farmGoals = out.filter((g) => !g.includes('Apollo') && !g.startsWith('Rain') && !g.startsWith('Look for wild') && !g.includes('Mark')).length;
  const event = eventGoal(s);
  const social = event && (canJoin(s) || isWeddingDay(s)) ? undefined : socialGoal(s);
  // Bedtime always comes last: it is the end of the day.
  const bed = farmGoals === 0 ? 'All done! Go to bed whenever you like' : undefined;
  const room = Math.max(0, 3 - (event ? 1 : 0) - (social ? 1 : 0) - (bed ? 1 : 0));
  const list = [event, ...out.slice(0, room), social, bed].filter((g): g is string => !!g).slice(0, 3);
  // When there is room, a gentle nudge to go exploring (never on her very first day).
  const explore = s.day >= 2 ? exploreHint(s) : undefined;
  if (explore && list.length < 3) list.splice(bed ? list.length - 1 : list.length, 0, explore);
  return list;
}

/** Festivals: join today's, or a heads-up the day before. */
function eventGoal(s: GameState): string | undefined {
  const r = s.family.romance;
  if (isWeddingDay(s)) return `Wedding day! Meet ${name(r!.id)} at the oak`;
  const wait = daysToWedding(s);
  if (wait) return `Your wedding with ${name(r!.id)} is in ${wait} day${wait === 1 ? '' : 's'}`;
  const today = festivalOn(s.day);
  if (today && canJoin(s)) return `Join ${today.name} at the fountain`;
  const tomorrow = festivalOn(s.day + 1);
  if (tomorrow) return `${tomorrow.name} is tomorrow in the square`;
  const baby = daysUntilBaby(s);
  if (baby !== undefined) return baby <= 1 ? 'Your baby is coming tomorrow morning!' : `Your baby is on the way: ${baby} days to go`;
  return undefined;
}

/** One friendly nudge from day 2, when Mark is home. */
function socialGoal(s: GameState): string | undefined {
  if (s.day < 2) return undefined;
  if (!s.friends.mark?.met)
    return `Meet Mark ${whereText('mark', s.day, s.weather, s.family.romance)}`;
  const r = s.family.romance;
  if (r && s.friends[r.id]?.talkedDay !== s.day) {
    const where = whereText(r.id as NpcId, s.day, s.weather, r);
    return r.stage === 'married' ? `Say good morning to ${name(r.id)}${where === 'at home' ? ' at home' : ''}` : `Visit ${name(r.id)} ${where}`;
  }
  const talkedToday = Object.values(s.friends).some((f) => f.talkedDay === s.day);
  return talkedToday ? undefined : 'Say hello to a neighbour';
}
