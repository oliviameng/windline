# Windline — Codex project handoff
**Owner:** Olivia Xiaodan Meng · Independent applied AI research  
**Project:** Windline / The Invisible City  
**Date:** December 29, 2026 · Pacific time  
**Status:** Feasibility established for regional observations and airport impact; ingestion and urban physics still need validation.

## 1. Mission
Build an open-source, live, physics-grounded virtual wind tunnel for San Francisco and the Bay Area. Make invisible atmospheric forces visible across three scales: the Pacific/Bay regional system, a small urban district, and transportation infrastructure (initially SFO). The experience should feel like a scientific documentary, not a generic weather dashboard.

This follows [Snowline](https://github.com/oliviameng/snowline), an independent avalanche spatial-intelligence project that attracted useful domain-expert feedback. Preserve Snowline as its own project; do not overwrite that repo.

**Research question:** Can an AI system, grounded in current environmental observations and physically computed airflow, rapidly estimate and explain spatial wind conditions, correctly identify uncertainty, and help humans explore the consequences of a changing physical environment?

**Audience:** curious public, scientists, urban planners, transportation researchers, and frontier AI/applied AI hiring teams. This is an educational research prototype, not an operational aviation, navigation, engineering, or public safety product. Keep all work independent of Adobe (public data, personal repo and tools, no confidential data, no implication of employer endorsement).

## 2. What is already known
A research pass on December 29 identified current published data, not just hypothetical sources. Official NWS observation pages reported the following snapshots (local PST; not synchronized and not guaranteed current once Codex starts):

| Station | Sustained wind (mph) | Gust (mph) | Direction | Observation time, Dec 29 |
|---|---:|---:|---|---|
| KSFO — San Francisco International | 35 | 55 | S | 17:56 |
| KHAF — Half Moon Bay | 36 | 49 | S | 17:35 |
| KOAK — Oakland International | 30 | 47 | SE | 17:53 |
| KHWD — Hayward | 29 | 45 | SE | 17:54 |
| KSJC — San Jose International | 30 | 45 | SE | 17:53 |
| KSQL — San Carlos | 22 | 36 | SE | 17:47 |

Source pages: https://forecast.weather.gov/data/obhistory/KSFO.html (replace KSFO with respective station IDs). These are documented research observations, **not live fixtures**. Re-fetch and archive upstream data. NDBC buoy 46026 (37.750 N, 122.838 W; 18 nautical miles offshore) reported 33.0 kt wind and 42.7 kt gust at 16:30 PST; the anemometer height was 4.1 m. Do not compare raw values as identical-height measurements. Source: https://www.ndbc.noaa.gov/station_page.php?station=46026

FAA reported a weather/wind-related traffic management program for SFO with average 199-minute delays for affected arrivals at 14:25 UTC (06:25 PST) December 29. Source: https://www.fly.faa.gov/fly/flyfaa/flyfaaindex?ARPT=SFO&p=1 ; event advisory: https://www.fly.faa.gov/ois/oisedit/adv_oisedit_dis?day=12292026&gdp=129327&gstop=-1&number=65 . This is a historical observation, not a current or flight-specific prediction. It demonstrates a measurable impact and must not be interpreted as causation by any one sensor reading.

**Critical uncertainty:** direct machine-readable requests were not retrievable in the earlier research environment. Current observations were verified via published pages. End-to-end programmatic ingestion, source latency, licensing, actual geometry completeness, CFD and street-level validation remain unverified. Do not claim success until tests pass.

## 3. Data contract and source inventory
Start by testing sources independently and preserving representative raw responses with source URL, retrieval UTC timestamp, observation/model issue time, license/terms, units, coordinates, sensor height, QC flags and checksum. Keep provider attribution. Do not bulk mirror or scrape against provider terms; respect rate limits and cache. Use documented endpoints. Return explicit missing/stale data.

| Priority | Data source and candidate endpoint | Intended use | Status / caveat |
|---|---|---|---|
| P0 | NOAA Aviation Weather API docs https://aviationweather.gov/data/api/ ; test https://aviationweather.gov/api/data/metar?ids=KSFO,KOAK,KSJC,KSQL,KHWD,KHAF&format=json (verify current documented route; some docs show /api/site/metar) | Airport station winds, gusts, direction, visibility, METAR raw text | Published observations verified; API untested. Typical hourly reports and specials; CORS may prohibit direct browser calls; use a server-side fetch/cache. |
| P0 | NWS API https://www.weather.gov/documentation/services-web-api ; https://api.weather.gov/stations/KSFO/observations/latest ; /stations/{id}/observations | Alternate observation feed; current alerts; rolling archive | API untested; NWS notes 7-day recent observations retention. |
| P0 | NOAA NDBC https://www.ndbc.noaa.gov/faq/rt_data_access.shtml ; https://www.ndbc.noaa.gov/data/realtime2/46026.txt ; https://www.ndbc.noaa.gov/station_realtime.php?station=46026 | Offshore boundary-condition observation | Published station verified; 45-day near-real-time flat-file feed documented; test and inspect actual timestamps/quality flags. |
| P0 | NOAA HRRR https://rapidrefresh.noaa.gov/hrrr/ ; https://registry.opendata.aws/noaa-hrrr-pds/ | Regional 10 m U/V and atmospheric model fields; forecast/replay | Documented hourly 3 km model. Verify current availability, load only relevant extent/variables/levels, and retain run time + valid time + lead time. Never label as direct observations. |
| P0 | FAA SFO status page above; https://nasstatus.faa.gov/ | Official airport disruption overlay | Published status verified. Locate supported machine-readable source, verify terms/cadence. If not automatable, provide source link and timestamped manual research snapshot, not a fake live overlay. |
| P1 | NOAA CO-OPS docs https://api.tidesandcurrents.noaa.gov/api/prod ; example https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=wind&station=9414290&date=latest&time_zone=gmt&units=english&format=json&application=Windline | Coastal wind at Golden Gate and other wind-enabled stations | Station 9414290 has enabled wind sensor (https://tidesandcurrents.noaa.gov/stationhome.html?id=9414290). Six-minute met data documented; endpoint untested. Discover additional stations and coverage. |
| P1 | DataSF building footprints https://data.sf.gov/Geographic-Locations-and-Boundaries/Building-Footprints/ynuv-fyni ; https://datasf.org/opendata/ | Actual urban geometry | Inspect current schema, heights, coverage, CRS, license; never assign invented heights without explicit approximation label. |
| P1 | USGS 3DEP https://www.usgs.gov/3d-elevation-program ; NASA Bay Area LiDAR candidate https://wifire-data.sdsc.edu/dataset/nasa-werk-dem-ca-sanfrancisco-1-b23 | Terrain/DSM and geometry QA | Verify acquisition, vertical datum, accuracy, access and license; 1m dataset candidate, not inspected. |
| P1 | SFO runway constraints https://www.flysfo.com/about/airport-operations/policies-regulations/runway-constraints ; verify official runway geometry/headings | Runway-relative components | Verify true bearings against a current authoritative source; do not infer active runway or aircraft limits. |
| P2 | SFO historical operations https://data.sf.gov/Transportation/SFO-Flight-Operations/43zc-xw3x | Retrospective operations analysis | Monthly update, not live; verify granularity and confounders. |
| P2 | Iowa Environmental Mesonet https://mesonet.agron.iastate.edu/request/download.phtml | Historical ASOS/METAR backup | Documented archive; verify terms and actual samples. |
| P2 | NWS/NOAA radar (NEXRAD or MRMS), bridge/urban stations, Caltrans QuickMap | Storm context and later infrastructure studies | Investigate public availability. Radar radial velocity is not a complete near-surface velocity field. No bridge-specific risk inference without data. |

### Normalized observation record
Use a typed schema, UTC ISO-8601, SI internally (m/s), original units retained; UI can switch mph/knots. Fields: provider, stationId, lat, lon, elevationM, anemometerHeightM (nullable), observedAt, fetchedAt, windSpeedMps, windFromDegTrue (nullable), gustMps (nullable), visibilityM (nullable), qualityFlags, sourceUrl, rawRef, provenanceType = observed | forecast | modeled | illustrative. Preserve missing values instead of zero-filling. Wind vector conversion (meteorological from bearing): eastward u = -speed*sin(theta), northward v = -speed*cos(theta). Test wraparound, calm and variable-wind cases.

### Live refresh and historical replay
- Proposed poll intervals: METAR/NWS 5 minutes with cache/deduplication; NDBC/CO-OPS 5–10 minutes; HRRR check on its hourly cycle, respecting actual publishing lag; FAA depends on supported source. Polling is not observation frequency.
- Expose per-source freshness, observed/model time, last successful retrieval, next check and failure state. Use source-aware stale thresholds (initial engineering targets: METAR >90 min, coastal >30 min for high-frequency feeds, HRRR >2 h since latest expected run; revise after measuring outages and provider cadence).
- Backfill the December 27–29 storm if available; capture new upstream records immediately while event is ongoing and preserve raw immutable snapshots. Use source timestamps, not machine clock or synthetic timeline values. Historical replay must never say LIVE.
- If network access is restricted, report the blocker and provide reproducible smoke-test instructions; do not simulate a successful live response.
- No paid APIs, hosted model charges, public deployment, new remote repo, or credentials required without Olivia's approval. Keep secrets out of source.

## 4. Product scope and milestones
### M0 — Data and feasibility gate (first deliverable)
Deliver a working ingestion CLI/service with cached data, station map/list, real measured records, 72-hour replay archive when available, health report and source inventory. Fetch P0 feeds from the target execution/deployment environment; validate JSON/CSV/GRIB schema, units, timestamps, missingness, station coverage, source latency, terms and rate limits. Add parser tests against clearly labeled captured fixtures and opt-in network integration tests. Produce a dated report with source successes, failures, exact sample records and reproducible commands.

**Go:** successful new timestamped observations from multiple independent Bay Area stations plus offshore observations; at least one regional model cycle read correctly; two successive fetches demonstrate refresh/dedup and failure/stale behavior. FAA impact may begin with dated source-linked evidence if automated access remains unavailable. **No-go:** raw ingestion is blocked or unreliable; do not abandon the project, but do not claim live operation or proceed to a live-branded immersive product.

### M1 — Regional + aviation vertical slice
Interactive Bay Area map/3D regional terrain; real station observations, hourly HRRR field (forecast/model), live/replay/experiment modes, timeline with UTC/Pacific timezone, speed/direction/gust labels, provenance. Draw field particles from actual interpolated vector data with explicit interpolation/resolution disclosure. SFO module: map actual runway axes, calculate head/tail/crosswind components from observed winds using consistent true bearings and show official FAA disruption separately. No flight-specific decisions, no active runway guess, no causal claim. Show clear source latency and missingness. Use a small readable station panel for analysis and not a wall of cards.

### M2 — Urban virtual wind tunnel
Choose a compact downtown study area (proposed Financial District/SoMa, roughly 0.5–1 km square; adjust to verified data) with real footprints, heights and terrain. Research appropriate boundary layer/inflow roughness, solver domain extent and mesh quality. Use an established open-source CFD solver (e.g., OpenFOAM) and seek domain-expert review. Run a small steady RANS benchmark with documented turbulence closure, inlet profile, wall treatment, boundary conditions, mesh-convergence and solver residual checks; use physically appropriate baselines. Precompute directional cases, then interpolate or use a validated surrogate for interactive response. Do not imply model resolves individual gust trajectories or real transient turbulence if solver is steady-state. Model scale and uncertainty must be readable; compare against independent station or published wind-tunnel data only when location, height and conditions are compatible. If urban validation data cannot be obtained, call it a research visualization of modeled airflow, not a validated localized wind-risk tool.

### M3 — AI experiment
Make AI substantive, not decorative. Prioritize two separable experiments:
1. A tool-using scientific agent that checks boundary conditions, selects valid workflows, detects inconsistencies and links claims to inputs/outputs. Evaluate against predefined tasks and deterministic rules.
2. Optional physics-grounded surrogate trained on precomputed solver outputs; model class selected by data and compute, not hype. Compare inference latency and error against solver and simple directional interpolation. Hold out wind directions / conditions (and ideally independent event/location observations); avoid leakage. A surrogate's agreement with CFD is not real-world validation. Only implement if sufficient training cases and test data exist.

Evaluate baseline A (unassisted AI reasoning), B (deterministic physics/rules or interpolation), C (tool-grounded AI / validated surrogate with explicit task separation). Define errors before experiments: vector MAE/RMSE, speed error, circular direction error, error by exposure and condition, inference latency, missing-data/abstention accuracy, evidence support and unsupported claims. Report baseline performance and negative findings. Keep AI optional and accessible without proprietary keys in demo mode; distinguish algorithmic interpolation from trained AI.

### M4 — Immersive public experience + film
Art direction: scientific instrument meets architecture and documentary; graphite black, white/matte geometry, cyan flow, restrained amber for noteworthy changes, typography sparse, high legibility and consistent scales. User prefers immersive visuals and real data, not a synthetic dashboard. Performance: interactive camera and timeline, stable frame rate on typical laptop, responsive layout, accessible keyboard controls and reduced-motion option.

Camera/storyboard (~45–55s, final timing flexible):
- 0–7s: Pacific → Bay Area, real storm timestamp and offshore/regional observations; cinematic slow camera.
- 7–20s: dive into downtown, real terrain/buildings, particles advected from computed field, show shelter/acceleration rather than arbitrary visual effects.
- 20–28s: compare two nearby urban viewpoints with matching scale and explicit modeled label.
- 28–40s: fly to SFO; real measured wind, runway-axis projection, published dated transportation impact; no invented motion/aircraft status.
- 40–50s: show actual AI/physics comparison, uncertainty, source evidence; close with Windline — What if you could see the wind?

Render a deterministic, replayable shot from verified event data, with camera keyframes and time-coded source overlays. Include a current live mode demo separately; avoid presenting replay as live. If Urban M2 is unvalidated, label the scene and focus film's quantitative claims elsewhere. Prefer actual app rendering to generative visual effects; optional original sound design only with explicit user direction. Produce original project visuals, no protected footage/music.

## 5. Suggested implementation architecture (adapt to existing repo)
- Inspect repository and instructions first; if empty, propose a lightweight TypeScript web frontend and a Python service/data-processing layer or another justified choice. Use WebGL/Three.js or an equivalent geospatial engine with original visualization, not a clone of another weather product. Do not scaffold a heavyweight stack just to render mockups.
- Conceptual directories: `src/` frontend, `services/ingest/` source adapters/cache, `physics/` solver setup + validation, `data/` manifests and small licensed fixtures (large files ignored), `tests/`, `docs/`, `scripts/`. Adjust to repo conventions.
- Keep datasets, geometry, physical model, AI and visualization separate. Store raw data separately from normalized records and derived model outputs.
- Build deterministic offline replay fixtures from actual captured records, with prominent replay label. No placeholder numbers in production.
- Instrument model/capture versions, run ids, data lineage, timing/error metrics. Expose errors rather than silently substituting stale values. Provide a one-command development setup and run/test documentation.

## 6. Acceptance criteria for a credible public release
- Live ingestion actually runs, automatically updates, and displays real source-specific timestamps and failures.
- At least 72 hours of replay where source history is available; no fabricated gap-filling.
- Regional 3D display is traceable to real vector inputs; geometry and coordinates verified.
- Airport components pass unit/direction tests and aviation impact is explicitly source-attributed.
- Urban scope remains explicitly modeled; solver/reliability tests documented, independent validation status prominent.
- AI claim backed by reproducible experiment, baseline, held-out evaluation and uncertainty reporting; if not achieved, present as physics-only experiment and continue AI research.
- Immersive video is captured from the actual functioning system, not a substitute for it.
- README includes setup, data sources, licenses, research question, limitations, benchmark/results, attribution and clear non-operational disclaimer.

## 7. First request to Codex
Read this handoff and AGENTS.md. Inspect the workspace and network permissions. Execute M0 only: test public sources, capture real responses, implement minimal normalized ingestion with source freshness and replay, run tests, and present a concise feasibility report plus architecture recommendation. **Do not build a glossy dashboard, claim validated CFD, publish, or expand scope before the data gate passes and Olivia reviews the findings.** If blocked by access, produce exact commands and describe what remains unverified. Prioritize scientific integrity and speed to evidence.
