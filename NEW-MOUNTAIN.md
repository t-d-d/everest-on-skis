# Another descent, or another mountain

The game is split into general rules, a mountain, and a day on it. Choosing a descent on the start screen should give the day it was skied, as close to the footage as we can get. Skiing off somewhere else on that day gives something reasonable, worked out from the same rules.

| Part | File | Knows about Everest? |
| --- | --- | --- |
| Rules: where wind, height, steepness and shelter put deep snow and bare ice | `snow.js` | No |
| Where the sun is, for any place, date and time | `sun.js` | No |
| What is true of the mountain on any day: where it is, the usual wind, how high it thaws. The measured ground, such as the summit ridge, belongs here too | `everest.js`, `assets/` | Only this |
| One day on it: date, clock times on the way down, cloud, how much soft snow and ice at each height | `descents.js` | One entry for each descent |
| What it is like to ski, look at and hear | `skier.js`, `shaders.js`, `audio.js`, `radio.js` | They read the finished map. They never ask what height it is or where |

The one exception is that `shaders.js` also reads the `glaze` heights, to choose between blue ice and thin glaze.

`node test/snow.mjs` runs the rules on a plain made-up cone with no game attached. It is the quickest place to try new numbers.

## Adding a descent

Copy the entry in `descents.js` and change it. The numbers come from these places, best first:

1. **Film or photographs of that descent.** They settle the light (match the shadows to find the clock time), the cloud, and how deep the skis sink. Then compare the same views in the game and adjust the entry until they agree.
2. **What was reported**: date, time on top, time at each camp.
3. **Records**: [ERA5](https://cds.climate.copernicus.eu/) for wind and temperature on that day, and the nearest clear Sentinel-2 picture for where the snow and bare ice were.
4. **The rules.** Leave `thaw` out and it is worked out from the date.

`basis` says on the start screen which of these it rests on, so say so if there was no film.

It also needs:

- **A line** in `assets/routes.json`, named in the entry's `road`. `tools/north.py` made the north one: it finds the easiest way over snow through points read off the satellite pictures.
- **Places** on that line, with a start grade and an opening shot for those you can start from. The last one is the finish. `fly` on a place is where the drone films him from: see [The drone's shots](#the-drones-shots). `rope` on a place marks rock that is passed on a rope.
- **Radio clips** called `p_` and the place's name, in `tools/say.py`.
- **Finer ground**, if the 8 m heights are too coarse. Add it to `assets/low.json` with `on` set to the descent, so it does not change the others. `tools/hornbein.py` builds the couloir this way. It is not measured. Replace it once there is film to measure from.

### The drone's shots

The drone always follows him. A shot only says which side of him it is on, how high and how far away, from one point on the line to the next. The side is counted from the way the route runs, evened out over a few hundred metres, so the drone keeps pointing one way while he turns, circles or stands. Leave `fly` out and it stays behind his left shoulder all the way, which works but is dull. To choose shots for a descent:

1. **Measure the way down.** `node test/shots.js sheet.png` prints, for each 100 m, how steep it is, where it bends and how near the line the crevasses come. Put `DAY=` and the descent's name in front. It works before there are any shots.
2. **Look at the footage**, if there is any. Note which side the real drone was on, how high and how far, and use that. Measure and compare only: nothing from the film goes into the game.
3. **Split the line where the mountain changes**: a ridge, a face, a gully, a glacier. Ask what is worth seeing in each: the drop, the size of the wall, the walls of the gully, the way through the ice, the mountain behind him.
4. **Choose a shot for each part**, by these rules:

   | Ground | Where to film from |
   | --- | --- |
   | Steep, narrow or broken | Behind him, up to 35 degrees round, so that steering matches the screen and the way ahead shows |
   | A big open face | Behind him and far off, 40 to 55 m, so that he looks small |
   | A ridge | Up to 60 degrees round, on the side the sun is on, about level with him |
   | A gully | Straight behind him, high enough to see both walls |
   | Gentle and open | Out to the side, or low and close behind him with the valley ahead |

   - Never from the front. Left is always his own left, so there it looks the wrong way round. If the view behind him is the good one, go 35 degrees or more round to the side and catch the edge of it.
   - On steep ground keep `high` between .1 and .3. It is measured from the slope up, so more than that looks straight down on bare snow. He is kept in the lower part of the picture, which brings in the horizon.
   - Go from near to far and back again, so that no two in a row look alike.
   - At least 150 m each. The drone takes 5 to 14 seconds to get to the next one.
5. **Write them down** as `fly` on the places in `descents.js`. The note at the top of that file says what the numbers mean.
6. **Look at them all on one sheet**: run `test/shots.js` again. It says LOOK beside any that break the rules. `ONLY=3,4` takes just those again. Add `phone` at the end to see them on an upright phone.
7. **Ride through them**: `test/drone.txt` (with `DAY=` in front) skis through every change of shot. He must stay in the picture and in sight, and the drone off the snow.
8. **Ski it on a phone.** The sheet shows whether a shot looks good, but not whether it is pleasant to steer from.

Both descents so far have been done this way.

### Choosing a descent

The start screen makes a button for every entry. The choice goes in the page address (`#morrison`) and the mountain loads again, because snow, ice and light all depend on the day. `DAY=morrison` in front of a test runs it on that descent (`north`, `home`, `intro` and `radio`). Tents, climbers and the footpath on the south side belong to the first entry.

The snow maps in `assets/` (`near_i.webp` and the ground pictures) come from autumn pictures.

## The snow map

One picture covers the ground: a number from 0 to 255 for each 8 m square. 0 is bare ice, 128 is firm snow, 255 is deep soft snow. Being one scale, ice and soft snow can never lie on the same spot, and there is firm snow between them. It is made while the game loads, on the second thread, and kept in the spare channel of the ground picture.

Breakable crust is a second map beside it, not a stretch of the same scale, because there is soft snow under it all the same. It holds how likely crust is, for each 32 m square (`crustMap`), and is only ever read together with the soft snow: a thin cover of soft snow can have a crust, bare ground and deep sheltered snow cannot. So it always lies around the edges of the soft areas.

## What you need

| What | Where from | Free? |
| --- | --- | --- |
| Heights, 30 m, the whole world | Copernicus GLO-30 (`tools/fetch.sh`) | Yes |
| Heights, 8 m or better, if there are any | Himalaya and Karakoram: NASA HMA. Alps, US, Norway, New Zealand and others: the national survey, often 1 to 2 m | Mostly, some with a login |
| Satellite picture, 10 m, with near infrared | Sentinel-2 (`tools/s2.py`). Pick a clear day in the season you want to ski, with the sun high | Yes |
| Paths, camps, names | OpenStreetMap (`tools/osm.py`) | Yes |
| What the snow is really like | Film and photographs of a descent. Check the licence before putting anything made from them in the game | |

## Step by step

1. **Choose the middle of the map** in UTM metres (Everest: zone 45N, 490692 E, 3096692 N). The detailed square is 16.4 km across at 8 m, the distant one 98 km at 64 m. In the game x is metres east and z metres south of the middle. The middle, corners, UTM zone, tile names and picture names are typed into the scripts in `tools/`, so change them in every one.
2. **Heights and satellite**: `tools/fetch.sh`, `tools/dem.py`, `tools/s2.py`, `tools/fars2.py`. `s2.py` lists the clear days and prints where the sun was. Two pictures are joined if one does not cover the square.
3. **Rock, shade and glacier**: `tools/bake.py`. It works out rock by itself, from colour and steepness. By hand, it needs:
   - surveyed heights of the main peaks, because the height data rounds them off
   - outlines of the broken glacier (`ice`, where crevasses open) and the smooth glacier (`cwm`)
   - where the sun was in the picture
   - the line to ski, or the points it has to pass through
4. **Ice the satellite can see**: `tools/ice.py`. Nothing to set but the sun position. It is only a hint: it cannot judge shade, and leaves it blank.
5. **Settings files**: copy `everest.js` for the mountain, point `descents.js` at the copy, and add an entry there for the day.
   - `wind`: the main winter wind, as x and z. [ERA5](https://cds.climate.copernicus.eu/) or a nearby weather station has it. In pictures, look which way the cornices hang: they grow downwind.
   - `soft.heights`: how much soft snow at each height. Read it off film: how deep do skis and boots sink? With no film, start with 0.4 all the way, 0 on passes that the wind blows through, and less where people tread it down.
   - `soft.stripped`: how hard the wind scours bulges.
   - `ice.heights`: guide books and trip reports say where it is icy. On a lower, warmer mountain most of it will be glaze rather than old ice.
   - `thaw`: how high it thaws on a fine afternoon in the warmest and coldest week. Below that ice comes from melting and freezing, and from 600 m above it, it is old glacier ice.
   - `snow.when`: what time he is at each height. Slopes that had sun the day before and none yet that morning are the icy ones. This works itself out on both sides of the equator.
   - `ice.line`: how far to spare the way down.
   - `crust.heights` and `crust.line`: how likely a breakable crust is, and how far to spare the way down. The wind makes it on the side it blows at; below `glaze`, the sun does. It is hard to see on film: go by what the skier says about the snow. Leave `crust` out for none.
6. **Look at it**: ski it, and run `test/ice.txt`, `test/soft.txt` and `test/crust.txt`. They check that each still skis as it should, and that there is always a way round the ice and the crust.

`tools/pack.py` then makes the files that the game loads.

## What is still Everest only

The snow is ready to move. These are not, and would need the same treatment first:

- **The height readout** (`hudAlt`) in `core.js`
- **Measured patches**: the summit ridge, its overhang and wall, the west and east faces, the Balcony, the icefall buttress. They come from drone film of Everest. The loader expects them, so another mountain needs either its own or a way to go without
- **Crevasses and the icefall**: the shapes and `RY`, `RX`, `RZ` in `core.js`
- **Rock colours by height**, such as the Yellow Band: `shaders.js`
- **People, tents, the crowd at Base Camp, radio lines that name places**

## The sun and the ice

Below the thaw line, `sunned` in `snow.js` asks for every hour of the day whether each place is in the sun, with the mountains' shadows, and how squarely. Sun the day before makes glaze; sun that morning softens it again. It runs once while loading, for the time he is expected at each height, so the snow does not change while you ski. Doing that would mean making the map again as the clock moves.
