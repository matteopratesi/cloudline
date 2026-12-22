# Cloudline

Hold any button to rise. Let go to sink. Forty-five seconds among the rooftops and the clouds.

## How to play

- Fly the balloon through the gates between the buildings and the storm clouds. Each clean gate scores points.
- You can also fly over a cloud. Every 15 seconds you go up a level and the clouds get thicker.
- Collect the stars on the way for extra points.
- Every three clean gates in a row raise your multiplier, up to ×5.
- Hitting a building or a cloud is not game over: you lose your multiplier and streak, and the balloon is briefly invulnerable.

## Controls

- Any key except Tab, Escape, the function keys and the modifier keys (Shift, Control, Alt, Meta)
- Mouse button
- Touch
- Any gamepad button

## Accessibility

Press the **Options** button (always visible: bottom centre in landscape, bottom of the top panel in portrait, under the time) or **Escape** to open the options menu; the game pauses while it is open. Changes show at once and are saved in the browser.

- **Speed:** 100%, 75% or 50%.
- **Control:** hold to rise, or press to switch (every press flips between rising and sinking).
- **High contrast:** black sky, yellow buildings, white clouds, cyan stars. Starts on if the system asks for more contrast.
- **Reduced motion:** the far skyline and the title clouds stand still. Starts on if the system asks for reduced motion.
- **Sound:** on or off (on at the start). There is no shortcut key, because every key makes the balloon fly.
- **Players:** 1 or 2 (not saved; changing it during a round returns to the title).

## Leaderboard

When a round ends with more than 0 points and a place in today's top 10, a dialog asks for a name (1 to 10 of A-Z, 0-9, space, hyphen). With one button the focus scans over four nicknames and "Skip", 1.5 s each; a press picks the focused one. With a keyboard, the first letter or digit stops the scan and starts typing; Enter confirms, Esc skips. After 30 s without input what is written is saved, or `???`. The board is kept in the browser (`cloudline-scores-v1`, at most 500 entries) and today's top 10 is shown on the score screen; rows just saved have a frame and a ► mark.

Tab, Enter and Space work as on any page. Closing the menu in the middle of a round gives one second of "Get ready".

**With one button only:** on the title, release the button within 1.5 s to start the game. Hold it for 1.5 s to open the menu in scanning mode: the focus moves to the next entry every 1.5 s, and any press (keyboard, gamepad, touch outside the entries) activates the focused one. Use "Close" to go back.

## Two players

Choose "Players: 2" in the menu. Both balloons fly the same course, player 2 a little behind player 1; the player 2 balloon is blue with horizontal bands, and each balloon has its number above it.

- **Keyboard:** player 2 has Enter, the arrow keys, the numeric keypad, Backspace and the right-hand letters (Y U I O P H J K L N M). Player 1 has every other key, Space included.
- **Touch and mouse:** the left half of the screen is player 1, the right half is player 2; several fingers work together.
- **Gamepad:** the first connected pad is player 1, the second is player 2.

The higher score wins; equal scores are a draw.

## Run locally

Requires Node 26.

```sh
npm ci
npm run dev
npm test
npm run build
```

## Status

Playable, with accessibility options and a two-player mode. Sounds and a local leaderboard are in; booth mode comes next.

## License

Apache-2.0
