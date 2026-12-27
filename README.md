# Krillion dive log

Personal score log for the daily word game [Krillion](https://krillion.io). Unofficial, not affiliated with the game.

Live: https://arkarhyn.github.io/krillion-log/

- Paste Krillion's whole results page; the words, points and total are read and saved.
- Dives are kept in the browser and, once GitHub is connected, committed to `data/dives.json`.
- Connecting takes a fine-grained token limited to this repo with Contents read and write. It stays in that browser and is sent only to api.github.com.
- When two devices edit the same dive, the newest edit wins.

Tests: `npm test`. Preview: `python -m http.server` in this folder.
