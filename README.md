# Pazadarozhniki Sega game

Standalone Sega Mega Drive emulator page, moved out of the
[pazadarozgniki map site](https://github.com/vttrtp/pazadarozgniki).

Built on [EmulatorJS](https://emulatorjs.org/) (`stable` channel).

## Local run

```sh
cd pazadarozhniki-game
python3 -m http.server 8000
```

Open <http://127.0.0.1:8000/index.html?game=0>. The emulator assets are loaded
from the EmulatorJS CDN, so the internet is required.

## Deploy

```sh
./deploy.sh
```

The script uploads `index.html`, `game.js`, `game.css` and `rom/*` to
`gs://pazadarozhniki-game` (project `flats-minsk-qzywa`) and prints the public
URL:

<https://storage.googleapis.com/pazadarozhniki-game/index.html>

Pass a different bucket as the first argument if needed:

```sh
./deploy.sh other-bucket
```

## Notes

- Games are listed in `GAMES` at the top of `game.js`; `game` in the URL is the
  index in that array.
- Save slots live in `localStorage` (keys `segaSave:...`). The page is served
  from `storage.googleapis.com`, the same origin as the map site, so existing
  saves keep working.
- `game.js` uses `EJS_pathtodata` on the `stable` EmulatorJS channel — `latest`
  broke manual save/load.
