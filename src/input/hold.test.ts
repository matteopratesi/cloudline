// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { INITIAL_HOLD, MENU_HOLD_SECONDS, nextFocus, updateHold, type HoldAction, type HoldState } from './hold';

const DT = 1 / 60;

function press(seconds: number): { actions: HoldAction[]; state: HoldState } {
  let state = INITIAL_HOLD;
  const actions: HoldAction[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = updateHold(state, true, DT);
    state = r.state;
    actions.push(r.action);
  }
  const r = updateHold(state, false, DT);
  actions.push(r.action);
  return { actions, state: r.state };
}

describe('updateHold', () => {
  it('a short press starts the game on release', () => {
    const { actions } = press(0.3);
    expect(actions.slice(0, -1).every((a) => a === 'none')).toBe(true);
    expect(actions.at(-1)).toBe('start');
  });
  it('a press just under 1.5 s still starts', () => {
    expect(press(MENU_HOLD_SECONDS - 0.1).actions.at(-1)).toBe('start');
  });
  it('holding 1.5 s opens the menu once and the release does nothing', () => {
    const { actions, state } = press(MENU_HOLD_SECONDS + 1);
    expect(actions.filter((a) => a === 'menu')).toHaveLength(1);
    expect(actions.filter((a) => a === 'start')).toHaveLength(0);
    expect(state).toEqual(INITIAL_HOLD);
  });
  it('a tap between two updates starts the game', () => {
    expect(updateHold(INITIAL_HOLD, false, DT, true).action).toBe('start');
  });
  it('the release of the press that opened the menu does nothing, tapped or not', () => {
    const opened = updateHold({ down: MENU_HOLD_SECONDS, opened: true }, true, DT).state;
    expect(updateHold(opened, false, DT).action).toBe('none');
    expect(updateHold({ down: 2, opened: true }, false, DT, true).action).toBe('none');
  });
  it('the 1.5 s are real time: the caller passes the frame time, not the slowed step', () => {
    let state = INITIAL_HOLD;
    let action: HoldAction = 'none';
    for (let i = 0; i < 90 && action !== 'menu'; i++) {
      const r = updateHold(state, true, 1 / 60);
      state = r.state;
      action = r.action;
    }
    expect(action).toBe('menu');
    expect(state.down).toBeCloseTo(1.5, 5);
  });
  it('idle does nothing', () => {
    expect(updateHold(INITIAL_HOLD, false, DT).action).toBe('none');
  });
});

describe('nextFocus', () => {
  it('goes around the items', () => {
    expect([0, 1, 2, 3, 4].map((i) => nextFocus(i, 5))).toEqual([1, 2, 3, 4, 0]);
    expect(nextFocus(0, 0)).toBe(0);
  });
});
