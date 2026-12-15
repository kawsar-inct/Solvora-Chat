const w = window;
const S = (w.__fs ||= { docs: new Map(), listeners: new Set(), seq: 1 });

class Timestamp { constructor(ms) { this.ms = ms; } toDate() { return new Date(this.ms); } toMillis() { return this.ms; } }
const SST = { __sst: true };
export const serverTimestamp = () => SST;
export const arrayUnion = (...v) => ({ __op: "union", v });
export const arrayRemove = (...v) => ({ __op: "remove", v });
export const deleteField = () => ({ __op: "delete" });
export class FieldPath { constructor(...s) { this.segments = s; } }

const clone = (x) => (x instanceof Timestamp ? x : Array.isArray(x) ? x.map(clone) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, clone(v)])) : x);
const resolve = (v) => (v && v.__ts ? new Timestamp(v.__ts) : v === SST ? new Timestamp(Date.now() + (w.__skew || 0)) : v && v.__sst ? new Timestamp(Date.now()) : Array.isArray(v) ? v.map(resolve) : v && typeof v === "object" && !(v instanceof Timestamp) && !v.__op ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)])) : v);
const applyOp = (old, v) => v.__op === "union" ? [...new Set([...(old || []), ...v.v])] : v.__op === "remove" ? (old || []).filter((x) => !v.v.includes(x)) : v;
function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (v && v.__op === "delete") { delete out[k]; continue; }
    if (v && v.__op) { out[k] = applyOp(a?.[k], v); continue; }
    out[k] = v && typeof v === "object" && !(v instanceof Timestamp) && !Array.isArray(v) && a?.[k] && typeof a[k] === "object" ? deepMerge(a[k], v) : v;
  }
  return out;
}

export const initializeFirestore = () => ({ mock: true });
export const getFirestore = () => ({ mock: true });
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});

export const collection = (db, path) => ({ type: "col", path });
export const doc = (db, path, ...rest) => {
  const full = [path, ...rest].join("/");
  return { type: "doc", path: full, id: full.split("/").pop() };
};

const parent = (p) => p.split("/").slice(0, -1).join("/");
function notify() { S.listeners.forEach((l) => l.run()); }

export async function addDoc(col, data) {
  const id = "m" + String(S.seq++).padStart(5, "0");
  S.docs.set(`${col.path}/${id}`, { data: resolve(clone(data)), v: 1 });
  setTimeout(notify, 20);
  return { id, path: `${col.path}/${id}` };
}
export async function setDoc(ref, data, opts = {}) {
  const prev = S.docs.get(ref.path);
  const val = resolve(clone(data));
  S.docs.set(ref.path, { data: opts.merge ? deepMerge(prev?.data || {}, val) : val, v: (prev?.v || 0) + 1 });
  setTimeout(notify, 20);
}
export async function updateDoc(ref, ...args) {
  const prev = S.docs.get(ref.path);
  if (!prev) throw Object.assign(new Error("not found"), { code: "not-found" });
  let data = clone(prev.data);
  const apply = (path, value) => {
    let t = data;
    path.slice(0, -1).forEach((k) => { t = t[k] ||= {}; });
    const last = path[path.length - 1];
    if (value && value.__op === "delete") delete t[last];
    else if (value && value.__op === "union") t[last] = [...new Set([...(t[last] || []), ...value.v])];
    else if (value && value.__op === "remove") t[last] = (t[last] || []).filter((x) => !value.v.includes(x));
    else t[last] = resolve(value);
  };
  if (args.length === 1 && typeof args[0] === "object") Object.entries(args[0]).forEach(([k, v]) => apply([k], v));
  else for (let i = 0; i < args.length; i += 2) apply(args[i] instanceof FieldPath ? args[i].segments : String(args[i]).split("."), args[i + 1]);
  S.docs.set(ref.path, { data, v: prev.v + 1 });
  setTimeout(notify, 20);
}
export function writeBatch() {
  const ops = [];
  const b = {
    set(ref, data, opts) { ops.push(() => setDoc(ref, data, opts)); return b; },
    update(ref, ...a) { ops.push(() => updateDoc(ref, ...a)); return b; },
    delete(ref) { ops.push(() => deleteDoc(ref)); return b; },
    async commit() { for (const op of ops) await op(); },
  };
  return b;
}
export async function deleteDoc(ref) { S.docs.delete(ref.path); setTimeout(notify, 20); }

const snapDoc = (path, e) => ({
  id: path.split("/").pop(), ref: { path }, _v: e.v,
  data: () => clone(e.data), metadata: { hasPendingWrites: false, fromCache: false }, exists: () => true,
});
export async function getDoc(ref) {
  const e = S.docs.get(ref.path);
  return e ? snapDoc(ref.path, e) : { exists: () => false, data: () => undefined, id: ref.id };
}

export const where = (f, op, v) => ({ k: "where", f, op, v });
export const orderBy = (f, d = "asc") => ({ k: "order", f, d });
export const limit = (n) => ({ k: "limit", n });
export const startAfter = (s) => ({ k: "after", s });
export const query = (col, ...c) => ({ col, c });

const getField = (data, f) => f.split(".").reduce((a, k) => a?.[k], data);
const val = (x) => (x instanceof Timestamp ? x.ms : x);

function evalQuery(q) {
  const col = q.col || q;
  let rows = [...S.docs.entries()].filter(([p]) => parent(p) === col.path).map(([p, e]) => snapDoc(p, e));
  const cs = q.c || [];
  cs.filter((c) => c.k === "where").forEach((c) => {
    rows = rows.filter((r) => { const v = getField(r.data(), c.f); return c.op === "==" ? v === c.v : c.op === "array-contains" ? Array.isArray(v) && v.includes(c.v) : true; });
  });
  const ord = cs.find((c) => c.k === "order");
  if (ord) {
    rows = rows.filter((r) => getField(r.data(), ord.f) !== undefined);
    rows.sort((a, b) => { const x = val(getField(a.data(), ord.f)), y = val(getField(b.data(), ord.f)); return (x > y ? 1 : x < y ? -1 : 0) * (ord.d === "desc" ? -1 : 1); });
  }
  const after = cs.find((c) => c.k === "after");
  if (after) { const i = rows.findIndex((r) => r.id === after.s.id); if (i >= 0) rows = rows.slice(i + 1); }
  const lim = cs.find((c) => c.k === "limit");
  if (lim) rows = rows.slice(0, lim.n);
  return rows;
}
const wrap = (rows, changes) => ({
  docs: rows, size: rows.length, empty: !rows.length, metadata: { fromCache: false },
  forEach: (fn) => rows.forEach(fn), docChanges: () => changes,
});
export async function getDocs(q) { const r = evalQuery(q); return wrap(r, r.map((d) => ({ type: "added", doc: d }))); }

export function onSnapshot(q, a, b, c) {
  const next = typeof a === "function" ? a : b;
  const err = typeof a === "function" ? b : c;
  if (q.type === "doc") {                       // single-document listener
    let pv = -1;
    const l = { run() {
      const e = S.docs.get(q.path); const v = e ? e.v : 0;
      if (v === pv) return; pv = v;
      next(e ? snapDoc(q.path, e) : { exists: () => false, data: () => undefined, id: q.id, metadata: { hasPendingWrites: false } });
    } };
    S.listeners.add(l); setTimeout(() => l.run(), 10);
    return () => S.listeners.delete(l);
  }
  let prev = new Map();
  const l = {
    run() {
      try {
        const rows = evalQuery(q);
        const changes = [];
        const cur = new Map(rows.map((r) => [r.id, r]));
        rows.forEach((r) => { const p = prev.get(r.id); if (!p) changes.push({ type: "added", doc: r }); else if (p._v !== r._v) changes.push({ type: "modified", doc: r }); });
        prev.forEach((r, id) => { if (!cur.has(id)) changes.push({ type: "removed", doc: r }); });
        const first = prev.size === 0 && !l.sent;
        if (first || changes.length) { l.sent = true; prev = cur; next(wrap(rows, changes)); }
      } catch (e) { err?.(e); }
    },
  };
  S.listeners.add(l);
  setTimeout(() => l.run(), 10);
  return () => S.listeners.delete(l);
}

// test helper
w.__inject = (path, data) => { S.docs.set(path, { data: resolve(data), v: 1 }); notify(); };
w.__notify = notify;
w.__Timestamp = Timestamp;

w.__seedFn?.(w.__inject);
