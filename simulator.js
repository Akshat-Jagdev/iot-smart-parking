// simulator.js — 50 virtual parking sensors across 3 zones.
//
// Run:  node simulator.js [spotsPerZone] [intervalMs]
//
// Each sensor publishes to the SAME MQTT topic + payload contract a real
// ESP32 would use:
//
//   Topic:   parking/{zone}/{spotId}/state
//   Payload: { "occupied": true, "timestamp": "2026-09-05T18:30:00Z" }
//
// So swapping in real hardware later = flash the ESP32 firmware (see
// firmware/esp32-parking-sensor.ino) and point it at the same broker.
// The backend and dashboard don't change at all.

const mqtt = require('mqtt');

const MQTT_URL = process.env.MQTT_URL || 'mqtt://localhost:1883';
const SPOTS_PER_ZONE = Number(process.argv[2] || 20);
const INTERVAL_MS = Number(process.argv[3] || 2000);

const ZONES = ['burj-khalifa', 'marina', 'deira'];

// Deterministic PRNG so the demo is reproducible.
let seed = 42;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

const client = mqtt.connect(MQTT_URL);

function publish(zone, spot, occupied) {
  const topic = `parking/${zone}/${spot}/state`;
  const payload = JSON.stringify({ occupied, timestamp: new Date().toISOString() });
  // retain:true → the broker stores the last state per topic, so a backend
  // that subscribes LATER still receives every spot's current state instantly.
  client.publish(topic, payload, { retain: true });
}

client.on('connect', () => {
  console.log(`Simulator connected to ${MQTT_URL}`);
  console.log(`${ZONES.length} zones × ${SPOTS_PER_ZONE} spots = ${ZONES.length * SPOTS_PER_ZONE} sensors, publishing every ${INTERVAL_MS}ms`);

  // Initial state: every spot reports once.
  for (const zone of ZONES) {
    for (let i = 1; i <= SPOTS_PER_ZONE; i++) {
      publish(zone, i, rand() < 0.5);
    }
  }

  // Then random occupancy changes on a schedule.
  setInterval(() => {
    const zone = ZONES[Math.floor(rand() * ZONES.length)];
    const spot = 1 + Math.floor(rand() * SPOTS_PER_ZONE);
    publish(zone, spot, rand() < 0.5);
  }, INTERVAL_MS);
});

client.on('error', (e) => {
  console.error('MQTT error — is the broker running? (node broker.js)');
  console.error(e.message);
  process.exit(1);
});
