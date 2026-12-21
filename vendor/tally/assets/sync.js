/* Tally sync: keeps the PC page and the phone page in step through the
   helper on the PC (/api/sync), which stores one shared copy with a version
   number.

   Each device remembers the copy it last synced ("base"). To sync it fetches
   the shared copy, merges three ways (base, shared, this device) piece by
   piece (each task, each day's check on a repeating task, each note, each
   setting), saves the result on top of the version it read, and takes the
   result as its own. A piece changed on only one side keeps that change; a
   piece changed on both sides keeps this device's. So checking something off
   on the phone and adding a task on the PC never undo each other. */
(() => {
  'use strict';

  // ---------- State <-> pieces ----------
  /** Break the saved state into small keyed pieces (JSON strings). */
  function flatten(s) {
    const out = new Map();
    if (!s) return out;
    const put = (k, v) => out.set(k, JSON.stringify(v));
    put('v', s.version);
    for (const [day, list] of Object.entries(s.tasks || {})) {
      (list || []).forEach((t, i) => put(`t|${day}|${t.id}`, { ...t, _i: i }));
    }
    (s.recurring || []).forEach((r, i) => {
      const { done, skip, ...rule } = r;
      put(`r|${r.id}`, { ...rule, _i: i });
      for (const [day, v] of Object.entries(done || {})) if (v) put(`rd|${r.id}|${day}`, true);
      for (const [day, v] of Object.entries(skip || {})) if (v) put(`rs|${r.id}|${day}`, true);
    });
    for (const [k, v] of Object.entries(s.settings || {})) put(`s|${k}`, v);
    for (const [k, v] of Object.entries(s.meta || {})) put(`m|${k}`, v);
    const notes = s.notes || {};
    (notes.folders || []).forEach((f, i) => put(`f|${f.id}`, { ...f, _i: i }));
    (notes.items || []).forEach((n) => put(`n|${n.id}`, n));
    (notes.trash || []).forEach((t) => put(`x|${t.id}`, t));
    return out;
  }

  /** Put pieces back together into the saved-state shape. */
  function unflatten(pieces) {
    const s = { version: 1, tasks: {}, recurring: [], settings: {}, meta: {}, notes: { folders: [], items: [], trash: [] } };
    const rules = new Map();
    const order = (a, b) => (a._i ?? 0) - (b._i ?? 0) || String(a.id).localeCompare(String(b.id));
    const strip = ({ _i, ...rest }) => rest;
    for (const [k, str] of pieces) {
      const v = JSON.parse(str);
      const parts = k.split('|');
      switch (parts[0]) {
        case 'v': s.version = v; break;
        case 't': (s.tasks[parts[1]] = s.tasks[parts[1]] || []).push(v); break;
        case 'r': rules.set(parts[1], { ...v, done: {}, skip: {} }); break;
        case 's': s.settings[parts[1]] = v; break;
        case 'm': s.meta[parts[1]] = v; break;
        case 'f': s.notes.folders.push(v); break;
        case 'n': s.notes.items.push(v); break;
        case 'x': s.notes.trash.push(v); break;
        default: break;
      }
    }
    // Checks and skips on repeating tasks (only for rules that still exist).
    for (const [k] of pieces) {
      const [kind, id, day] = k.split('|');
      const r = (kind === 'rd' || kind === 'rs') && rules.get(id);
      if (r) (kind === 'rd' ? r.done : r.skip)[day] = true;
    }
    for (const day of Object.keys(s.tasks)) s.tasks[day] = s.tasks[day].sort(order).map(strip);
    s.recurring = [...rules.values()].sort(order).map(strip);
    s.notes.folders = s.notes.folders.sort(order).map(strip);
    return s;
  }

  /** Three-way merge. With no base (first sync) the shared copy wins and
      this device only adds what the shared copy doesn't have. */
  function merge3(base, theirs, mine) {
    const B = base ? flatten(base) : null, T = flatten(theirs), M = flatten(mine);
    const out = new Map();
    for (const k of new Set([...T.keys(), ...M.keys(), ...(B ? B.keys() : [])])) {
      const b = B ? B.get(k) : undefined, t = T.get(k), m = M.get(k);
      let v;
      if (!B) v = t !== undefined ? t : m;
      else if (m === b) v = t;          // only they changed it (or nobody did)
      else if (t === b) v = m;          // only this device changed it
      else v = m;                       // both: this device wins
      if (v !== undefined) out.set(k, v);
    }
    return unflatten(out);
  }

  /** Same content, piece by piece (key order inside objects doesn't matter for
      the comparison of whole states, which can come back in a different order). */
  function same(a, b) {
    const A = flatten(a), B = flatten(b);
    if (A.size !== B.size) return false;
    for (const [k, v] of A) {
      const w = B.get(k);
      if (w === v) continue;
      if (w === undefined || canon(JSON.parse(v)) !== canon(JSON.parse(w))) return false;
    }
    return true;
  }
  const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

  // ---------- Syncing ----------
  /**
   * opts: getState() -> state, setState(state) (adopt + save + redraw),
   *       isBusy() -> true while the user is typing (don't swap data then),
   *       onStatus(status, detail) with status 'syncing' | 'synced' | 'offline' | 'error',
   *       key: localStorage prefix for this device's sync bookkeeping,
   *       pullFirst: never create the shared copy, only join one (status 'waiting').
   */
  function create(opts) {
    const BASE = `${opts.key}.syncBase`, VER = `${opts.key}.syncVersion`;
    let running = false, again = false, timer = null, lastOk = null;
    const status = (s, d) => opts.onStatus && opts.onStatus(s, d);

    let stopped = false;
    // Where the shared copy lives: the PC helper by default, or opts.transport
    // (same calls: 'VERSION' -> {version}, 'GET' -> {version, state},
    // 'POST' {version, state} -> {version} or {conflict}).
    const api = opts.transport || helperApi;
    async function helperApi(method, body) {
      const res = await fetch('/api/sync' + (method === 'VERSION' ? '/version' : ''), {
        method: method === 'POST' ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      if (res.status === 409) return { conflict: await res.json() };
      if (!res.ok) throw new Error(`sync: helper said ${res.status}`);
      return res.json();
    }

    async function syncNow() {
      if (stopped) return;
      if (running) { again = true; return; }
      if (opts.isBusy && opts.isBusy()) { schedule(3000); return; }
      running = true;
      status('syncing');
      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          const startStr = JSON.stringify(opts.getState());
          const baseStr = localStorage.getItem(BASE);
          const baseVer = Number(localStorage.getItem(VER) || 0);
          const dirty = startStr !== baseStr;
          const { version } = await api('VERSION');
          if (version === baseVer && !dirty) { lastOk = new Date(); status('synced', lastOk); return; }

          const shared = version === baseVer ? { version, state: baseStr ? JSON.parse(baseStr) : null } : await api('GET');
          // The phone waits for the PC's copy rather than seeding it with an empty one.
          if (!shared.state && opts.pullFirst) { status('waiting'); return; }
          const base = baseStr ? JSON.parse(baseStr) : null;
          const mine = JSON.parse(startStr);
          const merged = shared.state ? (dirty ? merge3(base, shared.state, mine) : shared.state) : mine;
          let newVer = shared.version;
          if (!shared.state || !same(merged, shared.state)) {
            const put = await api('POST', { version: shared.version, state: merged });
            if (put.conflict) continue; // someone saved in between: merge again
            newVer = put.version;
          }
          if (stopped) return; // signed out mid-sync: don't touch this device's data
          // Changed here while we were away? Leave it for the next round.
          if (JSON.stringify(opts.getState()) !== startStr || (opts.isBusy && opts.isBusy())) { again = true; return; }
          if (!same(merged, mine)) opts.setState(merged); // only redraw when something really came in
          localStorage.setItem(BASE, JSON.stringify(opts.getState()));
          localStorage.setItem(VER, String(newVer));
          lastOk = new Date();
          status('synced', lastOk);
          return;
        }
        again = true;
      } catch (e) {
        status(navigator.onLine === false ? 'offline' : 'error', e);
      } finally {
        running = false;
        if (again) { again = false; schedule(1500); }
      }
    }

    /** Sync right now, after one that's already under way. True if this device's data is in the shared copy. */
    async function flush() {
      while (running) await new Promise((r) => setTimeout(r, 50));
      await syncNow();
      return !stopped && JSON.stringify(opts.getState()) === localStorage.getItem(BASE);
    }

    function schedule(ms = 1500) {
      clearTimeout(timer);
      if (stopped) return;
      timer = setTimeout(syncNow, ms);
    }

    // Catch up when coming back to the page or the network, and check now and then.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(200); });
    window.addEventListener('focus', () => schedule(200));
    window.addEventListener('online', () => schedule(200));
    const tick = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 20000);
    const stop = () => { stopped = true; clearTimeout(timer); clearInterval(tick); };

    return { syncNow, flush, schedule, stop, lastOk: () => lastOk };
  }

  window.TallySync = { create, merge3, flatten, unflatten, same };
})();
