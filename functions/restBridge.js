// ... keep all existing imports and setup
require('dotenv').config();
const CryptoJS = require("crypto-js");
const axios = require('axios');
const admin = require('firebase-admin');
const serviceAccount = require("./untraceaable-firebase-adminsdk-fbsvc-12840b7776.json");
const { Timestamp } = require("firebase-admin").firestore;


admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();
const deviceId = process.env.NRF_DEVICE_ID;
const apiKey = process.env.NRF_API_KEY;

function encryptPayload(data, aesKeyHex) {
  try {
    const key = CryptoJS.enc.Hex.parse(aesKeyHex);
    const plaintext = typeof data === 'string' ? data : JSON.stringify(data);
    const encrypted = CryptoJS.AES.encrypt(plaintext, key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    });
    return encrypted.ciphertext.toString(CryptoJS.enc.Hex);
  } catch (err) {
    console.error("Encryption failed:", err);
    return null;
  }
}

console.log("ENV:", {
  NRF_DEVICE_ID: deviceId,
  NRF_API_KEY: apiKey?.slice(0, 6) + "..."
});

if (!deviceId || !apiKey) {
  console.error("Missing NRF_DEVICE_ID or NRF_API_KEY in .env");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${apiKey}`,
  'Content-Type': 'application/json',
};

async function fetchAndUpdate() {
  try {
    console.log("Polling nRF Cloud...");

    const msgRes = await axios.get(
      `https://api.nrfcloud.com/v1/messages?deviceId=${deviceId}&limit=10`,
      { headers }
    );

    const messages = msgRes.data?.items || [];
    let latestGNSS = null;
    let latestBattery = null;

    for (const msg of messages) {
      const appId = msg.message?.appId;
      if (appId === "GNSS" || appId === "GROUND_FIX") latestGNSS = msg;
      if (appId === "BATTERY") latestBattery = msg;
      if (latestGNSS && latestBattery) break;
    }

    const gnssPayload = latestGNSS?.message?.gnss?.data;
    console.dir(latestGNSS, { depth: null });

    const data = latestGNSS?.message?.data;

    if (!data?.lat || !data?.lon) {
      console.warn("No usable GNSS or ground fix data found.");
      return;
    }

    const lat = data.lat;
    const lng = data.lon;
    const battery = latestBattery?.message?.data || "Unknown";
    const gpsTime = new Date();  // use now, not stale cloud timestamp
    const now = new Date();
    const isConnected = now.getTime() - gpsTime.getTime() < 10 * 60 * 1000;

    console.log(`GNSS: (${lat}, ${lng})`);
    console.log(`Battery: ${battery}%`);
    console.log(`Status: ${isConnected ? "Connected" : "Disconnected"}`);

    const devicesRef = db.collection("devices").where("ephemeralId", "==", deviceId);
    const snap = await devicesRef.get();

    if (snap.empty) {
      console.warn(`No matching device found in Firestore for ${deviceId}`);
      return;
    }

    const docRef = snap.docs[0].ref;
    const docData = snap.docs[0].data();
    const aesKey = docData.aesKey;
    const ownerUid = docData.ownerUid;

    if (!ownerUid) {
      console.warn(`Device ${deviceId} is missing ownerUid. Skipping.`);
      return;
    }
    

    if (!aesKey) {
      console.warn(`Device ${deviceId} has no AES key`);
      return;
    }

    // Check user tracking preference
    const userRef = db.collection("users").doc(ownerUid);
    const userSnap = await userRef.get();
    const trackingEnabled = userSnap.exists && userSnap.data().trackingEnabled !== false;

    if (!trackingEnabled) {
      console.log("User has disabled tracking. Skipping GPS update.");
      return;
    }

    const encryptedPayload = encryptPayload(
      JSON.stringify({ lat, lng, battery, ts: gpsTime }),
      aesKey
    );

    await docRef.update({
      encryptedData: encryptedPayload,
      lastKnownLocation: { lat, lng },
      battery: `${battery}%`,
      lastSeen: Timestamp.fromDate(new Date()), 
      status: "Connected", //  if update succeeds, assume connected
    });
    

    console.log(`📡 Firestore updated @ ${now.toLocaleTimeString()}`);

  } catch (err) {
    console.error("Polling error:", err.response?.data || err.message);
  }
}

fetchAndUpdate();
setInterval(fetchAndUpdate, 30000);
