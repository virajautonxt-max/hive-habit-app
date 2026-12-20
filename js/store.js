// js/store.js — IndexedDB persistence of the §3 data model, plus JSON export/import.

import { uid } from './util.js';

const DB_NAME = 'hive';
const STORE = 'kv';
const KEY = 'state';

export function newId(prefix = 'id') {
  return uid(prefix);
}

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadState() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const rq = tx.objectStore(STORE).get(KEY);
      rq.onsuccess = () => resolve(rq.result || null);
      rq.onerror = () => reject(rq.error);
    });
  } catch (e) {
    return null;
  }
}

export async function saveState(state) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(state, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    return false;
  }
}

export function exportState(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hive-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importState(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        resolve(normalizeState(obj));
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function normalizeState(obj) {
  const base = {
    version: 1,
    setup: { complete: false },
    directions: [],
    habits: [],
    badHabits: [],
    anchors: [],
    workWindow: null,
    goingOut: [],
    rewards: [],
    redemptions: [],
    logs: [],
    plans: [],
    tasks: [],
    dayStates: [],
    blocks: [],
    focusPrefs: { default_minutes: 25, link_habit_id: null },
    weeklyReviews: [],
    scoringConfig: null,
    pendingChanges: [],
    settings: {},
    recentIcons: [],
    featuredRewardId: null,
  };
  return { ...base, ...(obj || {}) };
}

export function emptyState() {
  return normalizeState(null);
}
