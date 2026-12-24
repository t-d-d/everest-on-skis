# Making the maps for another mountain

The snow is split in three, so that it can move to another mountain:

| Part | File | Knows about Everest? |
| --- | --- | --- |
| Rules: where wind, height, steepness and shelter put deep snow and bare ice | `snow.js` | No |
| This mountain's numbers: wind direction, how much lies at each height | `everest.js` | Only this |
| What it is like to ski, look at and hear | `skier.js`, `shaders.js`, `audio.js`, `radio.js` | They read the finished map. They never ask what height it is or where |

The one exception is that `shaders.js` also reads the `glaze` heights, to choose between blue ice and thin glaze.

`node test/snow.mjs` runs the rules on a plain made-up cone with no game attached. It is the quickest place to try new numbers.

## The snow map

One picture covers the ground: a number from 0 to 255 for each 8 m square. 0 is bare ice, 128 is firm snow, 255 is deep soft snow. Being one scale, ice and soft snow can never lie on the same spot, and there is firm snow between them. It is made while the game loads, on the second thread, and kept in the spare channel of the ground picture.

A new kind of snow that sits between two others (a breakable crust, say) would be another map beside this one, not a stretch of the same scale.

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
5. **Settings file**: copy `everest.js`, and point `core.js` and `shaders.js` at the copy.
   - `wind`: the main winter wind, as x and z. [ERA5](https://cds.climate.copernicus.eu/) or a nearby weather station has it. In pictures, look which way the cornices hang: they grow downwind.
   - `soft.heights`: how much soft snow at each height. Read it off film: how deep do skis and boots sink? With no film, start with 0.4 all the way, 0 on passes that the wind blows through, and less where people tread it down.
   - `soft.stripped`: how hard the wind scours bulges.
   - `ice.heights`: guide books and trip reports say where it is icy. On a lower, warmer mountain most of it will be glaze rather than old ice.
   - `ice.glaze`: below the first height ice comes from melting and freezing, above the second it is old glacier ice. This is roughly where it stops thawing by day in the season you ski.
   - `ice.melts.faces`: which way the slopes face that melt and refreeze. North of the equator that is south to west in the afternoon. **South of the equator, turn it round.**
   - `ice.line`: how far to spare the way down.
6. **Look at it**: ski it, and run `test/ice.txt` and `test/soft.txt`. They check that ice and deep snow still ski as they should, and that there is always a way round the ice.

`tools/pack.py` then makes the files that the game loads.

## What is still Everest only

The snow is ready to move. These are not, and would need the same treatment first:

- **Places and times**: `PLACES` and `START` in `main.js`; the sun's path (`sunDir`) and the height readout (`hudAlt`) in `core.js`
- **Measured patches**: the summit ridge, its overhang and wall, the west and east faces, the Balcony, the icefall buttress. They come from drone film of Everest. The loader expects them, so another mountain needs either its own or a way to go without
- **Crevasses and the icefall**: the shapes and `RY`, `RX`, `RZ` in `core.js`
- **Rock colours by height**, such as the Yellow Band: `shaders.js`
- **People, tents, the crowd at Base Camp, radio lines that name places**

## Later: hours of sun

Every descent starts at a set time, so the snow is worked out once. Ice and glaze really change through the day. To add that, work out for each square how many hours of sun it has had by the starting time (march the height grid towards the sun every half hour, as the shadow pass does), and how warm it gets at that height. Then use it in `iceOn` in `snow.js` in place of `ice.melts.faces`, which stands in for it now. Nothing else would change, because everything else only reads the finished map.
