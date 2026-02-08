// ScoreCat Analytics — IndexedDB Persistent Storage
// Stores gymnasts, meets, and scores locally on device
(function (global) {
  "use strict";

  const DB_NAME = "scorecat-analytics";
  const DB_VERSION = 1;
  let db = null;

  function open() {
    return new Promise((resolve, reject) => {
      if (db) return resolve(db);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains("gymnasts")) {
          const gs = d.createObjectStore("gymnasts", { keyPath: "id", autoIncrement: true });
          gs.createIndex("name", "name", { unique: false });
          gs.createIndex("level", "level", { unique: false });
          gs.createIndex("gym", "gym", { unique: false });
        }
        if (!d.objectStoreNames.contains("meets")) {
          const ms = d.createObjectStore("meets", { keyPath: "id", autoIncrement: true });
          ms.createIndex("date", "date", { unique: false });
          ms.createIndex("name", "name", { unique: false });
        }
        if (!d.objectStoreNames.contains("scores")) {
          const ss = d.createObjectStore("scores", { keyPath: "id", autoIncrement: true });
          ss.createIndex("gymnastId", "gymnastId", { unique: false });
          ss.createIndex("meetId", "meetId", { unique: false });
          ss.createIndex("date", "date", { unique: false });
        }
        if (!d.objectStoreNames.contains("meta")) {
          d.createObjectStore("meta", { keyPath: "key" });
        }
      };
      req.onsuccess = (e) => { db = e.target.result; resolve(db); };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  function tx(stores, mode) {
    const t = db.transaction(stores, mode);
    return stores.length === 1 ? t.objectStore(stores[0]) : stores.map((s) => t.objectStore(s));
  }

  function getAll(storeName) {
    return new Promise((resolve, reject) => {
      const req = tx([storeName], "readonly").getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function putAll(storeName, items) {
    return new Promise((resolve, reject) => {
      const store = tx([storeName], "readwrite");
      let count = 0;
      for (const item of items) {
        const req = store.put(item);
        req.onsuccess = () => { count++; if (count === items.length) resolve(count); };
        req.onerror = () => reject(req.error);
      }
      if (items.length === 0) resolve(0);
    });
  }

  function clearStore(storeName) {
    return new Promise((resolve, reject) => {
      const req = tx([storeName], "readwrite").clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function getMeta(key) {
    return new Promise((resolve, reject) => {
      const req = tx(["meta"], "readonly").get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  function setMeta(key, value) {
    return new Promise((resolve, reject) => {
      const req = tx(["meta"], "readwrite").put({ key, value });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // ── High-level API ──

  async function saveDataset(gymnasts, meets, scores) {
    await open();
    await clearStore("gymnasts");
    await clearStore("meets");
    await clearStore("scores");
    await putAll("gymnasts", gymnasts);
    await putAll("meets", meets);
    await putAll("scores", scores);
    await setMeta("lastUpdated", new Date().toISOString());
    await setMeta("dataSource", "imported");
  }

  async function appendScores(newGymnasts, newMeets, newScores) {
    await open();
    // Merge: add new gymnasts/meets that don't exist yet
    const existingGymnasts = await getAll("gymnasts");
    const existingMeets = await getAll("meets");
    const existingScores = await getAll("scores");

    const gymnastNames = new Set(existingGymnasts.map((g) => g.name));
    const meetKeys = new Set(existingMeets.map((m) => m.name + "|" + m.date));

    let nextGId = existingGymnasts.length ? Math.max(...existingGymnasts.map((g) => g.id)) + 1 : 1;
    let nextMId = existingMeets.length ? Math.max(...existingMeets.map((m) => m.id)) + 1 : 1;
    let nextSId = existingScores.length ? Math.max(...existingScores.map((s) => s.id)) + 1 : 1;

    const gymnastIdMap = {};
    const meetIdMap = {};

    // Map new gymnasts
    for (const g of newGymnasts) {
      const existing = existingGymnasts.find((eg) => eg.name === g.name && eg.gym === g.gym);
      if (existing) {
        gymnastIdMap[g.id] = existing.id;
      } else {
        const newId = nextGId++;
        gymnastIdMap[g.id] = newId;
        await putAll("gymnasts", [{ ...g, id: newId }]);
      }
    }

    // Map new meets
    for (const m of newMeets) {
      const key = m.name + "|" + m.date;
      const existing = existingMeets.find((em) => em.name === m.name && em.date === m.date);
      if (existing) {
        meetIdMap[m.id] = existing.id;
      } else {
        const newId = nextMId++;
        meetIdMap[m.id] = newId;
        await putAll("meets", [{ ...m, id: newId }]);
      }
    }

    // Add new scores with remapped IDs
    const scoresToAdd = [];
    for (const s of newScores) {
      const gId = gymnastIdMap[s.gymnastId] || s.gymnastId;
      const mId = meetIdMap[s.meetId] || s.meetId;
      // Check for duplicate
      const isDup = existingScores.some(
        (es) => es.gymnastId === gId && es.meetId === mId && es.event === s.event
      );
      if (!isDup) {
        scoresToAdd.push({ ...s, id: nextSId++, gymnastId: gId, meetId: mId });
      }
    }
    if (scoresToAdd.length > 0) {
      await putAll("scores", scoresToAdd);
    }

    await setMeta("lastUpdated", new Date().toISOString());
    return { added: scoresToAdd.length, skipped: newScores.length - scoresToAdd.length };
  }

  async function loadDataset() {
    await open();
    const gymnasts = await getAll("gymnasts");
    const meets = await getAll("meets");
    const scores = await getAll("scores");
    const lastUpdated = await getMeta("lastUpdated");
    const dataSource = await getMeta("dataSource");
    return { gymnasts, meets, scores, lastUpdated, dataSource };
  }

  async function hasStoredData() {
    await open();
    const scores = await getAll("scores");
    return scores.length > 0;
  }

  async function clearAll() {
    await open();
    await clearStore("gymnasts");
    await clearStore("meets");
    await clearStore("scores");
    await setMeta("lastUpdated", null);
    await setMeta("dataSource", null);
  }

  global.ScoreCatDB = {
    open,
    saveDataset,
    appendScores,
    loadDataset,
    hasStoredData,
    clearAll,
    getMeta,
    setMeta,
  };

})(typeof window !== "undefined" ? window : this);
