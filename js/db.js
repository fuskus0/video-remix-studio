// Almacenamiento persistente en IndexedDB
const DB = (() => {
  const open = new Promise((ok, ko) => {
    const r = indexedDB.open('vrs', 1);
    r.onupgradeneeded = () => ['assets', 'projects'].forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  const run = async (store, mode, fn) => {
    const db = await open;
    return new Promise((ok, ko) => {
      const t = db.transaction(store, mode), q = fn(t.objectStore(store));
      t.oncomplete = () => ok(q.result); t.onabort = () => ko(t.error);
    });
  };
  return {
    all: s => run(s, 'readonly', o => o.getAll()),
    put: (s, v) => run(s, 'readwrite', o => o.put(v)),
    del: (s, id) => run(s, 'readwrite', o => o.delete(id))
  };
})();
