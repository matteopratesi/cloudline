// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  candidatePlace, compareScores, entersTopToday, formatPoints, formatRow, nextEntrant, topAllTime, topToday,
} from './board';
import { NICKNAMES, pickNicknames } from './nicknames';
import { cleanName, isValidName, localDay, lowestSpeed, parseScore, type Score } from './score';
import { MAX_SCORES, SCORES_KEY, createArchive, loadScores, saveScores, trimScores, type KeyValueStorage } from './store';

const TODAY = '2026-12-19';
let n = 0;
const make = (over: Partial<Score> = {}): Score => ({
  id: `id${n++}`, name: 'KITE', score: 100, gates: 5, speed: 1, day: TODAY, at: 1000 + n, ...over,
});
const memory = (): KeyValueStorage & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
};

describe('order', () => {
  it('score, then clean gates, then the older entry', () => {
    const a = make({ score: 200 });
    const b = make({ score: 100, gates: 9 });
    const c = make({ score: 100, gates: 5, at: 1 });
    const d = make({ score: 100, gates: 5, at: 2 });
    expect([d, c, b, a].sort(compareScores)).toEqual([a, b, c, d]);
  });
});

describe('tops', () => {
  it('today and all time', () => {
    const old = make({ day: '2026-12-01', score: 900 });
    const a = make({ score: 300 });
    const b = make({ score: 200 });
    expect(topToday([old, b, a], TODAY).map((s) => s.id)).toEqual([a.id, b.id]);
    expect(topAllTime([a, old, b]).map((s) => s.id)).toEqual([old.id, a.id, b.id]);
    const many = Array.from({ length: 15 }, (_, i) => make({ score: 10 + i }));
    expect(topToday(many, TODAY)).toHaveLength(10);
  });
  it('who gets in: more than 0 and in today top 10', () => {
    expect(entersTopToday([], { score: 0, gates: 0 }, TODAY)).toBe(false);
    expect(entersTopToday([], { score: 10, gates: 1 }, TODAY)).toBe(true);
    const full = Array.from({ length: 10 }, (_, i) => make({ score: 100 + i }));
    expect(entersTopToday(full, { score: 50, gates: 9 }, TODAY)).toBe(false);
    expect(entersTopToday(full, { score: 100, gates: 5 }, TODAY)).toBe(false);
    expect(entersTopToday(full, { score: 100, gates: 6 }, TODAY)).toBe(true);
    expect(entersTopToday(full, { score: 101, gates: 0 }, TODAY)).toBe(true);
    const yesterday = full.map((s) => ({ ...s, day: '2026-12-18' }));
    expect(entersTopToday(yesterday, { score: 1, gates: 0 }, TODAY)).toBe(true);
    expect(candidatePlace(full, { score: 105, gates: 0 }, TODAY)).toBe(6);
  });
  it('two players: each is checked, player 1 first, against the board as it is', () => {
    const board = [make({ score: 300 })];
    const c = [{ score: 200, gates: 1 }, { score: 0, gates: 0 }, { score: 400, gates: 2 }];
    expect(nextEntrant(board, c, 0, TODAY)).toEqual({ index: 0, place: 2 });
    expect(nextEntrant(board, c, 1, TODAY)).toEqual({ index: 2, place: 1 });
    expect(nextEntrant(board, c, 3, TODAY)).toBeNull();
  });
});

describe('rows', () => {
  it('formats points and slower speeds', () => {
    expect(formatPoints(1250)).toBe('1,250');
    expect(formatRow(1, make({ name: 'FALCON', score: 1250 }))).toBe('#1  FALCON  1,250');
    expect(formatRow(2, make({ name: 'KITE', score: 90, speed: 0.75 }))).toBe('#2  KITE  90 75%');
    expect(formatRow(3, make({ name: 'KITE', score: 90, speed: 0.5 }))).toBe('#3  KITE  90 50%');
  });
});

describe('entries', () => {
  it('names: 1 to 10 of A-Z 0-9 space hyphen, capitals, ??? when skipped', () => {
    expect(cleanName('  luca-2 ')).toBe('LUCA-2');
    expect(cleanName('abcdefghijklmno')).toBe('ABCDEFGHIJ');
    expect(cleanName('Zoé')).toBe('ZOE');
    expect(cleanName('Ça Été')).toBe('CA ETE');
    expect(cleanName('')).toBe('???');
    expect(cleanName('!!!')).toBe('???');
    expect(isValidName('A B-1')).toBe(true);
    expect(isValidName('')).toBe(false);
    expect(isValidName('abc')).toBe(false);
    expect(isValidName('ABCDEFGHIJK')).toBe(false);
  });
  it('invalid entries are dropped', () => {
    const ok = make();
    expect(parseScore(ok)).toEqual(ok);
    for (const bad of [null, [], 'x', { ...ok, speed: 2 }, { ...ok, score: -1 }, { ...ok, score: 1.5 }, { ...ok, name: 'low' },
      { ...ok, day: '2026-02-30' }, { ...ok, id: '' }, { ...ok, gates: 'a' }, { ...ok, at: NaN }]) {
      expect(parseScore(bad)).toBeNull();
    }
  });
  it('lowest speed', () => {
    expect(lowestSpeed(1, 0.5)).toBe(0.5);
    expect(lowestSpeed(0.5, 1)).toBe(0.5);
    expect(lowestSpeed(0.75, 0.75)).toBe(0.75);
    expect(localDay(new Date(2026, 11, 9, 12).getTime())).toBe('2026-12-09');
  });
});

describe('store', () => {
  it('saves under the v1 key and loads back, dropping bad entries and duplicates', () => {
    const st = memory();
    const a = make();
    expect(saveScores(st, [a])).toBe(true);
    expect([...st.map.keys()]).toEqual([SCORES_KEY]);
    expect(SCORES_KEY).toBe('cloudline-scores-v1');
    st.map.set(SCORES_KEY, JSON.stringify([a, a, { nope: 1 }, make()]));
    expect(loadScores(st)).toHaveLength(2);
  });
  it('a broken archive is empty', () => {
    const st = memory();
    st.map.set(SCORES_KEY, '{oops');
    expect(loadScores(st)).toEqual([]);
    st.map.set(SCORES_KEY, '{"a":1}');
    expect(loadScores(st)).toEqual([]);
    expect(loadScores(null)).toEqual([]);
    expect(loadScores({ getItem: () => { throw new Error('x'); }, setItem: () => undefined })).toEqual([]);
  });
  it('keeps at most 500, always the all-time top 10 and the top 10 of the last day', () => {
    const old = Array.from({ length: 495 }, (_, i) => make({ day: '2026-11-01', score: 1000 + i, at: i }));
    const latest = Array.from({ length: 20 }, (_, i) => make({ day: TODAY, score: 1 + i, at: 100000 + i }));
    const out = trimScores([...old, ...latest]);
    expect(out).toHaveLength(MAX_SCORES);
    const ids = new Set(out.map((s) => s.id));
    for (const s of topAllTime([...old, ...latest])) expect(ids.has(s.id)).toBe(true);
    for (const s of topToday([...old, ...latest], TODAY)) expect(ids.has(s.id)).toBe(true);
  });
  it('a refused save returns false', () => {
    const refusing: KeyValueStorage = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(saveScores(refusing, [make()])).toBe(false);
    const a = make({ score: 5 });
    const archive = createArchive(null);
    expect(archive.add(a)).toEqual([a]);
    expect(archive.add(make({ score: 9 })).map((s) => s.score)).toEqual([9, 5]);
  });
});

describe('shared archive', () => {
  it('a row removed from outside does not come back', () => {
    const st = memory();
    const archive = createArchive(st);
    const a = make({ score: 10 });
    const b = make({ score: 20 });
    archive.add(a);
    archive.add(b);
    st.map.set(SCORES_KEY, JSON.stringify([b]));
    const c = make({ score: 30 });
    expect(archive.add(c).map((s) => s.id).sort()).toEqual([b.id, c.id].sort());
    expect(loadScores(st).map((s) => s.id).sort()).toEqual([b.id, c.id].sort());
  });
  it('two windows on the same browser lose nothing', () => {
    const st = memory();
    const w1 = createArchive(st);
    const w2 = createArchive(st);
    const a = make({ score: 1 });
    const b = make({ score: 2 });
    w1.add(a);
    w2.add(b);
    expect(loadScores(st).map((s) => s.id).sort()).toEqual([a.id, b.id].sort());
    expect(w1.read()).toHaveLength(2);
  });
  it('a refused write stays in memory, shows, and is retried', () => {
    const map = new Map<string, string>();
    let allow = false;
    const st: KeyValueStorage = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => { if (!allow) throw new Error('no'); map.set(k, v); },
    };
    const archive = createArchive(st);
    const a = make({ score: 5 });
    const b = make({ score: 6 });
    expect(archive.add(a)).toEqual([a]);
    expect(archive.read()).toEqual([a]);
    allow = true;
    archive.add(b);
    expect(loadScores(st).map((s) => s.id).sort()).toEqual([a.id, b.id].sort());
  });
});

describe('nicknames', () => {
  it('24 used today still gives four when only the top 10 are excluded', () => {
    const day = Array.from({ length: 24 }, (_, i) => make({ name: NICKNAMES[i] as string, score: 100 + i }));
    const taken = topToday(day, TODAY).map((s) => s.name);
    expect(pickNicknames(taken)).toHaveLength(4);
  });
  it('four at random, none on the board today, no repeats', () => {
    const taken = NICKNAMES.slice(0, 20);
    for (let k = 0; k < 20; k++) {
      const got = pickNicknames(taken, Math.random);
      expect(got).toHaveLength(4);
      expect(new Set(got).size).toBe(4);
      for (const g of got) expect(taken).not.toContain(g);
    }
  });
  it('the random source decides', () => {
    expect(pickNicknames([], () => 0.999999)).not.toEqual(pickNicknames([], () => 0));
    expect(NICKNAMES).toHaveLength(24);
  });
});
