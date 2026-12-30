// Standalone on-device IndexedDB storage for PYQ Analyzer APK (no server needed).
(function () {
  const DB_NAME = "pyq_analyzer_device_db";
  const DB_VER = 1;
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("subjects")) {
          db.createObjectStore("subjects", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("papers")) {
          const ps = db.createObjectStore("papers", { keyPath: "id" });
          ps.createIndex("by_subject", "subjectId", { unique: false });
        }
        if (!db.objectStoreNames.contains("questions")) {
          const qs = db.createObjectStore("questions", { keyPath: "id" });
          qs.createIndex("by_paper", "paperId", { unique: false });
          qs.createIndex("by_subject", "subjectId", { unique: false });
        }
        if (!db.objectStoreNames.contains("groups")) {
          const gs = db.createObjectStore("groups", { keyPath: "id" });
          gs.createIndex("by_subject", "subjectId", { unique: false });
        }
        if (!db.objectStoreNames.contains("pairJudgements")) {
          db.createObjectStore("pairJudgements", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("overrides")) {
          const os = db.createObjectStore("overrides", { keyPath: "id" });
          os.createIndex("by_subject", "subjectId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function getAll(storeName) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function getById(storeName, id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(storeName, "readonly").objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getByIndex(storeName, indexName, value) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db
        .transaction(storeName, "readonly")
        .objectStore(storeName)
        .index(indexName)
        .getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(storeName, record) {
    const db = await openDb();
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(record);
    await txDone(tx);
    return record;
  }

  async function remove(storeName, id) {
    const db = await openDb();
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(id);
    await txDone(tx);
  }

  async function deleteSubjectCascade(subjectId) {
    const papers = await getByIndex("papers", "by_subject", subjectId);
    const questions = await getByIndex("questions", "by_subject", subjectId);
    const groups = await getByIndex("groups", "by_subject", subjectId);
    const overrides = await getByIndex("overrides", "by_subject", subjectId);
    const db = await openDb();
    const tx = db.transaction(
      ["subjects", "papers", "questions", "groups", "overrides"],
      "readwrite"
    );
    tx.objectStore("subjects").delete(subjectId);
    papers.forEach((p) => tx.objectStore("papers").delete(p.id));
    questions.forEach((q) => tx.objectStore("questions").delete(q.id));
    groups.forEach((g) => tx.objectStore("groups").delete(g.id));
    overrides.forEach((o) => tx.objectStore("overrides").delete(o.id));
    await txDone(tx);
  }

  async function deletePaperCascade(paperId) {
    const questions = await getByIndex("questions", "by_paper", paperId);
    const db = await openDb();
    const tx = db.transaction(["papers", "questions"], "readwrite");
    tx.objectStore("papers").delete(paperId);
    questions.forEach((q) => tx.objectStore("questions").delete(q.id));
    await txDone(tx);
  }

  window.PyqDB = {
    getAll,
    getById,
    getByIndex,
    put,
    remove,
    deleteSubjectCascade,
    deletePaperCascade,
  };
})();
