# Are We KSA?

An offline-capable design sandbox for Kitten Space Agency progression. Use a specific rocket, technology state and departure window to test whether a proposed mission has a plausible solution. The site generates no game plugins. All part ratings, unlock costs, sample missions and mod availability are design assumptions. The default solar system uses Core data.

## Run

Use Node 24.23 or later on the Node 24 line. From this repository run

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:browser
npm run preview
```

Dev and preview both use loopback. Stop one before starting the other. Serve the generated `dist/` at the site root over HTTP. Astro renders the committed catalog at build time. React hydrates it for local simulation, with Monaco and its workers loaded on demand. No external schema requests, backend, account or game installation are needed. The browser test uses installed Chrome via Playwright Core. Set `BROWSER_CHANNEL=msedge` to use Edge.

## GitHub Pages

[Open the published planner](https://meow.science.fail/are-we-ksa-plan/). Pushes to `main` run the model tests, build Astro at the Pages project path, run the Chrome checks there and deploy only `dist/`. The workflow also supports manual runs from GitHub Actions. To reproduce the deployment locally, set `PAGES_URL=https://meow.science.fail/are-we-ksa-plan/` in the environment for both the build and browser test. Leave it unset for the normal local root.

## Try a design review

1. Start with **Lunar Rover** in Solar System and Lunar program. Expand the flight plan to see how each burn pays for each leg. Add 1,000 kg of cargo under Rocket design, inspect the shortfall and reset.
2. Set Mobility to 0 under Research levels. The rocket still has performance figures, but the rover cannot be built. Choose a preset to reset points, completions, previews and design overrides. Manual levels are free for sandbox experiments.
3. Choose New program to test progression. Complete First Flight and Orbital Insertion. Spend 40 SP on Electrics II, complete Lunar Flyby, then buy Engines II, Fuel tanks II and Science II. Complete Lunar Survey, buy Structures II and Mobility I and fly Lunar Rover. Rewards can be claimed once per run. This is one affordable path. Other spending orders can dead-end.
4. Select All research and **Red Frontier**. Enable the planned sample analysis feature under Features. Compare the full-scale shortfall with Compact Sol. Under Systems, try a fixed departure by clearing the synodic search and setting search days to 0. Change the start day to see the alignment, required burns and arrival date change.
5. Edit a file in Data editor. Monaco uses the Red Hat YAML language service through `monaco-yaml` for schema hints and diagnostics. Ctrl+Space requests completions. The shared pipeline checks cross-file references. Invalid drafts leave the applied catalog intact. Apply saves the YAML set in local storage and resets career and rocket edits. Drafts and play state live in memory. Download changed YAML files to bring them into source control. Restore defaults clears the saved override.

## Authoring model

Each document in [data](data) has a matching JSON Schema in [schemas](schemas). Keep stable IDs across upgrades.

| Document | Responsibility |
| --- | --- |
| systems | Full source systems or scaled variants. Each run selects one system and one home body. |
| features | Stable capability IDs, research gates and providers. Core and mod are assumed present. Planned requires explicit preview. |
| research | Independent cumulative branches, costs for successive tiers and complete scenario presets. Zero locks the branch. |
| parts | One tagged union for engines, tanks, hardware, instruments, drives and antennas. Provenance differentiates game assets, asset-only additions and code-backed parts. |
| vehicles | Ordered stage templates and optional identical parallel boosters. Engines and tanks are referenced by part ID. |
| missions | Target body ID, flight profile, altitudes, science reward, feature IDs, equipment role counts, raw cargo and candidate stacks in preference order. |

A gameplay feature answers whether an action is implemented. Research gates access separately. A part supplies a physical capability with mass. For example, rover physics enables motion while wheel, motor and suspension roles say what must be carried. When Core replaces a polyfill, switch its feature provider to `core`, retain the ID, migrate any replacement part ratings and rerun the tests. Keep or remove the unlock gate as a separate balance decision.

An instrument produces one result per unit. The planner selects the lightest fitting unlocked item per role, sizes storage after instruments and checks antenna range at arrival. A forced selection can fail. All equipment stays aboard through descent except zero-mass ground hardware. The model assumes an available link at the rated bit rate. It omits terrain, occlusion, power, relay geometry, experiment timing and physical fit.

Feasible means at least one tested design passes the stated checks. A manual design takes priority until reset. Locked identifies feature or equipment gaps. Shortfall identifies performance or configuration failures. Unavailable identifies an unresolved or unsupported route. A negative result does not rule out a more creative solution.

## Solar systems and dates

The default `Sol` comes from KSA build `2026.12.7.6067`. The Core files are `SolSystem.xml`, `Astronomicals.xml` and `SolSystemAstronomicals.xml`. The 55 body IDs follow Core order. The import preserves the applicable `ParentBody`, `Orbit`, `Rotation`, `MeanRadius`, `Mass` and physical sea-level pressure elements and their attribute names and units. Terrain, textures and other rendering assets are omitted. Epoch JD 2461009.5 comes from the XML ephemeris comments. The calendar displays this as 2025-11-30 00:00 UTC without time-scale corrections. Absent periapsis times mean epoch zero. Unit factors follow the local game references for mass, distance and universe time.

To refresh from a different build without overwriting the catalog, run

```sh
node --import tsx scripts/import-core.ts ../ksa-game-assemblies/current/Content/Core candidate.yaml
```

Review the epoch and diff before adopting it. With no arguments the importer rewrites the entire systems file, including the example variant.

For a new system, append a full definition with a unique Id, DisplayName.Value, epochJD, HomeBody and Bodies. Use one root, acyclic parent references and masses for all gravitational parents. A mission's case-sensitive targetId must exist in at least one system. If a selected system lacks it, only that route becomes unavailable. The schema accepts the orbital fields used in this Core snapshot. For a quick scale experiment append a variant like this one.

```yaml
- Id: Intermediate
  DisplayName: { Value: Intermediate Sol }
  BasedOn: Sol
  Scale: 0.55
```

Scale multiplies lengths including parking and target altitudes by s, mass by s² and periods and periapsis times by √s. Surface gravity and initial phase are preserved. Ideal orbital speeds scale by √s. Engine ratings, pressure and vehicle masses stay unchanged. Compact Sol at 0.4 is an editable trial value.

## Calculation boundaries

- [Orbits](src/core/orbits.ts) propagates bound Keplerian elements in SI units with the parent's mass. The planner samples zero-revolution prograde Lambert transfers between siblings in a common frame, then refines the lowest combined injection and capture cost. The default departure range is one synodic period capped at ten years. Flight times center on the half-ellipse estimate. The sampled minimum can miss better trajectories. Approximate equatorial frame rotation is relevant for inclined parents. The plot projects the resulting conic onto the reference plane.
- [Routes](src/core/routes.ts) uses patched conics and impulsive burns. A home moon uses a freely oriented transfer ellipse iterated to intersect the moving moon at apoapsis. A flyby omits capture. Landing adds deorbit and braking with a 10% allowance. Direct routes cover the home body, its bound moons and sibling planets. Other planets' moons, unbound visitors, multi-hop assists and n-body effects are outside this pass. Missing masses are never fabricated for capture.
- Launch assumes equatorial prograde flight. The ascent budget combines an ideal climb and circularization, rotation credit and losses of 18% of circular speed plus up to 5% for atmosphere. Suborbital flights use a radial climb with a separate loss allowance. These are balance estimates. Flight dates describe the transfer leg, excluding ascent and parking delays.
- [Rocket simulation](src/core/flight.ts) uses Δv = effective exhaust speed × ln(wet mass / burnout mass), with fixed mass flow derived from vacuum thrust and Isp. Pressure interpolates sea-level and vacuum performance over a simplified elapsed-time curve. Thrust and mass flows sum during parallel firing. The core consumes fuel before booster separation. Dry booster and stage masses drop between burns. The limiting propellant sets usable fuel. Unused reactants stay aboard until separation.
- Launch and early ascent burn starts must exceed local TWR 1. Boosters that outlast the core are unsupported. The final stage must handle descent alone. Surplus earlier capacity may be discarded and excluded from the usable reserve. Full burn summaries show potential capacity. No crossfeed, throttle constraints, trajectory optimization, thermal limits, structural loads, detailed drag or terrain are modeled. Results have not been calibrated against in-game flights.

## Headless use

```sh
npm run plan
npm run plan -- "Science II" Compact
node --import tsx scripts/plan.ts --stdin < scenario.json
```

In PowerShell use `Get-Content -Raw scenario.json | node --import tsx scripts/plan.ts --stdin`. Export scenario JSON from the site to reproduce applied data, levels, system, window, previews and per-mission design overrides. The file excludes rewards already claimed.

[plan](src/core/plan.ts) accepts a JSON object containing data, scenario and optional designs. The data keys match the YAML filenames without extensions. [Progression](src/core/progression.ts) exposes pure tree, start, research and complete operations. Parsing, CLI file reads, browser storage and UI bindings are separate from the calculations. Shared controls in [kit.tsx](src/ui/kit.tsx) wrap React Aria Components. Styling lives in [style.css](src/ui/style.css). Monaco is pinned for compatibility with the worker interface used by monaco-yaml.

Model tests include analytic vacuum burns, concurrent staging, propellant limits, unlock progression, date sensitivity, scale invariants, circular Lambert cases and an independent two-body integration of a Mars transfer. Browser tests exercise the built output, including worker diagnostics and completions, regeneration and persistence.
