// esp32-parking-sensor.ino — reference firmware for a REAL parking sensor.
//
// This is the hardware-readiness piece: it publishes the EXACT same MQTT
// topic + payload contract as the simulator, so swapping in real hardware
// requires ZERO backend or dashboard changes.
//
//   Topic:   parking/{zone}/{spotId}/state
//   Payload: { "occupied": true, "timestamp": "..." }
//
// Hardware: ESP32 + HC-SR04 ultrasonic sensor (trigger=13, echo=12).
// Occupancy = object detected closer than 30 cm.
//
// Flash with the Arduino IDE (Board: ESP32 Dev Module). Install the
// PubSubClient library first (Sketch → Include Library → Manage Libraries).

#include <WiFi.h>
#include <PubSubClient.h>

// ---- config ----------------------------------------------------------------
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* MQTT_HOST = "192.168.1.100";   // address of the machine running broker.js
const int   MQTT_PORT = 1883;

const char* ZONE = "burj-khalifa";          // which zone this sensor is in
const int   SPOT  = 1;                      // which spot number

const int TRIGGER_PIN = 13;
const int ECHO_PIN    = 12;
const int PUBLISH_MS  = 2000;               // report every 2 seconds

// ---- setup -----------------------------------------------------------------
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

void setup() {
  Serial.begin(115200);
  pinMode(TRIGGER_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" connected");

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
}

// ---- loop ------------------------------------------------------------------
void loop() {
  if (!mqtt.connected()) {
    mqtt.connect("esp32-parking-sensor");
  }
  mqtt.loop();

  bool occupied = readOccupancy();
  String topic = String("parking/") + ZONE + "/" + SPOT + "/state";
  String payload = "{\"occupied\":" + String(occupied ? "true" : "false") +
                   ",\"timestamp\":\"" + String(millis()) + "\"}";

  mqtt.publish(topic.c_str(), payload.c_str());
  Serial.println(topic + " → " + payload);

  delay(PUBLISH_MS);
}

// ---- ultrasonic distance → occupancy ----------------------------------------
bool readOccupancy() {
  digitalWrite(TRIGGER_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIGGER_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIGGER_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH);
  float cm = duration * 0.034 / 2;
  return cm < 30.0;   // object closer than 30 cm = spot is occupied
}
