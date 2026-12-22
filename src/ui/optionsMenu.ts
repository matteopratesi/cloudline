// SPDX-License-Identifier: Apache-2.0
import { countsAsButton } from '../input/button';
import { nextFocus, SCAN_SECONDS } from '../input/hold';

export interface MenuItem {
  /** Current text of the entry. */
  readonly text: () => string;
  /** Moves to the next value; the menu refreshes the texts afterwards. */
  readonly activate: () => void;
}

export interface OptionsMenuConfig {
  readonly items: readonly MenuItem[];
  readonly onOpen: () => void;
  readonly onClose: () => void;
  /** The scan moved the focus on its own. */
  readonly onScan?: () => void;
}

export interface OptionsMenu {
  open(scan: boolean): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  isScanning(): boolean;
  /** A press of the single button (pad): activates the focused entry while scanning. */
  press(): void;
  refresh(): void;
  /** Puts the button away from the thumbs: top centre of the panel (portrait) or bottom centre. */
  place(portrait: boolean, panelH: number): void;
  dispose(): void;
}

const CSS = `
.cl-options-open {
  position: fixed; z-index: 5;
  left: 50%; transform: translateX(-50%); bottom: max(12px, env(safe-area-inset-bottom));
  min-width: 44px; min-height: 44px; padding: 8px 16px;
}
.cl-options-menu {
  position: fixed; margin: 0; padding: 0; border: 0; background: transparent; color: #fff;
  inset: auto max(12px, env(safe-area-inset-right)) calc(68px + env(safe-area-inset-bottom)) auto;
}
.cl-options-menu::backdrop { background: transparent; }
.cl-options-menu .cl-list { display: flex; flex-direction: column; gap: 6px; }
.cl-options-open, .cl-options-menu button {
  font: 600 16px/1.2 system-ui, sans-serif; color: #fff; background: #0b1b33;
  border: 2px solid #fff; border-radius: 8px; cursor: pointer; touch-action: manipulation;
}
.cl-options-menu button { min-height: 44px; padding: 8px 14px; text-align: left; }
.cl-options-open:focus-visible, .cl-options-menu button:focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }
`;

export function createOptionsMenu(config: OptionsMenuConfig): OptionsMenu {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'cl-options-open';
  opener.textContent = 'Options';
  document.body.append(opener);

  const dialog = document.createElement('dialog');
  dialog.className = 'cl-options-menu';
  dialog.setAttribute('aria-label', 'Options');
  const list = document.createElement('div');
  list.className = 'cl-list';
  dialog.append(list);
  document.body.append(dialog);

  const items: readonly MenuItem[] = [...config.items, { text: () => 'Close', activate: () => close() }];
  const buttons = items.map((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.addEventListener('click', () => activate(buttons.indexOf(b)));
    list.append(b);
    return b;
  });

  let isOpen = false;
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
    if (scanning) timer = setInterval(() => {
      setFocus(nextFocus(focused, buttons.length));
      config.onScan?.();
    }, SCAN_SECONDS * 1000);
  }
  function activate(i: number): void {
    const item = items[i];
    if (item === undefined) return;
    focused = i;
    item.activate();
    if (isOpen) {
      refresh();
      startTimer();
    }
  }
  function open(scan: boolean): void {
    if (isOpen) return;
    isOpen = true;
    scanning = scan;
    refresh();
    config.onOpen();
    dialog.showModal();
    setFocus(0);
    startTimer();
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    scanning = false;
    stopTimer();
    if (dialog.open) dialog.close();
    config.onClose();
  }
  const toggle = (): void => (isOpen ? close() : open(false));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) toggle();
      return;
    }
    if (!isOpen) return;
    e.stopImmediatePropagation();
    if (scanning && countsAsButton(e.key) || scanning && e.key === 'Tab') {
      e.preventDefault();
      if (!e.repeat) activate(focused);
    }
  };
  const onPointerDown = (e: PointerEvent): void => {
    if (!scanning) return;
    const t = e.target;
    if (t instanceof Element && t.closest('button') !== null) return;
    activate(focused);
  };
  const onCancel = (e: Event): void => e.preventDefault();
  const onClosed = (): void => close();
  const onOpener = (): void => open(false);

  window.addEventListener('keydown', onKeyDown, true);
  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('cancel', onCancel);
  dialog.addEventListener('close', onClosed);
  opener.addEventListener('click', onOpener);

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    isScanning: () => scanning,
    press: () => {
      if (isOpen && scanning) activate(focused);
    },
    refresh,
    place: (portrait, panelH) => {
      if (portrait) {
        opener.style.bottom = 'auto';
        opener.style.top = `${Math.max(0, Math.round(panelH - 44 - 6))}px`;
      } else {
        opener.style.bottom = '';
        opener.style.top = '';
      }
    },
    dispose: () => {
      stopTimer();
      window.removeEventListener('keydown', onKeyDown, true);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClosed);
      opener.removeEventListener('click', onOpener);
      if (dialog.open) dialog.close();
      dialog.remove();
      opener.remove();
      style.remove();
    },
  };
}
