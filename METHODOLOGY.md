# Cloudline: methodology

## The problem

A booth needs a game of a few minutes for people who are waiting. It must be understood without a tutorial, survive continuous use and reset itself. There is one control for a queue of different people.

People who play with a single button can often play the game itself, but not reach its menus, its options or the name entry on a leaderboard. That is where the project starts.

## The idea

One control for everything. Hold it and the balloon rises; let go and it sinks. The same button opens the options (held for 1.5 s), picks entries by scanning, and signs the score with a nickname.

## The skill

Timing and anticipation. The balloon has inertia, so the player presses before the gap and not when reaching it.

## How it answers the category

- Rounds of 45 seconds, plus up to 45 of overtime for those who finish at ×5.
- No tutorial: "Hold to rise. Let go to sink."
- No game over: a hit costs the multiplier and the streak. Only overtime ends on a hit.
- Three levels in the same round.
- A new course every time.
- A two-player challenge on the same screen.
- A demo after 20 seconds on the title.
- `?booth=1` resets the options by itself.
- A leaderboard on a second screen, without a network.
- An endurance run: 207 rounds in 8 minutes, memory between 1.2 and 2.1 MB, about 0.5 ms of work per frame.

## Accessibility against the Game accessibility guidelines

The public list is at [Game accessibility guidelines](https://gameaccessibilityguidelines.com/full-list/).

| Guideline | In Cloudline |
|---|---|
| Simple controls, fit for a single button | Any ordinary key, click, touch or gamepad button counts as the button ([exceptions](README.md#controls)) |
| An alternative to holding | The "press to switch" control |
| Adjustable speed | 100, 75 or 50%, also in the middle of a round |
| Adjustable contrast | A high contrast theme, on by itself if the system asks |
| Nothing told by colour alone | Stripes and numbers on the balloons, a frame and a mark on new rows |
| Nothing told by sound alone | Every sound goes with something visible |
| Both orientations | Landscape and portrait |
| Play without going through menus | One button from the title |
| Settings remembered | Saved in the browser, except at the booth |

This does not cover the whole list. Screen readers, for example, are not supported.

## Fair scores

A player who goes slower stays in the same leaderboard, with "75%" or "50%" next to the score. A separate leaderboard would split apart the very people who use the options.

Without overtime, perfect rounds all ended between about 1,900 and 2,300 points, and the difference was only the stars on the course. Overtime gets faster and narrower until the first hit, so the top of the leaderboard depends on the player.

## How it was checked

- 165 automatic tests, among them a reference pilot that clears at least 99% of the gates a round can reach, over 100 courses.
- The endurance run.
- Runs in Chrome at PC size and at phone size.
- Gamepads were only simulated.
- A first playtest with two people. A good player soon reached the highest score, and overtime comes from there.
