// firebase.js

import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  initializeAuth,
  getReactNativePersistence
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBumsJfzjb67BZhlR4oJO0GrTPKLNEW7gI",
  authDomain: "untraceaable.firebaseapp.com",
  projectId: "untraceaable",
  storageBucket: "untraceaable.appspot.com",
  messagingSenderId: "837945185254",
  appId: "1:837945185254:web:9c4a957447d1652a00bc27"
};

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth with persistence
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firestore
const db = getFirestore(app);

// Export to use in other files
export { app, auth, db };
