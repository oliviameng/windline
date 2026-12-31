# AGENTS.md — Windline

## Project goal and current scope
Windline is Olivia Xiaodan Meng's independent open-source research experiment: a live, physics-grounded virtual wind tunnel for San Francisco, with regional weather, a small urban district and aviation/transportation context. Read `WINDLINE_HANDOFF.md` for mission, verified December 29, 2026 evidence, source inventory, milestones and acceptance gates. **Start with M0 only** unless Olivia authorizes progression. Snowline is a separate existing project; preserve it.

## Operating rules
- Inspect the existing repository, nested AGENTS.md and environment before editing. Preserve existing work, conventions, and tests. If empty, select the smallest viable implementation; explain major choices and avoid unnecessary dependencies.
- Prioritize data acquisition, provenance, validation and repeatability over UI or speculative features. Start with the real P0 sources in the handoff; validate actual response bodies, not documentation alone. Archive the current event ASAP when access allows.
- Respect source terms, licensing, access controls, authentication, rate limits, cache guidelines, and network restrictions. Never bypass restrictions. No paid services, public deployment, remote repo creation/push, credential exposure, or employer data without explicit approval.
- No fabricated meteorology, incidents, timestamps, geometry, measured velocities, operational statuses, CFD results or AI metrics. Captured data may be replayed only with a conspicuous REPLAY label; synthetic fixtures may exist exclusively in tests and must be unmistakably labeled. Never show fixtures as LIVE. If data access fails, expose failure, preserve last successful timestamp and state the blocker.
- Keep research independent of Adobe: no proprietary data/tools, internal documents, implied endorsement, or unapproved use of employer resources.

## Data and science contract
- Distinguish direct observation, forecast/model, derived physics, AI estimate and illustrative content at every layer. Show source, measured/issued/valid time in UTC (display Pacific time optionally), retrieval time and freshness. Keep raw snapshots immutable and record parser/model version, units, spatial reference, QC metadata, provenance.
- Normalize to SI internally; preserve native units; explicitly convert meteorological "from" bearings into vectors, use true north for runway comparisons and account for sensor heights. Preserve nulls/quality flags; never silently fill missing gusts or direction. Test variable wind, calm wind, wraparound and conversions.
- Live = automatically refreshed upstream observations; do not equate refresh frequency with measurement cadence. Cache and deduplicate; handle missing/stale/partial/error states; do not invent intermediate frames. Clearly mark interpolated model fields and forecast lead time.
- Physics drives rendered particle velocity. No random or artist-authored streamlines presented as computed airflow. Document solver setup, boundary conditions, coordinate transforms, mesh/convergence checks, assumptions and validation status. Steady CFD does not establish instantaneous turbulence or gust extremes.
- Use real public geometry. Explicitly mark missing/approximate heights or terrain. Do not extrapolate sparse station readings into claims of measured street-level winds.
- This is an educational research prototype, not operational aviation, route planning, structural engineering, public safety or emergency guidance. No flight-specific instructions, active runway inference, bridge safety predictions, or claims of causal impact unsupported by evidence. Source-link official disruptions; do not equate correlation with causation.

## AI research integrity
- AI must perform an identifiable tested task (tool orchestration, evidence-grounded explanation, uncertainty/abstention, or trained physics surrogate), not merely generate decorative text. Do not call interpolation a trained AI model.
- Define baseline(s), held-out cases and metrics in advance. Measure accuracy, latency, error by conditions, evidence support, abstention and failure modes. Distinguish solver agreement from independent observational validation. Report negative/null results. Use a deterministic non-AI fallback.
- Do not invent benchmarks or cite unsupported research. Document tools and model/version used, inputs, evaluation and known limitations. Keep optional credentials via environment variables; exclude secrets from repo.

## Engineering and testing
- Separate adapters, normalized records, cache/archive, physical calculations/models, AI and rendering. Maintain typed interfaces and small reproducible test fixtures. Avoid heavy data files in Git; include manifest/source/hash/license and reproducible download instructions.
- Unit-test parsing, UTC conversion, missing data, wind vector conversion, projection, freshness, error handling, source-specific unit changes. Add opt-in network integration checks; make offline tests deterministic. Run tests/lint/build applicable to the repository after changes and report precise failures.
- For M0, document per-source endpoint, response status, sample timestamps, record counts, actual lag/coverage, missingness, licensing and evidence of two sequential retrievals. If blocked, provide exact smoke-test commands and stop short of any live claim.
- README and handoff status: maintain setup/run/test instructions, source attribution, scientific limitations, and what passed/failed. Use a reproducible UTC-timestamped report. Don't overwrite the handoff's historical observations.

## Experience and visual direction (after M0 signoff)
- Map-first immersive scientific experience; graphite, architectural white geometry, cyan velocity particles, sparse amber emphasis. Real data over spectacle. Live, replay and controlled experiment modes must be visually distinct. Keep labels readable and avoid redundant copy/badges.
- Start regional + SFO as quantitative case study; downtown is cinematic centerpiece only after solver and geometry checks. Restrict the first urban domain to a small verified neighborhood. Include source timestamps, units and uncertainty at the relevant scale, keyboard access and reduced motion.
- Cinematic 45–55s film should be captured from actual physics/data visualization, with regional → urban → airport → evidence/AI narrative. No misleading stock/fake footage as simulation. Preserve accurate timestamp and model labels. Do not create or embed copyrighted music; do not add audio unless requested.

## Completion / reporting
At the end of each milestone, summarize files changed, exact tests executed/results, real data actually verified, unverified assumptions/blockers, decisions made without explicit guidance, scope deviations, and the next decision for Olivia. Do not advance past M0 until she reviews evidence. Never claim a live system, validated urban physics or AI performance without corresponding test evidence.
