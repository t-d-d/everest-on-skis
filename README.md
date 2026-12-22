# Everest on skis

A browser game about finding the way down Everest on skis, from the summit to Base Camp. The terrain comes from real elevation and satellite data.

## Play

There is no build step. Serve this folder and open it in a browser with WebGL2:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. The page loads three.js and its fonts from the web.

| Key | Does |
| --- | --- |
| ↑ / W | Set off, go faster |
| ← → / A D | Steer |
| ↓ / S | Side-slip |
| Space | Stop |
| C, or 1 to 4 | Camera: helmet, follow, close drone, high drone |
| R | Radio: say again |
| F | Scout with the drone (when stopped) |
| M | Full route map |
| Backspace | Go back to a safe spot |
| H | Hide the display |
| Esc / P | Pause |

Drag to look around and scroll to zoom. On a touch screen, drag the left side to ski and the right side to look.

**Radio** mode gives directions by voice only. **Path on the snow** mode marks the line.

## Files

- `main.js`: game loop, cameras, menu, weather
- `core.js`: terrain height and chunks
- `skier.js`: skier physics and model
- `shaders.js`: snow, sky, clouds, shadows
- `audio.js`, `radio.js`: synthesised sound and music, crew directions
- `assets/`: baked terrain, routes and radio clips
- `tools/`: scripts that make `assets/`
- `test/`: headless browser checks

## Rebuild the assets

Only needed to change the terrain, route or radio lines. Run from the top folder:

```bash
pip install -r tools/requirements.txt
```

```bash
tools/fetch.sh && python tools/dem.py && python tools/s2.py && python tools/fars2.py && python tools/bake.py
```

`data/route.json` is the climbing route already extracted from OpenStreetMap. To extract it again, run `tools/osm.py` then `tools/route.py` before `tools/bake.py`.

For the radio, put the Piper voice `northern_english_male` (`.onnx` and `.onnx.json`) in `voice/`, make a `vo/` folder, and run `python tools/say.py`. It needs ffmpeg.

## Test

Needs Node and Playwright. This plays the game flow, then skis from Camp 2 to Base Camp by itself:

```bash
test/run.sh flow.png "$(cat test/flow.txt)"
```

```bash
test/run.sh bot.png "$(cat test/bot.txt) return bot(g.PLACES.find(p => p.k === 'camp2').d, true, 11340, 50000)"
```

This one checks that the radio is well above the wind and music:

```bash
test/run.sh radio.png "$(cat test/radio.txt)"
```

## What is approximate

The elevation data has 30 m detail. Peak heights and the summit ridge are corrected to surveyed points. Crevasses, seracs and small rock detail are invented, and the icefall line is approximate. Do not use this to plan anything real.

## Credits

- Elevation: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA; all rights reserved. Modified.
- Snow and rock: contains modified Copernicus Sentinel data 2025.
- Climbing route (`assets/routes.json`, `data/route.json`): © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Radio voice (`assets/radio.mp3`): made with [Piper](https://github.com/OHF-Voice/piper1-gpl), trained on [OpenSLR 83](https://www.openslr.org/83/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [three.js](https://threejs.org), MIT.

Inspired by Andrzej Bargiel's 2025 ski descent. Not connected with him or Red Bull, and contains no film material.
