// failed build file not working properly or needed
require("dotenv").config();
console.log("mqttBridge.js is running...");
console.log("NRF_EMAIL =", process.env.NRF_EMAIL);
console.log("NRF_API_KEY starts with:", process.env.NRF_API_KEY?.slice(0, 6));

const mqtt = require("mqtt");
const admin = require("firebase-admin");
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

// Initialize Firebase Admin
initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const NRF_EMAIL = process.env.NRF_EMAIL;
const NRF_API_KEY = process.env.NRF_API_KEY;

if (!NRF_EMAIL || !NRF_API_KEY) {
  console.error("Missing NRF_EMAIL or NRF_API_KEY in .env file.");
  process.exit(1);
}

const mqttOptions = {
  username: NRF_EMAIL,
  password: NRF_API_KEY,
  clientId: "thingy91-firebase-bridge",
  protocol: "wss",
  port: 443,
  protocolVersion: 4,
  wsOptions: {
    rejectUnauthorized: false // avoids certain TLS validation issues
  }
};


const client = mqtt.connect("wss://mqtt.nrfcloud.com:443/mqtt", mqttOptions);

client.on("connect", () => {
  console.log("MQTT WebSocket connection established!");
  client.subscribe("#", (err) => {
    if (err) {
      console.error("Subscription error:", err);
    } else {
      console.log("📡 Subscribed to device state topic");
    }
  });
});
client.on("reconnect", () => {
  console.log("Attempting to reconnect...");
});

client.on("close", () => {
  console.log("MQTT connection closed");
});

client.on("error", (error) => {
  console.error(" MQTT connection error:", error);
});

client.on("message", async (topic, messageBuffer) => {
  console.log(`Message received on topic: ${topic}`);
  console.log(" RAW MQTT:", messageBuffer.toString());

  try {
    const payload = JSON.parse(messageBuffer.toString());
    const deviceId = topic.split("/")[1];
    const gps = payload.gps;
    const battery = payload.battery;
    const timestamp = payload.ts || new Date().toISOString();

    if (!gps || !gps.v) {
      console.log("Skipped message: No GPS data.");
      return;
    }

    const [lat, lng] = gps.v;
    const fullId = `nrf-${deviceId}`;
    console.log(`Updating Firestore for ${fullId}: (${lat}, ${lng})`);

    const devicesRef = db.collection("devices").where("ephemeralId", "==", fullId);
    const snap = await devicesRef.get();

    if (snap.empty) {
      console.warn(`No matching device with ephemeralId: ${fullId}`);
      return;
    }

    const docId = snap.docs[0].id;
    await db.collection("devices").doc(docId).update({
      lastKnownLocation: { lat, lng },
      battery: battery?.v ? `${battery.v}%` : "Unknown",
      lastSeen: timestamp,
    });

    console.log(`Firestore updated for ${fullId}`);

  } catch (err) {
    console.error("Failed to process message:", err);
  }
});
