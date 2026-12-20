import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// The web config is read from REACT_APP_FIREBASE_* variables at build time
// (see .env.example). Nothing is hard-coded here: a build without the
// variables still renders the public pages and shows a setup notice in place
// of the portals instead of crashing.
const config = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const REQUIRED = ["apiKey", "authDomain", "projectId", "appId"];

export const isFirebaseConfigured = REQUIRED.every(
  (key) => typeof config[key] === "string" && config[key].trim() !== ""
);

let auth = null;
let db = null;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { auth, db };
