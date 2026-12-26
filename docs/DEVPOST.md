# Cloudline: Devpost text

Play online: https://matteopratesi.github.io/cloudline/

## Inspiration

A booth game has one control for a queue of different people. People who play with a single button can often play the game itself, but not reach its menus, its options or the name entry on a leaderboard. I wanted a game where the button does everything, the menu and the name included.

## What it does

Cloudline is a balloon game for one button. Hold it and the balloon rises; let go and it sinks. A round lasts 45 seconds, with three levels inside it and a new course every time. A hit is not game over: it costs the multiplier and the streak. Finish at ×5 and overtime begins: faster and narrower, until the first hit. The tutorial is one line: "Hold to rise. Let go to sink."

The same button opens the options (held for 1.5 s), picks entries by scanning and signs the score with a nickname. Two players can race on the same screen. After 20 seconds on the title a demo starts, and `?booth=1` puts the options back by itself. A leaderboard runs on a second screen, with no network.

Accessibility options: speed at 100, 75 or 50%, a "press to switch" control, a high contrast theme, shapes and numbers besides colours, and landscape or portrait. Slower rounds stay in the same leaderboard, marked "75%" or "50%".

How the game answers the brief, and the comparison with the Game accessibility guidelines, are in [METHODOLOGY.md](https://github.com/matteopratesi/cloudline/blob/main/METHODOLOGY.md).

## How I built it

Junie wrote all the code and tests in this repository, from written task specs. I chose the idea, decided the open design questions and approved every merge.

It took 10 Junie tasks, 25 commits and 4 pull requests. Junie ran from the command line. The details are in [AI_SHOWCASE.md](https://github.com/matteopratesi/cloudline/blob/main/AI_SHOWCASE.md).

## Challenges I ran into

- A menu and a name entry that work with one button.
- Two players on the same course without covering each other.
- A leaderboard kept in step between two windows without a server.

## Accomplishments that I'm proud of

- 165 automatic tests, among them a reference pilot that clears at least 99% of the gates a round can reach, over 100 courses.
- An endurance run of 207 rounds in 8 minutes, with memory between 1.2 and 2.1 MB.
- Everything runs in the browser with no server, and the leaderboard is saved in the browser.

## What I learned

Numbers measured before the code help. Climb, sink, gaps and clouds were tuned with a simulation on 200 courses, and the spec carried the values. Some defects passed with all tests green and showed up only in the browser, such as a lost quick tap and balloons that covered each other. The first playtest found a ceiling: perfect rounds all ended near the same score. Overtime fixed it.

## What's next for Cloudline

Trying it with people who use a single button, and screen reader support in the menus.

Built with: TypeScript, Canvas 2D, Web Audio, Vite, Vitest, GitHub Actions, GitHub Pages, Junie.
