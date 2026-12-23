// SPDX-License-Identifier: Apache-2.0
import { SOAK_SPEED } from '../soak';

export interface SoakStats {
  readonly games: number;
  /** Average milliseconds of work per frame over the last 60 frames. */
  readonly frameMillis: number;
}

export interface SoakPanel {
  update(stats: SoakStats): void;
  /** Removes the element. */
  dispose(): void;
}

interface MemoryInfo {
  readonly usedJSHeapSize: number;
}

/** JS heap in use, in MB, when the browser exposes it. */
function heapMegabytes(): number | null {
  const memory = (performance as Performance & { memory?: MemoryInfo }).memory;
  return memory === undefined ? null : memory.usedJSHeapSize / (1024 * 1024);
}

/** Small box in a corner with the numbers of a `?soak=1` run. */
export function createSoakPanel(parent: HTMLElement = document.body): SoakPanel {
  const box = document.createElement('pre');
  Object.assign(box.style, {
    position: 'fixed',
    left: '8px',
    top: '8px',
    margin: '0',
    padding: '6px 10px',
    font: '13px ui-monospace, monospace',
    color: '#ffffff',
    background: 'rgba(11, 27, 51, 0.85)',
    border: '1px solid #ffffff',
    borderRadius: '6px',
    pointerEvents: 'none',
    zIndex: '10',
  });
  parent.append(box);
  let tick = 0;
  return {
    update: (stats) => {
      // Refresh a few times per second: the panel must not weigh on what it measures.
      if (tick++ % 10 !== 0) return;
      const heap = heapMegabytes();
      box.textContent = [
        `SOAK x${SOAK_SPEED}`,
        `Games played: ${stats.games}`,
        `Frame time (last 60): ${stats.frameMillis.toFixed(2)} ms`,
        `JS memory: ${heap === null ? 'n/a' : `${heap.toFixed(1)} MB`}`,
      ].join('\n');
    },
    dispose: () => box.remove(),
  };
}
