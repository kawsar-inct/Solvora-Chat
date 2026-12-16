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
  usernames: `${BASE}/usernames`,        // unique @handles  (doc id = handle)
  blocks: `${BASE}/blocks`,              // doc id = "<blocker>__<blocked>"
  private: `${BASE}/user_private`,       // owner-only data (phone number)
  userState: `${BASE}/user_state`,       // owner-only: contacts, archived chats, ignored groups
  lookup: `${BASE}/lookup`,              // "e:<email>" / "p:<digits>" -> uid  (find people by exact email / phone)
  groups: `${BASE}/groups`,
  groupMessages: (id) => `${BASE}/groups/${id}/messages`,
  communities: `${BASE}/communities`,
  stories: `${BASE}/stories`,
<<<<<<< HEAD
  reports: `${BASE}/reports`,
  addedBy: `${BASE}/added_by`,           // target uid -> { by: [uids who added them] }
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
};

/**
 * Optional site-wide GIPHY API key (free at https://developers.giphy.com).
 * Leave empty and each user can paste their own key in Settings → Chat,
 * or simply paste GIF links. Keys are not secrets for client-side GIPHY use.
 */
export const GIPHY_API_KEY = "";

export const GLOBAL_ROOM = "global_chat";

export const LIMITS = {
  messageLength: 2000,
  nameLength: 40,
  statusLength: 80,
<<<<<<< HEAD
  pageSize: 30,          // messages loaded in realtime window
=======
  pageSize: 50,          // messages loaded in realtime window
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  olderPageSize: 40,     // messages per "load older" request
  maxImageBytes: 8 * 1024 * 1024, // raw file size accepted before compression
  maxImageDataLength: 700_000,    // compressed data-URL length stored in Firestore
  imageMaxDimension: 1280,
  sendCooldownMs: 400,
  typingThrottleMs: 2500,
  typingExpireMs: 6000,
<<<<<<< HEAD
  heartbeatMs: 150_000,          // ~24 writes/hour per online user (was 80) — keeps Spark's 20K writes/day goes further
  onlineWindowMs: 6 * 60_000,
=======
  heartbeatMs: 45_000,
  onlineWindowMs: 2 * 60_000,
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  groupWindowMs: 5 * 60_000,
  avatarSize: 192,               // px, square, custom profile photo
  avatarMaxDataLength: 38_000,   // data-URL length stored in the profile doc
  gifRecent: 18,
  voiceMaxSec: 90,
  voiceMaxData: 450_000,         // data-URL length of a voice note
  voiceBitrate: 24_000,
  storyTtlMs: 24 * 3_600_000,
  storyImageData: 300_000,
  noteLength: 60,
  storyLength: 400,
  groupName: 40,
  groupDesc: 200,
  groupMax: 256,
  pinsMax: 3,
  aboutLength: 160,
  mentionMax: 10,
<<<<<<< HEAD
  pollQ: 120, pollOpt: 60, pollMaxOptions: 6,
  starredMax: 150,
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
};

/** Themes: `dark` decides the sun/moon toggle + system colours. preview = [bg, surface, text]. */
export const THEMES = {
  light:    { label: "Light",    dark: false, preview: ["#f3f5f9", "#ffffff", "#0f172a"] },
  dark:     { label: "Dark",     dark: true,  preview: ["#0b0f14", "#11171e", "#e8edf3"] },
  midnight: { label: "Midnight", dark: true,  preview: ["#070b17", "#0d1426", "#e6ecfb"] },
  dusk:     { label: "Dusk",     dark: true,  preview: ["#130d1f", "#1a1228", "#efe9fa"] },
  forest:   { label: "Forest",   dark: true,  preview: ["#0a130f", "#0f1b15", "#e6f2ea"] },
  ocean:    { label: "Ocean",    dark: false, preview: ["#eaf4fb", "#ffffff", "#0b2540"] },
  sand:     { label: "Sand",     dark: false, preview: ["#f6f1e7", "#fffdf8", "#2b2417"] },
  rose:     { label: "Rose",     dark: false, preview: ["#fbeff2", "#fffafb", "#3a1420"] },
};

/** Backgrounds for text stories. */
export const STORY_BGS = [
  "linear-gradient(135deg,#10b981,#06b6d4)", "linear-gradient(135deg,#8b5cf6,#d946ef)", "linear-gradient(135deg,#f43f5e,#fb923c)",
  "linear-gradient(135deg,#3b82f6,#6366f1)", "linear-gradient(135deg,#f59e0b,#ef4444)", "linear-gradient(135deg,#111827,#374151)",
];

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

export const ACCENTS = {
  emerald: { label: "Emerald", a: "#10b981", b: "#06b6d4" },
  blue:    { label: "Blue",    a: "#3b82f6", b: "#6366f1" },
  violet:  { label: "Violet",  a: "#8b5cf6", b: "#d946ef" },
  rose:    { label: "Rose",    a: "#f43f5e", b: "#fb923c" },
  amber:   { label: "Amber",   a: "#f59e0b", b: "#ef4444" },
};
