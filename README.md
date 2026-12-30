# IoT Smart Parking — Real-Time Occupancy System

A smart-parking demo: simulated sensors publish occupancy over **MQTT**, a backend ingests the stream, and a **WebSocket dashboard** updates live.

![Dashboard showing 60 parking spots in three zones, coloured by occupancy](docs/dashboard.webp)

*60 simulated sensors, running locally.*

---

## How it works

### The MQTT contract (the heart of the system)

Every sensor publishes to a fixed topic with a fixed JSON payload:

```
Topic:   parking/{zone}/{spotId}/state
Payload: { "occupied": true, "timestamp": "2026-09-05T18:30:00Z" }
```

**This contract is the whole design.** The simulator, the backend, and the ESP32 firmware all speak it. The aim is that a real ESP32 can replace the simulator without backend changes. That has not been tried on hardware.

### The pipeline

```
┌──────────────────┐  MQTT publish   ┌──────────────┐  subscribe   ┌──────────────┐
│  Simulator       │ ─────────────► │  MQTT broker │ ◄─────────── │  Node backend│
│  (60 virtual     │  parking/#      │  (aedes)     │              │  (state +    │
│   ESP32 sensors) │                 └──────────────┘              │   history)   │
└──────────────────┘                                              └──────┬───────┘
                                                                           │ REST + WebSocket
                                                                           ▼
                                                              ┌──────────────────────┐
                                                              │  Dashboard           │
                                                              │  (live grid + charts) │
                                                              └──────────────────────┘
```

1. **Simulator** (`simulator.js`) — 60 virtual sensors across 3 zones (Burj Khalifa, Marina, Deira). Each publishes its state every 2s with `retain: true`.
2. **Broker** (`broker.js`) — a real MQTT broker (aedes) running locally. Zero external services.
3. **Backend** (`server.js`) — subscribes to `parking/#`, keeps live state in a `Map`, stores every event in SQLite, and pushes each update to dashboards over WebSocket.
4. **Dashboard** (`public/index.html`) — a live grid of spots (green = free, red = occupied), zone summaries, and an occupancy-rate chart that updates in real time.

### Retained messages

MQTT has a "late subscriber" problem: if the backend subscribes *after* the simulator's first burst, it misses those messages. The fix is **retained messages** — `publish(topic, payload, { retain: true })` makes the broker store the last state per topic, so any new subscriber instantly receives every spot's current state.

---

## How to run

```bash
git clone https://github.com/Akshat-Jagdev/iot-smart-parking.git
cd iot-smart-parking

# 1. Install (one time)
npm install

# 2. Start the broker
node broker.js
# → MQTT broker running at mqtt://localhost:1883

# 3. In another terminal, start the simulator (60 sensors)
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

**The dashboard** shows live occupancy — spots change color as updates arrive, no page refresh.

**The benchmark:**
```
MQTT end-to-end (publish → broker → backend → ack) — 1000 messages

  avg latency : 27.86ms
  p95 latency : 33.00ms
  throughput  : 22222 msg/s

Result: 1000 messages ingested in 45ms (27.86ms avg publish→backend)
```

The latency is publish → broker → backend (timestamped on arrival), although the script labels it round-trip. It is a single 1,000-message burst on one machine with an in-memory database, not sustained load. Numbers vary by machine.

---

## ESP32 sketch (untested)

The `firmware/esp32-parking-sensor.ino` file is an Arduino sketch for an ESP32 + HC-SR04 ultrasonic sensor. It publishes the **exact same topic + payload** as the simulator. It has not been flashed or tested on hardware. To try it:

1. Buy an ESP32 (~$8) and HC-SR04 (~$2).
2. Flash the sketch (set your WiFi + broker address + zone/spot).
3. Run `node broker.js` + `node server.js` — the dashboard should then show your sensor.

---

## File structure

```
iot-smart-parking/
├── broker.js            # MQTT broker (aedes) — mqtt://localhost:1883
├── simulator.js         # 60 virtual sensors, retained MQTT messages
├── server.js            # ingestion + state + SQLite history + REST + WebSocket
├── public/
│   └── index.html       # live dashboard (grid + zone summary + rate chart)
├── benchmark.js         # end-to-end latency + throughput
├── firmware/
│   └── esp32-parking-sensor.ino   # ESP32 sketch, untested on hardware (same contract)
├── parking.db           # created at runtime — occupancy history
└── README.md            # this file
```
