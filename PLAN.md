# 08 · IoT Smart Parking — Real-Time Occupancy System

**The "hire me for IoT" project.**

A miniature of Parkin's real 5,000-camera smart-parking system in Dubai: sensors publish occupancy over **MQTT**, a backend ingests the stream, and a **WebSocket dashboard** updates live. This is the exact stack Dubai IoT listings ask for (MQTT, ESP32, Node, WebSockets, real-time data).

---

## Why this lands the job

Dubai IoT listings (SGS, Fakhruddin, NAFFCO) all ask for the same core: **MQTT, ESP32/Raspberry Pi, Node.js, WebSockets, real-time dashboards, time-series data**. This project proves every one of them — and it's a direct mirror of a real Dubai system (Parkin's smart parking), which is a killer interview story.

---

## What it does

A **smart-parking occupancy system**:

- **Simulated sensors** — 50 parking spots across 3 zones (e.g., "Burj Khalifa", "Marina", "Deira"), each publishing `occupied: true/false` over MQTT on a realistic schedule.
- **Backend** — subscribes to all spots, keeps live state, stores occupancy history, exposes REST + WebSocket.
- **Dashboard** — a live grid of spots (green = free, red = occupied), zone occupancy rates, and an occupancy-over-time chart that updates in real time.

---

## Architecture

```
┌──────────────────┐  MQTT publish   ┌──────────────┐  subscribe   ┌──────────────┐
│  Simulator       │ ─────────────► │  MQTT broker │ ◄─────────── │  Node backend│
│  (50 virtual     │  parking/#      │  (Mosquitto) │              │  (state +    │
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

**A real ESP32 publishes the exact same topic + payload.** The simulator is written to speak this contract, so swapping in real hardware later means flashing the ESP32 firmware (included as a reference file) and pointing it at the same broker — **the backend and dashboard don't change at all.**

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

Resume bullet (fill in real numbers):

> **Built a smart-parking IoT system (MQTT + WebSocket) mirroring Dubai's Parkin deployment — 50 sensors, real-time occupancy updates delivered in <100ms, 1,000+ messages/sec ingested.**

---

## Build phases

1. **Broker + simulator:** Mosquitto running, simulator publishing 50 spots.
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
