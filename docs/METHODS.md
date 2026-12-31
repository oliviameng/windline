# Windline methods and reproduction

Can measured weather and computed airflow help explain changing Bay Area winds, with uncertainty visible? M0 tests the data foundation. Independent educational research by Olivia Xiaodan Meng. Unsuitable for aviation, navigation, engineering or emergency decisions.

[Results and source inventory](M0.md) · [Capture manifest and health](evidence.jsonl)

## Open the app

[Explore the interactive 3D replay](https://oliviameng.github.io/windline/).

From the repository root, serve the project with `python3 -m http.server 8731 --bind 127.0.0.1` and open [Windline](http://localhost:8731/). The root opens the interactive 3D replay. Use **Bay map** to switch to the regional station map.

## Run from the repository root

Python 3.11+ and curl. The ingestion CLI uses the standard library. The frozen storm replay works offline from a fresh checkout.

```sh
python3 windline.py storm > /tmp/storm.jsonl
python3 -m unittest discover -s tests -v
```

For an actual network check and two comparable captures, run the following commands. Allow at least five minutes between refreshes. Only one writer should capture and index at a time.

```sh
python3 capture.py
python3 windline.py index
# Repeat the preceding two commands after five minutes.
WINDLINE_NETWORK=1 python3 -m unittest discover -s tests -v
```

The opt-in test makes its own three requests in a temporary directory. HTTP and parsing failures appear in the index JSON lines and produce a nonzero index exit. Each run retains prior successful fetch times. The next check is advisory. No background service runs.

The original event acquisition used the following additional commands on December 30 UTC.

```sh
python3 capture.py --storm
python3 backfill.py
python3 windline.py index
python3 windline.py replay --end 2026-12-30T02:30:00Z
```

The storm command requests recent NWS history starting December 27 at 08 UTC, plus a current two-hour-old HRRR cycle, buoy metadata and FAA XML. Use only within NWS retention. Backfill requests the trailing 78 hours per airport. Rolling URLs change over time. The frozen storm command preserves the original AWC and NDBC window. Replay reads the local SQLite cache including supplemental NWS records over a half-open 72-hour window. Empty windows yield zero rows.

Raw responses in data/raw are keyed by SHA-256. Timestamped data/runs manifests and the replaceable SQLite index stay local. Keep raw and runs together for reindexing. The index retains the first report per provider, station and UTC instant. Corrections remain in raw captures. The evidence file records the original runs and checksums. Tests use complete first captures for metar, nws and hrrr, plus the first four lines of buoy. Synthetic mutations occur only in tests.

Optional independent verification and editorial export use ecCodes 2.51.0 and matplotlib 3.11.2 in an isolated environment.

```sh
PYTHONPATH=. python3 tests/check_model.py tests/fixtures/hrrr
python3 windline.py storm | python3 docs/proof.py
```

Derived records and plots credit NOAA NWS, Aviation Weather Center, NDBC and NCEP. FAA provides disruption context. [NWS reuse terms](https://www.weather.gov/disclaimer/) apply subject to exceptions. Windline transformations are independent and carry no agency endorsement. Project code is available under the [MIT License](../LICENSE). Data keeps its source terms.

## City experiment

Open [the 3D explorer](../app/district.html) in a WebGL 2 browser or the [labeled plan](../app/plan.html). The 3D view offers Blocks, Skyline, Street and Overhead presets. Rotate by dragging, pan with arrow keys, zoom by scrolling or pinching, or follow the 18-second Montgomery Street flight. Reset returns to Blocks. Focus hides controls. For a local server, run `python3 -m http.server 8731 --bind 127.0.0.1 --directory app` and open http://localhost:8731/district.html. Facades and roof finishes are procedural illustrations. Streets use DataSF centerline segments. The flat terrain and bounded footprint coverage limit the horizon. The 3D camera displays the same 2D wind slice as the plan. Works offline. Drag to orbit, shift-drag to pan, scroll to zoom. The labeled plan’s time slider selects 33 archived KSFO reports with positive speed and known direction from December 29 UTC onward. The play control moves tracers within one steady field. Only the bearing sets the experiment. The other slider overrides this bearing until another report is selected.

The 3D explorer loads a separate seven-day NOAA AWC KSFO snapshot. Run `python3 week.py` to capture a fresh window and replace `app/week.js`. Run `python3 -c 'import week; week.export()'` to rebuild from the latest successful local capture. The chart includes all reports with speed, including specials. Its median weights reports equally. Selection snaps to positive speeds with known direction. Week peak is the maximum selectable sustained speed. Earlier holds that bearing fixed at the nearest preceding weaker report. Last selects the latest usable vector. The 3D pulses advance with sustained speed and shift toward amber as modeled flow increases. Gusts are observations only. This snapshot cannot establish historical rarity or local street speeds.

Rebuild the illustrative trim after changing footprints with `blender --background --factory-startup --python-exit-code 1 --python app/architecture.py`. The generated `app/detail.js` is display geometry only and requires no runtime Blender install.

[DataSF footprints](https://data.sf.gov/d/ynuv-fyni) under PDDL, fetched 2026-12-30 UTC. Run `python3 app/prepare.py` to replace the local bundle from the rolling city dataset and frozen airport file. The bundle includes the query and raw SHA-256. 1,010 records yielded 1,011 polygons. Local linear east/south coordinates in metres around 37.796, -122.40235. The extrusions use median LiDAR heights, flat ground and approximate depth sorting.

The experiment rasterizes the 10 m horizontal slice on a 220 × 220 grid at 4 m spacing. Two finite-difference Laplace solves with uniform outer potential gradients and impermeable building faces yield basis fields. Successive over-relaxation uses factor 1.88, a maximum local update before relaxation below 0.0005 grid units or 3,500 sweeps. The captured geometry reached 0.000500 rounded. An empty domain returned the uniform basis exactly. Unit inflow from a true bearing combines those fields. Tracers use first-order integration, capped at 1 m per step. In the plan, color breaks at 0.6 and 1.6 times the reference speed. Tracer density also depends on seeding and visibility. The displayed flow excludes turbulence, vertical exchange, atmospheric stability and terrain. Boundary and grid effects can dominate narrow streets. No mesh or street-level validation has been performed.

In the labeled plan, the opening view is near Montgomery and Washington streets. Select the inset to recenter, or use Focus to hide panels and Escape to return. The introduction respects reduced motion. Street anchors are rounded DataSF [active street centerlines](https://data.sf.gov/d/3psu-pn9h) in the same local coordinate system. The north-up street inset marks the study area and can be rebuilt with `python3 app/locator.py` using Pillow and curl. The simplified Transamerica Pyramid silhouette uses the historic footprint and [SF Planning's 853 ft height](https://commissions.sfplanning.org/cpcpackets/2011.0409info.pdf#page=58). It affects rendering only.

## Bay replay · December 29, 2026 PST

The [3D flight](../app/index.html) opens above the Financial District. Select Bay map for the regional replay. The [3D district](../app/district.html) retains its separate weekly experiment. Use the local server above. The regional map shows station vectors only. Arrow direction is downwind, length scales with speed within the view, and animation is illustrative. The chart plots station observations by PST minute. Playback advances one record per step. Other stations show their latest report up to 60 minutes earlier. KSFO peak wind is decoded from the time in PK WND remarks. It is a separate event. Weather fields remain absent at that minute. Waterfront peaks use the six-minute NOAA CO-OPS gust field. Report intervals and exposure differ.

Run `python3 day.py` to rebuild from the local archive. The pinned day is 08:00 UTC through 07:59 UTC the next day. `python3 day.py --fetch` is for acquisition during the event only because the 26-hour AWC URL rolls. Keep the original captures. The bundled day.js includes source URLs, UTC fetch times, flags, raw hashes and station coordinates. No bridge sensor, terrain model or live refresh is included.

Map imagery and road traces are derived from [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Derived bridge geometry in spans.js is available under ODbL. Run `python3 app/basemap.py` with Pillow and mapbox-vector-tile 2.2.0 in an isolated build environment. This uses 20 zoom-12 vector tiles, listed with SHA-256 in app/bay-map.json. Tile archives may expire. No runtime packages are required.

## Bay Bridge flight

Serve `app/` as above and open [Windline](http://localhost:8731/index.html). Fly through follows a nominal 34-second camera path, independent of the day clock. Drag to look, scroll or pinch to move along the route, or use the position slider. Recenter resets look direction. Use Bay map to change the input station. The flight opens at the highest sustained SFO report. The peak shortcut selects the separately timed PK WND event. Fly the day synchronizes the bridge approach, downtown view and Montgomery Street descent to 24 hourly observations at 1.5 seconds each. Play day leaves the camera independent. The flight takes routine SFO reports or the last waterfront observation each hour. Scrub to inspect additional reports and the separate peak. The displayed numbers come directly from the selected report. The surface blends input vectors for 900 ms during playback unless reduced motion is enabled.

### Downtown airflow

The main 3D view and the station comparison use a precomputed 3D field. Rebuild it with `node app/solve.cjs`, which takes about a minute and has no dependencies. It writes `app/airflow.js`.

- **Equation:** steady, incompressible, irrotational flow, solved as Laplace's equation for a velocity potential.
- **Grid:** 282 × 282 cells at 8 m horizontally and 45 layers. Layers are 4 m thick up to 40 m, 8 m up to 224 m, then stretch to 766 m.
- **Buildings:** 4,573 footprints extruded to DataSF median height. A cell is solid up to the height covering at least half of 16 sample points. Footprints under 10 m in the district and 12 m elsewhere are omitted.
- **Boundaries:** no flow through walls, roofs, ground or the top. The outer edge holds the uniform-flow potential.
- **Solver:** conjugate gradients, stopped at a relative residual of 1e-6 (864 and 865 iterations).
- **Use:** east and south unit solutions are combined for any wind direction and scaled by station speed. The flow pattern therefore depends on direction only.
- **Drawn lines:** a 3D slice has no exact streamfunction. The lines use a least-squares fit. For inputs from 140°, 180° and 190°, the median difference from modeled direction was 3° to 6°, with a 90th percentile near 13°.

`node tests/airflow.cjs` compares the solver with the exact flow over a hemisphere. The root-mean-square error was 0.9% of the input speed, measured away from the stepped surface. This verifies the numerical method. It is not validation against real city wind.

`node docs/grid-check.cjs` solves the city again with 12 m cells, for wind along the north-south axis. Within 800 m of the domain center, the median speed ratio was 0.81 at 8 m and 0.80 at 12 m. The 99th percentile was 1.35 and 1.33. Compared point by point, the median difference was 4% of input speed and the 90th percentile was 27%. No finer grid has been tested, so the 8 m field is not shown to be grid-converged.

This replaced a 2D solution in which every building was treated as infinitely tall. For wind from 180°, the 99th-percentile speed ratio fell from 1.78 to 1.35 and the median rose from 0.56 to 0.81. The separate [district](../app/district.html) and [plan](../app/plan.html) experiments still use the 2D method.

Downtown, the surface uses the horizontal velocity field at 10 m. Height encodes smoothed speed at 2.35 display metres per m/s up to 20 m/s, then approaches a ceiling of 64 m including the base. It tapers near walls and domain edges. Blue, turquoise and amber mark increasing speeds on a fixed scale. Lines follow streamfunction contours with moving highlights. These are illustrative effects. The model has no turbulence, street validation or gust prediction. Run `node tests/relief.cjs` to check uniform flow and archived hourly selection.

The west crossing is a simplified visualization aligned to the western bridge vector in spans.js, with adjoining suspension spans and a center anchorage ([MTC](https://mtc.ca.gov/operations/programs-projects/bridges/san-francisco-oakland-bay-bridge), [704 m main spans](https://nehrpsearch.nist.gov/static/files/NIST/PB90184599.pdf#page=164)). Towers, deck, cables and lights are approximations. Rebuild the surrounding skyline with `python3 app/skyline.py`. The extra DataSF query and SHA-256 are in skyline.js. It returned 4,366 records above 12 m and added 3,825 display polygons after excluding district IDs. Only the original district feeds the solver. Flat ground, historical heights, simplified outer roofs, water shading and time-dependent lighting are illustrative. The eastern crossing remains on the regional map only.

Uniform reference streaks travel downwind at the selected wind speed in world metres per animation second. Their length and brightness emphasize stronger inputs. No bridge wind is inferred. The same vector drives the district potential-flow layer at 10 m. This is a steady experiment, including when using the instantaneous peak remark as an input. Animation time is capped at 100 ms per frame to avoid jumps during stalls. Camera motion is independent of wind velocity.

Run `node tests/flight.cjs` for a 5,000-segment intersection check against the generated scene mesh. This checks camera centers, not the entire viewing frustum. Run `python3 -m unittest discover -s tests -q` for the offline archive and ingestion tests.
