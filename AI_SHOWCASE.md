# Cloudline: how it was built with Junie

This is the case study for the Best AI-Powered Workflow Story bonus, and an explanation of the JetBrains tools used.

## In short

10 Junie tasks, 25 commits, 4 pull requests, 165 tests. At least 5.89 dollars of JetBrains AI credits (see the note under the table).

Junie wrote all the code and tests in this repository, from written task specs. I chose the idea, decided the open design questions and approved every merge. Every task was checked before it was pushed: typecheck, tests and build, and a run in the browser for anything visible.

## JetBrains tools

- **Junie, from the command line:** code, tests, CI, documents and commit messages.
- **JetBrains AI (AI Ultimate):** the credits and the models.

## How Junie ran

One command per task, headless. The task spec was the text of the task. Each run set `--model` (Claude Sonnet 5.5 for all of them), `--effort` (low or medium) and `--max-steps`. The output was JSON, with the cost. Junie also uses smaller models by itself for secondary steps, and their cost is included.

## Phases and costs

| Phase | What Junie built | Tasks | Commits | Cost |
|---|---|---|---|---|
| 1 | One-button flight, generated course, three levels, score | 2 | 5 | 0.96 |
| 2 | Options, one-button menu, two players, portrait view | 2 | 7 | 1.58 |
| 3 | Sounds, leaderboard with names, demo, booth mode, second screen, endurance run | 4 | 10 | 2.83 |
| 4 | Overtime | 2 | 3 | 0.53 |
| Total | | 10 | 25 | 5.89 |

Costs are rounded, as Junie reported them. One task of phase 1 stopped and was continued with `--resume`; the cost of the stopped part is not recorded. These documents and one test come from a later task and are not in the table.

## Numbers before code

Climb, sink, gaps and clouds were tuned with a simulation on 200 courses before the tasks that wrote them, and overtime with simulated players of different skill. The spec carried the values, and Junie tuned nothing. This is the lesson of the previous project, [Shotcaller](https://github.com/matteopratesi/shotcaller), where tuning by trial and error inside a task had been the highest cost. Some parts also come from Shotcaller, adapted: the build tools, the synthesizer, the leaderboard storage and the box of the endurance run.

## What the tests did not see

Defects that passed with all tests green and were found by trying the game in the browser:

- A very quick tap was lost.
- The two balloons covered each other.
- With two players, the second name was saved by itself as `???`.
- On touch, it was not visible which entry the scan was about to pick.

## When the spec was wrong

The spec asked to keep the leaderboard in memory. So a name removed from the second screen came back at the next save. Junie had written what was asked. The check found it, and so did the automated review of the pull request. The archive is now read again at every save.

## Where I decided

I discarded two cloud designs before the white ones. I chose the balloon, the round without game over and the single leaderboard. I also played the finished game and found its ceiling: perfect rounds all ended near the same score. Overtime comes from there.

## How to repeat it

1. Measure the values first and write them in the spec.
2. One task at a time, with files, behaviour and tests.
3. Look at the screens even when the tests are green.
4. Put the defects found by hand and the review findings together in one task.
