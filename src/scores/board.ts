// SPDX-License-Identifier: Apache-2.0
import type { Score } from './score';

/** Entries shown in a top list. */
export const TOP_SIZE = 10;

/** What a finished game needs to be ranked. */
export interface Candidate {
  readonly score: number;
  readonly gates: number;
}

/** Negative when `a` ranks above `b`: higher score, then more clean gates, then older. */
export function compareScores(a: Score, b: Score): number {
  return b.score - a.score || b.gates - a.gates || a.at - b.at;
}

/** Best `n` scores of the given day. */
export function topToday(scores: readonly Score[], today: string, n: number = TOP_SIZE): Score[] {
  return scores.filter((s) => s.day === today).sort(compareScores).slice(0, n);
}

/** Best `n` scores ever. */
export function topAllTime(scores: readonly Score[], n: number = TOP_SIZE): Score[] {
  return [...scores].sort(compareScores).slice(0, n);
}

/** 1-based place a new score would take among today's; on a full tie the older entry stays ahead. */
export function candidatePlace(scores: readonly Score[], candidate: Candidate, today: string): number {
  const ahead = scores.filter(
    (s) => s.day === today && (s.score > candidate.score || (s.score === candidate.score && s.gates >= candidate.gates)),
  ).length;
  return ahead + 1;
}

/** Would this score enter today's top `n`? Zero never does. */
export function entersTopToday(scores: readonly Score[], candidate: Candidate, today: string, n: number = TOP_SIZE): boolean {
  return candidate.score > 0 && candidatePlace(scores, candidate, today) <= n;
}

/** Next player, from `from` on, who gets into today's top 10, with the place they would take. */
export function nextEntrant(
  scores: readonly Score[],
  candidates: readonly Candidate[],
  from: number,
  today: string,
): { readonly index: number; readonly place: number } | null {
  for (let i = from; i < candidates.length; i++) {
    const c = candidates[i];
    if (c !== undefined && entersTopToday(scores, c, today)) return { index: i, place: candidatePlace(scores, c, today) };
  }
  return null;
}

/** `1250` becomes `1,250`. */
export function formatPoints(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** The pieces of a board row, one per column; `pct` is empty at full speed. */
export interface RowParts {
  readonly rank: string;
  readonly name: string;
  readonly points: string;
  readonly pct: string;
}

export function rowParts(rank: number, s: Score): RowParts {
  return {
    rank: `#${rank}`,
    name: s.name,
    points: formatPoints(s.score),
    pct: s.speed === 1 ? '' : `${Math.round(s.speed * 100)}%`,
  };
}

/** One board row as a single text, for example `#1  FALCON  1,250` or `#4  KITE  900 75%`. */
export function formatRow(rank: number, s: Score): string {
  const slow = s.speed === 1 ? '' : ` ${Math.round(s.speed * 100)}%`;
  return `#${rank}  ${s.name}  ${formatPoints(s.score)}${slow}`;
}
