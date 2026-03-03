/**
 * Firebase Configuration & Initialization
 *
 * This module initializes the Firebase app and exports shared instances
 * of Firebase Auth and Firestore. All Firebase config values are read
 * from environment variables (prefixed with VITE_ so Vite exposes them
 * to client code).
 *
 * To configure: copy .env.example to .env and fill in your Firebase
 * project credentials.
 */

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase — runs once when the module is first imported
const app = initializeApp(firebaseConfig);

// Shared Auth instance used across the app
export const auth = getAuth(app);

// Shared Firestore instance used across the app
export const db = getFirestore(app);

export default app;
