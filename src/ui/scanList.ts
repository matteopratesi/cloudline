// SPDX-License-Identifier: Apache-2.0
import { nextFocus, SCAN_SECONDS } from '../input/hold';

export interface ListItem {
  /** Current text of the entry. */
  readonly text: () => string;
  /** What the entry does; the list refreshes the texts afterwards. */
  readonly activate: () => void;
}

export interface ScanListConfig {
  /** Where the buttons go. */
  readonly container: HTMLElement;
  /** The scan moved the focus on its own. */
  readonly onScan?: () => void;
}

/** A list of buttons that one button can drive: the focus scans, a press activates the focused entry. */
export interface ScanList {
  /** Replaces the entries (and their buttons). */
  setItems(items: readonly ListItem[]): void;
  refresh(): void;
  /** Focuses the first entry; with `scan` the focus then moves on by itself. */
  start(scan: boolean): void;
  /** Stops the list: no scan, and presses no longer activate. */
  stop(): void;
  /** Stops only the automatic scan. */
  stopScan(): void;
  isScanning(): boolean;
  focused(): number;
  /** A press of the single button: activates the focused entry while scanning. */
  press(): void;
  /** Activates entry `i`, whatever the mode. */
  activate(i: number): void;
  /** Pointer down anywhere in the panel: outside buttons and field it keeps the focus where it is and, while scanning, counts as a press. Returns true if it did. */
  pointerDown(e: Event): boolean;
  dispose(): void;
}

export function createScanList(config: ScanListConfig): ScanList {
  let items: readonly ListItem[] = [];
  let buttons: HTMLButtonElement[] = [];
  let active = false;
  let scanning = false;
  let focused = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  function refresh(): void {
    items.forEach((item, i) => {
      const b = buttons[i];
      if (b !== undefined) b.textContent = item.text();
    });
  }
  function setFocus(i: number): void {
    focused = i;
    buttons[i]?.focus();
  }
  function stopTimer(): void {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }
  function startTimer(): void {
    stopTimer();
    if (scanning) {
      timer = setInterval(() => {
        setFocus(nextFocus(focused, buttons.length));
        config.onScan?.();
      }, SCAN_SECONDS * 1000);
    }
  }
  function activate(i: number): void {
    const item = items[i];
    if (item === undefined) return;
    focused = i;
    item.activate();
    if (active) {
      refresh();
      startTimer();
    }
  }
  return {
    setItems: (next) => {
      items = next;
      for (const b of buttons) b.remove();
      buttons = items.map((_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => activate(i));
        config.container.append(b);
        return b;
      });
      refresh();
    },
    refresh,
    start: (scan) => {
      active = true;
      scanning = scan;
      refresh();
      setFocus(0);
      startTimer();
    },
    stop: () => {
      active = false;
      scanning = false;
      stopTimer();
    },
    stopScan: () => {
      scanning = false;
      stopTimer();
    },
    isScanning: () => scanning,
    focused: () => focused,
    press: () => {
      if (active && scanning) activate(focused);
    },
    activate,
    pointerDown: (e) => {
      const t = e.target;
      if (!(t instanceof Element && t.closest('button, input') !== null)) e.preventDefault();
      if (!scanning) return false;
      if (t instanceof Element && t.closest('button, input') !== null) return false;
      activate(focused);
      return true;
    },
    dispose: () => {
      active = false;
      scanning = false;
      stopTimer();
      for (const b of buttons) b.remove();
      buttons = [];
    },
  };
}
