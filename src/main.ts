// SPDX-License-Identifier: Apache-2.0
const params = new URLSearchParams(location.search);

// Each part brings its own code: the leaderboard window has no game, menu or sound.
if (params.get('board') === '1') {
  void import('./board').then((m) => m.startBoard(params.get('edit') === '1'));
} else {
  void import('./play');
}
