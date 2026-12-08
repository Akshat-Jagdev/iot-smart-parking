// benchmark.js — measures end-to-end MQTT latency and throughput.
//
// Run:  node benchmark.js [messages]   (defaults to 1,000)
//
// Starts the broker + backend, publishes N messages to parking/benchmark/#,
// and measures how long each takes to travel:
//   publish → broker → backend → ack back to the benchmark client.

const { spawn } = require('child_process');
const mqtt = require('mqtt');

const N = Number(process.argv[2] || 1000);
const MQTT_PORT = 1883;
const PORT = 3100;

function start(file, env) {
  const child = spawn('node', [file], { env: { ...process.env, ...env } });
  return new Promise((resolve) => {
    child.stdout.on('data', () => resolve(child));
  });
}

async function main() {
  const broker = await start('broker.js', { MQTT_PORT });
  const server = await start('server.js', {
    MQTT_URL: `mqtt://localhost:${MQTT_PORT}`,
    PORT,
    DB_PATH: ':memory:',
  });

  // Give the backend a moment to subscribe to parking/#.
  await new Promise((r) => setTimeout(r, 500));

  const client = mqtt.connect(`mqtt://localhost:${MQTT_PORT}`);
  await new Promise((r) => client.on('connect', r));

  const latencies = [];
  let received = 0;

  client.subscribe('benchmark/ack/#');
  client.on('message', (topic, payload) => {
    const { receivedAt, sentAt } = JSON.parse(payload.toString());
    latencies.push(receivedAt - sentAt);
    if (++received === N) finish();
  });

  function finish() {
    const wallMs = Date.now() - wallStart;
    const sorted = [...latencies].sort((a, b) => a - b);
    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const p95 = sorted[Math.floor(sorted.length * 0.95)];

    console.log(`\nMQTT end-to-end (publish → broker → backend → ack) — ${N} messages\n`);
    console.log(`  avg latency : ${avg.toFixed(2)}ms`);
    console.log(`  p95 latency : ${p95.toFixed(2)}ms`);
    console.log(`  throughput  : ${Math.round((N / wallMs) * 1000)} msg/s`);
    console.log(`\nResult: ${N} messages ingested in ${wallMs}ms (${avg.toFixed(2)}ms avg publish→backend)`);

    client.end();
    broker.kill();
    server.kill();
    process.exit(0);
  }

  // Publish N messages as fast as the client will queue them.
  const wallStart = Date.now();
  for (let i = 0; i < N; i++) {
    client.publish(`parking/benchmark/${i}/state`, JSON.stringify({
      occupied: i % 2 === 0,
      timestamp: new Date().toISOString(),
      sentAt: Date.now(),
    }));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
