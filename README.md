# MindGrid Arena | مایندگرید

Short brain games with a rating you can trust. Three games, a daily challenge, ranked duels and an in-page server that replays every answer before a score counts. English and Persian.

**[Play in English](https://adelehshafi.github.io/mindgrid-arena/)** | **[بازی به فارسی](https://adelehshafi.github.io/mindgrid-arena/fa/)**

![MindGrid Arena](og.jpg)

> This is a playable demo on static hosting. Opponents, leaderboard players and API responses are simulated in the browser. There is no real multiplayer server, and nothing leaves the device.

## What to try

1. **Pattern Matrix, Speed Logic, Rule Shift:** memory, arithmetic and focus, by touch or keyboard.
2. **Daily Challenge:** seeded from the UTC date, so everyone gets the same puzzle.
3. **Ranked Duel:** 45 seconds against a simulated opponent, with the Elo formula shown after each match.
4. **Inspector (`>_`):** send a replayed, forged, flooded or expired request and see the 409, 422, 429, 401 and 503 responses. The same scoring function runs in the game and in the check.

## Files

The page is plain HTML, CSS and JavaScript with no dependencies. Source is in `src/`.

```
node build.js   # writes index.html and fa/index.html
node serve.js   # http://localhost:8765
```

The Persian font is a subset of [Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License 1.1).
