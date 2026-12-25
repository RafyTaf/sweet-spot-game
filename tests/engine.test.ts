import { describe, it, expect } from 'vitest';
import { CATEGORIES, CATEGORY_BY_ID } from '../src/data';
import { buildIndex, matchAnswer } from '../src/engine/matcher';
import { evaluateAnswer, getSpectrumExamples } from '../src/engine/scoring';
import { buildDailyRounds, buildShareText } from '../src/engine/daily';

describe('Dataset integrity', () => {
  it('has at least 8 categories and 1500+ total entries', () => {
    expect(CATEGORIES.length).toBeGreaterThanOrEqual(8);
    const total = CATEGORIES.reduce((s, c) => s + c.entries.length, 0);
    expect(total).toBeGreaterThan(1800);
  });

  it('every category has unique names, valid popularity 0.1-99, and rich obvious/sweet-spot/obscure bands', () => {
    for (const cat of CATEGORIES) {
      const seen = new Set<string>();
      let obvious = 0;
      let sweetSpot = 0;
      let obscure = 0;

      for (const e of cat.entries) {
        const key = e.name.toLowerCase();
        expect(seen.has(key), `Duplicate ${e.name} in ${cat.id}`).toBe(false);
        seen.add(key);

        expect(e.popularity).toBeGreaterThanOrEqual(0.1);
        expect(e.popularity).toBeLessThanOrEqual(99.0);

        if (e.popularity >= 50) obvious++;
        if (e.popularity >= 10 && e.popularity <= 25) sweetSpot++;
        if (e.popularity <= 4) obscure++;

        for (const a of e.aliases) {
          expect(a).not.toMatch(/rcmp dog killings|wild dogs act/i);
          expect(a).not.toMatch(/[ʁɛɔɡʃʒθðŋʔˈˌ]/);
        }
      }

      expect(obvious, `${cat.id} obvious count`).toBeGreaterThanOrEqual(12);
      expect(sweetSpot, `${cat.id} sweetSpot count`).toBeGreaterThanOrEqual(20);
      expect(obscure, `${cat.id} obscure count`).toBeGreaterThanOrEqual(25);
    }
  });
});

describe('Upgraded typo matcher', () => {
  const countriesIdx = buildIndex(CATEGORY_BY_ID.countries);
  const dogsIdx = buildIndex(CATEGORY_BY_ID.dogs);
  const elementsIdx = buildIndex(CATEGORY_BY_ID.elements);

  it('handles exact matches, accents, punctuation, leading the, and aliases', () => {
    expect(matchAnswer(countriesIdx, 'France')).toMatchObject({ kind: 'exact', entry: { name: 'France' } });
    expect(matchAnswer(countriesIdx, 'the Netherlands')).toMatchObject({ kind: 'exact', entry: { name: 'Netherlands' } });
    expect(matchAnswer(countriesIdx, 'Turkiye')).toMatchObject({ kind: 'exact', entry: { name: 'Türkiye' } });
    expect(matchAnswer(countriesIdx, 'USA')).toMatchObject({ kind: 'exact', entry: { name: 'United States' } });
    expect(matchAnswer(countriesIdx, 'Holland')).toMatchObject({ kind: 'exact', entry: { name: 'Netherlands' } });
    expect(matchAnswer(elementsIdx, 'Au')).toMatchObject({ kind: 'exact', entry: { name: 'Gold' } });
    expect(matchAnswer(elementsIdx, 'Aluminium')).toMatchObject({ kind: 'exact', entry: { name: 'Aluminum' } });
  });

  it('fixes first-letter typos like Kroatia -> Croatia', () => {
    const r1 = matchAnswer(countriesIdx, 'Kroatia');
    expect(r1.kind).toBe('corrected');
    if (r1.kind === 'corrected') expect(r1.entry.name).toBe('Croatia');

    const r2 = matchAnswer(countriesIdx, 'Kanada');
    expect(r2.kind).toBe('corrected');
    if (r2.kind === 'corrected') expect(r2.entry.name).toBe('Canada');
  });

  it('rejects false-positive collisions like Lagos -> Laos and Portland -> Poland', () => {
    expect(matchAnswer(countriesIdx, 'Lagos').kind).toBe('none');
    expect(matchAnswer(countriesIdx, 'Portland').kind).toBe('none');
    expect(matchAnswer(countriesIdx, 'Atlantis').kind).toBe('none');
  });

  it('does not accept cleaned junk dog aliases', () => {
    expect(matchAnswer(dogsIdx, 'RCMP dog killings').kind).toBe('none');
    expect(matchAnswer(dogsIdx, 'Wild Dogs Act').kind).toBe('none');
  });

  it('handles plurals and normal dog typos', () => {
    expect(matchAnswer(dogsIdx, 'golden retrievers')).toMatchObject({
      kind: 'exact',
      entry: { name: 'Golden Retriever' },
    });
    const r = matchAnswer(dogsIdx, 'chiwawa');
    expect(r.kind === 'exact' || r.kind === 'corrected').toBe(true);
    if (r.kind === 'exact' || r.kind === 'corrected') {
      expect(r.entry.name).toBe('Chihuahua');
    }
  });
});

describe('Sweet Spot scoring math', () => {
  const zone = { min: 12, max: 22, bullseye: 17 };

  it('awards 100 and dead-center for bullseye hits', () => {
    const res = evaluateAnswer(17.0, zone);
    expect(res.tier).toBe('dead-center');
    expect(res.score).toBe(100);
    expect(res.direction).toBe('bullseye');
  });

  it('awards in-zone for answers inside [min, max] away from center', () => {
    const res = evaluateAnswer(13.0, zone);
    expect(res.tier).toBe('in-zone');
    expect(res.score).toBeGreaterThanOrEqual(83);
    expect(res.score).toBeLessThanOrEqual(97);
  });

  it('distinguishes too obvious vs too obscure and scores monotonically closer', () => {
    const closeObvious = evaluateAnswer(25.0, zone);
    const farObvious = evaluateAnswer(88.0, zone);
    const closeObscure = evaluateAnswer(9.0, zone);
    const farObscure = evaluateAnswer(0.3, zone);

    expect(closeObvious.direction).toBe('too-obvious');
    expect(farObvious.direction).toBe('too-obvious');
    expect(closeObscure.direction).toBe('too-obscure');
    expect(farObscure.direction).toBe('too-obscure');

    expect(closeObvious.score).toBeGreaterThan(farObvious.score);
    expect(closeObscure.score).toBeGreaterThan(farObscure.score);
    expect(farObvious.tier).toBe('way-off');
  });

  it('handles timeout with 0 points', () => {
    const res = evaluateAnswer(null, zone);
    expect(res.tier).toBe('timeout');
    expect(res.score).toBe(0);
  });

  it('returns curated spectrum examples', () => {
    const ex = getSpectrumExamples(CATEGORY_BY_ID.countries, zone, 'Croatia');
    expect(ex.obvious.length).toBe(3);
    expect(ex.sweetSpot.length).toBe(3);
    expect(ex.obscure.length).toBe(3);
    expect(ex.obvious[0].popularity).toBeGreaterThan(80);
    expect(Math.abs(ex.sweetSpot[0].popularity - zone.bullseye)).toBeLessThan(2);
    expect(ex.obscure[0].popularity).toBeLessThan(2);
  });
});

describe('Daily determinism & share card', () => {
  it('generates identical 5 unique-category rounds for the same date', () => {
    const a = buildDailyRounds('2026-12-25');
    const b = buildDailyRounds('2026-12-25');
    expect(a).toEqual(b);
    expect(a.length).toBe(5);
    expect(new Set(a.map((r) => r.categoryId)).size).toBe(5);
  });

  it('formats a spoiler-free share card', () => {
    const rounds = buildDailyRounds('2026-12-25');
    const results = rounds.map((r) => ({
      roundIndex: r.roundIndex,
      categoryId: r.categoryId,
      zone: r.zone,
      answer: { name: 'SecretAnswer', popularity: r.zone.bullseye, aliases: [] },
      evaluation: evaluateAnswer(r.zone.bullseye, r.zone),
      timeUsedSeconds: 8,
    }));
    const text = buildShareText('2026-12-25', results, true);
    expect(text).toContain('500 / 500');
    expect(text).not.toContain('SecretAnswer');
    expect(text).toContain('https://rafytaf.github.io/sweet-spot-game/');
  });
});


import {
  buildDailyLeaderboard,
  createFriendRecord,
  loadFriends,
} from '../src/engine/social';

describe('Varied daily target zones & Daily Leaderboard', () => {
  it('assigns 5 distinct stratified target zones spanning low to mid-high bands per daily run', () => {
    const rounds = buildDailyRounds('2026-12-25');
    const bullseyes = rounds.map((r) => r.zone.bullseye);
    expect(new Set(bullseyes).size).toBe(5);
    expect(Math.min(...bullseyes)).toBeLessThanOrEqual(15);
    expect(Math.max(...bullseyes)).toBeGreaterThanOrEqual(47);
  });

  it('places a high-scoring user inside Top 10 and a mid-scoring user in pinned placement', () => {
    const profile = { handle: 'RafyTaf', avatar: '🎯', bannerId: 'emerald-mist' };
    const friends = loadFriends();

    const high = buildDailyLeaderboard('2026-12-25', profile, 498, 4, friends);
    expect(high.topTen.length).toBe(10);
    expect(high.userInTopTen).toBe(true);
    expect(high.userRow?.rank).toBe(1);

    const mid = buildDailyLeaderboard('2026-12-25', profile, 340, 0, friends);
    expect(mid.topTen.length).toBe(10);
    expect(mid.userInTopTen).toBe(false);
    expect(mid.userRow?.rank).toBeGreaterThan(10);
    expect(mid.userRow?.rank).toBeLessThanOrEqual(mid.totalPlayers);
  });

  it('filters Friends leaderboard to just user + played friends and creates valid friend records', () => {
    const profile = { handle: 'RafyTaf', avatar: '🎯', bannerId: 'emerald-mist' };
    const newFriend = createFriendRecord('@alex_99');
    expect(newFriend).not.toBeNull();
    expect(newFriend?.handle).toBe('alex_99');

    const lb = buildDailyLeaderboard('2026-12-25', profile, 415, 1, [newFriend!]);
    expect(lb.friendsRanked.some((r) => r.isUser)).toBe(true);
    expect(lb.friendsRanked.length + lb.friendsPending.length).toBe(2);
  });
});
