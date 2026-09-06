// broker.js — a real MQTT broker (aedes) running locally.
//
// Run:  node broker.js   →  mqtt://localhost:1883
//
// aedes is a production-grade MQTT broker implemented in Node. Bundling it
// means the whole pipeline runs with zero external services. In production
// you'd swap this for Mosquitto (or a cloud broker) — the simulator and
// backend connect via MQTT_URL, so nothing else changes.

const aedes = require('aedes')();
const net = require('net');

const PORT = process.env.MQTT_PORT || 1883;

const server = net.createServer(aedes.handle);
server.listen(PORT, () => {
  console.log(`MQTT broker running at mqtt://localhost:${PORT}`);
});
