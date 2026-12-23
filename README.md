# Everest on skis

A browser game about finding the way down Everest on skis, from the summit to Base Camp. The terrain comes from real elevation and satellite data.

**[Play it here](https://t-d-d.github.io/everest-on-skis/)**

## Run it yourself

There is no build step. Serve this folder and open it in a browser with WebGL2:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000. The page loads three.js and its fonts from the web.

| Key | Does |
| --- | --- |
| ↑ / W | Set off, go faster |
| ← → / A D | Steer |
| ↓ / S | Slow down by skidding while you steer. Once slow, side-slip |
| Space | Hold for a hockey stop |
| C, or 1 to 4 | Camera: helmet, follow, close drone, high drone |
| R | Radio: say again |
| F | Scout with the drone (when stopped) |
| M | Full route map |
| Backspace | Go back to a safe spot |
| H | Hide the display |
| Esc / P | Pause |

Drag to look around and scroll to zoom. On the map, use + and −, scroll, or pinch; two fingers together slide it. On a touch screen, drag the left side to ski and the right side to look.

On a phone, **Full screen** on the menu or the pause screen hides the browser's bars. iPhones don't allow it. You can also add the game to your home screen from the browser's menu, and it opens without the bars.

Each start opens with a short drone shot. Tap or press a key to skip it.

To climb, turn to face uphill and hold ↑. He walks on gentle ground, side-steps on slopes up to about 40°, and cannot climb anything steeper.

Other climbers are out at the times they would be. In the afternoon a climbing partner follows you down from the summit on foot, two stragglers are heading for Camp 4 and a pair are going down to Camp 3. Nobody is going up that late. The next morning, teams that came up through the icefall in the dark are walking between Camp 1 and Camp 2, and others are on their way down. Give them room.

Tick **Radio** for directions by voice, **Path on the snow** to have the line marked, or both. With neither you are on your own: no voice, no markers, no drone and no line on the map. These, the captions and the music volume are on the pause screen too.

## Files

- `main.js`: game loop, cameras, menu, weather
- `core.js`: terrain height and chunks
- `ridge.js`: the summit ridge up close: overhanging snow, the footpath, the west face and the fluted east face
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

You also need the 8 m elevation tile, which takes a free [NASA Earthdata login](https://urs.earthdata.nasa.gov/users/new). Download [tile 677](https://data.nsidc.earthdatacloud.nasa.gov/nsidc-cumulus-prod-protected/HMA/HMA_DEM8m_MOS/1/2002/01/28/HMA_DEM8m_MOS_20170716_tile-677.tif) and save it as `data/hma.tif` before running `bake.py`.

`data/route.json` is the climbing route already extracted from OpenStreetMap. To extract it again, run `tools/osm.py` then `tools/route.py` before `tools/bake.py`.

The summit ridge (`assets/ridge.png`, `assets/ridge.json`) is a 1 m patch on top of the 8 m satellite terrain, shaped to match drone film of the real ridge. `data/ridge/` has the list of shots used, where the camera was in each frame, and the footpath and edge marked in them. Three finer surfaces lie on top of it: `assets/wall.*` (0.3 m, the steep west side by the Hillary Step), `assets/face.*` (0.6 m, the west face below it, down past the South Summit) and `assets/east.*` (the snow flutes of the east face, made up to match the look of film, not measured). `python tools/ridge.py cloud.npz relief.npz face.npz` rebuilds all of these from those lists, a cloud of 3D points, a close relief of the west side and a rock map of the west face, all taken from the film. No film, frames, points, relief or rock map are in this repo.

Lower down, `assets/up.png` (0.5 m, the Balcony and the face above the South Col) and `assets/fall.png` (0.6 m, the rock buttress and avalanche slope in the icefall) are ground measured from the same drone film. `assets/low.json` says where they go. `assets/ice.png` is a repeating sheet of broken ice with measured block shapes, spread over the rest of the icefall. The rock on the walls of the Western Cwm, the couloir and the col (part of `assets/near_m.webp`) and the film line through the icefall (in `assets/routes.json`) were also corrected against the film, so running `bake.py` again would undo those corrections. The crevasse ribs on the glacier are sharpened from the satellite heights when the game loads.

For the radio, put the Piper voice `northern_english_male` (`.onnx` and `.onnx.json`) in `voice/`, make a `vo/` folder, and run `python tools/say.py`. It needs ffmpeg.

The `.png` height pictures in `assets/` are the masters. The game loads the `.webp` files next to them, which hold the same numbers in about half the space. After changing a `.png`, run `python tools/pack.py`.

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

This one checks that the picture size settles at the right level on fast and slow devices, and recovers after a busy moment:

```bash
test/run.sh tune.png "$(cat test/tune.txt)"
```

This one checks the same past full size, where a fast phone may go up to one point for each dot of its screen, and must come straight back if frames are late:

```bash
test/run.sh sharp.png "$(cat test/sharp.txt)"
```

This one checks climbing on slopes of each steepness:

```bash
test/run.sh climb.png "$(cat test/climb.txt)"
```

This one checks who is on the route at each start, and what happens when you meet them:

```bash
test/run.sh people.png "$(cat test/people.txt)"
```

This one checks what each way of finding the route gives away (`own`, `radio`, `path` or `both`):

```bash
test/run.sh own.png "const M='own'; $(cat test/own.txt)"
```

## What is approximate

Elevation detail is 8 m near the route (images from 2002 to 2016) and 30 m further out. Peaks are nudged to their surveyed heights, and humps below the icefall are eased by up to about 8 m along the line. Crevasses, seracs and small rock detail are invented, and the icefall line is approximate. Do not use this to plan anything real.

## Credits

- Elevation near the route: Shean, D. (2017). High Mountain Asia 8-meter DEM Mosaics Derived from Optical Imagery, Version 1. NASA NSIDC DAAC. [doi:10.5067/KXOVQ9L172S2](https://doi.org/10.5067/KXOVQ9L172S2). Modified.
- Elevation elsewhere: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA; all rights reserved. Modified.
- Snow and rock: contains modified Copernicus Sentinel data 2025.
- Climbing route (`assets/routes.json`, `data/route.json`): © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Radio voice (`assets/radio.mp3`): made with [Piper](https://github.com/OHF-Voice/piper1-gpl), trained on [OpenSLR 83](https://www.openslr.org/83/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [three.js](https://threejs.org), MIT.

Inspired by Andrzej Bargiel's 2025 ski descent. Not connected with him or Red Bull, and contains no film material.
