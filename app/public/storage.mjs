const open = new Promise((resolve, reject) => {
  const request = indexedDB.open('saathi-field-register', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('items');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function transaction(mode, run) {
  const db = await open;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('items', mode);
    const request = run(tx.objectStore('items'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
export const get = (key) => transaction('readonly', (s) => s.get(key));
export const put = (key, value) => transaction('readwrite', (s) => s.put(value, key));
export const remove = (key) => transaction('readwrite', (s) => s.delete(key));
export async function items(prefix) {
  const range = IDBKeyRange.bound(prefix, prefix + '\uffff');
  return transaction('readonly', (s) => s.getAll(range));
}

export const confirmLocal = (key, visit, source) =>
  transaction('readwrite', (store) => {
    if (source) store.delete(source);
    return store.put(visit, key);
  });
