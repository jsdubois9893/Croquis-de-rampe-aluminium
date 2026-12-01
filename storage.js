/* Stockage local durable. Le format est volontairement autonome pour une future migration SharePoint. */
(() => {
  const DB_NAME = 'croquisRampeAluminium';
  const DB_VERSION = 1;
  const STORE = 'drawings';
  const DRAFT_KEY = 'croquis-rampe-draft-v2';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
          store.createIndex('name', 'name');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function run(mode, operation) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        const req = operation(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  }

  const Storage = {
    schemaVersion: 2,
    saveDraft(data) { localStorage.setItem(DRAFT_KEY, JSON.stringify(data)); },
    loadDraft() {
      try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); }
      catch { return null; }
    },
    clearDraft() { localStorage.removeItem(DRAFT_KEY); },
    list() { return run('readonly', store => store.getAll()); },
    get(id) { return run('readonly', store => store.get(id)); },
    put(item) { return run('readwrite', store => store.put(item)); },
    remove(id) { return run('readwrite', store => store.delete(id)); },
    async exportAll() {
      return { app: 'Croquis de rampe aluminium', schemaVersion: 2, exportedAt: new Date().toISOString(), drawings: await this.list() };
    },
    async importAll(payload) {
      if (!payload || !Array.isArray(payload.drawings)) throw new Error('Format de sauvegarde non reconnu.');
      let count = 0;
      for (const drawing of payload.drawings) {
        if (!drawing || !drawing.id || !drawing.data) continue;
        await this.put({ ...drawing, updatedAt: drawing.updatedAt || new Date().toISOString() });
        count++;
      }
      return count;
    }
  };
  window.CroquisStorage = Storage;
})();
