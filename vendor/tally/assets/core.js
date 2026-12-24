/* Tally core: date helpers, repeating tasks and time parsing shared by the
   PC page (app.js) and the phone page (mobile.js). No page code here. */
(() => {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const dayDiff = (a, b) => { // whole days from a to b, DST-safe
    const [ay, am, ad] = a.split('-').map(Number), [by, bm, bd] = b.split('-').map(Number);
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
  };
  const todayKey = () => dateKey(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  /** '14:30' -> '2:30p', '09:00' -> '9a' */
  const fmtTime = (t) => {
    const [h, m] = t.split(':').map(Number);
    return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'a' : 'p'}`;
  };

  // ---------- Repeating tasks ----------
  function occursOn(rule, k) {
    if (k < rule.start) return false;
    if (rule.end && k > rule.end) return false;
    if (rule.skip && rule.skip[k]) return false;
    switch (rule.freq) {
      case 'daily': return true;
      case 'weekly': return (rule.days || []).includes(parseKey(k).getDay());
      case 'interval': return dayDiff(rule.start, k) % Math.max(1, rule.every || 1) === 0;
      case 'monthly': return parseKey(k).getDate() === parseKey(rule.start).getDate();
      default: return false;
    }
  }
  /** Items shown on a day: repeating tasks first, then one-off tasks. */
  function itemsFor(state, k) {
    const items = [];
    for (const r of state.recurring) {
      if (occursOn(r, k)) items.push({ kind: 'rec', id: r.id, text: r.text, tag: r.tag, time: r.time, notes: r.notes, done: !!(r.done && r.done[k]), rule: r });
    }
    for (const t of state.tasks[k] || []) items.push({ kind: 'task', id: t.id, text: t.text, tag: t.tag, time: t.time, notes: t.notes, done: !!t.done });
    return items;
  }

  // ---------- Time auto-detect ----------
  // "Dentist 1pm" → text "Dentist", time 13:00. Forgiving about how the time is
  // written: "1pm", "1 PM", "1:30 p.m.", "1;30pm", "1.30 .p.m.", "at 3pm", "@3pm",
  // "noon", "midnight", "14:00". The m is optional ("10a", "10 p"), as long as the
  // letter stands alone ("10 people" isn't a time). A plain "3:30" without am/pm is read as the usual
  // daytime hour (7–11 morning, 12–6 afternoon). Only the first time is taken, and
  // only when the task doesn't have one yet.
  const END = String.raw`(?=$|[\s),.!?;:\-–—])`;
  const START = String.raw`(^|[\s(,\-–—])(?:(?:at|@)\s*)?`;
  const MER = String.raw`\s*\.?\s*([ap](?:\s*\.?\s*m)?)\b\.?`;
  // "2-4pm", "2pm-4pm", "10:30 to 11:30am": the start time counts, the whole range goes.
  const TIME_RANGE = new RegExp(`${START}(\\d{1,2})(?:\\s*[:;.]\\s*(\\d{2}))?(?:${MER})?\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?:\\s*[:;.]\\s*\\d{2})?${MER}${END}`, 'gi');
  const TIME_MERIDIEM = new RegExp(`${START}(\\d{1,2})(?:\\s*[:;.]\\s*(\\d{2}))?${MER}${END}`, 'gi');
  // Not times: "Room 4a", "Question 5a", and "2 a day" or "Read 5 a night".
  const LABEL = /\b(?:apt|apartment|room|rm|gate|seat|row|unit|suite|ste|bldg|building|floor|section|sec|question|q|problem|prob|exercise|ex|chapter|ch|page|pg|part|step|form|grade|class|figure|fig|table|appendix|version|platform|zone|lot|no|number)[.:#]?\s*$/i;
  const RATE = /^\s*(?:day|week|month|year|night|hour|minute|time|piece|person|head|pop|side|dozen|lb|pound)\b/i;
  /** The first match that reads as a time. Without the m ("10a") it has to look like one. */
  function findTime(re, text) {
    for (const m of text.matchAll(re)) {
      const mer = m[m.length - 1], before = text.slice(0, m.index) + m[1], after = text.slice(m.index + m[0].length);
      if (/m$/i.test(mer)) return m;
      if (Number(m[2]) < 1 || Number(m[2]) > 12 || LABEL.test(before)) continue;
      if (/^p/i.test(mer) ? /^\s*of\b/i.test(after) : RATE.test(after)) continue;
      // "10 a" with a space could be the word "a": only at the start or end of the task.
      if (/\d\s+a\.?$/i.test(m[0]) && before.trim() && /^\s*[\p{L}\p{N}]/u.test(after)) continue;
      return m;
    }
    return null;
  }
  // "7:30" or "7:30-9" (a range without am/pm: the start counts, the whole range goes).
  const TIME_COLON = new RegExp(`${START}(\\d{1,2})\\s*[:;]\\s*(\\d{2})(?:\\s*(?:-|–|—|to)\\s*\\d{1,2}(?:\\s*[:;]\\s*\\d{2})?)?${END}`);
  const TIME_WORD = new RegExp(`${START}(noon|midnight)${END}`, 'i');
  function parseTime(text) {
    let m, h, min = 0;
    if ((m = findTime(TIME_RANGE, text))) {
      h = Number(m[2]); min = m[3] ? Number(m[3]) : 0;
      const end = Number(m[5]);
      if (h < 1 || h > 12 || end < 1 || end > 12 || min > 59) return null;
      // Without its own am/pm the start shares the end's, unless that would put it
      // after the end ("11-1pm" starts at 11am).
      // "10-12pm" runs morning to noon: a range ending at 12 starts in the morning.
      const pm = m[4] ? /^p/i.test(m[4])
        : end === 12 ? h === 12
          : /^p/i.test(m[6]) !== (h > end && h !== 12);
      h = (h % 12) + (pm ? 12 : 0);
    } else if ((m = findTime(TIME_MERIDIEM, text))) {
      h = Number(m[2]); min = m[3] ? Number(m[3]) : 0;
      if (h < 1 || h > 12 || min > 59) return null;
      const pm = /^p/i.test(m[4]);
      h = (h % 12) + (pm ? 12 : 0);
    } else if ((m = TIME_COLON.exec(text))) {
      h = Number(m[2]); min = Number(m[3]);
      if (h > 23 || min > 59) return null;
      // 24-hour times (14:00, 08:30) are taken as written; 1:00–6:59 means afternoon.
      if (!m[2].startsWith('0') && h >= 1 && h <= 6) h += 12;
    } else if ((m = TIME_WORD.exec(text))) {
      h = m[2].toLowerCase() === 'noon' ? 12 : 0;
    } else return null;
    const rest = (text.slice(0, m.index) + m[1] + ' ' + text.slice(m.index + m[0].length))
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s,\-–—:@]+|[\s,\-–—:@]+$/g, '')
      .replace(/\s+(?:at|@)$/i, '');
    if (!rest) return null; // just "1pm" on its own: leave it alone
    return { text: rest, time: `${pad(h)}:${pad(min)}` };
  }
  /** "call mom" → "Call mom", "(call mom)" → "(Call mom)"; leaves "iPhone" alone. */
  const capitalize = (text) => text.replace(/^([^\p{L}\p{N}]*)(\p{Ll})(?!\p{Lu})/u, (m, lead, c) => lead + c.toUpperCase());
  /** Tidy what was typed: pull out a time (if on and none set yet), then capitalize (if on). */
  function withAutoTime(settings, text, time) {
    let out = { text, time: time || null };
    if (!time && settings.autoTime !== false) out = parseTime(text) || out;
    if (settings.autoCap !== false) out.text = capitalize(out.text);
    return out;
  }

  // ---------- Saved data ----------
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(parseKey(k)) === k;
  const COLOR = /^#[0-9a-f]{6}$/i;
  /** Repair saved data so the pages can always draw it. It may come from a damaged or
      hand-edited backup file, or from two devices' changes merged together. Good data
      is left exactly as it is; only parts that can't be used are fixed or dropped. */
  function repair(s) {
    const text = (o, k) => { if (typeof o[k] !== 'string') o[k] = o[k] == null || typeof o[k] === 'object' ? '' : String(o[k]); };
    const color = (o) => { if (o.color != null && !COLOR.test(o.color)) o.color = null; };
    /** Objects only, each with an id of its own ("|" separates the parts of sync's keys). */
    const list = (a, seen = new Set()) => (Array.isArray(a) ? a : []).filter(isObj).map((x) => {
      if (typeof x.id === 'number') x.id = String(x.id);
      if (typeof x.id !== 'string' || !x.id || x.id.includes('|') || seen.has(x.id)) x.id = uid();
      seen.add(x.id);
      return x;
    });
    const task = (t) => {
      text(t, 'text');
      if (t.notes != null) text(t, 'notes');
      if (t.time != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)) t.time = null;
    };
    const days = (o, k) => {
      if (!isObj(o[k])) o[k] = {};
      for (const d of Object.keys(o[k])) if (!isDay(d)) delete o[k][d];
    };
    const folder = (f) => { text(f, 'name'); color(f); };
    const note = (n) => {
      text(n, 'text'); color(n);
      // Photos and videos (media.js): only what a note can show.
      if (n.media != null) n.media = list(n.media).filter((m) => isObj(m) && typeof m.id === 'string' && (m.type === 'image' || m.type === 'video'));
      for (const k of ['created', 'updated']) if (n[k] != null && Number.isNaN(Date.parse(n[k]))) n[k] = new Date().toISOString();
    };

    s.tasks = isObj(s.tasks) ? s.tasks : {};
    for (const [k, l] of Object.entries(s.tasks)) {
      const ok = isDay(k) ? list(l) : [];
      ok.forEach(task);
      if (ok.length) s.tasks[k] = ok; else delete s.tasks[k];
    }
    s.recurring = list(s.recurring).filter((r) => isDay(r.start));
    for (const r of s.recurring) {
      task(r); days(r, 'done'); days(r, 'skip');
      if (r.end != null && !isDay(r.end)) r.end = null;
      if (r.days != null && !Array.isArray(r.days)) r.days = [];
    }

    if (!isObj(s.settings)) s.settings = {};
    const set = s.settings;
    if (set.minRows != null) set.minRows = Math.max(1, Math.min(20, Math.round(Number(set.minRows)) || 8));
    if (Array.isArray(set.tags)) { set.tags = list(set.tags); set.tags.forEach((t) => { text(t, 'name'); color(t); }); }
    if (Array.isArray(set.monthColors) && !set.monthColors.every((c) => COLOR.test(c))) delete set.monthColors;
    if (!isObj(s.meta)) s.meta = {};

    const notes = s.notes = isObj(s.notes) ? s.notes : {};
    notes.folders = list(notes.folders);
    notes.items = list(notes.items);
    notes.folders.forEach(folder);
    notes.items.forEach(note);
    // A folder whose parent is gone, or folders inside each other in a circle (moved on
    // two devices at once), would be out of reach: back to the top with those.
    const byId = new Map(notes.folders.map((f) => [f.id, f]));
    for (const f of notes.folders) {
      const seen = new Set([f.id]);
      for (let p = f; p.parent; p = byId.get(p.parent)) {
        if (!byId.has(p.parent)) { p.parent = null; break; }
        if (seen.has(p.parent)) { p.parent = null; break; }
        seen.add(p.parent);
      }
    }
    for (const n of notes.items) if (n.folder && !byId.has(n.folder)) n.folder = null;
    notes.trash = list(notes.trash);
    for (const t of notes.trash) {
      if (t.folders != null) { t.folders = list(t.folders); t.folders.forEach(folder); if (!t.folders.length) delete t.folders; }
      t.notes = list(t.notes); t.notes.forEach(note);
      if (Number.isNaN(Date.parse(t.deleted))) t.deleted = new Date().toISOString();
    }
    notes.trash = notes.trash.filter((t) => t.folders || t.notes.length);
    return s;
  }

  /** This browser's saved copy, shared by every open Tally tab. Each tab remembers what
      it last read or wrote, so a change made in another tab is merged in, never written over.
      opts: key, get() -> state, set(state), normalize, onChange() after another tab's change came in. */
  function savedCopy({ key, get, set, normalize, onChange }) {
    let last = localStorage.getItem(key);
    /** Take in what another tab saved since. */
    function catchUp() {
      const now = localStorage.getItem(key);
      if (now === last || now === null) return false;
      let theirs, base = null;
      try { theirs = JSON.parse(now); base = JSON.parse(last); } catch (e) { if (!theirs) return false; }
      const same = JSON.stringify(get()) === last;
      set(normalize(same || !base || !window.TallySync ? theirs : TallySync.merge3(base, theirs, get())));
      last = now;
      onChange();
      return true;
    }
    function write() {
      catchUp();
      const str = JSON.stringify(get());
      localStorage.setItem(key, str);
      last = str;
    }
    window.addEventListener('storage', (e) => { if (e.key === key) catchUp(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) catchUp(); }); // back from the browser's page cache
    return { catchUp, write };
  }

  window.TallyCore = { repair, savedCopy, pad, dateKey, parseKey, addDays, dayDiff, todayKey, uid, fmtTime, occursOn, itemsFor, parseTime, capitalize, withAutoTime };
})();
