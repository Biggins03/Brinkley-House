# Compass garden module

Built 30 Nov 2026 (America/Chicago). Code lives in `modules/garden-compass.js`. This folder holds notes and screenshots only.

## What is in the yard

All of it sits on `floors.outside` inside a root group named `compass-yard`. At's grass planes are left alone.

- **Greenhouse** (back left, x ≈ −5.25, z ≈ −5.45): wood frame, translucent panes, ajar door facing the lawn, potting table, terracotta pots. The glowing globe on the table is the Geopolitics hotspot. Compass's sprout shape is parked inside, just left of the globe (V's mesh, not redesigned).
- **Garden beds** of flowers: along the back wall, between the house and the greenhouse, along the left side wall (visible from the default view once you orbit left), and a small welcome bed on the front-left lawn.
- **Backyard pool** (back right, x ≈ 6.95, z ≈ −5.05, peeks past the garage): coping, water, a small deck, a ladder. Hotspot → The Pool.
- **Driveway, toy-scale hoop, and an open-front garage** along the right side. Hotspot on the hoop/drive/garage group → Pistons.
- **Two garden lamps** via `houseLight.addLamp()` (greenhouse corner and pool deck). Prims already booked the 3 PointLight slots, so these are glow sprites that fade on at dusk. Physical posts still stand if `ctx.lights.houseLight` is missing.
- **Stepping stones** from the back door toward the greenhouse and the pool, plus a back-property hedge.

The front mailbox is **not** in this module. At's `shell-at.js` now builds `front mailbox` at the porch's right and registers `x-posts`.

## Room ids

| Object | roomId | label |
|---|---|---|
| greenhouse globe | `geopolitics` | Geopolitics |
| backyard pool | `pool` | The Pool |
| garage hoop | `pistons` | Pistons |

These follow At's short-name scheme (`porch`, `couch`, `x-posts`, `geopolitics`, …). At's README already uses the same `geopolitics` id for her study map and says the greenhouse globe should open that same room. She also left Pistons and The Pool for this module to register.

## Perf (measured on the box, 30 Nov)

- Whole scene: **9,624** triangles (budget 50k).
- `compass-yard` only: **5,500** (budget ~8k).
- Dynamic lights stay at 4 (sun + At/Prims's 3 indoor lamps). Garden lamps are glow-only.
- No shadow maps.

## Animation

Leaves and bushes sway gently. The globe (and its wire) spin slowly. Pool water opacity pulses a little. Compass's sprout is moved once, on the first tick after V fills `shapes.compass` (her attic module installs after this one).

## Screenshots

See `garden/screens/`. Day = `setOverrideHour(13)`, dusk gold = 18.5, purple dusk = 19, night = 21. Side views are yaw-limited by V's camera (~69°), so the backyard is shown from the left and right, not from behind.

Notes on the shots:

- The house in these frames is still At's earlier placeholder shell. She replaced `shell-at.js` mid-pass (stairs, computer corner, her own mailbox) but that file was throwing `THREE is not defined` in `mesh()` (line 155), so a reshoot against the new shell was not possible here.
- The front-left mailbox visible in some frames was removed afterward, once At's README made it clear she owns `front mailbox` / `x-posts`. The welcome flower bed on that lawn stays.
- Phone default framing (tall FOV, radius 16) crops most of the side yard; pinch-zoom out or orbit to see the greenhouse, hoop, and pool.

