# Changing a number, adding a descent, adding a mountain

The game is built in layers. Each one sits on top of the one before and only says what is different.

| Layer | Where | What is in it |
| --- | --- | --- |
| 1. The engine | `game/` | How snow, light, people and skiing work. It knows no mountain by name |
| 2. Settings | `game/settings.js` | Every number for what the snow is like and how it skis, with what each one does |
| 3. A mountain | `mountains/<name>/mountain.js` | What is true there on any day: where it is, the usual wind, rock colours, camps. Anything left out comes from `game/defaults.js`, which lists and explains everything it can say |
| 4. A descent | `mountains/<name>/<descent>.js` | One real day: date, times, cloud, how much soft snow, ice and crust at each height, the places on the way, what the radio says there, the drone's shots |

The ground is made the same way. `tools/ground.py` works out a whole mountain from satellite data. What is known better goes on top, in `tools/<name>/tweaks.py`, and so do shapes measured finer than the satellite sees. Both can be left out: K2 has neither.

`node test/rules.mjs` takes a second. It says when a mountain's name has got into the engine, or when a descent is missing something. Run it after every change, and `node test/all.js` (ten minutes) before anything goes on the website.

## Words

| Word | Means |
| --- | --- |
| mountain | One map and everything on it. It has a folder in `mountains/` |
| descent | One person's way down on one day. The page address picks it: `everest/#morrison` |
| line | The way down itself, a list of points in `ground/routes.json`. A descent names its line in `road` |
| place | A named spot on the line: a camp, a gully, the finish |
| start | A place with a `grade`. You can begin there, and from every start you go all the way down. As you pass one, you are told how hard it is from there |
| tweak | Something changed by hand on top of what was worked out |
| x, z | Metres east and metres **south** of the middle of the map |

Directions: `[x, z]` pairs of length 1. The skier's left and right are always his own.

## Change a number

| To change it | Put it in |
| --- | --- |
| everywhere | `game/settings.js` |
| on one mountain | `settings: { crust: { ragged: [0.3, 0.3] } }` in `mountain.js` |
| on one day | the same, in the descent's file |

The same number is used for the skiing and for the picture, so they cannot disagree. A name that does not exist is refused, so a typing mistake shows at once.

Common ones:

| I want | Change |
| --- | --- |
| more or less soft snow, ice or crust at some height | `snow.soft.heights`, `snow.ice.heights`, `snow.crust.heights` in the descent: pairs of `[height, amount]` |
| less of it on the way down | `line: { near, keep }` beside those: within `near` metres of the line, only `keep` of it |
| bigger or raggeder patches | `patches` and `ragged` in the settings |
| crust that breaks later | `crust.strain` in the settings, smaller |
| tips that go under less easily | `soft.tips`, smaller |
| to change what the radio says | `radio` at the place, or `tools/phrases.json` for what it says anywhere. Then `node test/heard.mjs`, which asks Claude whether a crew could say it, and `python tools/say.py` |

Then: `node test/run.js soft ice crust --day <descent>`. They check that each still skis as it should and that there is always a way round. `node test/pin.js` compares the two Everest descents with how they were measured before and lists every difference. If the differences are what you wanted, `node test/pin.js record` keeps them as the new measure.

## Add a descent

1. **Find out about it**, best first: film or photographs of that day; what was reported (date, time on top, times at camps, where he waited, what the snow was like); [ERA5](https://cds.climate.copernicus.eu/) for wind and temperature that day, and the nearest clear Sentinel-2 picture.
2. **Read the way off a map.** `python tools/look.py k2 -1500 -300 2500 5000` draws one with contours and x and z on it. `python tools/osm.py k2` lists camps and paths that are known.
3. **Put a few points** of it in `lines` in the mountain's `build.json`, top first: `{ "name": "bargiel2018", "via": [["summit", -26, 142], ...] }`. They only have to be roughly right. `python tools/build.py k2 ground` finds the easiest way over snow through them, and prints how steep it is after each. Move or add points where it says LOOK, or where it goes somewhere he did not.
4. **Copy a descent's file** and change it. `mountains/k2/bargiel2018.js` is the shortest. Add it to `descents` in `mountain.js`. What each part means is below.
5. **Speak the words**: `node test/heard.mjs`, then `python tools/say.py k2`.
6. **Check it**: `node test/rules.mjs`, then `node test/run.js --day <its name>`. This skis it from every start to the next, and tries the snow, the ice, the crust and the drone.
7. **Look at the ground**: `node test/look.js sheets/ <its name>` puts every kind of ground on one sheet. Look for rows, teeth, grids, blotches and hard edges, put them right, then `node test/look.js looked <its name>`. `rules.mjs` fails until this is done, and again whenever the maps are made anew.
8. **Choose the drone's shots**: see below.
9. **Look at it, and ski it on a phone.** If there is film, compare the same views side by side.

### What a descent says

- `route`: the side of the mountain. The start screen shows it with where it ends (`done`), if the mountain has more than one.
- `view.over`: only for a descent that does not start on the mountain's own top: `{ x, z, alt }` of the top it does start on, for the opening flight to pass over
- `view.fly`: only if the opening flight needs help. It is worked out from the mountain and the line (`game/fly.js`), so try it first. `node test/opening.js pictures` checks it.
- `film`: the film it is inspired by, linked at the bottom of the start screen: `name`, `by` (whose channel) and `at` (its address). Link only what the makers put up themselves, not somebody's copy. Leave it out if there is none.
- `basis`: what it rests on. It is shown on the start screen, so say so if there was no film.
- `times`: the hour at each place. `morning`: the same for the next day, for places after a `night`. `zone`: hours ahead of Greenwich.
- `places`: in order down the line. The last one is the finish.
- `more`: only with [marked pistes](#marked-pistes): the other runs, and where they come out.
  - `k` a short name, `n` its name on the screen, `alt` its height as surveyed, `x`, `z`
  - `grade`: `green`, `red` or `black`. Only a place with a grade is on the start screen, and the easiest glows until the player has skied once
  - `foot: true`: he starts there with his skis on his back, for ground that nobody could ski. The line should then run where he can walk
  - `say`: the hint shown when he gets there. `radio`: what the crew says. They are on the mountain with him: they talk about skiing, snow and the way down, never about the controls, the screen or the game. What they say may hint at which way to push, as "Back off" does, but it has to be what one skier would say to another (`test/rules.mjs`)
  - `fly`: the drone's shots from there on. `shot`: the opening shot: `{ turn, far, up, look }`. Left out, it is one that looks at the summit
  - `minor`: a small one, not named on the map. `quiet`: a big one, but not named there either. `rope: { to, text }`: bare rock from here, passed on a rope
- `weather`: cloud, 0 to 1. `ridge` below the top, down to the height `top`; `band` between two places; `passing` drifting through; `sea` the top of the cloud in the valleys, afternoon and morning
- `snow.when`: the hour he is at each height, from low to high. Slopes that had sun the day before and none yet that morning are icy. This works itself out on both sides of the equator.
- `snow.soft.heights`: read it off film: how deep do skis and boots sink? With no film, start with 0.4 all the way, 0 on passes that the wind blows through, and less where people tread it down. `stripped`: how hard the wind scours bulges.
- `snow.ice.heights`: guide books and trip reports say where it is icy. On a lower, warmer mountain most of it is glaze rather than old ice.
- `snow.crust.heights`: go by what the skier says about the snow, as it hardly shows on film. Leave `crust` out for none.
- `thaw`: left out, it is worked out from the date.

### Finer ground

If the 8 m heights are too coarse for a gully or a ridge, make a patch: a picture of heights at half a metre, laid over the ground by the game. `tools/everest/hornbein.py` makes one from written descriptions, `tools/everest/ridge.py` from measured film. List it in `ground/low.json`, with `on` set to the descent if only that one should have it, and set `measured: { patches: true }` in `mountain.js`.

## The drone's shots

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
5. **Write them down** as `fly` on the places: `[metres past the place, degrees round from behind him, how high (0 to 1), metres away]`. 0 degrees is straight behind, 90 is off his left and -90 off his right, counted from the way the line runs.
6. **Look at them all on one sheet**: run `test/shots.js` again. It says LOOK beside any that break the rules. `ONLY=3,4` takes just those again. Add `phone` at the end to see them on an upright phone.
7. **Ride through them**: `node test/run.js drone --day <its name>` skis through every change of shot. He must stay in the picture and in sight, and the drone off the snow.
8. **Ski it on a phone.** The sheet shows whether a shot looks good, but not whether it is pleasant to steer from.

## Add a mountain

You need its name, the surveyed height of the top, and the day somebody skied it.

**Before building, find out what data there is, and tell the owner.** Some of the best needs a login or a download that only they can do. List what we have, what exists but is missing, where to get it, and what the mountain will lack without it. Then wait for the answer. K2 was first built from 30 m heights without anyone being told that NASA has 8 m ones. The build now stops until somebody has decided.

1. **Make `mountains/<name>/build.json`.** K2's is a good one to copy:

   | Name | What |
   | --- | --- |
   | `centre`, `epsg` | The middle of the map in metres east and north on a UTM grid, and the number of that grid (32600 + the zone, or 32700 + the zone in the south). Put it within a few kilometres of the top: the detailed square is 16.4 km across at 8 m, the distant one 98 km at 64 m |
   | `peaks` | `[x, z, surveyed height]`, because the satellite rounds the tops off |
   | `picture.dates` | From when to when to look for a clear satellite picture. Choose the season you want to ski |
   | `picture.near`, `picture.far` | The pictures to use, best first. Leave these out at first |
   | `trees` | Where trees thin out, and where there are none |
   | `finer` | Finer heights than 30 m: `{ "files": ["one.tif", "two.tif"] }`, kept in `data/<name>/`. `false` if the owner said to go on without. Left out, the build stops. `add` is how far to raise them to the same sea level as the 30 m ones; left out, it is worked out. `low`: throw out finer heights more than this many metres under the 30 m ones (500 if left out; Everest uses 150) |
   | `glaciers` | Outlines of smooth and broken glacier (optional). Left out, they are found by themselves |
   | `lines` | The ways down, as above |

2. **Get the finer heights**: `python tools/fetch.py <name> finer` lists what NASA has for the area, with links and a small picture of each. Look at the picture for gaps over the summit. Ask the owner to download them. Then `python tools/fetch.py <name> cut <the files>` keeps just the part the map needs, about 10 MB in place of hundreds, with no number changed. Keep those small files somewhere safe, as the big ones need a login. A summit near the edge of a tile needs two. Elsewhere than High Mountain Asia, look for a national survey.
3. **Choose the picture**: `python tools/fetch.py <name> look` puts the twelve clearest on one sheet. Clear over the whole picture is not the same as clear over the summit. Cloud comes out as rock. Name the best in `picture.near`.
4. **Make the ground**: `python tools/build.py <name>`. Two to three minutes. It fetches everything and writes `mountains/<name>/ground/`. It says LOOK if the top of the mountain is not where you put it.
5. **Write `mountain.js`.** K2's has all that is needed: `lat`, `lon`, `top`, `wind`, `thaw`, and rock colours. `wind` is the way the main winter wind blows. In pictures the cornices show it: they grow downwind. `thaw` is how high the surface melts on a fine afternoon in the warmest and in the coldest week: below that, ice comes from melting and freezing, and from 600 m above it, it is old glacier ice. Near the poles, where the sun is low for months and nothing melts, look at `quiet` (hardly any wind when he stands still, and gaps in the music), `halo` (ice crystals round the sun), `gold`, `ridges` (snow carved by the wind) and `blue` in `game/defaults.js`: all are 0 unless asked for. Choose the hour by which parts of the way down are in the sun then, not by the clock: on Vinson two hours later puts the whole upper half in the shade.
6. **Add it to `mountains/index.js`**, and add a descent as above. Each mountain is a game of its own, at `/<name>/`.
7. **Give it a page.** In `mountain.js`: `about`, one line for the front page; `stage`, such as `Early access`, for one that is not finished; `credits`, where the ground comes from; and `cover`, where its picture is taken from and its opening flight begins: how it lies from the top (`from`, 0 north, 90 east), how far `away`, how far `up` from the top, what height it looks `at`, and how many degrees `wide`. Show the side the route is on. A descent on another side has a `cover` of its own, in its file. Draw an `icon.svg` for the home screen beside it. Then `node test/cover.js <name>` takes a picture for each descent and makes the icons, and `node tools/pages.mjs` writes the pages. `hidden: true` leaves it off the front page: only somebody with the link finds it, which suits a first look.
7. **Then tweak**, only where it looks or skis wrong:
   - a number: `mountain.js` or `build.json`
   - the ground: a function in `tools/<name>/tweaks.py`, called just after the step it is named for: `heights`, `rock`, `glaciers`, `lines` or `finish`. It gets what was worked out and changes it, so it survives when the ground is made again
   - never the files in `ground/` by hand: the next build overwrites them

Where the data comes from:

| What | Where from | Free? |
| --- | --- | --- |
| Heights, 30 m, the whole world | Copernicus GLO-30, fetched by the tools | Yes |
| Heights, 8 m or better, if there are any | Himalaya and Karakoram: NASA HMA. Alps, US, Norway, New Zealand and others: the national survey, often 1 to 2 m | Mostly, some with a login |
| Satellite picture, 10 m, with near infrared | Sentinel-2, fetched by the tools | Yes |
| Paths, camps, names | OpenStreetMap: `tools/osm.py`. Credit it if used | Yes |
| What the snow is really like | Film and photographs of a descent. Check the licence before putting anything made from them in the game | |

### Somewhere to play

The Brévent is the example: `mountains/brevent/` and `tools/brevent/`.

- `mountain.js`: `freestyle: true` lets him hop, do tricks and have surprises. Leave it out on a serious mountain
- `measured: { patches: true, exact: true }`: up to two pictures of finer ground, listed in `ground/low.json`. `exact` keeps the game from adding small bumps of its own to them
- `tools/brevent/fetch.py` gets the laser heights, `run.py` turns them into a snowy surface, with every bump as big as it is, and writes the two pictures. `pistes.py` takes the ways down from the map, the first one as well. The order to run them all in is under Lifts and buildings
- `node test/run.js play --day brevent` says how many jumps and falls there are to a kilometre

### Snow where there is hardly ever any

Yr Wyddfa is the example: `mountains/wyddfa/` and `tools/wyddfa/`. No satellite picture shows it white from top to bottom, so none is used.

- `tools/wyddfa/fetch.py` gets the laser heights. `make` in `tweaks.py` then takes the place of the satellite steps: rock is where it is too steep for snow, and the sea is rock so low down that `rock.layers` in `mountain.js` can paint it as water
- `tools/wyddfa/paths.py` takes the paths from OpenStreetMap, and finds the top of the crest of Crib Goch in the laser heights
- `paths.py` takes the ways down from OpenStreetMap, as the paths people walk. A new path is one more entry in `PATHS`, a descent's file, and a patch in `run.py` if it leaves the ones there are
- `run.py` puts the snow on (`tools/winter.py`, which the Brévent uses too). A patch can have squares of 2 m where the ground is smooth
- Heights from satellite pictures at 2 m (Antarctica) are right at edges, crests and rock, but plain snow comes out covered in small worms that are not there. `tools/vinson/run.py` smooths what is plain and keeps what stands out
- `spoken` in `build.json` spells names the way they sound, for the radio's voice only

### Marked pistes

A ski area is not one line but a net of them, and he may ski any of it. The Brévent is the example: `pistes: true` in `mountain.js`.

- `ground/pistes.json` is the net, made by `tools/brevent/pistes.py` from OpenStreetMap. Each piece runs from where two pistes meet or part to the next such spot: `k` its line in `routes.json`, `n` its name, `grade` its colour, and `next` the one or two pieces that may follow it. The first of them is where he is led if he does not choose. `to` is what the sign at a fork says instead of the name.
- `game/pistes.js` strings the pieces together into his way. When he skis onto another piste, that becomes his way. `game/forks.js` puts up the signs, and `game/path.js` draws both branches.
- In the descent, each start is a run of its own. `way`: the pieces it begins with. `on`: the pieces a place is on. `about`: its length, for the start screen. `end: true`: a run can finish here. The first run stands in `places`, the others in `more`.
- A known way down that is no piste, such as the Couloir Bellin, is a piece as well, with the grade `off`. It has no poles and no signs. The way is drawn all along it, as on the Col du Brévent, or with `shown`, as on the Couloir Bellin, only for that many metres, to where he drops in, and the map shows it no further. The radio talks him down all of it, with a place for each spot that matters. `tools/brevent/offpiste.py` finds the line on the winter snow, from what guides say about where it goes in and out. Compare it with somebody's track before you believe it.
- Off the pistes nobody tells him that he is wrong. The way back is shown, and the radio only speaks if asked.
- `tools/brevent/run.py` rolls them level from side to side, fills what would take him uphill and clears the stones. Otherwise they go as the ground goes.
- `node test/run.js net --day brevent` skis every fork both ways, checks that nothing marks the ways off the pistes, and `down` skis every run to its end.

## Lifts and buildings

A mountain with people on it looks wrong without them. Put them where they really stand, and make them look as they really do. The Brévent has them: `built: true` in `mountain.js`, and `ground/built.json`, which `tools/brevent/lifts.py` writes. Where climbers fix a rope, `ropes` lays it; `walls` on a camp stacks blocks of snow round its tents, and `flags: null` marks the finish with bamboo wands, where nobody hangs prayer flags. `node test/run.js camp` checks that none of it is in the way.

1. **Where they stand**: the national map. In France that is BD TOPO from IGN, which has every pylon and the outline of every building. OpenStreetMap has most lifts elsewhere, but not all their pylons. `tools/brevent/points.py` fetches both the map and the laser's hits near them.
2. **How high they are**: the laser. A roof is fitted to its hits, and the arms of a pylon and the sag of a cable are read from them. Do not trust the map's heights: two pylons were 30 m too low and one pylon was missing. The script prints how far each roof is from its hits. Something built after the laser flew over has none: then it takes the map's height.
3. **How they look**: photographs. Look at them only, and copy nothing from them. `LOOKS` in `tools/brevent/lifts.py` says which building gets which look, and `game/houses.js` has the looks: stone, boards, concrete, a barrel roof and so on. `lines` under `lifts` in `build.json` says what kind each lift is, how fast it runs and how far apart its cabins or chairs hang. `game/lifts.js` has the kinds.
4. **Write down what is a guess** in the table below, so that somebody who has been there can put it right.
5. **Move the line off them.** `pistes.py` pushes each piste clear of walls and pylons, and `run.py` rolls it there.

In order, for the Brévent: `fetch.py`, `points.py`, `lifts.py`, `pistes.py`, `trees.py`, `offpiste.py`, then `pistes.py` and `trees.py` once more, all in `tools/brevent/`, then `python tools/build.py brevent`, then `tools/brevent/run.py`. If the line has moved, move the places in the descent's file with it.

6. **Check it**: `node test/run.js built`. Nothing may stand within 8 m of the line, every pylon must reach out of the snow, no cable may touch it, and he must not get through a wall or a pylon. Then look at each building from close by and from the piste.

Guessed on the Brévent, as no good photograph was found:

| What | Guess |
| --- | --- |
| Altitude 2000 | Stone below and timber above, like La Bergerie. From the air the walls look partly grey metal |
| Lower cable car station and the old gondola's buildings at Planpraz | Plain concrete with one row of windows |
| Parsa lift | Chairs and end stations as on the Cornu lift, six seats |
| Charlanon and Sources lifts | Four seats, plain end stations |
| The summit hut | Snow blown clear all round it. Without that it was buried to the roof |
| Small huts | Dark boards with one row of windows |
| The gondola's valley station | Left out: it is far below and never seen |

### A railway

Yr Wyddfa has two. `tools/wyddfa/rail.py` writes them into `ground/built.json` as `rails`, a list, and `game/railway.js` lays the track, builds the bridges and runs the trains. It needs `built: true` too. When the trains run is in `game/timetable.js`: on the rack line they set off from both ends at even strokes of the clock and meet where there are two tracks. In the valley there is one train (`kind: 'garratt'`), which waits out of sight and comes into the station about when he does. `on` names the descent that a line is there for.

1. **Where it runs**: OpenStreetMap, moved onto the level bed that the laser shows. On Yr Wyddfa the map was up to 10 m out near the top. The script prints how much, and the steepest grade: check that against the real one.
2. **Its height**: the laser along that bed, straight across under each bridge.
3. **The ground**: `rails` in `tools/wyddfa/run.py` clears the bed and opens the way under a bridge. The laser may have seen the bridge and not the way under it, so a path that crosses there counts as a gap as well.
4. **Check it**: `node test/run.js railway`. No snow on the track, room under every bridge that a way goes through, trains that keep their speed and pass each other clear, and a fall if he skis into one. `node test/run.js valley` does it for the one in the valley.

Where the map has a bridge too short, the line dives into the ravine: the steepest grade shows it. `reach` in `rail.py` makes that bridge longer.

### Dry stone walls

OpenStreetMap has only the main ones. The laser has them all: `tools/wyddfa/walls.py` follows every thin line that stands up from the bare ground, and writes where it runs and how high its top is. It leaves a gap where the way down goes through. `drifts` in `run.py` lays the snow against them, deeper on the side out of the wind, and `game/walls.js` builds what is left standing out. On skis he hits them. On foot he climbs over. `node test/run.js walls` tries both. Trees beside a wall make it look taller: look at the heights it prints, few real ones are over 1.5 m.

### Lakes and streams

`tools/wyddfa/water.py` takes them from OpenStreetMap and moves each stream to the bottom of its bed. Nobody maps how wide they are, so that is a guess: keep them small. `flooded` in `run.py` cuts them down through the snow and writes how high the water lies, and `game/water.js` lays the water in, with its sound. A bridge of snow lies over a stream wherever the path crosses it. A lake as low as this one is open water, and he is lost if he goes in. Its bed must lie below the water on the 8 m map as well (`tweaks.py`), or white islands show. `node test/run.js water` checks it all.

The order: `fetch.py`, `paths.py`, `walls.py`, `water.py`, `tools/build.py wyddfa ground`, `run.py`, `rail.py`, `trees.py`. After a change to only the west side, `run.py west`, `rail.py` and `trees.py` are enough, two minutes.

### Trees

Where a way down goes through a real forest, or past trees that people would miss. `tools/<mountain>/trees.py` writes `ground/trees.bin` and `ground/trees.json`, with `tools/woods.py`, which finds the tops and packs them. A mountain with trees needs `built` too, for their shadows. There are two sorts of place:

- **A forest**, as on the Brévent: `woods: { painted: [box] }` in `mountain.js`. Beyond 2.3 km the ground in the box is painted as forest instead.
- **Trees here and there**, as in the valley west of Yr Wyddfa, where sheep graze the hill bare: `woods: { on: 'snowdonranger' }`, the way down they are there for. Nothing is painted, and each is drawn as far as it can be seen. `trees` in `mountain.js` stays `NEVER`. They come after `rail.py`, for they are kept off the railway, the walls of buildings, the lake and the way down.

1. **Where they stand and how tall they are**: the laser. Take the bare ground from the top surface, and each peak in what is left is the top of a tree. How far it slopes away all round is the width of its crown.
2. **What they are**: the national forest map says spruce, larch or broad-leaved for each patch. Larches and broad-leaved trees are bare in winter. Where no map says, look at photos: in the Welsh valleys nearly all are broad-leaved outside the plantations.
3. **Where there must be none**: the script leaves out those in buildings, within 9 m of a lift and within 5 m of the middle of a piste. Run it again when a piste or a lift moves.
4. **How much they cost**: `game/trees.js` has four shapes, from twelve rows of branches close by to a plain cone far off, and four more for bare trees, from a trunk that forks four times to one that forks once. It draws one 128 m square at a time. Keep the box to what he skis through: each 10,000 trees are 40 kB to load.
5. **Check it**: `node test/run.js woods`. None may stand on a piste, in a house or under a lift, he must not get through one, and none may come between him and the camera.

## Somewhere that is not on Earth

There was one, Olympus Mons on Mars, taken out again on 26 December 2026 because it was dull to ski. The game can still do it, and commit `da1ba2e` has all of it, in `mountains/olympus/` and `tools/olympus/`:

- `build.json`: `proj` in place of `epsg`, for a map grid of your own. `store`: how heights are kept, as steps a metre and the height they are counted from, for ground below zero. The same goes in `mountain.js`
- `tools/<name>/tweaks.py`: a function called `make` takes the place of all the satellite steps, and gives the heights and the rock. `far_map` does the same for the far map's rock
- `mountain.js`: `world` has the gravity, how thick the air is, the colours of the sky and of what lies there in place of snow, and whether he wears a spacesuit. `phrases` has what the radio says there in other words
- The descent's file: leave out `ice` and `crust` under `snow` and there is none. `when` is what the start screen says in place of a year

### What satellite data alone does not give

K2 shows how far it goes: the shape of the mountain, its faces, gullies, glaciers, rock and light are right, and the line can be skied. NASA's 8 m heights matter as much as the pictures. The 30 m ones stood 100 to 250 m too high down much of K2's upper south face, and had no flat crest on the Shoulder. NASA's have gaps, mostly on the steepest rock, and there the ground is still smooth: the build prints how much they cover. What is missing after that is anything smaller than about 10 metres. A serac is a bulge and not a cliff, and a ridge has no overhang. Everest has shapes measured from film for that.

## The snow map

One picture covers the ground: a number from 0 to 255 for each 8 m square. 0 is bare ice, 128 is firm snow, 255 is deep soft snow. Being one scale, ice and soft snow can never lie on the same spot, and there is firm snow between them. It is made while the game loads, on the second thread, and kept in the spare channel of the ground picture.

Breakable crust is a second map beside it, not a stretch of the same scale, because there is soft snow under it all the same. It holds how likely crust is, for each 32 m square (`crustMap`), and is only ever read together with the soft snow: a thin cover of soft snow can have a crust, bare ground and deep sheltered snow cannot. So it can only lie where the soft snow is fairly thin: on the edges of soft areas, and on open slopes with a thin cover.

## The sun and the ice

Below the thaw line, `sunned` in `snow.js` asks for every hour of the day whether each place is in the sun, with the mountains' shadows, and how squarely. Sun the day before makes glaze; sun that morning softens it again. It runs once while loading, for the time he is expected at each height, so the snow does not change while you ski. Doing that would mean making the map again as the clock moves.
