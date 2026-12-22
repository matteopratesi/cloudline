// SPDX-License-Identifier: Apache-2.0
export const NICKNAMES: readonly string[] = [
  'KITE', 'COMET', 'FALCON', 'BREEZE', 'SWIFT', 'HERON', 'ZEPHYR', 'CUMULUS', 'SKYLARK', 'MISTRAL', 'AURORA', 'ORBIT',
  'NIMBUS', 'PUFFIN', 'ROBIN', 'GALE', 'FEATHER', 'DRIFTER', 'SWALLOW', 'MONSOON', 'ALTAIR', 'PILOT', 'GLIDER', 'SUNBEAM',
];

/** `count` random nicknames that are not on the board today; `random` gives numbers in [0, 1). */
export function pickNicknames(taken: Iterable<string>, random: () => number = Math.random, count = 4): string[] {
  const used = new Set(taken);
  const pool = NICKNAMES.filter((n) => !used.has(n));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [pool[i], pool[j]] = [pool[j] as string, pool[i] as string];
  }
  return pool.slice(0, count);
}
