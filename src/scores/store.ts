// SPDX-License-Identifier: Apache-2.0
import { compareScores, topAllTime, topToday } from './board';
import { parseScore, type Score } from './score';

/** Versioned key: bump the suffix when the stored format changes. */
export const SCORES_KEY = 'cloudline-scores-v1';
export const MAX_SCORES = 500;

/** The small part of `localStorage` the game uses. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Reads the archive. Invalid entries are dropped; missing, broken or unreadable storage is empty. */
export function loadScores(storage: KeyValueStorage | null): Score[] {
  if (storage === null) return [];
  let raw: string | null;
  try {
    raw = storage.getItem(SCORES_KEY);
  } catch {
    return [];
  }
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const scores: Score[] = [];
  for (const item of data as unknown[]) {
    const score = parseScore(item);
    if (score === null || seen.has(score.id)) continue;
    seen.add(score.id);
    scores.push(score);
  }
  return scores;
}

/**
 * Best first, keeping at most `MAX_SCORES`. The all-time top 10 and the top 10 of the latest day
 * are always kept; the rest is filled with the best of the others.
 */
export function trimScores(scores: readonly Score[]): Score[] {
  const sorted = [...scores].sort(compareScores);
  if (sorted.length <= MAX_SCORES) return sorted;
  let latest: Score | undefined;
  for (const s of sorted) if (latest === undefined || s.at > latest.at) latest = s;
  const protectedIds = new Set<string>();
  for (const s of topAllTime(sorted)) protectedIds.add(s.id);
  if (latest !== undefined) for (const s of topToday(sorted, latest.day)) protectedIds.add(s.id);
  let room = MAX_SCORES - protectedIds.size;
  return sorted.filter((s) => {
    if (protectedIds.has(s.id)) return true;
    if (room <= 0) return false;
    room -= 1;
    return true;
  });
}

/** Writes the archive; false when storage is missing or refuses. */
export function saveScores(storage: KeyValueStorage | null, scores: readonly Score[]): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(SCORES_KEY, JSON.stringify(trimScores(scores)));
    return true;
  } catch {
    return false;
  }
}

/** The archive of one game window: always re-reads the browser, keeps what the browser refused. */
export interface ScoreArchive {
  /** Browser archive plus the entries still waiting to be saved. */
  read(): Score[];
  /** Re-reads the browser, adds the entry, tries to save everything; the entry stays in memory if refused. */
  add(score: Score): Score[];
}

export function createArchive(storage: KeyValueStorage | null): ScoreArchive {
  let pending: Score[] = [];
  const merged = (): Score[] => {
    const stored = loadScores(storage);
    const known = new Set(stored.map((s) => s.id));
    return trimScores([...stored, ...pending.filter((s) => !known.has(s.id))]);
  };
  return {
    read: merged,
    add: (score) => {
      pending = [...pending.filter((s) => s.id !== score.id), score];
      const next = merged();
      if (saveScores(storage, next)) pending = [];
      return next;
    },
  };
}

/** Removes one entry from the archive in the browser; null when storage refuses. */
export function removeScore(storage: KeyValueStorage | null, id: string): Score[] | null {
  const next = loadScores(storage).filter((s) => s.id !== id);
  return saveScores(storage, next) ? next : null;
}

/** Ids present in `next` and not in `before`. */
export function newIds(before: readonly Score[], next: readonly Score[]): string[] {
  const known = new Set(before.map((s) => s.id));
  return next.filter((s) => !known.has(s.id)).map((s) => s.id);
}
