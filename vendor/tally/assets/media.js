/* Tally media: the photos and videos added to notes. A note keeps only a list of
   { id, type, name }; the files themselves live in this device's IndexedDB and,
   when someone is signed in, in their folder of the 'tally-media' storage bucket,
   so another device fetches a file the first time it shows it. Photos are made
   smaller first (1600px, JPEG) so they're quick to send and cheap to keep. */
(() => {
  const DB = 'tally-media', STORE = 'files', BIGGEST = 1600;
  let opened = null;
  const db = () => opened || (opened = new Promise((resolve, reject) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  }));
  const run = async (mode, fn) => {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(q && q.result);
      t.onerror = () => reject(t.error);
    });
  };
  const getLocal = (id) => run('readonly', (s) => s.get(id)).catch(() => null);
  const putLocal = (id, blob) => run('readwrite', (s) => s.put(blob, id));

  const cloud = () => (window.TallyCloud && TallyCloud.media ? TallyCloud.media : null);
  // Files that couldn't be sent yet (offline, or not signed in): sent the next time any file is.
  const PENDING = 'tally.mediaPending';
  const pending = () => { try { return JSON.parse(localStorage.getItem(PENDING)) || []; } catch (e) { return []; } };
  const setPending = (l) => localStorage.setItem(PENDING, JSON.stringify([...new Set(l)]));
  async function send(id, blob) {
    const c = cloud();
    if (c && await c.upload(id, blob).catch(() => false)) { setPending(pending().filter((x) => x !== id)); return true; }
    setPending([...pending(), id]);
    return false;
  }
  async function flush() {
    if (!cloud()) return;
    for (const id of pending()) { const b = await getLocal(id); if (b) await send(id, b); else setPending(pending().filter((x) => x !== id)); }
  }

  function shrink(file) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return Promise.resolve(file);
    return new Promise((resolve) => {
      const img = new Image(), src = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(src);
        const k = Math.min(1, BIGGEST / Math.max(img.naturalWidth, img.naturalHeight));
        if (k === 1 && file.size < 600e3) { resolve(file); return; }
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => resolve(b || file), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(src); resolve(file); };
      img.src = src;
    });
  }

  const uid = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  /** Keeps a picked file and returns what a note stores for it. */
  async function add(file) {
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    const blob = type === 'image' ? await shrink(file) : file;
    const id = uid();
    await putLocal(id, blob);
    send(id, blob);
    return { id, type, name: file.name || '' };
  }

  const urls = new Map();
  /** A URL to show a file: this device's copy, or the account's, fetched once. Null if neither has it. */
  function url(id) {
    if (!urls.has(id)) {
      urls.set(id, (async () => {
        let b = await getLocal(id);
        if (!b && cloud()) { b = await cloud().download(id).catch(() => null); if (b) putLocal(id, b).catch(() => {}); }
        if (!b) { urls.delete(id); return null; }
        return URL.createObjectURL(b);
      })());
    }
    return urls.get(id);
  }

  /** An <img> or <video> for a note's file, filled in once the file is at hand. */
  function view(m, { controls = false } = {}) {
    const e = document.createElement(m.type === 'video' ? 'video' : 'img');
    e.className = 'media';
    if (m.type === 'video') {
      e.muted = !controls; e.playsInline = true; e.preload = 'metadata'; e.controls = controls;
      e.setAttribute('playsinline', '');
    } else { e.alt = m.name || 'Photo'; e.decoding = 'async'; }
    url(m.id).then((u) => {
      if (!u) { e.classList.add('missing'); return; }
      // A video's first frame, for a still preview.
      e.src = m.type === 'video' && !controls ? `${u}#t=0.1` : u;
    });
    return e;
  }

  setTimeout(flush, 3000);
  window.addEventListener('online', flush);
  window.TallyMedia = { add, url, view, flush };
})();
