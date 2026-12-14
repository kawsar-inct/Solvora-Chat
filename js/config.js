/**
 * App configuration.
 * The Firebase web config is NOT a secret – access is controlled by
 * Firestore security rules (see /firestore.rules). Do not remove those rules.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyAMkY37hZurx-gxipwJ3Knl4qh3f-rNcAw",
  authDomain: "codeen-chat.firebaseapp.com",
  projectId: "codeen-chat",
  storageBucket: "codeen-chat.firebasestorage.app",
  messagingSenderId: "973975491555",
  appId: "1:973975491555:web:8b2ae20b5d50ce883206d6",
  measurementId: "G-4JHK3QSYRG",
};

export const APP_NAME = "CodeEN Chat";
export const APP_ID = firebaseConfig.projectId;

// Same Firestore layout as the original app, so existing data keeps working.
export const BASE = `artifacts/${APP_ID}/public/data`;
export const PATHS = {
  profiles: `${BASE}/user_profiles`,
  globalMessages: `${BASE}/global_messages`,
  rooms: `${BASE}/private_chats`,
  typing: `${BASE}/typing`,
  roomMessages: (roomId) => `${BASE}/private_chats/${roomId}/messages`,
};

export const GLOBAL_ROOM = "global_chat";

export const LIMITS = {
  messageLength: 2000,
  nameLength: 40,
  statusLength: 80,
  pageSize: 50,          // messages loaded in realtime window
  olderPageSize: 40,     // messages per "load older" request
  maxImageBytes: 8 * 1024 * 1024, // raw file size accepted before compression
  maxImageDataLength: 700_000,    // compressed data-URL length stored in Firestore
  imageMaxDimension: 1280,
  sendCooldownMs: 400,
  typingThrottleMs: 2500,
  typingExpireMs: 6000,
  heartbeatMs: 45_000,
  onlineWindowMs: 2 * 60_000,
  groupWindowMs: 5 * 60_000,
};

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export const ACCENTS = {
  emerald: { label: "Emerald", a: "#10b981", b: "#06b6d4" },
  blue:    { label: "Blue",    a: "#3b82f6", b: "#6366f1" },
  violet:  { label: "Violet",  a: "#8b5cf6", b: "#d946ef" },
  rose:    { label: "Rose",    a: "#f43f5e", b: "#fb923c" },
  amber:   { label: "Amber",   a: "#f59e0b", b: "#ef4444" },
};
