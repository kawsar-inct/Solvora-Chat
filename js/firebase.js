import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, serverTimestamp,
  query, where, orderBy, limit, startAfter, onSnapshot, arrayUnion, arrayRemove, FieldPath, writeBatch, deleteField,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Offline persistence (multi-tab) with a safe fallback.
let _db;
try {
  _db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch (err) {
  console.warn("Persistent cache unavailable, using memory cache.", err);
  _db = getFirestore(app);
}
export const db = _db;

export {
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged,
  collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, serverTimestamp,
  query, where, orderBy, limit, startAfter, onSnapshot, arrayUnion, arrayRemove, FieldPath, writeBatch, deleteField,
};
