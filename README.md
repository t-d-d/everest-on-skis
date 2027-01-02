# Everest on skis

A browser game about finding the way down real mountains on skis. It began with Everest and now has four, each a game of its own with its own page, loading picture and home screen icon. The front page lists them. The terrain comes from real elevation and satellite data.

**Everest** has two descents, each set on the day it was skied, with that day's date, light and snow:

- **South side**: Andrzej Bargiel's line, 22 September 2025, from the summit to Base Camp. Matched to film of that day.
- **North face**: Jim Morrison's line, 15 October 2025, down the Hornbein and Japanese Couloirs to the Rongbuk Glacier. Worked out from satellite data and reports. The shape of the Hornbein Couloir up close is a guess from written descriptions.

You can still ski anywhere on the mountain on either day.

**K2** is a first try, made from satellite data and NASA's 8 m survey, with nothing measured from film: Andrzej Bargiel's line of 22 July 2018, from the summit to the Godwin-Austen Glacier. It is marked Early access.

**The Brévent**, above Chamonix, is for playing: hops, tricks, and good jumps for whoever finds them. In the air he weighs what he really weighs. Seven marked pistes to choose from, with their real names and colours, and where two part the way on the snow splits and each branch has a sign. Take either one. And two runs off the pistes. The Couloir Bellin goes 40 degrees down a gully beside the summit cliff and out through the bowl to Chamonix: dots lead to the drop-in, and after that nothing is marked. The Col du Brévent is where guides walk to along the ridge: a gully, a face of 35 degrees between bands of rock, and then the mountain's own rolls one after the other, down to the lifts. Its way is shown and talked down from top to bottom. The ground is IGN's laser survey, measured to the metre. The jumps are the mountain's own lips and rolls, no bigger than they are. The pistes are rolled level from side to side. The lifts, stations, restaurants and huts stand where they really are, at their real heights, and the lifts are running. So do the trees along Nants and round it, 58,000 of them, each as tall as it is: spruces under snow, bare larches and broad-leaved trees. Do not ski into any of it.

**Yr Wyddfa**, the highest mountain in Wales, white from the summit to the village. Three ways down: the **Llanberis path**, six and a half kilometres of open hill, the **Snowdon Ranger path**, down the quiet west side to Llyn Cwellyn, and **Crib Goch**, along its knife edge on foot, then down the east ridge on skis to the Pyg track and Pen-y-Pass. The shape of the ground is real, from the Welsh Government's laser survey, measured to the metre. The snow is made up: it is hardly ever that deep. There are hops and tricks here too. The mountain railway runs beside the Llanberis path on its real line, with its bridges and stations. Small steam engines each push one carriage to the summit and back at their real speed, 8 km/h, half an hour apart. Get in the way and the driver whistles and stops. Ski into one and he falls. In a real winter no train gets to the top. At the foot of the Snowdon Ranger path there are dry stone walls, each where it really stands and as high as it really is, with the snow drifted against them: go through the gaps, or take his skis off and climb over. There are small streams, bare trees along them and round the farms, a plantation across the lake, the lake itself to keep out of, and the Welsh Highland Railway by the finish. The other paths are still to come.

**Mount Vinson**, the highest mountain in Antarctica, in the evening, under a sun that never sets. The climbers' normal route: from the summit down the glacier to High Camp, down the thousand metre slope with the fixed ropes, and out to Low Camp. Hard, wind-carved snow, blue ice, a ring round the sun, and near silence when he stands still. The shape of the ground is real, from satellites, finest on the steep slope and the top. The snow is a guess, and where the tents and the rope lie is roughly right, not measured. It is marked Early access.

**[Play it here](https://t-d-d.github.io/everest-on-skis/)**

## What the game is about

Keeping your speed in check for the slope, the snow and what lies around, staying in control, finding a way round the mountain and getting down. It is not about getting down fast: that is for someone who has got down a few times already. So a steep slope taken straight has to end in a fall, and speed let run has to be hard to get back. When a change to the skiing makes a test fail, ask first whether the test was right: a test skier who gets away with something a real one would not is a fault in the test, or in the skiing.

## Run it yourself

There is no build step. Serve this folder and open it in a browser with WebGL2:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000, or straight to a mountain, such as http://localhost:8000/k2/. The page loads three.js and its fonts from the web.

| Key | Does |
| --- | --- |
| ↑ / W | Set off, go faster |
| ← → / A D | Steer |
| ↓ / S | Slow down by skidding while you steer. Once slow, side-slip |
| Space | Hold for a hockey stop |
| X | Skis off to walk, or on again, once he stands |
| B | Jump, on the Brévent and Yr Wyddfa: best just before an edge |
| B held and an arrow, in the air | A trick, on the same two: sideways spins him, up or down flips him, two at once do both. Hold it to go round again |
| C, or 1 to 4 | Camera: head cam, goggles, follow, drone |
| F | Standing still: the drone flies ahead, all the way down. Any key, or a tap, comes back |
| M | Standing still: the map |
| Backspace | Go back to a safe spot |
| H | Hide the display |
| Esc, or P standing still | Pause |

Drag to look around and scroll to zoom. On the map, use + and −, scroll, or pinch; two fingers together slide it. On a touch screen, put a thumb anywhere and drag to ski: up to go, sideways to steer, down to slow. Put it down and hold it still, and he stops. That works only with a fresh press: once the thumb has moved it only steers, until you lift it. With no thumb down he skis on the way he is going. The view hangs on the level and not on the hill, so a steep slope drops away below him, and when he sits he looks straight out. Turn the phone to look to the side, and he soon looks ahead again. Tip it flatter to look down the slope, and he keeps looking there for as long as you hold it so; level is how you held it as you set off, or as you came back from a pause. Or drag with two fingers (with the drone, two fingers move it, and moving the phone does nothing). **Move phone to look** in the settings turns that off.

The drone always follows him and points one way: it does not swing round when he turns. It has a planned shot for each part of the way: from the side on the summit ridge, high over the Icefall, low behind him in the Western Cwm. You can also put it where you like, and it stays there. Drag sideways to circle him, and down or up to lift or lower it. Scroll or pinch for distance. On a touch screen use two fingers, or one finger of the other hand while a thumb steers. Double-click, or tap twice with two fingers, to send it back to its planned shots. Going to another camera does that too, and so does a new start.

He turns as a ski mountaineer does. As a turn comes to its end the arm down the hill swings its pole forward. When he changes direction he sinks, lowers the point into the snow well ahead of him, skis past it, and rises to let his skis go, with his chest down the hill and his legs turning under it. On ground steeper than about 40° each turn is a short one with a firm plant and a small lift, and when he is tired it is all slower. It is only how he looks: it never changes where he goes. The phases of a turn are in `game/turns.js`.

Everything he does leaves its mark in the snow: his skis when he runs, slides forward or steps up sideways, his boots and his poles. In firm snow the marks are shallow and sharp, in deep snow they are holes with broken edges.

On the Brévent and Yr Wyddfa, on a touch screen, **Hop** pushes him off with his legs. When they are nearly straight, standing still or going slowly, he drops into them first, and is off the snow in under half a second. When to press it is up to the player: on even snow it is a small hop, just before an edge or the top of a bump, with his legs bent, it is a real jump, and past it, where they are stretched already, not much. If he does not jump he stays on the snow wherever his legs can follow it. Off a big one a swipe from **Hop** does a trick: up or down flips him, sideways spins him, a corner does both. The steering thumb only ever steers. A flip takes about a second, so it needs a real drop. Land it facing forwards or backwards to score; after a backwards landing he skis on that way, looking over his shoulder, and wobbles more on rough snow and at speed. A hop with a swipe sideways turns him round again, and so does slowing down. Each one landed in a row multiplies the next, up to ten times. A trick that goes wrong costs only the multiplier. The names, the points and how long each takes are in `game/tricks.js`. And about once in 500 jumps, something happens that nobody expects.

A tap, a click, Space or Enter skips the rest of a fall.

The view follows a rolling average of where he is going, so it faces down the slope while he turns and swings round to look along a traverse.

On a phone, **Full screen** on the menu or the pause screen hides the browser's bars. iPhones don't allow it. You can also add the game to your home screen from the browser's menu, and it opens without the bars.

Each start opens with a short drone shot. Tap or press a key to skip it.

Skis turn as they run. The slower he goes the less he turns, and with no speed he does not turn at all: on the spot he steps round, a little at a time. Hold a turn on past straight across the hill and he runs up it until his speed is gone, and then slides away backwards. Hands off, he goes on sliding; to stand, stop him.

How far the thumb is to the side is how far he tips his skis onto their edges, and how far forward or back it is decides what they do there. A little forward, they run along the curve without a skid and he keeps his speed: that is a carve, tighter the further over, and he leans as far as his speed and the curve ask. In the middle a hard turn skids. Pulling back twists his skis across the way he goes, which slows him: that is for ground too steep, too icy or too narrow for anything else.

None of this has a rule for steep ground or for ice. There is only so much the snow can hold, and on a steep slope most of that goes on keeping him on the hill, so forward there he comes round wide and very fast. Nor does anything brake him by itself: straight down a steep slope he goes faster and faster until something throws him. The air holds him back as real air does, and there is less of it the higher he is: 61% at 4,800 m, 39% at 8,850 m. To stop he has only what his skis scrape off across his way, against the pull of the hill: a few metres on easy ground, 40 m from 45 km/h at 35 degrees, and on anything steeper than about 40 not at all unless he is slow already. Deep snow stops him sooner, bare ice hardly holds him.

It is one model for every kind of snow, in three parts that are kept apart:

- **The skiing**, in `game/skier.js`. The snow is a few numbers (`game/pack.js`): how deep he sinks in, how heavy it is to push aside, how much an edge can hold, how much it rubs. From those comes how hard it pushes on his skis. It knows nothing of thumbs, or of what is fair in a game.
- **His balance**, in `game/balance.js`, and the only thing that decides whether he falls. Seen from above, his weight is a point with his skis under it, and around them is an oval in which he can still put it right. Everything that knocks him gives the point some speed: a bump, a landing, an edge that catches, ice that begins or ends under a turn, crust that breaks, stones. He feels it a tenth of a second later and pulls himself back. A big knock can throw him, and so can small ones that come faster than he gets over them, while one from the other side puts him back. In the air he can do little about it, only swing his skis slowly back under him, and with his edges busy in a hard turn, little. Each bump has its own size and place, most of them small, so the risk climbs little by little with speed and there is no line between safe and not. On ordinary snow, making easy turns, he falls in the next 100 m about once in 80 at 50 km/h, once in 11 at 70 and more often than not at 90.
- **How hard he presses on the snow**, in `game/legs.js`: one number, square to the slope. On an even slope it is his weight. In a hollow he presses harder and over a crest less, by the sums anyone can do on paper, and everything his skis do goes by it: how well the edges hold, how much they rub, how fast deep snow slows them, how well he can keep his balance. So a turn begun in a hollow comes round tighter than the same turn over a crest. His legs even it out as far as they reach: small bumps go into them and a long roll lifts all of him. Stretched to the end he presses with nothing, and if the snow falls away further he is in the air: that is all there is to a jump. Bent to the end, his back folds, and past that he is thrown off balance: he can hold a drop of about three metres on firm snow, and more where he lands on a steep slope or in deep snow. Throwing his weight over works by the same number: he lets himself fall over his skis, they are light and swing round, and when he catches himself on the other side they bite. The steeper it is, the further he falls and the easier it goes.
- **The colour of his speed**, in `game/risky.js`: amber from where he would fall in 1 of 100 times in the next 100 m, red from 5 of 100. The speeds are not guessed. `tools/odds.mjs` skis thousands of 100 m on made-up hills for each steepness and roughness, over ice and on stones, and writes them to `game/odds.js`; in the game they are only looked up. It is for easy turns: a hard one is riskier than the colour says. When his balance or what knocks him changes, `test/risk.mjs` says if it needs running again
- **What speed sounds like**, in `game/audio.js`: the wind of his own speed climbs far faster than the speed does, as wind in the ears really does, and in pitch as well. The hiss of his skis, their scrape and his clothes follow it too, and by about 60 km/h the wind is as loud as the skis. `test/inside/heard.js` holds it to that: louder with every 10 km/h, and no rhythm at one speed.
- **How low he is**, in `game/skier.js` (`LOW`): lower as it gets steep, fast or rough and as he turns, and up again when it eases. His legs have so much travel and no more: what is bent can stretch and what is left can bend, so they take the most of a bump from the middle. How low he is also says how much the air holds him and how hard a push tips him over. It does not tire him.
- **The snow he moves**, in `game/moved.js`: how wide a strip his skis go over, how deep they cut it, how much snow that is and which way it goes. His track, the spray, the snow that slides away below him on steep ground and the scraping sound all go by it. A carve leaves two thin lines, a skid a scraped band with a bank along its outside, deep snow a trench, and ice only scratches.
- **What he tries to do**, in `game/control.js`: from the thumb to how far he tips his skis, how hard he twists them and how he throws his weight. Help for the player goes in here, as something he does himself. There is one so far: he feels it when the snow begins to push harder than he can stand, and lets his skis run a little, so the turn comes out wider. If he has thrown his weight over, he can not. `eases: false` in `game/gameplay.js` turns it off, and the skiing is tested without it.
- **What was added to make a good game**, in `game/gameplay.js`, each rule with its reason.

How far over the thumb is decides how he turns. How quickly it goes there throws his weight: the quicker, the more, and slowly none at all. His skis swing round by as much as he throws, he goes light, and he plants his pole. The hill helps: across a steep slope only his edges hold him, and when he lets go of them it pulls him over his skis and into the turn, with less of his weight on them to rub. So a full throw takes him nearly right round on a steep slope and about half way on the flat, and half a throw on a steep one can leave him pointing down it. Slowly, on steep ground, a full throw turns him in a metre or two. There is no rule against it at speed, and there it throws him over. With a keyboard, hold Shift and press the arrow.

Pulled back and slow, he side-slips with his skis across the hill. Move the thumb over gently and he drifts that way while he faces as he did, forwards or backwards: a falling leaf. Move it over quickly and the same shift of his weight swings his skis round to face the other way. There is no line between the two, nor between a skid and a side-slip.

While this is being tried out, **Try the feel** in the settings and on the pause screen has a slider for each number in it, with the best guess in the middle (`game/feel.js`). The run data says which ones were moved.

From every start you ski all the way down. When you pass a place you could have started from, you are told how hard it is from there. Stop when you like. While he stands still the speed and slope go, and the buttons come: the map, the drone, his skis and **Pause**, from where you can look round, change the settings, carry on or choose another start.

He only stands still with his skis across the hill, or where it is nearly flat. Point them down a slope and he goes.

The snow is not the same everywhere. It lies deep on the high ridge, around the Balcony and in sheltered hollows, and firm where the wind reaches. In deep snow he sinks in when slow and rises when fast, gains speed slowly and turns late. Straight in from firm snow is no trouble at any speed. Down in it his skis go round on their edges, even with the thumb a little back: there is too much snow beside them to twist them across it. A long way back he pushes it all in front of him, and a quick throw makes them light enough to swing. Thrown across it at speed, it stops his skis and not him.

Here and there the wind has stripped the snow down to bare ice, most of all on the Lhotse Face and by the South Col, and lower down there is thin glaze from yesterday's melting. Edges do not hold on it. Run straight over with flat skis and turn once you are back on snow. A hard turn slides his skis out from under him. Stop will not make him fall, but on steep ice he keeps sliding until he reaches snow. Old ice is grey-blue. Glaze only shows by its shine, and is hardest to spot in shade.

Where the soft snow is thin the wind has made a crust: a thin hard skin, smooth and a little greyer than the snow beside it, with a dull shine when the sun is on it. There is a little on the south side and more on the north face. It holds while he runs straight or turns gently, and it is quick. A hard turn, a hard brake or a landing makes it creak, and then he is through, into the soft snow under it. Ease off and he rides up onto it again; go on forcing it at speed and he goes over the front. Stop always works. Where it lies is a guess, as it cannot be told from firm snow on film.

The snow on the summit ridge hangs out over the east side. It holds him near the ridge, but further out it cracks, and then breaks off and takes him with it. Some stretches are weaker than others.

To climb, hold ↑ and turn uphill. Standing on a hill, his skis run back if he only turns them up it, and he can not turn round by way of straight up: he goes round by the downhill side. With enough speed he carries a turn right over the top. He walks on gentle ground, side-steps on slopes up to about 40°, and cannot climb anything steeper.

Where skis are no use, he walks. Stop, then tap **Skis off**, or press **X**: his skis go on his back. Up walks and sideways turns, as on skis, and when you let go he stands. On foot he can cross rock and climb slopes of up to about 50°. On anything steeper he starts to slip: turn back at once, or he falls. **Skis on** puts them on again. It works on every mountain. He walks a little faster than people do, so it never takes long.

On the north face there is a step of bare rock in the Hornbein Couloir. He takes his skis off there and goes down on the rope, as Morrison did. He sets off at about two in the afternoon and gets down after dark, by headlamp.

On the south side, other climbers are out at the times they would be. In the afternoon a climbing partner follows you down from the summit on foot, two stragglers are heading for Camp 4 and a pair are going down to Camp 3. Nobody is going up that late. The next morning, teams that came up through the icefall in the dark are walking between Camp 1 and Camp 2, and others are on their way down. Give them room.

Under **Settings**, tick **Radio** for directions by voice, **Path on the ground** to have the line marked, or both. Both are on until you turn one off, and the game remembers. With neither you are on your own: no voice, no markers, no drone and no line on the map. These, the captions and the music volume are on the pause screen too.

With either kind of help, a big coloured sign comes up at the top just before the snow changes, and says what to do: ice is blue, deep soft snow white, crust orange, and rocks and crevasses flash red. A small badge by your speed always shows what you are on, in the same colours.

## How it is put together

| Folder | What is in it |
| --- | --- |
| `index.html`, `front.css` | The front page. It and a page for each mountain (`everest/`, `k2/` and so on) are written by `node tools/pages.mjs`, from `tools/pages/` and what each mountain says about itself. Change it there, not in the pages |
| `game/` | The engine. It knows no mountain by name. `main.js` starts it, `settings.js` has the numbers for snow and skiing, `defaults.js` lists everything a mountain can say about itself |
| `mountains/` | One folder for each mountain: `mountain.js`, a file for each descent, `build.json` (what its ground is made from), the radio's words, its picture and icons, and `ground/`, the finished maps |
| `tools/` | Makes the ground from satellite data, finds the lines, speaks the radio. `tools/everest/` is what was measured from film of Everest and is laid on top |
| `assets/` | Sounds, music and pictures used on every mountain |
| `test/` | Checks |

**[NEW-MOUNTAIN.md](NEW-MOUNTAIN.md)** says how to change a number, add a descent, or add a mountain.

Three things run beside the picture: `game/worker.js` loads the mountain and makes its maps on a second thread, `game/snow.js` and `game/sun.js` are the general rules for where soft snow, ice and crust lie, and `game/tiles.js` draws only the ground that can be seen.

### Steps and luck

A run goes on in steps, 120 a second, on every phone alike (`game/steps.js`). A picture takes as many steps as have come due since the last one, and draws him between the last two (`game/between.js`), so he moves evenly on any screen. A phone that manages fewer than 20 pictures a second gets slow motion, as it always did. In the slow motion of a bad fall the steps are the same, and come less often.

Everything left to luck rolls dice of its own, and all the dice come from one number, the seed (`game/chance.js`). `begin(place, seed)` starts a run with the luck of another. With the same seed and the same steering at each step, a run comes out the same to the last digit, however often it is drawn and by whichever camera. So:

- Never use `Math.random()` in the game. Ask for `dice('a name')`, a new name for anything that is only seen or heard.
- What can change how he skis goes into `step` in `game/run.js`, and may not look at the camera, the clock on the wall or how he is drawn. What is only seen goes into `show` there, or into `frame` in `game/main.js`.

Three checks hold it, the quickest first. `rules.mjs` reads the files and refuses the camera, the clock on the wall, the page or plain `Math.random()` in anything a step does. What is in a step is listed in `test/steps.mjs`, and whatever is newly called from one has to be put in that list. `again.mjs` runs each part by itself, without a browser: the dice, the clock of the steps, the blending, and the skier with real falls on five kinds of snow. `node test/run.js again` is the whole game, once, to see that the parts are put together rightly.

In a test, give luck a seed, so that it says the same each time, and roll many dice only to measure how often something happens.

## Trying out new versions

The website is built from two branches. `main` is the live game. `next` is the version being tried out, and it is at [/next/](https://t-d-d.github.io/everest-on-skis/next/) with a "Test version" label. A push to either branch builds both again (`.github/workflows/site.yml`, `tools/site.sh`). To make a new version live, merge `next` into `main`.

This needs Source set to GitHub Actions in the repository's settings, under Pages.

A browser keeps each file for up to ten minutes without asking, so after an update it could have new and old files at once. `game/start.js` prevents that: before the game starts it asks for the date of the site, and if that is new it asks for every file again.

## Make the ground again

Only needed to change the terrain, a line or the radio's words:

```bash
pip install -r tools/requirements.txt
```

```bash
python tools/build.py k2
```

That fetches what it needs and takes two to three minutes. `wyddfa` has its own order, under [Lakes and streams](NEW-MOUNTAIN.md#lakes-and-streams). `brevent` has its own order, under [Lifts and buildings](NEW-MOUNTAIN.md#lifts-and-buildings). The other two also need NASA's 8 m heights. `python tools/fetch.py k2 finer` lists the files for a mountain. For Everest that is one tile, which takes a free [NASA Earthdata login](https://urs.earthdata.nasa.gov/users/new). Download [tile 677](https://data.nsidc.earthdatacloud.nasa.gov/nsidc-cumulus-prod-protected/HMA/HMA_DEM8m_MOS/1/2002/01/28/HMA_DEM8m_MOS_20170716_tile-677.tif), cut it down to the map with `python tools/fetch.py everest cut <the file>`, and run `python tools/build.py everest`. To compare with what is there first, add `--to` and a new folder.

Everest has more on top of that, all of it in `tools/everest/`:

- `tweaks.py`: the lines down, a buttress in the icefall, and what film showed of the bare rock (`film_rock.npz`). The build puts these on by itself.
- `ridge.py`: the summit ridge as a 1 m patch, shaped to match drone film of the real one, with three finer surfaces on top: `wall` (0.3 m, the steep west side by the Hillary Step), `face` (0.6 m, the west face below it) and `east` (the snow flutes of the east face, made up to match the look of film, not measured). `ridge/` has the list of shots used, where the camera was in each frame, and the footpath and edge marked in them. It also needs a cloud of 3D points, a close relief and a rock map, all taken from the film. No film, frames, points, relief or rock map are in this repo.
- `hornbein.py`: the Hornbein Couloir at 0.6 m, from written descriptions, not measured.
- `climbers.json`: the climbing route, from OpenStreetMap (`tools/osm.py`).

`up.webp` (0.5 m, the Balcony and the face above the South Col) and `fall.webp` (0.6 m, the rock buttress and avalanche slope in the icefall) in `mountains/everest/ground/` are ground measured from the same drone film. `low.json` says where they go. `assets/ice.png` is a repeating sheet of broken ice with measured block shapes.

For the radio, put the Piper voice `northern_english_male` (`.onnx` and `.onnx.json`) in `data/voice/` and run `python tools/say.py`. It needs ffmpeg.

## Test

Needs Node and Playwright. All of it, in about ten minutes:

```bash
node test/all.js
```

Or one part:

| Command | Checks |
| --- | --- |
| `node test/rules.mjs` | Without a browser, in a second: the parts are kept apart, and every descent is whole |
| `node test/again.mjs` | Without a browser, in ten seconds: the same luck and the same steering give the same run to the last digit, however it is drawn |
| `node test/heard.mjs` | That the crew on the radio sound like people on the mountain. Claude reads each new line once, and `rules.mjs` fails until it has. Needs the command `claude`, signed in. With words behind it, it only says what it thinks of those |
| `node test/snow.mjs` | The snow rules on a made-up cone. The quickest place to try new numbers |
| `node test/pin.js` | That nothing has changed that was not meant to: the ground, how it skis, what stands on it. For the Everest descents |
| `node test/run.js` | The scripts in `test/inside/`, each run in the game. Add names for just those: `node test/run.js soft ice` |
| `node test/run.js --day bargiel2018` | What a new descent has to pass |
| `node test/run.js again` | The same in the whole game, with every camera. If it fails, look at `again.mjs` first |
| `node test/shots.js sheet.png` | Every planned drone shot on one sheet. `DAY=morrison` in front for another descent |
| `node test/look.js sheets/` | Nothing by itself: it puts every kind of ground on a sheet for each descent, to be looked at. See below |
| `node test/home.js` | The front page, that every mountain has its own page, name, icon and picture, and that old links still work |
| `node test/touch.js`, `playing.js`, `back.js`, `menu.js`, `map.js`, `settings.js`, `switch.js`, `install.js`, `opening.js`, `fresh.js`, `hdr.js`, `crisp.js`, `speedtest.js`, `rundata.js` | Real touches and clicks: skiing and looking around on phones, the buttons, going back, the start screen, the map, the settings, changing descent, the home screen button and the edges of an iPhone, the opening flight, that an update leaves no old files behind, the HDR trial, the sharpening of a smaller picture, the speed test, and the figures of the last runs |
| `node test/balance.mjs` | His balance by itself: against what the sums give on paper, and what is true of anyone who keeps his balance |
| `node test/press.mjs` | How hard he presses on the snow in hollows, over crests and bumps and off ledges, against sums done on paper, and what that does to a turn |
| `node test/risk.mjs` | How likely he is to fall in the next 100 m, over thousands of runs: more with speed, steepness, rough snow and hard turns, little by little and never all at once. With a kind of snow, such as `node test/risk.mjs firm`, a table of it by slope and speed |
| `node tools/odds.mjs` | Measures again the speeds at which the number turns amber and red. A few minutes |
| `node test/slopes.mjs` | The skiing by itself, without a browser: thousands of random runs on plain, made-up slopes, against rules that hold for any skier on any snow, such as that he never gains more speed than the hill gives him. With `help` after the number of runs and the seed, the same with what helps the player Where a hair decides whether his edges hold, one run says nothing: there it does a hundred, each a hair different, and compares how often they end each way. |
| `node test/view.mjs` | Where the view points in turns, traverses and climbs |

The first line of each script in `test/inside/` says what it checks.

### How fast it is

A computer without a graphics card says little about a phone. So the phone can say it itself: open a descent with `&speed` after its name, such as `/everest/#bargiel&speed`, and wait about a minute. It skis fast and in turns down a steep stretch, stands still there, and does it again with one thing left out at a time. Then it draws two places over and over, each time with one thing changed or left out, and shows the milliseconds a picture took. `game/speedtest.js` has the list. Believe the phone, not a computer: reading the ground's pattern less deeply took a quarter off a picture here and about 3 ms of 20 on the first phone, while smoothing edges less, a lighter number format and a coarser mesh gained it nothing. Times a millisecond or two apart are the same.

Below 50 pictures a second the game gives up some size first, a step at a time and never under three quarters for that alone. HDR is the player's choice and is never taken away. A device that is much slower than that goes smaller still (`game/speed.js`). The last step sharpens a smaller picture a little, the more the smaller it is, and at full size not at all (`game/crisp.js`).

For a real run there is **Copy run data** in the settings, once he has skied. It copies the figures of the last five runs as text: how fast each stretch was drawn and where, where he fell, and the phone's graphics chip, screen and browser. They are kept on the device and go nowhere until somebody pastes them (`game/rundata.js`).

### Patterns on the ground

Rows, saw teeth, grids and herringbone keep turning up in made-up ground, and each kind has its own cause. So there are three steps, the cheapest first:

1. **Rules**, a second, in `rules.mjs`: mistakes that once drew a pattern and can be seen in the code. Add the next one here if it can be.
2. **Tests in the game**, in every run: `cracks` measures the shape of the glacier as it is drawn from far off, `ice` the ice from far off, and `run.js` fails if the graphics card refuses what it was given, which would leave the ground out.
3. **Looking**, for the rest, as no number finds them all. `node test/look.js sheets/` photographs each kind of ground from 30 m to 2.5 km, and a ski track from close by. Look for anything that repeats, lies too straight or stops at a hard edge. Then `node test/look.js looked` writes it down in `looked.json`. When the code that draws the ground or a mountain's maps change, `rules.mjs` fails until somebody has looked again.

## What is approximate

Elevation detail is 8 m near the route (images from 2002 to 2016) and 30 m further out. Peaks are nudged to their surveyed heights, and humps below the icefall are eased by up to about 8 m along the line. Crevasses, seracs and small rock detail are invented, and the icefall line is approximate. Do not use this to plan anything real.

## Credits

- Elevation near the route: Shean, D. (2017). High Mountain Asia 8-meter DEM Mosaics Derived from Optical Imagery, Version 1. NASA NSIDC DAAC. [doi:10.5067/KXOVQ9L172S2](https://doi.org/10.5067/KXOVQ9L172S2). Modified.
- Elevation elsewhere: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA; all rights reserved. Modified.
- Snow and rock: contains modified Copernicus Sentinel data 2018 and 2025.
- The Brévent: heights from [LiDAR HD](https://geoservices.ign.fr/lidarhd), © IGN, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Modified: dips and boulders are under snow, and the pistes are rolled. Lifts and buildings: [BD TOPO](https://geoservices.ign.fr/bdtopo), © IGN, under the same licence, with their heights measured from LiDAR HD. Trees: each found in LiDAR HD, and its kind from [BD Forêt](https://geoservices.ign.fr/bdforet), © IGN, under the same licence. Snow and rock: contains modified Copernicus Sentinel data 2024. Names and pistes: © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Yr Wyddfa: heights from the [1 m LiDAR of 2020 to 2023](https://datamap.gov.wales/), Welsh Government. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Modified: dips and boulders are under snow. The dry stone walls and the trees are from the same survey. Paths, the railways, buildings, streams, the lake, what kind of trees a wood has, and names: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL. Further off: Copernicus DEM, as above.
- Mount Vinson: heights from REMA, Howat, I. and others (2022), The Reference Elevation Model of Antarctica: Mosaics, Version 2, [doi:10.7910/DVN/EBW8UC](https://doi.org/10.7910/DVN/EBW8UC), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). DEMs provided by the Byrd Polar and Climate Research Center and the Polar Geospatial Center under NSF-OPP awards 1043681, 1542736, 1543501, 1559691, 1810976 and 2129685. Modified: made level with the surveyed summit, and plain snow is smoothed. Snow and rock: contains modified Copernicus Sentinel data 2021. Route and names: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- Climbing route (`mountains/everest/ground/routes.json`, `tools/everest/climbers.json`): © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Radio voice (`assets/radio.mp3`, `mountains/*/radio.mp3`): made with [Piper](https://github.com/OHF-Voice/piper1-gpl), trained on [OpenSLR 83](https://www.openslr.org/83/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Sound effects (`assets/hits.mp3`, `assets/beds.mp3`): recordings from [Freesound](https://freesound.org), cut, layered, filtered, changed in pitch, and for the skis taken apart into very short pieces and put together again in no order, so that nobody's strokes are heard in them (`tools/beds.py`). These need credit:
  - "Hiihto, sukset, luisteluhiihto / Cross-country skiing, freestyle, fibreglass skis" by [YleArkisto](https://freesound.org/s/251504/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  - "SKI_WALKING.wav" by [neilraouf](https://freesound.org/s/413198/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  - "Ice Block - Sliding, Crunching, Scraping.wav" by [Percy Duke](https://freesound.org/s/420634/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
  - The rest are in the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). With thanks to Nox_Sound ([554907](https://freesound.org/s/554907/)), Ryding ([94345](https://freesound.org/s/94345/), [94322](https://freesound.org/s/94322/)), Adam_N ([346694](https://freesound.org/s/346694/), [346692](https://freesound.org/s/346692/), [346695](https://freesound.org/s/346695/), [346693](https://freesound.org/s/346693/)), cribbler ([592379](https://freesound.org/s/592379/)), AlanCat ([381645](https://freesound.org/s/381645/), [389303](https://freesound.org/s/389303/)), blaukreuz ([162674](https://freesound.org/s/162674/)), LampEight ([400653](https://freesound.org/s/400653/)), animationIsaac ([160828](https://freesound.org/s/160828/)), qdo ([528732](https://freesound.org/s/528732/)), splodge123 ([249833](https://freesound.org/s/249833/)), XiiiSamples ([382275](https://freesound.org/s/382275/)), adcbicycle ([13842](https://freesound.org/s/13842/)), DBlover ([505999](https://freesound.org/s/505999/)), Kodack ([256862](https://freesound.org/s/256862/)), junkfood2121 ([204347](https://freesound.org/s/204347/)), bastipictures ([243780](https://freesound.org/s/243780/)), JarredGibb ([263905](https://freesound.org/s/263905/)), ecfike ([177214](https://freesound.org/s/177214/)), ZHRØ ([551437](https://freesound.org/s/551437/)), juanj105 ([430716](https://freesound.org/s/430716/)).
- Music (`assets/music.mp3`): made for this game with a small synthesiser, then recorded note by note. The game picks the notes as it plays.
- [three.js](https://threejs.org), MIT.

Inspired by the 2025 ski descents by Andrzej Bargiel and Jim Morrison. Not connected with them, Red Bull or National Geographic, and contains no film material.
