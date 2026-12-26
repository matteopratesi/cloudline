# Cloudline

Hold any button to rise. Let go to sink. Forty-five seconds among the rooftops and the clouds.

The whole game, menu and name included, is played with one button.

Play online: https://matteopratesi.github.io/cloudline/

Method: [METHODOLOGY.md](METHODOLOGY.md). How it was built with Junie: [AI_SHOWCASE.md](AI_SHOWCASE.md).

## How to play

- Fly the balloon through the gates between the buildings and the clouds. Each clean gate scores points.
- You can also fly over a cloud. Every 15 seconds you go up a level and the clouds get thicker.
- Collect the stars on the way for extra points.
- Every three clean gates in a row raise your multiplier, up to ×5.
- Hitting a building or a cloud is not game over: you lose your multiplier and streak, and the balloon is briefly invulnerable.
- Reach the end at ×5 and you fly on in overtime: faster, with narrower gaps, until the first hit or for 45 more seconds.

## Controls

- Any key except Tab, Escape, the function keys and the modifier keys (Shift, Control, Alt, Meta)
- Mouse button
- Touch
- Any gamepad button

## At the booth

One screen and one button are enough.

- **Network:** once the page is loaded, it does not use the network. For a booth without internet, run `npm ci` and `npm run build` on that PC while it is online, then `npm run preview` at the booth.
- Open the game with `?booth=1` and go full screen with F11. Options start from the system values and are not read from or saved in the browser; the leaderboard is still saved. The browser context menu (right click, long press) is off.
- For a second screen, open `?board=1` in the same browser on that screen: it alternates today's and the all-time top 10 every 10 s, updates by itself and marks new rows for 10 s. There is no game, menu or sound in that window.
- Click once on the page when you open it, so the sound works: a gamepad alone does not unlock the audio.
- After 20 s on the title with no input a demo plays one round with one player, mute, and shows today's board for 10 s (the all-time one if today is empty, nothing if both are). Any press ends it at once and does nothing else until the button is released; Esc and "Options" end it and open the menu. The demo is also on without `?booth=1`, and never touches the archive.
- Options reset by themselves (initial values, one player) when the score screen goes back to the title for inactivity and when the demo starts; whoever plays again at once keeps their options. A menu left open for 30 s without input closes, resets and returns to the title, even in the middle of a round.
- To remove a name, open `?board=1&edit=1` on the second screen: click the row, press Delete or Backspace; Esc leaves it.

## Accessibility

Press the **Options** button (always visible: bottom centre in landscape, bottom of the top panel in portrait, under the time) or **Escape** to open the options menu; the game pauses while it is open. Changes show at once and are saved in the browser.

- **Speed:** 100%, 75% or 50%.
- **Control:** hold to rise, or press to switch (every press flips between rising and sinking).
- **High contrast:** black sky, yellow buildings, white clouds, cyan stars. Starts on if the system asks for more contrast.
- **Reduced motion:** the far skyline and the title clouds stand still. Starts on if the system asks for reduced motion.
- **Sound:** on or off (on at the start). Short synthesized effects for the start, clean gates (higher with the multiplier), stars, hits, level changes, overtime, the end of the round and the menu focus. There is no shortcut key, because every key makes the balloon fly.
- **Players:** 1 or 2 (not saved; changing it during a round returns to the title).

Tab, Enter and Space work as on any page. Closing the menu in the middle of a round gives one second of "Get ready".

**With one button only:** on the title, release the button within 1.5 s to start the game. Hold it for 1.5 s to open the menu in scanning mode: the focus moves to the next entry every 1.5 s, and any press (keyboard, gamepad, touch outside the entries) activates the focused one. Use "Close" to go back.

Limits: the game is drawn on a canvas and has no screen reader support. The size of the texts cannot be changed.

## Two players

Choose "Players: 2" in the menu. Both balloons fly the same course, player 2 a little behind player 1; the player 2 balloon is blue with horizontal bands, and each balloon has its number above it.

- **Keyboard:** player 2 has Enter, the arrow keys, the numeric keypad, Backspace and the right-hand letters (Y U I O P H J K L N M). Player 1 has every other key, Space included.
- **Touch and mouse:** the left half of the screen is player 1, the right half is player 2; several fingers work together.
- **Gamepad:** the first connected pad is player 1, the second is player 2.

In overtime a player below ×5 is out, and the other flies on. The higher score wins; equal scores are a draw.

## Leaderboard

A round that ends with more than 0 points and a place in today's top 10 earns a name; with two players, each player who gets in is asked in turn. The dialog takes 1 to 10 of A-Z, 0-9, space and hyphen; accents are dropped ("Zoé" becomes "ZOE"). With one button the focus scans over four nicknames and "Skip", 1.5 s each, and a press picks the focused one. With a keyboard the first letter or digit stops the scan and starts typing; Enter confirms, Esc skips. After 30 s without input what is written is saved, or `???`.

The score screen shows today's top 10; rows just saved have a frame and a ► mark. A row such as `#4  KITE  900  75%` means the round was played at 75% speed (the lowest speed used in it); full speed shows no percentage.

The data is in the browser's `localStorage` under `cloudline-scores-v1` (at most 500 entries) and stays on that PC.

## Development

Requires Node 26.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

### Endurance run

`?soak=1` plays demos one after another, 20 times faster, with no waits, mute and without writing to the archive. A box shows the games played, the time per frame and the memory.

Result: 207 rounds in 8 minutes, memory between 1.2 and 2.1 MB, about 0.5 ms of work per frame from start to end.

## How it was built

Junie wrote all the code and tests in this repository, from written task specs. I chose the idea, decided the open design questions and approved every merge.
Junie ran from the command line.
Details: [AI_SHOWCASE.md](AI_SHOWCASE.md).

## License

Copyright 2026 Matteo Pratesi. Apache-2.0, see [LICENSE](LICENSE) and [NOTICE](NOTICE).

Cloudline is an independent entry to the Cloud9 x JetBrains "Sky's The Limit" hackathon. It is not affiliated with, endorsed or sponsored by Cloud9 or JetBrains.
