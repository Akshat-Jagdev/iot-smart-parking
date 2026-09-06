# 08 · IoT Smart Parking — Real-Time Occupancy System

A miniature of Dubai's real smart-parking system (Parkin's 5,000+ cameras): sensors publish occupancy over **MQTT**, a backend ingests the stream, and a **WebSocket dashboard** updates live. This is the project that answers the IoT interview question: *"Have you built a real-time IoT pipeline?"*

---

## The problem (why this matters)

Dubai IoT listings (SGS, Fakhruddin, NAFFCO) all ask for the same core: **MQTT, ESP32, Node.js, WebSockets, real-time dashboards**. A portfolio of static web apps doesn't prove those — a live sensor-to-dashboard pipeline does. This project is a direct mirror of a real Dubai system, which is a killer interview story.

---

## The logic (A → Z)

### The MQTT contract (the heart of the system)

Every sensor publishes to a fixed topic with a fixed JSON payload:

```
Topic:   parking/{zone}/{spotId}/state
Payload: { "occupied": true, "timestamp": "2026-09-05T18:30:00Z" }
```

**This contract is the whole design.** The simulator, the backend, and the ESP32 firmware all speak it. That's what makes the system hardware-ready: swap the simulator for a real ESP32 and nothing else changes.

### The pipeline

```
┌──────────────────┐  MQTT publish   ┌──────────────┐  subscribe   ┌──────────────┐
│  Simulator       │ ─────────────► │  MQTT broker │ ◄─────────── │  Node backend│
│  (50 virtual     │  parking/#      │  (aedes)     │              │  (state +    │
│   ESP32 sensors) │                 └──────────────┘              │   history)   │
└──────────────────┘                                              └──────┬───────┘
                                                                           │ REST + WebSocket
                                                                           ▼
                                                              ┌──────────────────────┐
                                                              │  Dashboard           │
                                                              │  (live grid + charts) │
                                                              └──────────────────────┘
```

1. **Simulator** (`simulator.js`) — 50 virtual sensors across 3 zones (Burj Khalifa, Marina, Deira). Each publishes its state every 2s with `retain: true`.
2. **Broker** (`broker.js`) — a real MQTT broker (aedes) running locally. Zero external services.
3. **Backend** (`server.js`) — subscribes to `parking/#`, keeps live state in a `Map`, stores every event in SQLite, and pushes each update to dashboards over WebSocket.
4. **Dashboard** (`public/index.html`) — a live grid of spots (green = free, red = occupied), zone summaries, and an occupancy-rate chart that updates in real time.

### Retained messages (the subtle bug we fixed)

MQTT has a "late subscriber" problem: if the backend subscribes *after* the simulator's first burst, it misses those messages. The fix is **retained messages** — `publish(topic, payload, { retain: true })` makes the broker store the last state per topic, so any new subscriber instantly receives every spot's current state. This is exactly how real IoT systems handle it.

---

## How to run

```bash
cd ~/Desktop/projects/08-iot-smart-parking

# 1. Install (one time)
npm install

# 2. Start the broker
node broker.js
# → MQTT broker running at mqtt://localhost:1883

# 3. In another terminal, start the simulator (50 sensors)
node simulator.js

# 4. In another terminal, start the backend + dashboard
node server.js
# → http://localhost:3000

# 5. Open http://localhost:3000 — spots flip green/red in real time.
```

**Or run the benchmark** (starts broker + backend itself):

```bash
node benchmark.js
```

---

## How to read the output

**The dashboard** shows live occupancy — spots flip color within milliseconds of a sensor update, no page refresh.

**The benchmark:**
```
MQTT end-to-end (publish → broker → backend → ack) — 1000 messages

  avg latency : 27.86ms
  p95 latency : 33.00ms
  throughput  : 22222 msg/s

Result: 1000 messages ingested in 45ms (27.86ms avg round-trip)
```

That's the full round-trip: publish → broker → backend → ack back. **22,000+ messages/sec** ingested, **~28ms** round-trip. The exact numbers depend on your machine.

---

## Going hardware-real (the ESP32)

The `firmware/esp32-parking-sensor.ino` file is a complete Arduino sketch for a real ESP32 + HC-SR04 ultrasonic sensor. It publishes the **exact same topic + payload** as the simulator. To go real:

1. Buy an ESP32 (~$8) and HC-SR04 (~$2).
2. Flash the sketch (set your WiFi + broker address + zone/spot).
3. Run `node broker.js` + `node server.js` — the dashboard now shows your real sensor.

**Zero backend changes.** That's the point of the contract.

---

## The resume bullet (use the real number from your run)

> **Built a smart-parking IoT system (MQTT + WebSocket) mirroring Dubai's Parkin deployment — 50 sensors, real-time occupancy updates in ~28ms round-trip, 22,000+ messages/sec ingested, with ESP32 firmware for hardware deployment.**

---

## File structure

```
08-iot-smart-parking/
├── broker.js            # MQTT broker (aedes) — mqtt://localhost:1883
├── simulator.js         # 50 virtual sensors, retained MQTT messages
├── server.js            # ingestion + state + SQLite history + REST + WebSocket
├── public/
│   └── index.html       # live dashboard (grid + zone summary + rate chart)
├── benchmark.js         # end-to-end latency + throughput
├── firmware/
│   └── esp32-parking-sensor.ino   # real ESP32 firmware (same contract)
├── parking.db           # created at runtime — occupancy history
└── README.md            # this file
```
