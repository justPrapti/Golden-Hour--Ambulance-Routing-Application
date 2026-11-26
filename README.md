# Golden Hour – Mumbai Ambulance Routing & Hospital Pre-Alert (prototype)

Recommends the hospital that is **ready to treat the patient**, not merely the nearest one.
One Next.js app (UI + API routes), SQLite via Prisma, Leaflet/OSM map, OSRM routing. No separate backend.

## Run

```powershell
npm install
npm run dev        # creates the SQLite DB, seeds simulated data, starts http://localhost:3000
npm test           # engine unit tests (node:test)
npm run db:reset   # wipe and re-seed demo data
```

Needs internet for map tiles and OSRM (`OSRM_URL` in `.env`; the public demo server is fair-use only).
If OSRM is unreachable the app falls back to a **labelled straight-line estimate** and says so in the UI.

## Modules → where they live

| # | Module | Location |
|---|--------|----------|
| 1 | Dispatch dashboard | `app/page.js`, `app/api/dashboard` |
| 2 | Emergency registration | `app/cases/new`, `lib/cases.js` |
| 3 | Recommendation engine | `lib/engine/scoring.js` (pure), `lib/engine/requirements.js`, `lib/matching.js` |
| 4 | Hospital readiness | `app/hospitals`, `app/api/hospitals` |
| 5 | Routing & live map | `components/map-inner.jsx`, `lib/routing.js`, `lib/traffic.js` |
| 6* | Pre-alert & transfer | `components/prealert-list.jsx`, `lib/cases.js` (`dispatchCase`, `respondPreAlert`) |

\*The brief was cut off at "Module 6: Hospital…"; it was built as the hospital pre-alert / re-routing workflow suggested by the problem statement. Adjust if Module 6 was something else.

## How matching works

1. **Eliminate**: missing department; no on-duty specialist (severe cases); known-zero ICU bed (severe) / essential equipment; hospital unavailable; no passable route (monsoon/closure); declined earlier.
2. **Score** (weights editable in *Engine & scenarios*, default 25/20/15/10/10/15/5): medical capability, beds, specialist, equipment, readiness, travel time, traffic/road.
3. **Unknown ≠ available**: `null` scores 0 and is flagged; stale data (>20 min) is discounted, lowers confidence and prompts a phone check.
4. **Explain**: per-component points, reasons, flags, why each other hospital was rejected or ranked lower, and a "nearest is not best" callout.
5. **Pre-alert** sends a privacy-minimised summary (age band, condition, ETA; **no name/address/contact**). If the hospital declines, it is excluded, the engine re-ranks and the ambulance is auto-redirected.

To swap in ML later, replace `scoreComponents` in `lib/engine/scoring.js`; inputs/outputs stay the same.

## Real vs simulated (also shown in-app)

* Real: hospital names/approx. locations, OSM roads/tiles, OSRM free-flow routing.
* **Simulated**: beds/ICU/equipment/specialists, traffic congestion, waterlogging/closures, ambulances, hospital responses. Never presented as live.

## Demo script

1. Dashboard → *New emergency* → Cardiac arrest, Critical, pick "Dadar" or click map near Sion.
2. See nearest hospital rejected (no ICU), top 3 with score breakdown, routes + alternatives.
3. *Dispatch & send pre-alert* → open *Pre-alerts* → **Cannot accept** → watch auto-redirect.
4. *Engine & scenarios* → turn on **Monsoon** + **Peak** → register a case from Kurla → routes through flooded areas are rejected/re-routed.
5. *Hospital readiness* → Wockhardt shows unknown data → engine refuses to assume availability.

Decision support only; it never delays an ambulance or overrides clinical judgement.
