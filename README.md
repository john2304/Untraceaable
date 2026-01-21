Untraceable: A Privacy-Centric Personal Tracking System with Stalker Detection

This project is the culmination of my Honours Dissertation, focused on developing a **privacy-first personal tracking system** that allows users to monitor Bluetooth-based devices like the Nordic Thingy:91 while detecting potential stalking behavior — all with strong encryption, user control, and GDPR-conscious design.

The system integrates:

-**Encrypted BLE + GNSS tracking**
-**Real-time location updates with Firestore**
-**Panic alert functionality (via SMS)**
-**REST-based nRF Cloud polling**
-**React Native app (Expo) for user interface**
-**Firebase for user/device management**

---

GETTING STARTED
set up the enviroment by placing your Firebase admin SDK JSON in functions/untraceaable-firebase-adminsdk-xxx.json

open terminal and run npx expo start

in a secondary terminal run 
cd functions
cd node restBridge.js

Requirements 
Node.js (v18+)
there is a full requirements.txt file for ease

npx expo (install via npm install -g expo-cli)

Firebase project set up

nRF Cloud account

A Nordic Thingy:91 device with GNSS-enabled firmware

A .env file containing:

env
Copy
Edit
NRF_API_KEY=your_nrf_cloud_api_key
NRF_DEVICE_ID=nrf-xxxxxxxxxxxxxxx
NRF_EMAIL=your@email.com

Supported Device: Nordic Thingy:91
Ensure the device:

Is flashed with GNSS-enabled firmware (e.g., Asset Tracker v2)

Has JITP certs provisioned and connected to nRF Cloud

Publishes GNSS or GROUND_FIX messages regularly

Panic Alerts
Users can define an emergency contact in the Settings screen. Pressing the Panic Button on a device page sends:

Device name + battery

Status (Connected/Disconnected)

Last known location (with reverse-geocoded address)

Timestamp + user email

Sent via native SMS using expo-sms

Security and Privacy
All GNSS telemetry is encrypted using AES in ECB mode with PKCS#7 padding.

Each device uses a unique 32-character AES key stored only in Firestore.

Users can opt out of tracking at any time via the app (respecting GDPR principles).

Dissertation Info
Title:
Untraceable: Building a Privacy-Centric Personal Tracking System with Stalker Detection

University: Edinburgh Napier University
Supervisor: Saima Rafi
Submission: April 2025

Acknowledgements
Huge thanks to:

My supervisor, Saima Rafi, for invaluable support.

The Nordic and Firebase teams for their excellent developer tooling.

My friends and testers for their patience during panic testing!

## Project Structure

```bash
untraceable-app/
├── assets/
├── components/
├── functions/
│   ├── restBridge.js         # Polls nRF Cloud and updates Firestore
│   └── untraceaable-firebase-adminsdk-xxx.json
├── hooks/
├── screens/
│   ├── HomeScreen.js
│   ├── DeviceDetailsScreen.js
│   └── SettingsScreen.js
├── utils/
│   └── encryption.js         # AES payload encryption/decryption
├── App.js
├── firebase.js
├── .env
└── README.md (you're here!)
