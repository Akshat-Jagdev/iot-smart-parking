# 08 · IoT Smart Parking — Real-Time Occupancy System

**IoT pipeline project (planning notes, written before the build; targets are not results).**

Goal: an MQTT → Node.js → WebSocket pipeline with simulated parking sensors. No Raspberry Pi is used.

---

## What it does

A **smart-parking occupancy system**:

- **Simulated sensors** — 60 parking spots across 3 zones (e.g., "Burj Khalifa", "Marina", "Deira"), each publishing `occupied: true/false` over MQTT on a realistic schedule.
- **Backend** — subscribes to all spots, keeps live state, stores occupancy history, exposes REST + WebSocket.
- **Dashboard** — a live grid of spots (green = free, red = occupied), zone occupancy rates, and an occupancy-over-time chart that updates in real time.

---

## Architecture

```
┌──────────────────┐  MQTT publish   ┌──────────────┐  subscribe   ┌──────────────┐
│  Simulator       │ ─────────────► │  MQTT broker │ ◄─────────── │  Node backend│
│  (60 virtual     │  parking/#      │  (Mosquitto) │              │  (state +    │
│   ESP32 sensors) │                 └──────────────┘              │   history)   │
└──────────────────┘                                              └──────┬───────┘
                                                                           │ REST + WebSocket
                                                                           ▼
                                                              ┌──────────────────────┐
                                                              │  React dashboard      │
                                                              │  (live grid + charts) │
                                                              └──────────────────────┘
```

---

## The MQTT contract (this is the hardware-readiness key)

Every sensor publishes to a fixed topic with a fixed JSON payload:

```
Topic:   parking/{zone}/{spotId}/state
Payload: { "occupied": true, "timestamp": "2026-09-05T18:30:00Z" }
```

The included ESP32 sketch targets the same topic and payload. It has not been flashed or tested on hardware.

---

## Tech stack

- **MQTT broker:** Mosquitto (via Docker or `brew install mosquitto`). Fallback: a free public broker for a zero-install demo.
- **Simulator:** Node.js, `mqtt` npm package, deterministic PRNG (reproducible demo).
- **Backend:** Node.js, `mqtt` + `ws` (WebSocket) + `node:sqlite` for occupancy history.
- **Dashboard:** plain HTML + Chart.js (same pattern as project 06), WebSocket for live updates.

---

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/spots` | all spots + current state |
| GET | `/api/zones` | per-zone occupancy summary |
| GET | `/api/history?zone=X` | occupancy rate over time |
| GET | `/api/summary` | KPIs (total spots, free, occupied, rate) |
| WS | `/ws` | live spot updates (pushed on every MQTT message) |

---

## The quantifiable metric

- **End-to-end latency:** measure MQTT publish → WebSocket delivery. Target **<100ms**.
- **Throughput:** simulator can publish **1,000+ messages/sec**; backend keeps up.
- **History:** occupancy data stored and queryable (time-series pattern).

---

## Build phases

1. **Broker + simulator:** Mosquitto running, simulator publishing 60 spots.
2. **Backend:** subscribe, maintain state, REST endpoints, WebSocket broadcast.
3. **Dashboard:** live grid + zone summary + history chart.
4. **Benchmark + polish:** latency/throughput benchmark, README A-Z, ESP32 reference firmware file.

---

## Acceptance criteria ("done")

- [ ] Simulator runs → dashboard shows spots flipping green/red in real time.
- [ ] WebSocket updates arrive without page refresh.
- [ ] `node benchmark.js` prints sub-100ms end-to-end latency.
- [ ] README explains MQTT, the topic contract, and how to swap in a real ESP32.
- [ ] ESP32 firmware reference file included (Arduino sketch, same topic contract).
