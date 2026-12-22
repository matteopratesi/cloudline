// SPDX-License-Identifier: Apache-2.0
import { MAX_NAME_LENGTH, SKIPPED_NAME, cleanName, filterName } from '../scores/score';
import { nameKey } from './nameKeys';
import { createScanList } from './scanList';

/** Seconds without input after which what is written gets saved. */
export const NAME_IDLE_SECONDS = 30;

export interface NameRequest {
  readonly title: string;
  readonly nicknames: readonly string[];
  /** Called with the chosen name once the dialog is closed. */
  readonly onDone: (name: string) => void;
}

export interface NameDialogConfig {
  /** Called when the dialog opens, before it is shown. */
  readonly onOpen: () => void;
  /** The scan moved the focus on its own. */
  readonly onScan?: () => void;
}

export interface NameDialog {
  ask(request: NameRequest): void;
  isOpen(): boolean;
  /** A press of the single button (pad): picks the focused entry while the focus scans. */
  press(): void;
  dispose(): void;
}

const CSS = `
.cl-name {
  position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 12px;
  border: 0; background: rgba(0, 0, 0, 0.45); color: #fff; box-sizing: border-box; overflow: hidden;
}
.cl-name[open] { display: flex; align-items: center; justify-content: center; }
.cl-name::backdrop { background: transparent; }
.cl-name .cl-box {
  width: min(100%, 360px); max-height: 100%; box-sizing: border-box; padding: 14px; background: #0b1b33;
  border: 2px solid #fff; border-radius: 12px; display: flex; flex-direction: column; gap: 8px;
}
.cl-name .cl-title { margin: 0; font: 700 18px/1.25 system-ui, sans-serif; text-align: center; }
.cl-name input {
  box-sizing: border-box; min-height: 44px; padding: 8px 12px; font: 700 20px/1.2 system-ui, sans-serif;
  text-transform: uppercase; text-align: center; color: #0b1b33; background: #fff; border: 2px solid #fff; border-radius: 8px;
}
.cl-name .cl-list { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cl-name .cl-list button:last-child { grid-column: 1 / -1; }
.cl-name button {
  min-height: 44px; padding: 8px 12px; font: 600 16px/1.2 system-ui, sans-serif; color: #fff; background: #0b1b33;
  border: 2px solid #fff; border-radius: 8px; cursor: pointer; touch-action: manipulation;
}
.cl-name button:focus-visible, .cl-name input:focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }
`;

export function createNameDialog(config: NameDialogConfig): NameDialog {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const dialog = document.createElement('dialog');
  dialog.className = 'cl-name';
  dialog.setAttribute('aria-labelledby', 'cl-name-title');
  const box = document.createElement('div');
  box.className = 'cl-box';
  const title = document.createElement('p');
  title.className = 'cl-title';
  title.id = 'cl-name-title';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = MAX_NAME_LENGTH;
  input.autocomplete = 'off';
  input.autocapitalize = 'characters';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Your name');
  const list = document.createElement('div');
  list.className = 'cl-list';
  box.append(title, input, list);
  dialog.append(box);
  document.body.append(dialog);

  const scan = createScanList({ container: list, onScan: config.onScan });
  let request: NameRequest | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const clearIdle = (): void => {
    if (idleTimer !== null) clearTimeout(idleTimer);
    idleTimer = null;
  };
  const touch = (): void => {
    clearIdle();
    if (request !== null) idleTimer = setTimeout(() => finish(cleanName(input.value)), NAME_IDLE_SECONDS * 1000);
  };
  function finish(name: string): void {
    const done = request;
    if (done === null) return;
    request = null;
    clearIdle();
    scan.stop();
    if (dialog.open) dialog.close();
    done.onDone(name);
  }
  function startTyping(first?: string): void {
    scan.stopScan();
    if (first !== undefined) input.value = first;
    input.focus();
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (request === null) return;
    e.stopImmediatePropagation();
    touch();
    const action = nameKey(scan.isScanning() ? 'scan' : 'type', e.key, e.repeat, e.isComposing);
    switch (action.kind) {
      case 'activate':
        e.preventDefault();
        scan.activate(scan.focused());
        break;
      case 'type':
        e.preventDefault();
        startTyping(action.char);
        break;
      case 'confirm':
        if (e.target === input) {
          e.preventDefault();
          finish(cleanName(input.value));
        }
        break;
      case 'skip':
        e.preventDefault();
        finish(SKIPPED_NAME);
        break;
      case 'none':
        if (e.key === 'Tab' && e.repeat) e.preventDefault();
        break;
    }
  };
  const onPointerDown = (e: PointerEvent): void => {
    touch();
    if (e.target === input) {
      scan.stopScan();
      return;
    }
    scan.pointerDown(e);
  };
  const onInput = (): void => {
    input.value = filterName(input.value).slice(0, MAX_NAME_LENGTH);
    touch();
  };
  const onFocus = (): void => scan.stopScan();
  const onCancel = (e: Event): void => e.preventDefault();
  // A `close` that arrives while the dialog is open again belongs to the previous request.
  const onClosed = (): void => {
    if (dialog.open) return;
    finish(cleanName(input.value));
  };

  window.addEventListener('keydown', onKeyDown, true);
  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('cancel', onCancel);
  dialog.addEventListener('close', onClosed);
  input.addEventListener('input', onInput);
  input.addEventListener('focus', onFocus);

  return {
    ask: (req) => {
      if (request !== null) return;
      request = req;
      title.textContent = req.title;
      input.value = '';
      scan.setItems([
        ...req.nicknames.map((name) => ({ text: () => name, activate: () => finish(name) })),
        { text: () => 'Skip', activate: () => finish(SKIPPED_NAME) },
      ]);
      config.onOpen();
      dialog.showModal();
      scan.start(true);
      touch();
    },
    isOpen: () => request !== null,
    press: () => {
      if (request === null) return;
      touch();
      scan.press();
    },
    dispose: () => {
      request = null;
      clearIdle();
      window.removeEventListener('keydown', onKeyDown, true);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClosed);
      input.removeEventListener('input', onInput);
      input.removeEventListener('focus', onFocus);
      scan.dispose();
      if (dialog.open) dialog.close();
      dialog.remove();
      style.remove();
    },
  };
}
