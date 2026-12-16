import { describe, expect, it } from 'vitest';
import { newGame } from '../src/state/GameState';
import { sleep } from '../src/systems/farm';
import { goals } from '../src/systems/journal';
import { addPoints, hearts, talk } from '../src/systems/people';
import { answer, isWeddingDay, marry, openQuestion, spouseId } from '../src/systems/romance';
import { spotFor } from '../src/data/people';

const first = () => 0;
const bramAt = (s: ReturnType<typeof newGame>, h: number) => { s.friends.bram = { points: h * 100, talkedDay: 0, giftedDay: 0, met: true, scenes: ['bram-carving', 'bram-oak'] }; };

describe('courtship', () => {
  it('Bram’s hearts stop at 6 until they are dating', () => {
    const s = newGame();
    bramAt(s, 6);
    addPoints(s, 'bram', 300);
    expect(hearts(s, 'bram')).toBe(6);
    addPoints(s, 'ivy', 900);
    expect(hearts(s, 'ivy')).toBe(9);
  });

  it('the 6-heart walk asks; "not yet" can be answered later', () => {
    const s = newGame();
    s.day = 5;
    bramAt(s, 6);
    expect(talk(s, 'bram', first).scene?.id).toBe('bram-walk');
    expect(openQuestion(s, 'bram')?.id).toBe('bram-walk');
    answer(s, 'bram', 'dating');
    expect(s.family.romance?.stage).toBe('dating');
    expect(openQuestion(s, 'bram')).toBeUndefined();
    s.day += 1;
    expect(goals(s).join(' ')).toMatch(/Visit Bram/);
  });

  it('dating, then the proposal at 10 hearts, then a wedding three days later', () => {
    const s = newGame();
    s.day = 10;
    bramAt(s, 6);
    s.friends.bram.scenes.push('bram-walk');
    answer(s, 'bram', 'dating');
    addPoints(s, 'bram', 400);
    expect(hearts(s, 'bram')).toBe(10);
    s.day = 11;
    expect(talk(s, 'bram', first).scene?.id).toBe('bram-rain');
    s.day = 12;
    expect(talk(s, 'bram', first).scene?.id).toBe('bram-ring');
    answer(s, 'bram', 'engaged');
    expect(s.family.romance).toMatchObject({ stage: 'engaged', weddingDay: 15 });
    expect(goals(s)[0]).toMatch(/wedding with Bram is in 3 days/);
    s.day = 15;
    expect(isWeddingDay(s)).toBe(true);
    expect(goals(s)[0]).toMatch(/Wedding day/);
    expect(spotFor('ivy', 15, 'clear', s.family.romance)?.y).toBeGreaterThan(1000);
    expect(marry(s)).toBe(true);
    expect(spouseId(s)).toBe('bram');
    expect(s.family.spouse).toBe('bram');
    expect(s.family.children).toEqual([]);
    expect(talk(s, 'bram', first).lines[0]).toBeTruthy();
    const r = sleep(s, () => 0.9);
    expect(r.gift).toBeTruthy();
    expect(spotFor('bram', 16, 'rain', s.family.romance)?.map).toBe('home');
  });

  it('a missed wedding day just moves to the next morning', () => {
    const s = newGame();
    s.day = 20;
    s.family.romance = { id: 'bram', stage: 'engaged', since: 1, weddingDay: 20 };
    sleep(s, () => 0.9);
    expect(s.family.romance.weddingDay).toBe(21);
    expect(isWeddingDay(s)).toBe(true);
  });

  it('weddings never land on a festival', () => {
    const s = newGame();
    s.day = 5; // +3 = day 8, Blossom Day
    bramAt(s, 10);
    s.family.romance = { id: 'bram', stage: 'dating', since: 1 };
    answer(s, 'bram', 'engaged');
    expect(s.family.romance.weddingDay).toBe(9);
  });
});
