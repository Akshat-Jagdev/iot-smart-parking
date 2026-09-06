// server.js — the ingestion + API layer.
//
// Run:  node server.js   →  http://localhost:3000  (dashboard + REST + WebSocket)
//
// Subscribes to parking/# on MQTT, keeps live state of every spot, stores
// occupancy history in SQLite, and pushes every update to connected
// dashboards over WebSocket. REST endpoints serve the current state.

const mqtt = require('mqtt');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { DatabaseSync } = require('node:sqlite');

const MQTT_URL = process.env.MQTT_URL || 'mqtt://localhost:1883';
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'parking.db');

// ---- storage ----------------------------------------------------------------

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    zone     TEXT NOT NULL,
    spot     INTEGER NOT NULL,
    occupied INTEGER NOT NULL,
    ts       TEXT NOT NULL
  );
`);

// ---- live state -------------------------------------------------------------

// key = "zone/spot" → { zone, spot, occupied, timestamp }
const state = new Map();

// ---- MQTT ingestion ---------------------------------------------------------

const mqttClient = mqtt.connect(MQTT_URL);

mqttClient.on('connect', () => {
  mqttClient.subscribe('parking/#');
  console.log(`Backend subscribed to parking/# on ${MQTT_URL}`);
});

mqttClient.on('message', (topic, payload) => {
  const m = topic.match(/^parking\/([^/]+)\/(\d+)\/state$/);
  if (!m) return;
  const [, zone, spotStr] = m;
  const spot = Number(spotStr);
  const data = JSON.parse(payload.toString());

  const key = `${zone}/${spot}`;
  state.set(key, { zone, spot, occupied: data.occupied, timestamp: data.timestamp });

  db.prepare('INSERT INTO events (zone, spot, occupied, ts) VALUES (?, ?, ?, ?)')
    .run(zone, spot, data.occupied ? 1 : 0, data.timestamp);

  broadcast({ type: 'update', key, ...state.get(key) });

  // Benchmark support: ack messages on parking/benchmark/# so the benchmark
  // can measure true end-to-end latency (publish → broker → backend → ack).
  if (topic.startsWith('parking/benchmark/')) {
    mqttClient.publish(`benchmark/ack/${key}`, JSON.stringify({ receivedAt: Date.now(), sentAt: data.sentAt }));
  }
});

// ---- HTTP + WebSocket -------------------------------------------------------

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/spots') {
    return sendJson(res, [...state.values()]);
  }

  if (req.method === 'GET' && url.pathname === '/api/zones') {
    const zones = {};
    for (const s of state.values()) {
      (zones[s.zone] ||= { total: 0, occupied: 0, free: 0 }).total++;
      s.occupied ? zones[s.zone].occupied++ : zones[s.zone].free++;
    }
    return sendJson(res, Object.entries(zones).map(([name, v]) => ({ name, ...v })));
  }

  if (req.method === 'GET' && url.pathname === '/api/summary') {
    const values = [...state.values()];
    const occupied = values.filter((s) => s.occupied).length;
    return sendJson(res, {
      totalSpots: values.length,
      occupied,
      free: values.length - occupied,
      occupancyRate: values.length ? Math.round((occupied / values.length) * 100) : 0,
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/history') {
    const zone = url.searchParams.get('zone');
    const limit = Number(url.searchParams.get('limit') || 200);
    const rows = zone
      ? db.prepare('SELECT * FROM events WHERE zone = ? ORDER BY id DESC LIMIT ?').all(zone, limit)
      : db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT ?').all(limit);
    return sendJson(res, rows);
  }

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
  }

  sendJson(res, 404, { error: 'Not found' });
});

function sendJson(res, body) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const wss = new WebSocketServer({ server });
function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(data);
  }
}

server.listen(PORT, () => {
  console.log(`Smart parking dashboard at http://localhost:${PORT}`);
});
