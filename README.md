# Windline

**See storm wind move through San Francisco in 3D.**

Windline makes public weather data more useful for learning. It turns a single station reading into a picture of how buildings can redirect wind, and shows why that one reading can't tell you the wind on your street.

The replay covers December 29, 2026, when SFO airport recorded a 60 mph peak wind. **Taller, warmer ridges mean faster modeled wind.**

[![Modeled wind around the Transamerica Pyramid, using SFO's 60 mph peak as the input](app/windline-cover.jpg)](https://oliviameng.github.io/windline/)

**[Fly through the storm →](https://oliviameng.github.io/windline/)**

Free in the browser. No install or signup. Requires WebGL 2.

> **This is a simplified airflow model. It is not a full computational fluid dynamics (CFD) simulation of turbulent wind, and it does not measure street-level wind.**

## Try this

1. Press **Fly the day** to cross the Bay Bridge and fly downtown as the storm builds.
2. Open the [Transamerica Pyramid at SFO's peak](https://oliviameng.github.io/windline/app/index.html#station=KSFO&t=1065&view=pyramid). Look for the amber ridges between buildings.
3. Switch **Wind from** between SFO and Pier 1. The city stays the same and the modeled wind changes.

## What it is useful for

| Useful for | Not useful for |
| --- | --- |
| Seeing how wind direction and building layout can shape airflow | Estimating wind speed at an address |
| Making archived weather readings easier to understand | Judging pedestrian or building safety |
| Comparing how the choice of weather station changes a model | Predicting gusts or damage |
| Raising questions for a proper wind study | Replacing a CFD or wind tunnel study |

## How the wind is modeled

1. **Start with one real reading.** A weather station supplies one wind speed and direction for the whole area.
2. **Add the buildings.** 4,573 building footprints, raised to their recorded median heights, become solid blocks on flat ground.
3. **Solve the airflow in 3D.** Air moves around and over the blocks without passing through them or disappearing. This is steady potential flow, which leaves out friction and turbulence.
4. **Draw the slice 10 meters above ground.** Modeled speed sets the height and color of each ridge. Ridge height is a visual scale, not the height of the wind.

The airflow is computed ahead of time by [`app/solve.cjs`](app/solve.cjs), so the page opens quickly. No AI model is used to produce the wind.

## Data used

| Data | Source | Role |
| --- | --- | --- |
| SFO wind, gusts, peak wind and weather | [NOAA Aviation Weather Center](https://aviationweather.gov/data/metar/?id=KSFO), airport reports | Drives the model by default |
| Wind and gusts at Pier 1, San Francisco shore and Alameda | [NOAA CO-OPS](https://tidesandcurrents.noaa.gov/stationhome.html?id=9414311), every six minutes | Optional model input |
| Building footprints and median heights | [DataSF](https://data.sf.gov/d/ynuv-fyni) | Shape the modeled airflow |
| Street centerlines | [DataSF](https://data.sf.gov/d/3psu-pn9h) | Display only |
| Bay map, roads and bridge route | [OpenStreetMap](https://www.openstreetmap.org/copyright) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/) | Display only |

All weather data is archived. Nothing is live. The repository also holds offshore buoy, regional forecast model and other airport data from early feasibility checks. The 3D view does not use them.

## Due diligence

| Question | Check | Result |
| --- | --- | --- |
| Is the math right? | Solver compared with the exact answer for flow over a smooth dome | ✅ Within about 1% of the input wind speed |
| Do building heights matter? | 3D model compared with the earlier 2D version, where every building was infinitely tall | ✅ Fixed. The fastest 1% of spots now start at 1.35 times the input wind, down from 1.78 |
| Does the overall pattern depend on grid size? | City solved again with 12-meter cells instead of 8 | ✅ Typical speed changed from 0.81 to 0.80 times the input wind |
| Can you trust one exact spot? | Same grid test, compared point by point | ❌ No. One in ten spots changed by more than 27% of the input wind speed |
| Are the station readings real? | Raw NOAA responses archived with source links, retrieval times and checksums | ✅ [Capture record](docs/evidence.jsonl) |
| Does it match real street wind? | No street-level sensors or tested urban wind model compared yet | ❌ Not done |

**What this means:** read Windline for broad patterns, not for the speed at a specific corner. The next check is a comparison with [URock](https://gmd.copernicus.org/articles/16/5703/2023/), an open-source urban wind model that has been tested against wind tunnel data.

Repeat the checks with `node tests/airflow.cjs` and `node docs/grid-check.cjs`.

## Limitations

Most important first:

1. **No wakes or turbulence.** Real wind breaks away from building edges and leaves sheltered, swirling areas behind them. The model flows smoothly around every corner, so areas behind buildings are the least reliable.
2. **Not checked against street-level wind.** The size of the real-world error is unknown.
3. **One reading for the whole area.** SFO is miles from downtown. Pier 1 is much closer, but it is still one sensor on the waterfront.
4. **No slowing near the ground.** Real wind is slower close to rough city surfaces. The model has no friction.
5. **Simplified city.** The ground is flat, with no hills. Each building is one block at its median height. Small buildings are left out, and gaps narrower than about 8 meters are poorly resolved.

**Educational visualization only.** Do not use it for aviation, navigation, engineering, safety or emergency decisions.

## Run it locally

```sh
git clone https://github.com/oliviameng/windline
cd windline
python3 -m http.server 8731 --bind 127.0.0.1
```

Open [localhost:8731](http://localhost:8731/). There is no build step and there are no runtime packages.

[Full methods and reproduction](docs/METHODS.md) · [Data checks](docs/M0.md) · [Capture record](docs/evidence.jsonl)

## Help improve it

Do you work with urban wind, CFD or weather stations? [Open an issue](https://github.com/oliviameng/windline/issues) and tell me what you would validate first.

## Credits and license

Built by [Olivia Meng](https://github.com/oliviameng), who writes [Soft Intelligence](https://oliviaxmeng.substack.com/). See also [Snowline](https://github.com/oliviameng/snowline), a 3D avalanche physics lab.

Code is under the [MIT License](LICENSE). Data keeps its source terms. NOAA and the other sources do not endorse this project.
