# Everest on skis

A browser game about finding the way down Everest on skis. The terrain comes from real elevation and satellite data.

There are two descents, each set on the day it was skied, with that day's date, light and snow:

- **South side**: Andrzej Bargiel's line, 22 September 2025, from the summit to Base Camp. Matched to film of that day.
- **North face**: Jim Morrison's line, 15 October 2025, down the Hornbein and Japanese Couloirs to the Rongbuk Glacier. Worked out from satellite data and reports. The shape of the Hornbein Couloir up close is a guess from written descriptions.

You can still ski anywhere on the mountain on either day.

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
| C, or 1 to 3 | Camera: helmet, follow, drone |
| R | Radio: say again |
| F | Scout with the drone (when stopped) |
| M | Full route map |
| Backspace | Go back to a safe spot |
| H | Hide the display |
| Esc / P | Pause |

Drag to look around and scroll to zoom. On the map, use + and −, scroll, or pinch; two fingers together slide it. On a touch screen, put a thumb anywhere and drag to ski: up to go, sideways to steer, down to slow. Turn or tip the phone to look around, or drag with two fingers (with the drone, two fingers move it, and moving the phone does nothing). **Move phone to look** in the settings turns that off.

The drone always follows him and points one way: it does not swing round when he turns. It has a planned shot for each part of the way: from the side on the summit ridge, high over the Icefall, low behind him in the Western Cwm. You can also put it where you like, and it stays there. Drag sideways to circle him, and down or up to lift or lower it. Scroll or pinch for distance. On a touch screen use two fingers, or one finger of the other hand while a thumb steers. Double-click, or tap twice with two fingers, to send it back to its planned shots. Going to another camera does that too, and so does a new start.

The view follows a rolling average of where he is going, so it faces down the slope while he turns and swings round to look along a traverse.

On a phone, **Full screen** on the menu or the pause screen hides the browser's bars. iPhones don't allow it. You can also add the game to your home screen from the browser's menu, and it opens without the bars.

Each start opens with a short drone shot. Tap or press a key to skip it.

He only stands still with his skis across the hill, or where it is nearly flat. Point them down a slope and he goes.

The snow is not the same everywhere. It lies deep on the high ridge, around the Balcony and in sheltered hollows, and firm where the wind reaches. In deep snow he sinks in when slow and rises when fast, gains speed slowly and turns late. Go together with a hard turn at speed puts his tips under and throws him over: let go of Go in the turn, or pull back a little. Skiing fast out of firm snow into deep can do the same. Stop is always safe.

Here and there the wind has stripped the snow down to bare ice, most of all on the Lhotse Face and by the South Col, and lower down there is thin glaze from yesterday's melting. Edges do not hold on it. Run straight over with flat skis and turn once you are back on snow. A hard turn slides his skis out from under him. Stop will not make him fall, but on steep ice he keeps sliding until he reaches snow. Old ice is grey-blue. Glaze only shows by its shine, and is hardest to spot in shade.

Around the edges of the soft snow the wind has made a crust: a thin hard skin, smooth and a little greyer than the snow beside it, with a dull shine when the sun is on it. There is a little on the south side and more on the north face. It holds while he runs straight or turns gently, and it is quick. A hard turn, a hard brake or a landing makes it creak, and then he is through, into the soft snow under it. Ease off and he rides up onto it again; go on forcing it at speed and he goes over the front. Stop always works. Where it lies is a guess, as it cannot be told from firm snow on film.

The snow on the summit ridge hangs out over the east side. It holds him near the ridge, but further out it cracks, and then breaks off and takes him with it. Some stretches are weaker than others.

To climb, turn to face uphill and hold ↑. He walks on gentle ground, side-steps on slopes up to about 40°, and cannot climb anything steeper.

On the north face there is a step of bare rock in the Hornbein Couloir. He takes his skis off there and goes down on the rope, as Morrison did. He sets off at about two in the afternoon and gets down after dark, by headlamp.

On the south side, other climbers are out at the times they would be. In the afternoon a climbing partner follows you down from the summit on foot, two stragglers are heading for Camp 4 and a pair are going down to Camp 3. Nobody is going up that late. The next morning, teams that came up through the icefall in the dark are walking between Camp 1 and Camp 2, and others are on their way down. Give them room.

Tick **Radio** for directions by voice, **Path on the snow** to have the line marked, or both. With neither you are on your own: no voice, no markers, no drone and no line on the map. These, the captions and the music volume are on the pause screen too.

## Files

- `main.js`: game loop, cameras, menu, weather
- `core.js`: terrain height and chunks
- `maps.js`: the maps the shaders read, worked out from the heights
- `helper.js`, `worker.js`: load the mountain and make those maps on a second thread, or on the main one where the browser will not start another
- `ridge.js`: the summit ridge up close: overhanging snow, the footpath, the west face and the fluted east face
- `cornice.js`: the overhanging snow as something to stand on, and how it cracks, breaks off and falls
- `view.js`: where the view points, and looking around by moving the phone
- `skier.js`: skier physics and model
- `shaders.js`: snow, sky, clouds, shadows
- `audio.js`, `radio.js`: recorded sounds (see Credits) and music, crew directions
- `snow.js`, `sun.js`: general rules for where deep snow, bare ice and crust lie, and where the sun is on any date
- `everest.js`, `descents.js`: the numbers for this mountain, and for one real day on it. [NEW-MOUNTAIN.md](NEW-MOUNTAIN.md) says how to add another descent or another mountain
- `assets/`: baked terrain, routes and radio clips
- `tools/`: scripts that make `assets/`
- `test/`: headless browser checks

## Trying out new versions

The website is built from two branches. `main` is the live game. `next` is the version being tried out, and it is at [/next/](https://t-d-d.github.io/everest-on-skis/next/) with a "Test version" label. A push to either branch builds both again (`.github/workflows/site.yml`, `tools/site.sh`). To make a new version live, merge `next` into `main`.

This needs Source set to GitHub Actions in the repository's settings, under Pages.

## Rebuild the assets

Only needed to change the terrain, route or radio lines. Run from the top folder:

```bash
pip install -r tools/requirements.txt
```

```bash
tools/fetch.sh && python tools/dem.py && python tools/s2.py && python tools/fars2.py && python tools/bake.py && python tools/ice.py
```

You also need the 8 m elevation tile, which takes a free [NASA Earthdata login](https://urs.earthdata.nasa.gov/users/new). Download [tile 677](https://data.nsidc.earthdatacloud.nasa.gov/nsidc-cumulus-prod-protected/HMA/HMA_DEM8m_MOS/1/2002/01/28/HMA_DEM8m_MOS_20170716_tile-677.tif) and save it as `data/hma.tif` before running `bake.py`.

`data/route.json` is the climbing route already extracted from OpenStreetMap. To extract it again, run `tools/osm.py` then `tools/route.py` before `tools/bake.py`.

The summit ridge (`assets/ridge.png`, `assets/ridge.json`) is a 1 m patch on top of the 8 m satellite terrain, shaped to match drone film of the real ridge. `data/ridge/` has the list of shots used, where the camera was in each frame, and the footpath and edge marked in them. Three finer surfaces lie on top of it: `assets/wall.*` (0.3 m, the steep west side by the Hillary Step), `assets/face.*` (0.6 m, the west face below it, down past the South Summit) and `assets/east.*` (the snow flutes of the east face, made up to match the look of film, not measured). `python tools/ridge.py cloud.npz relief.npz face.npz` rebuilds all of these from those lists, a cloud of 3D points, a close relief of the west side and a rock map of the west face, all taken from the film. No film, frames, points, relief or rock map are in this repo.

Lower down, `assets/up.png` (0.5 m, the Balcony and the face above the South Col) and `assets/fall.png` (0.6 m, the rock buttress and avalanche slope in the icefall) are ground measured from the same drone film. `assets/low.json` says where they go. `assets/horn.png` (0.6 m, the Hornbein Couloir) is made by `tools/hornbein.py` around the line from `tools/north.py`, from written descriptions, not measured. `assets/ice.png` is a repeating sheet of broken ice with measured block shapes, spread over the rest of the icefall. The rock on the walls of the Western Cwm, the couloir and the col (part of `assets/near_m.webp`) and the film line through the icefall (in `assets/routes.json`) were also corrected against the film, so running `bake.py` again would undo those corrections. The crevasse ribs on the glacier are sharpened from the satellite heights when the game loads.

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

This one checks that every sound loads, plays when it should, and at about what loudness:

```bash
test/run.sh sound.png "$(cat test/sound.txt)"
```

This one takes the sound away in every way a browser is known to, and checks that it comes back by itself:

```bash
test/run.sh lost.png "$(cat test/lost.txt)"
```

This one checks that he never stands still with his skis pointing down a slope, and that he stays put at every start and after a crash:

```bash
test/run.sh still.png "$(cat test/still.txt)"
```

This one checks his limbs in a bad fall: they bend at the joints only, and a broken bone stays set where it broke:

```bash
test/run.sh legs.png "$(cat test/legs.txt)"
```

This one checks his breathing: it comes up as the opening shot closes in, stops in a fall, and comes back afterwards:

```bash
test/run.sh breath.png "$(cat test/breath.txt)"
```

This one checks the overhanging snow on the summit ridge: he stands on just the snow that is drawn, falls off its edge and not through it, and it breaks if he stays too far out:

```
test/run.sh cornice.png "$(cat test/cornice.txt)"
```

This one checks how he stands across a slope: body upright, hips in towards the hill, the uphill knee bent more than the downhill one, and no sudden jumps in linked turns:

```
test/run.sh traverse.png "$(cat test/traverse.txt)"
```

This one checks that the people walking down the ridge keep to the trodden path, with their boots on the snow:

```
test/run.sh footpath.png "$(cat test/footpath.txt)"
```

This one measures how he skis in deep snow against firm: speed, stopping, how far he sinks, and when his tips go under:

```
test/run.sh soft.png "$(cat test/soft.txt)"
```

## What is approximate

Elevation detail is 8 m near the route (images from 2002 to 2016) and 30 m further out. Peaks are nudged to their surveyed heights, and humps below the icefall are eased by up to about 8 m along the line. Crevasses, seracs and small rock detail are invented, and the icefall line is approximate. Do not use this to plan anything real.

## Credits

- Elevation near the route: Shean, D. (2017). High Mountain Asia 8-meter DEM Mosaics Derived from Optical Imagery, Version 1. NASA NSIDC DAAC. [doi:10.5067/KXOVQ9L172S2](https://doi.org/10.5067/KXOVQ9L172S2). Modified.
- Elevation elsewhere: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA; all rights reserved. Modified.
- Snow and rock: contains modified Copernicus Sentinel data 2025.
- Climbing route (`assets/routes.json`, `data/route.json`): © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Radio voice (`assets/radio.mp3`): made with [Piper](https://github.com/OHF-Voice/piper1-gpl), trained on [OpenSLR 83](https://www.openslr.org/83/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Sound effects (`assets/hits.mp3`, `assets/beds.mp3`): recordings from [Freesound](https://freesound.org), cut, layered, filtered and changed in pitch. These need credit:
  - "Hiihto, sukset, luisteluhiihto / Cross-country skiing, freestyle, fibreglass skis" by [YleArkisto](https://freesound.org/s/251504/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  - "SKI_WALKING.wav" by [neilraouf](https://freesound.org/s/413198/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  - "Ice Block - Sliding, Crunching, Scraping.wav" by [Percy Duke](https://freesound.org/s/420634/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
  - The rest are in the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). With thanks to Nox_Sound ([554907](https://freesound.org/s/554907/)), Ryding ([94345](https://freesound.org/s/94345/), [94322](https://freesound.org/s/94322/)), Adam_N ([346694](https://freesound.org/s/346694/), [346692](https://freesound.org/s/346692/), [346695](https://freesound.org/s/346695/), [346693](https://freesound.org/s/346693/)), cribbler ([592379](https://freesound.org/s/592379/)), AlanCat ([381645](https://freesound.org/s/381645/), [389303](https://freesound.org/s/389303/)), blaukreuz ([162674](https://freesound.org/s/162674/)), LampEight ([400653](https://freesound.org/s/400653/)), animationIsaac ([160828](https://freesound.org/s/160828/)), qdo ([528732](https://freesound.org/s/528732/)), splodge123 ([249833](https://freesound.org/s/249833/)), XiiiSamples ([382275](https://freesound.org/s/382275/)), adcbicycle ([13842](https://freesound.org/s/13842/)), DBlover ([505999](https://freesound.org/s/505999/)), Kodack ([256862](https://freesound.org/s/256862/)), junkfood2121 ([204347](https://freesound.org/s/204347/)), bastipictures ([243780](https://freesound.org/s/243780/)), JarredGibb ([263905](https://freesound.org/s/263905/)), ecfike ([177214](https://freesound.org/s/177214/)), ZHRØ ([551437](https://freesound.org/s/551437/)), juanj105 ([430716](https://freesound.org/s/430716/)).
- Music (`assets/music.mp3`): made for this game with a small synthesiser, then recorded note by note. The game picks the notes as it plays.
- [three.js](https://threejs.org), MIT.

Inspired by the 2025 ski descents by Andrzej Bargiel and Jim Morrison. Not connected with them, Red Bull or National Geographic, and contains no film material.

This one measures how he skis on bare ice against firm snow, and checks that there is always a way round it on the line:

```bash
test/run.sh ice.png "$(cat test/ice.txt)"
```

This one does the same for breakable crust: gentle turns never break it, hard ones do after a creak, easing off always saves him, and the radio warns in time:

```bash
test/run.sh crust.png "$(cat test/crust.txt)"
```

This one runs the snow rules by themselves, on a made-up mountain:

```bash
node test/snow.mjs
```

These check the north face, and changing between the two descents. `DAY=morrison` in front runs a test on the north face. `home`, `intro` and `radio` work there too; the rest look for places on the south side:

```bash
DAY=morrison test/run.sh north.png "$(cat test/north.txt)"
```

```bash
node test/switch.js
```

These check the view and the phone controls: where the view points in turns, traverses and climbs, then skiing and looking around with real touches and phone movement, on an Android phone and on an iPhone that does and does not give permission:

```
node test/view.mjs
node test/touch.js
node test/playing.js
```

This one checks that his head points where the player looks, seated and through sitting down, getting up and setting off:

```
test/run.sh head.png "$(cat test/head.txt)"
```

And this one flies the drone in different places down the mountain. He must stay in the picture and in sight, and it must stay off the snow:

```
test/run.sh drone.png "$(cat test/drone.txt)"
```

This puts a picture of every planned drone shot on one sheet, and warns about any that would be hard to ski from. [NEW-MOUNTAIN.md](NEW-MOUNTAIN.md#the-drones-shots) says how to choose them:

```
node test/shots.js sheet.png
DAY=morrison node test/shots.js sheet.png
```
