/* Tally: a to-do calendar. Data lives in localStorage, with a daily JSON backup
   written to a folder you choose (File System Access API, Chrome/Edge). */
(() => {
  'use strict';

  // ---------- Constants ----------
  const APP_VERSION = '1.46.0'; // shown in the bottom bar; see CHANGELOG.md
  const STORAGE_KEY = 'todoCalendar.v1';
  const VIEW_KEY = 'todoCalendar.view';
  const BACKUPS_TO_KEEP = 30;
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  // The first day of the week: 0 Sunday, 1 Monday. Orbit sets it from its own setting (TallyApp.setWeekStart).
  const WEEK_START = 'tally.weekStart';
  let weekStartDay = localStorage.getItem(WEEK_START) === '1' ? 1 : 0;
  /** How many days into its week d is. */
  const lead = (d) => (d.getDay() - weekStartDay + 7) % 7;
  const inWeekOrder = (names) => [...names.slice(weekStartDay), ...names.slice(0, weekStartDay)];
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  // Follows the seasons, each month shading gradually into the next:
  // winter blues -> spring greens -> summer yellows -> autumn oranges -> back to frost.
  const DEFAULT_MONTH_COLORS = [
    '#a9c6ec', // Jan  icy blue
    '#b0c9e0', // Feb  late-winter blue-grey
    '#acd8cf', // Mar  thaw: blue-green
    '#b3e0b0', // Apr  spring green
    '#cbe6a0', // May  fresh lime
    '#e6e696', // Jun  early-summer yellow-green
    '#f6dc8a', // Jul  sunny yellow
    '#f7c785', // Aug  late-summer gold
    '#f2b27e', // Sep  amber
    '#e99c76', // Oct  pumpkin
    '#cfa39a', // Nov  dusky russet
    '#b8b9da', // Dec  frosty lavender-blue
  ];
  const OLD_MONTH_COLORS = ['#a4c2f4', '#eab6d0', '#b6e3c1', '#cdb8ee', '#ffe599', '#9fdde3',
    '#f7a8a0', '#f9cb9c', '#e6c88f', '#f6b26b', '#b6d7a8', '#e59999'];
  const DEFAULT_TAGS = [
    { id: 'urgent', name: 'Urgent', color: '#d0675f' },  // soft red
    { id: 'normal', name: 'Normal', color: '#6f9bd1' },  // soft blue
    { id: 'relaxed', name: 'Relaxed', color: '#6cb383' }, // soft green
  ];
  // Shift+click a task: Normal -> Urgent -> Relaxed -> Normal.
  const TAG_CYCLE = { normal: 'urgent', urgent: 'relaxed', relaxed: 'normal' };
  const DEFAULT_TAG_ID = 'normal'; // new tasks start with this tag

  // ---------- Small helpers ----------
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'dataset') Object.assign(n.dataset, v);
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null) n.append(kid);
    return n;
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const dayDiff = (a, b) => { // whole days from a to b, DST-safe
    const [ay, am, ad] = a.split('-').map(Number), [by, bm, bd] = b.split('-').map(Number);
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
  };
  const todayKey = () => dateKey(new Date());
  const shortDate = (k) => { const d = parseKey(k); return `${d.getMonth() + 1}/${d.getDate()}`; };
  /** '14:30' -> '2:30p', '09:00' -> '9a' */
  const fmtTime = (t) => {
    const [h, m] = t.split(':').map(Number);
    return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'a' : 'p'}`;
  };

  // ---------- State ----------
  function defaultState() {
    return {
      version: 7,
      tasks: {},          // { 'YYYY-MM-DD': [{ id, text, done, tag, time }] }
      recurring: [],      // [{ id, text, tag, time, freq, days, every, start, end, done:{}, skip:{} }]
      settings: { theme: 'system', minRows: 8, continuous: false, autoTime: true, autoCap: true, notesView: 'sections', notesAutocorrect: true, notesAutoCap: true, notesBullets: true, notesSort: 'created', notesTag: 'all', monthColors: DEFAULT_MONTH_COLORS.slice(), tags: clone(DEFAULT_TAGS) },
      meta: { lastBackupDate: null, lastBackupAt: null, importedSheet: null, seenAlerts: {} },
      // Notes page: folders nest (parent is another folder's id, or null at the top).
      notes: { folders: [], items: [], trash: [] }, // folders [{ id, name, color, parent, open }], items [{ id, folder, text, created, updated }]
    };
  }

  function normalize(s) {
    const d = defaultState();
    s = TallyCore.repair(s && typeof s === 'object' ? s : {});
    return tagNotes(migrate({
      version: s.version || 1,
      tasks: s.tasks && typeof s.tasks === 'object' ? s.tasks : {},
      recurring: Array.isArray(s.recurring) ? s.recurring : [],
      settings: {
        ...d.settings, ...(s.settings || {}),
        monthColors: Array.isArray(s.settings?.monthColors) && s.settings.monthColors.length === 12
          ? s.settings.monthColors : d.settings.monthColors,
        tags: Array.isArray(s.settings?.tags) ? s.settings.tags : d.settings.tags,
      },
      meta: { ...d.meta, ...(s.meta || {}) },
      notes: {
        folders: Array.isArray(s.notes?.folders) ? s.notes.folders : [],
        items: Array.isArray(s.notes?.items) ? s.notes.items : [],
        trash: Array.isArray(s.notes?.trash) ? s.notes.trash : [], // [{ id, deleted, notes, folders? }]
      },
    }));
  }
  /** Every note has a tag, like every task: one without a known tag gets Normal. */
  function tagNotes(s) {
    const ids = new Set(s.settings.tags.map((t) => t.id));
    const fallback = ids.has(DEFAULT_TAG_ID) ? DEFAULT_TAG_ID : s.settings.tags[0]?.id;
    if (fallback) for (const n of s.notes.items) if (!ids.has(n.tag)) n.tag = fallback;
    return s;
  }

  /** Bring older saved data (and older backup files) up to date. */
  function migrate(s) {
    if (s.version < 2) {
      // v2: tags trimmed to Relaxed / Normal / Urgent. "Hurry" tasks become Urgent.
      const fix = (x) => { if (x.tag === 'hurry') x.tag = 'urgent'; };
      Object.values(s.tasks).forEach((list) => list.forEach(fix));
      s.recurring.forEach(fix);
      const others = s.settings.tags.filter((t) => !['relaxed', 'normal', 'urgent', 'hurry'].includes(t.id));
      s.settings.tags = [...DEFAULT_TAGS.map((def) => s.settings.tags.find((t) => t.id === def.id) || clone(def)), ...others];
      s.version = 2;
    }
    if (s.version < 3) {
      // v3: every task without a tag becomes Normal; seasonal month colors
      // replace the old defaults (custom colors are kept).
      const fix = (x) => { if (!x.tag) x.tag = DEFAULT_TAG_ID; };
      Object.values(s.tasks).forEach((list) => list.forEach(fix));
      s.recurring.forEach(fix);
      if (s.settings.monthColors.every((c, i) => c.toLowerCase() === OLD_MONTH_COLORS[i])) {
        s.settings.monthColors = DEFAULT_MONTH_COLORS.slice();
      }
      s.version = 3;
    }
    if (s.version < 4) {
      // v4: Relaxed is blue instead of teal (custom colors are kept).
      const relaxed = s.settings.tags.find((t) => t.id === 'relaxed');
      if (relaxed && (relaxed.color || '').toLowerCase() === '#1e9e8a') relaxed.color = '#4285f4';
      s.version = 4;
    }
    if (s.version < 5) {
      // v5: tags listed Urgent, Normal, Relaxed (any custom tags after them).
      const order = ['urgent', 'normal', 'relaxed'];
      s.settings.tags = [...order.map((id) => s.settings.tags.find((t) => t.id === id)).filter(Boolean),
        ...s.settings.tags.filter((t) => !order.includes(t.id))];
      s.version = 5;
    }
    if (s.version < 6) {
      // v6: Relaxed is green, Normal is blue, Urgent red (custom colors are kept).
      const recolor = { relaxed: ['#4285f4', '#34a853'], normal: ['#7f8790', '#4285f4'], urgent: ['#d93025', '#d93025'] };
      for (const t of s.settings.tags) {
        const c = recolor[t.id];
        if (c && (t.color || '').toLowerCase() === c[0]) t.color = c[1];
      }
      s.version = 6;
    }
    if (s.version < 7) {
      // v7: softer, less neon tag colors (custom colors are kept).
      const soften = { '#d93025': '#d0675f', '#4285f4': '#6f9bd1', '#34a853': '#6cb383' };
      for (const t of s.settings.tags) {
        const c = soften[(t.color || '').toLowerCase()];
        if (c && ['urgent', 'normal', 'relaxed'].includes(t.id)) t.color = c;
      }
      s.version = 7;
    }
    return s;
  }

  let state;
  try { state = normalize(JSON.parse(localStorage.getItem(STORAGE_KEY))); }
  catch (e) { console.error('Could not read saved data', e); state = defaultState(); }
  const isFirstRun = localStorage.getItem(STORAGE_KEY) === null;

  const undoStack = [];
  const redoStack = [];
  let sync = null; // phone sync, set up once the page is ready (see "Sync with the phone")
  // Another tab's changes came in: redraw, but not under someone typing.
  let redrawTimer = null, othersChanges = 0;
  function redrawWhenFree() {
    clearTimeout(redrawTimer);
    if (syncOpts.isBusy()) { redrawTimer = setTimeout(redrawWhenFree, 1500); return; }
    applyTheme(); render();
  }
  const saved = TallyCore.savedCopy({
    key: STORAGE_KEY, get: () => state, set: (s) => { state = s; }, normalize,
    // Older undo steps would quietly take back what the other tab did.
    onChange: () => { othersChanges++; undoStack.length = redoStack.length = 0; redrawWhenFree(); },
  });
  function persist() {
    showSaving();
    if (sync) sync.schedule();
    try {
      saved.write();
      showSaved();
    } catch (e) {
      showSaveError();
      toast('Could not save: ' + e.message);
    }
    scheduleQuietBackup();
  }

  // Bottom bar: "Saving…" while a change is written to this browser, then "Saved".
  // The write itself is instant, so "Saving…" stays up a moment to be seen.
  let savingTimer = null;
  function setSaveStatus(cls, text, title) {
    const n = document.getElementById('save-status');
    if (!n) return;
    // An icon in the bottom bar; what it means shows on hover.
    n.className = 'sb-icon sb-save ' + cls;
    n.dataset.tip = title;
    n.setAttribute('aria-label', title);
  }
  function showSaving() { clearTimeout(savingTimer); setSaveStatus('saving', 'Saving…', 'Saving your changes in this browser…'); }
  function showSaved() {
    clearTimeout(savingTimer);
    const at = new Date();
    savingTimer = setTimeout(() => setSaveStatus('saved', '', `Saved in this browser at ${fmtClock(at)}`), 600);
  }
  function showSaveError() { clearTimeout(savingTimer); setSaveStatus('error', '', 'Not saved: this browser refused to save. Download a copy from Backups.'); }
  /** Change state with undo support, then save and redraw. */
  function mutate(fn, message) {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 100) undoStack.shift();
    try { fn(); } catch (e) {
      // Whatever it was about is gone (deleted in another tab or on another device): leave everything as it was.
      console.error(e);
      state = normalize(JSON.parse(undoStack.pop()));
      render();
      toast('That didn’t work, so nothing was changed. Try again.');
      return;
    }
    redoStack.length = 0;
    persist();
    render();
    if (message) toast(message, true);
  }
  function undo() {
    if (!undoStack.length) return toast('Nothing to undo');
    redoStack.push(JSON.stringify(state));
    state = normalize(JSON.parse(undoStack.pop()));
    persist();
    applyTheme();
    render();
    toast('Undone');
  }
  function redo() {
    if (!redoStack.length) return toast('Nothing to redo');
    undoStack.push(JSON.stringify(state));
    state = normalize(JSON.parse(redoStack.pop()));
    persist();
    applyTheme();
    render();
    toast('Redone');
  }

  // ---------- View ----------
  // Which page is showing: the calendar or the notes.
  let page = sessionStorage.getItem('tally.page') === 'notes' ? 'notes' : 'calendar';
  let view = (() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(VIEW_KEY));
      if (v && Number.isInteger(v.y) && Number.isInteger(v.m)) {
        return { y: v.y, m: v.m, d: Number.isInteger(v.d) ? v.d : 1, mode: ['week', 'year'].includes(v.mode) ? v.mode : 'month' };
      }
    } catch (e) { /* ignore */ }
    const t = new Date();
    return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate(), mode: 'month' };
  })();
  /** The day the view is centred on (picks the week shown in week view). */
  const viewDate = () => new Date(view.y, view.m, view.d || 1);
  const dateView = (d) => ({ y: d.getFullYear(), m: d.getMonth(), d: d.getDate() });
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const MODE_SIZE = { week: 0, month: 1, year: 2 };
  /** Change the view with a short animation: slide for next/previous, zoom for week/month/year.
      Returns a promise that resolves once the new view is drawn. */
  function setView(v) {
    const old = view;
    view = { ...view, ...v };
    sessionStorage.setItem(VIEW_KEY, JSON.stringify(view));
    // Moving around while searching (Today, arrows, picker) searches where you land;
    // stepping to a match doesn't move the search.
    if (findOpen() && !steppingToMatch && (old.y !== view.y || old.m !== view.m)) {
      find.anchor = { y: view.y, m: view.m };
      find.idx = -1;
      queueMicrotask(() => { computeMatches(); paintFind(); }); // continuous scroll doesn't redraw
    }
    if (continuousOn()) {
      // In the continuous list another month is just further up or down: scroll to it.
      if (old.mode === 'month') { scrollToMonth(view.y, view.m); return Promise.resolve(); }
      cont = null; // coming from week/year: rebuild around the chosen month
    }
    let kind = null;
    if (old.mode !== view.mode) kind = MODE_SIZE[view.mode] > MODE_SIZE[old.mode] ? 'zoom-out' : 'zoom-in';
    else {
      // Compare the first day each view shows: its year, month, or week's Sunday.
      const startOf = (v) => {
        if (v.mode === 'year') return `${v.y}`;
        if (v.mode === 'month') return `${v.y}-${pad(v.m + 1)}`;
        const d = new Date(v.y, v.m, v.d || 1);
        return addDays(dateKey(d), -lead(d));
      };
      const a = startOf(old), b = startOf(view);
      if (a !== b) kind = b > a ? 'next' : 'prev';
    }
    // A new period starts at the top of the page.
    const draw = () => { render(); if (kind && !continuousOn()) window.scrollTo(0, 0); };
    if (!kind || !document.startViewTransition || reduceMotion.matches) {
      draw();
      return Promise.resolve();
    }
    document.documentElement.dataset.vt = kind;
    const t = document.startViewTransition(draw);
    t.ready.catch(() => {}); // skipped when another change comes right after: fine
    t.finished.finally(() => { delete document.documentElement.dataset.vt; }).catch(() => {});
    return t.updateCallbackDone.catch(() => {});
  }
  /** Arrows step a week, month or year at a time, depending on the view. */
  function goMonth(delta) {
    if (view.mode === 'week') {
      const d = viewDate(); d.setDate(d.getDate() + 7 * delta);
      return setView(dateView(d));
    }
    const d = new Date(view.y, view.m + delta * (view.mode === 'year' ? 12 : 1), 1);
    const t = new Date();
    // Landing on this month? Centre on today, so switching to week view shows this week.
    if (d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth()) d.setDate(t.getDate());
    setView(dateView(d));
  }
  // Year view: the mouse wheel steps through years (down = next year).
  // A short pause after each step so one trackpad flick doesn't skip several.
  let wheelSum = 0, wheelIdle = null, wheelLockUntil = 0;
  window.addEventListener('wheel', (e) => {
    if (view.mode !== 'year' || page === 'notes' || e.ctrlKey || document.querySelector('dialog[open]') || (e.target.closest && e.target.closest('.picker, .notif-panel, .theme-menu'))) return;
    e.preventDefault();
    clearTimeout(wheelIdle);
    wheelIdle = setTimeout(() => { wheelSum = 0; }, 250);
    if (Date.now() < wheelLockUntil) return;
    wheelSum += e.deltaY;
    if (Math.abs(wheelSum) >= 60) {
      goMonth(Math.sign(wheelSum));
      wheelSum = 0;
      wheelLockUntil = Date.now() + 450;
    }
  }, { passive: false });
  function goToday() {
    setView(dateView(new Date()));
  }

  // ---------- Recurring rules ----------
  const { occursOn } = TallyCore; // shared with the phone page (core.js)
  function describeRule(rule) {
    switch (rule.freq) {
      case 'daily': return 'Repeats every day';
      case 'weekly': return 'Repeats weekly on ' + (rule.days || []).slice().sort().map((d) => DAY_NAMES[d].slice(0, 3)).join(', ');
      case 'interval': return `Repeats every ${rule.every} days`;
      case 'monthly': return `Repeats monthly on day ${parseKey(rule.start).getDate()}`;
      default: return '';
    }
  }
  /** Items shown on a day: repeating tasks first, then one-off tasks. */
  function itemsFor(k) {
    const items = [];
    for (const r of state.recurring) {
      if (occursOn(r, k)) items.push({ kind: 'rec', id: r.id, text: r.text, tag: r.tag, time: r.time, notes: r.notes, done: !!(r.done && r.done[k]), rule: r });
    }
    for (const t of state.tasks[k] || []) items.push({ kind: 'task', id: t.id, text: t.text, tag: t.tag, time: t.time, notes: t.notes, done: !!t.done });
    return items;
  }
  const findRule = (id) => state.recurring.find((r) => r.id === id);
  const findTask = (k, id) => (state.tasks[k] || []).find((t) => t.id === id);

  /** Split a rule so that edits from day k onward don't rewrite earlier history.
      Returns the rule that covers k and later. */
  function splitRule(rule, k) {
    if (rule.start >= k) return rule;
    const later = clone(rule);
    later.id = uid();
    later.start = k;
    later.done = {}; later.skip = {};
    for (const [d, v] of Object.entries(rule.done || {})) if (d >= k) { later.done[d] = v; delete rule.done[d]; }
    for (const [d, v] of Object.entries(rule.skip || {})) if (d >= k) { later.skip[d] = v; delete rule.skip[d]; }
    rule.end = addDays(k, -1);
    state.recurring.splice(state.recurring.indexOf(rule) + 1, 0, later);
    return later;
  }
  /** Stop a rule from day k on (keeps earlier history). */
  function endRule(rule, k) {
    if (rule.start >= k) {
      state.recurring = state.recurring.filter((r) => r !== rule);
      return;
    }
    rule.end = addDays(k, -1);
    for (const d of Object.keys(rule.done || {})) if (d >= k) delete rule.done[d];
    for (const d of Object.keys(rule.skip || {})) if (d >= k) delete rule.skip[d];
  }

  // ---------- Tags ----------
  const tagById = (id) => state.settings.tags.find((t) => t.id === id);
  const defaultTag = () => (tagById(DEFAULT_TAG_ID) ? DEFAULT_TAG_ID : null);

  // ---------- Rendering ----------
  const calendarEl = $('#calendar');

  function render() {
    const { y, m } = view;
    const isYear = view.mode === 'year', isWeek = view.mode === 'week';
    document.documentElement.style.setProperty('--month', state.settings.monthColors[m]);
    document.title = 'Tally';
    updateFavicon();
    for (const mode of ['week', 'month', 'year']) $(`#view-${mode}`).setAttribute('aria-pressed', String(view.mode === mode));
    const unit = view.mode;
    $('#undo-btn').disabled = !undoStack.length;
    $('#redo-btn').disabled = !redoStack.length;
    if (page === 'notes') { renderBackupStatus(); renderNotes(); return; }
    renderTodayProgress();
    updateBell();
    if (dayDialog.open) renderDayView();
    if (findOpen()) { computeMatches(); queueMicrotask(paintFind); } // tasks may have changed
    $('#prev-month').title = `Previous ${unit} (←)`; $('#prev-month').setAttribute('aria-label', `Previous ${unit}`);
    $('#next-month').title = `Next ${unit} (→)`; $('#next-month').setAttribute('aria-label', `Next ${unit}`);
    renderBackupStatus();
    renderSeason();
    if (isYear) {
      $('#month-title').textContent = String(y);
      return renderYear();
    }
    if (continuousOn()) return renderContinuous();
    calendarEl.className = 'calendar' + (isWeek ? ' week' : '');

    let startKey, weeks;
    let minRows = Math.max(1, Number(state.settings.minRows) || 1);
    if (isWeek) {
      const vd = viewDate();
      startKey = addDays(dateKey(vd), -lead(vd));
      weeks = 1;
      // One week gets the whole screen: enough rows to reach the bottom bar (rows are 30px here).
      minRows = Math.max(minRows, Math.floor((window.innerHeight - 190) / 30));
      $('#month-title').textContent = weekTitle(startKey);
    } else {
      const first = new Date(y, m, 1);
      startKey = addDays(dateKey(first), -lead(first));
      weeks = Math.ceil((lead(first) + new Date(y, m + 1, 0).getDate()) / 7);
      $('#month-title').textContent = `${MONTH_NAMES[m]} ${y}`;
    }
    const today = todayKey();

    const frag = document.createDocumentFragment();
    inWeekOrder(DAY_NAMES).forEach((n) => frag.append(el('div', { class: 'dow' }, n)));

    // Every day in a week gets the same number of rows (busiest day + 1 free row),
    // so a busy day never leaves a big empty gap under the other days.
    const dayItems = Array.from({ length: weeks * 7 }, (_, i) => itemsFor(addDays(startKey, i)));
    const weekRows = Array.from({ length: weeks }, (_, w) =>
      Math.max(minRows, ...dayItems.slice(w * 7, w * 7 + 7).map((it) => it.length + 1)));

    for (let i = 0; i < weeks * 7; i++) {
      const k = addDays(startKey, i);
      const d = parseKey(k);
      const otherMonth = d.getMonth() !== m;
      const outside = otherMonth && !isWeek; // week view doesn't shade other-month days
      const items = dayItems[i];
      const list = el('ul', { class: 'tasks' });
      for (const it of items) list.append(renderItem(it, k));
      const fillers = weekRows[Math.floor(i / 7)] - items.length;
      for (let f = 0; f < fillers; f++) list.append(el('li', { class: 'slot' }));

      const hol = holidayOn(k);
      frag.append(el('section', {
        class: 'day' + (outside ? ' outside' : '') + (k === today ? ' today' : '') + holidayClass(hol),
        dataset: { date: k },
        // Spill-over days use their own month's check-off color.
        style: otherMonth ? `--month:${state.settings.monthColors[d.getMonth()]}` : null,
      },
      dayHead(k, hol),
      list));
    }
    calendarEl.replaceChildren(frag);
    if (isWeek) fitWeek();
    paintCursor(false);
    paintSelection();
  }

  /** Week view: descriptions make some tasks taller, so take empty rows off every
   *  day alike (keeping at least one free row each) until the week fits on screen. */
  function fitWeek() {
    const days = [...calendarEl.querySelectorAll('.day')];
    const tooTall = () => document.documentElement.scrollHeight > window.innerHeight;
    for (let i = 0; i < 60 && tooTall(); i++) {
      if (days.some((d) => d.querySelectorAll('.slot').length <= 1)) break;
      for (const d of days) d.querySelector('.slot:last-child')?.remove();
    }
  }

  // Holidays get a decorated border and their name on the date bar. Settings picks
  // the style: subtle (thin colored outline), festive (a garland) or off.
  const holidayStyle = () => (['subtle', 'festive', 'off'].includes(state.settings.holidayStyle) ? state.settings.holidayStyle : 'subtle');
  const holidayOn = (k) => (holidayStyle() !== 'off' && window.TallyHolidays ? TallyHolidays.on(k) : null);
  const holidayClass = (hol) => (hol ? ` holiday holiday-${holidayStyle()} holiday-${hol.id}` : '');
  const dayHead = (k, hol) => el('header', { class: 'day-head' }, el('span', {}, shortDate(k)),
    hol ? el('span', { class: 'holiday-name', title: hol.name }, TallyHolidays.icon(hol.id), hol.name) : null);

  // ---------- Continuous month view ----------
  // Months stacked into one long list of weeks. `cont` is the span drawn, as
  // month numbers (year * 12 + month); it grows as you scroll near either end.
  // The title, colors and season follow whichever month is at the top.
  let cont = null, contScrollTo = null;
  const CONT_MAX = 24;
  const monthNo = (y, m) => y * 12 + m;
  const continuousOn = () => view.mode === 'month' && !!state.settings.continuous;

  function renderContinuous() {
    const here = monthNo(view.y, view.m);
    if (!cont || here < cont.from || here > cont.to) {
      cont = { from: here - 3, to: here + 3 };
      contScrollTo = here;
    }
    calendarEl.className = 'calendar continuous';
    $('#month-title').textContent = `${MONTH_NAMES[view.m]} ${view.y}`;
    const first = new Date(Math.floor(cont.from / 12), cont.from % 12, 1);
    const last = new Date(Math.floor(cont.to / 12), cont.to % 12 + 1, 0);
    const startKey = addDays(dateKey(first), -lead(first));
    const weeks = Math.ceil((dayDiff(startKey, dateKey(last)) + 1) / 7);
    const minRows = Math.max(1, Number(state.settings.minRows) || 1);
    const today = todayKey();

    const frag = document.createDocumentFragment();
    inWeekOrder(DAY_NAMES).forEach((n) => frag.append(el('div', { class: 'dow' }, n)));
    for (let w = 0; w < weeks; w++) {
      const keys = Array.from({ length: 7 }, (_, i) => addDays(startKey, w * 7 + i));
      const items = keys.map((k) => itemsFor(k));
      const rows = Math.max(minRows, ...items.map((it) => it.length + 1));
      keys.forEach((k, i) => {
        const list = el('ul', { class: 'tasks' });
        for (const it of items[i]) list.append(renderItem(it, k));
        for (let f = items[i].length; f < rows; f++) list.append(el('li', { class: 'slot' }));
        const hol = holidayOn(k);
        frag.append(el('section', {
          class: 'day' + (k.slice(0, 7) !== `${view.y}-${pad(view.m + 1)}` ? ' outside' : '') + (k === today ? ' today' : '')
            + holidayClass(hol),
          dataset: { date: k },
          style: `--month:${state.settings.monthColors[parseKey(k).getMonth()]}`, // each day in its own month's color
        },
        dayHead(k, hol),
        list));
      });
    }
    calendarEl.replaceChildren(frag);
    paintCursor(false);
    paintSelection();
    if (contScrollTo != null) {
      const target = contScrollTo; contScrollTo = null;
      scrollToMonth(Math.floor(target / 12), target % 12, true);
    }
  }

  const headerBottom = () => $('.topbar').offsetHeight + (calendarEl.querySelector('.dow')?.offsetHeight || 0);
  // A month starts at the week holding its 1st.
  const firstDayEl = (no) => dayEl(`${Math.floor(no / 12)}-${pad(no % 12 + 1)}-01`);

  /** Bring a month's first week up under the headers (drawing more months if needed). */
  function scrollToMonth(y, m, instant) {
    const no = monthNo(y, m);
    if (!cont || no < cont.from || no > cont.to) { cont = null; render(); return; } // render scrolls there
    const first = firstDayEl(no);
    if (!first) return;
    const top = window.scrollY + first.getBoundingClientRect().top - headerBottom() - 6;
    window.scrollTo({ top, behavior: instant || reduceMotion.matches ? 'auto' : 'smooth' });
  }

  /** Today's box as near the middle of the window (between the headers and the bottom bar) as the page can scroll.
      A box taller than that shows from its top. */
  function centerToday() {
    const box = page !== 'notes' && calendarEl.querySelector('.day.today');
    if (!box || !box.offsetHeight) return;
    const r = box.getBoundingClientRect(), top = headerBottom(), room = window.innerHeight - 30 - top;
    window.scrollTo(0, window.scrollY + r.top - top - Math.max(6, (room - r.height) / 2));
  }
  /** Opening the calendar: today is in view, and stays put while tasks from the account still come in and change
      the rows' heights, until you scroll, click or type. */
  let stopSettling = () => {};
  function openAtToday() {
    stopSettling();
    centerToday();
    const grows = new ResizeObserver(centerToday);
    grows.observe(calendarEl);
    // The dashboard also scrolls its pages to the top as they open, once or twice: back to today.
    const opened = performance.now(), frame = requestAnimationFrame(centerToday);
    const toTop = () => { if (!window.scrollY && performance.now() - opened < 1500) centerToday(); };
    window.addEventListener('scroll', toTop, { passive: true });
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const timer = setTimeout(() => stopSettling(), 4000);
    stopSettling = () => {
      grows.disconnect(); cancelAnimationFrame(frame); clearTimeout(timer); window.removeEventListener('scroll', toTop);
      for (const e of events) window.removeEventListener(e, stopSettling, true);
      stopSettling = () => {};
    };
    for (const e of events) window.addEventListener(e, stopSettling, { capture: true, passive: true });
  }

  /** Redraw with a different span while keeping what's on screen where it is. */
  function redrawKeepingPlace() {
    const anchor = [...calendarEl.querySelectorAll('.day')].find((n) => n.getBoundingClientRect().bottom > 0);
    const k = anchor && anchor.dataset.date, before = anchor && anchor.getBoundingClientRect().top;
    render();
    const now = k && dayEl(k);
    if (now) window.scrollBy(0, now.getBoundingClientRect().top - before);
  }

  let contTick = false;
  window.addEventListener('scroll', () => {
    if (!continuousOn() || contTick || page === 'notes') return;
    contTick = true;
    requestAnimationFrame(() => {
      contTick = false;
      if (!continuousOn() || !cont) return;
      // Near either end: draw three more months there (and drop far-away ones).
      const room = 900;
      if (window.scrollY < room) {
        cont.from -= 3; if (cont.to - cont.from > CONT_MAX) cont.to = cont.from + CONT_MAX;
        return redrawKeepingPlace();
      }
      if (document.documentElement.scrollHeight - window.scrollY - window.innerHeight < room) {
        cont.to += 3; if (cont.to - cont.from > CONT_MAX) cont.from = cont.to - CONT_MAX;
        return redrawKeepingPlace();
      }
      // The month whose 1st has passed a third of the way down the screen is "this month".
      const line = headerBottom() + (window.innerHeight - headerBottom()) / 3;
      let no = null;
      for (const n of calendarEl.querySelectorAll('.day[data-date$="-01"]')) {
        if (n.getBoundingClientRect().top > line) break;
        const d = parseKey(n.dataset.date);
        no = monthNo(d.getFullYear(), d.getMonth());
      }
      if (no == null) no = cont.from;
      if (no === monthNo(view.y, view.m)) return;
      const y = Math.floor(no / 12), m = no % 12;
      const t = new Date();
      view = { ...view, y, m, d: y === t.getFullYear() && m === t.getMonth() ? t.getDate() : 1 };
      sessionStorage.setItem(VIEW_KEY, JSON.stringify(view));
      $('#month-title').textContent = `${MONTH_NAMES[m]} ${y}`;
      document.documentElement.style.setProperty('--month', state.settings.monthColors[m]);
      // Grey out the days that aren't in the new month.
      for (const n of calendarEl.querySelectorAll('.day')) n.classList.toggle('outside', n.dataset.date.slice(0, 7) !== `${y}-${pad(m + 1)}`);
      updateFavicon();
      renderSeason();
    });
  }, { passive: true });

  // ---------- Find (Ctrl+F) ----------
  // Searches task wording and descriptions in this month, this year or
  // everything. Every match on screen is highlighted; Enter / Shift+Enter
  // (or the arrows, or F3) step through them like a browser's Ctrl+F.
  const findbar = $('#findbar');
  const find = {
    q: '', matchCase: false, word: false,
    scope: sessionStorage.getItem('tally.findScope') || 'month',
    anchor: null,      // { y, m } the month/year being searched (fixed while you step)
    matches: [], idx: -1, hits: new Set(),
  };
  const findOpen = () => !findbar.hidden;
  let steppingToMatch = false;
  const fkey = (k, kind, id) => `${k}|${kind}|${id}`;

  function findRegex() {
    if (!find.q) return null;
    let src = find.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (find.word) src = `(?<![\\p{L}\\p{N}_])${src}(?![\\p{L}\\p{N}_])`;
    return new RegExp(src, 'gu' + (find.matchCase ? '' : 'i'));
  }
  function scopeRange() {
    const { y, m } = find.anchor;
    if (find.scope === 'month') return [`${y}-${pad(m + 1)}-01`, dateKey(new Date(y, m + 1, 0))];
    if (find.scope === 'year') return [`${y}-01-01`, `${y}-12-31`];
    // Everything: from the first task to the last (repeating tasks up to a year ahead).
    const keys = Object.keys(state.tasks).sort();
    let lo = keys[0] || todayKey(), hi = keys[keys.length - 1] || todayKey();
    for (const r of state.recurring) if (r.start < lo) lo = r.start;
    const ahead = addDays(todayKey(), 365);
    if (state.recurring.some((r) => !r.end || r.end > hi)) hi = hi > ahead ? hi : ahead;
    return [lo, hi];
  }
  function computeMatches() {
    const keep = find.matches[find.idx];
    const keepKey = keep && fkey(keep.k, keep.kind, keep.id);
    find.matches = [];
    find.hits = new Set();
    const re = findRegex();
    if (re) {
      const [lo, hi] = scopeRange();
      for (let k = lo; k <= hi; k = addDays(k, 1)) {
        for (const it of itemsFor(k)) {
          re.lastIndex = 0;
          const inText = re.test(it.text);
          re.lastIndex = 0;
          if (inText || (it.notes && re.test(it.notes))) {
            find.matches.push({ k, kind: it.kind, id: it.id });
            find.hits.add(fkey(k, it.kind, it.id));
          }
        }
      }
    }
    find.idx = keepKey ? find.matches.findIndex((x) => fkey(x.k, x.kind, x.id) === keepKey) : -1;
    renderFindCount();
  }
  function renderFindCount() {
    const n = find.matches.length;
    $('#find-count').textContent = !find.q ? '' : !n ? 'No results' : find.idx >= 0 ? `${find.idx + 1} of ${n}` : `${n} match${n === 1 ? '' : 'es'}`;
    $('#find-count').classList.toggle('none', !!find.q && !n);
    $('#find-prev').disabled = $('#find-next').disabled = !n;
  }
  /** Mark matches in whatever is drawn: rows (with the words highlighted), or days in year view. */
  function paintFind() {
    for (const n of calendarEl.querySelectorAll('.find-hit, .find-current')) n.classList.remove('find-hit', 'find-current', 'find-notes');
    for (const m of calendarEl.querySelectorAll('mark.find-mark')) m.replaceWith(m.textContent);
    if (!findOpen() || !find.hits.size) return;
    const re = findRegex();
    const cur = find.matches[find.idx];
    const curKey = cur && fkey(cur.k, cur.kind, cur.id);
    if (view.mode === 'year') {
      for (const x of find.matches) calendarEl.querySelector(`.mini-day[data-date="${x.k}"]`)?.classList.add('find-hit');
      if (cur) calendarEl.querySelector(`.mini-day[data-date="${cur.k}"]`)?.classList.add('find-current');
      return;
    }
    for (const li of calendarEl.querySelectorAll('.task')) {
      const k = li.closest('.day').dataset.date;
      const key = fkey(k, li.dataset.kind, li.dataset.id);
      if (!find.hits.has(key)) continue;
      li.classList.add('find-hit');
      if (key === curKey) li.classList.add('find-current');
      // A match in the description (not shown here) lights up its ≡ mark instead.
      const src = li.dataset.kind === 'rec' ? findRule(li.dataset.id) : findTask(k, li.dataset.id);
      re.lastIndex = 0;
      if (src && src.notes && re.test(src.notes)) li.classList.add('find-notes');
      const span = li.querySelector('.text');
      if (!span || span.children.length) continue; // being edited
      const text = span.textContent;
      const frag = document.createDocumentFragment();
      let last = 0;
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        frag.append(text.slice(last, m.index), el('mark', { class: 'find-mark' }, m[0]));
        last = m.index + m[0].length;
      }
      if (last) { frag.append(text.slice(last)); span.replaceChildren(frag); }
    }
  }
  /** Go to match number i (wraps around) and highlight it. */
  function goToMatch(i) {
    const n = find.matches.length;
    if (!n) return;
    find.idx = ((i % n) + n) % n;
    const { k, kind, id } = find.matches[find.idx];
    renderFindCount();
    cursor = { k, i: Math.max(0, itemsFor(k).findIndex((it) => it.kind === kind && it.id === id)) };
    clearSelection();
    const shown = view.mode !== 'year' && dayEl(k);
    steppingToMatch = true;
    const go = shown ? Promise.resolve() : setView({ ...dateView(parseKey(k)), mode: view.mode === 'year' ? 'month' : view.mode });
    steppingToMatch = false;
    go.then(() => { paintCursor(true); paintFind(); });
  }
  /** First match on or after where you are (the highlight, else the month in view). */
  function nearestMatch(dir) {
    if (find.idx >= 0) return goToMatch(find.idx + dir);
    const from = cursor ? cursor.k : `${view.y}-${pad(view.m + 1)}-01`;
    const i = find.matches.findIndex((x) => x.k >= from);
    goToMatch(dir > 0 ? (i < 0 ? 0 : i) : (i <= 0 ? find.matches.length - 1 : i - 1));
  }
  function refreshFind(jump) {
    find.idx = -1;
    computeMatches();
    paintFind();
    if (jump && find.matches.length) nearestMatch(1);
  }
  function openFind() {
    findbar.hidden = false;
    if (!find.anchor) find.anchor = { y: view.y, m: view.m };
    const sel = getSelection().toString().trim();
    if (sel && !sel.includes('\n') && sel.length < 60) $('#find-input').value = find.q = sel;
    renderFindScope();
    computeMatches();
    paintFind();
    $('#find-input').focus();
    $('#find-input').select();
  }
  function closeFind() {
    if (!findOpen()) return;
    findbar.hidden = true;
    find.anchor = null;
    paintFind();
  }
  function renderFindScope() {
    for (const b of findbar.querySelectorAll('[data-scope]')) b.setAttribute('aria-pressed', String(b.dataset.scope === find.scope));
    $('#find-case').setAttribute('aria-pressed', String(find.matchCase));
    $('#find-word').setAttribute('aria-pressed', String(find.word));
  }
  let findTyping = null;
  $('#find-input').addEventListener('input', (e) => {
    find.q = e.target.value;
    find.anchor = { y: view.y, m: view.m };
    clearTimeout(findTyping);
    findTyping = setTimeout(() => refreshFind(true), 150);
  });
  $('#find-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(findTyping); if (find.q !== e.target.value) { find.q = e.target.value; refreshFind(false); } nearestMatch(e.shiftKey ? -1 : 1); }
  });
  const toggleFind = (prop) => { find[prop] = !find[prop]; renderFindScope(); refreshFind(true); };
  $('#find-case').addEventListener('click', () => toggleFind('matchCase'));
  $('#find-word').addEventListener('click', () => toggleFind('word'));
  for (const b of findbar.querySelectorAll('[data-scope]')) {
    b.addEventListener('click', () => {
      find.scope = b.dataset.scope;
      sessionStorage.setItem('tally.findScope', find.scope);
      find.anchor = { y: view.y, m: view.m };
      renderFindScope();
      refreshFind(true);
    });
  }
  $('#find-prev').addEventListener('click', () => nearestMatch(-1));
  $('#find-next').addEventListener('click', () => nearestMatch(1));
  $('#find-close').addEventListener('click', closeFind);
  findbar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
    else if (e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); toggleFind('matchCase'); }
    else if (e.altKey && e.key.toLowerCase() === 'w') { e.preventDefault(); toggleFind('word'); }
  });
  // ----- Replace -----
  // Replaces in the wording and description of matched tasks. A repeating task
  // changes from that day on (like editing it); earlier days keep the old words.
  function setReplaceOpen(open) {
    $('#replace-row').hidden = !open;
    $('#find-expand').setAttribute('aria-expanded', String(open));
    findbar.classList.toggle('with-replace', open);
  }
  $('#find-expand').addEventListener('click', () => {
    const open = $('#replace-row').hidden;
    setReplaceOpen(open);
    (open ? $('#replace-input') : $('#find-input')).focus();
  });
  function replaceIn(src, re, withText) {
    let n = 0;
    const swap = (s) => s.replace(re, () => { n++; return withText; });
    src.text = swap(src.text);
    if (src.notes) src.notes = swap(src.notes);
    return n;
  }
  function replaceOne() {
    const re = findRegex();
    if (!re || !find.matches.length) return;
    if (find.idx < 0) return nearestMatch(1); // first show which one will change
    const { k, kind, id } = find.matches[find.idx];
    const withText = $('#replace-input').value;
    const at = find.idx;
    let n = 0;
    mutate(() => { n = replaceIn(kind === 'rec' ? splitRule(findRule(id), k) : findTask(k, id), re, withText); });
    // mutate redrew and recounted. The same number is now the next match, unless
    // this task still matches (the new words contain the search), then step past it.
    const cur = find.matches[at];
    const still = cur && cur.k === k && (cur.id === id || kind === 'rec');
    if (find.matches.length) goToMatch(still ? at + 1 : at);
    else { find.idx = -1; renderFindCount(); }
    if (n) toast(`Replaced ${n} match${n === 1 ? '' : 'es'}`, true);
  }
  function replaceAll() {
    const re = findRegex();
    if (!re || !find.matches.length) return;
    const withText = $('#replace-input').value;
    const tasksHit = find.matches.length;
    let n = 0;
    mutate(() => {
      const rulesDone = new Set();
      for (const { k, kind, id } of find.matches) {
        if (kind === 'rec') {
          // Once per repeating task, from its first match in the search on.
          if (rulesDone.has(id)) continue;
          rulesDone.add(id);
          const r = findRule(id);
          if (!r) continue;
          const part = splitRule(r, k);
          rulesDone.add(part.id);
          n += replaceIn(part, re, withText);
        } else {
          const t = findTask(k, id);
          if (t) n += replaceIn(t, re, withText);
        }
      }
    });
    find.idx = -1;
    renderFindCount();
    toast(`Replaced ${n} match${n === 1 ? '' : 'es'} in ${tasksHit} task${tasksHit === 1 ? '' : 's'}`, true);
  }
  $('#replace-one').addEventListener('click', replaceOne);
  $('#replace-all').addEventListener('click', replaceAll);
  $('#replace-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.altKey) { e.preventDefault(); replaceAll(); }
    else if (e.key === 'Enter') { e.preventDefault(); replaceOne(); }
  });

  // Ctrl+F opens this instead of the browser's find (Ctrl+H with replace); F3 steps through matches.
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (page === 'notes') { // Ctrl+F on the notes page searches the notes only
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); openNotesSearch(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      setReplaceOpen(true);
      openFind();
      if (find.q) $('#replace-input').focus();
    }
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); }
    else if (e.key === 'F3' && findOpen()) { e.preventDefault(); nearestMatch(e.shiftKey ? -1 : 1); }
  }, true);

  // ---------- Day view ----------
  // Double-click a day: everything on it in one list, with times, tags,
  // descriptions and checkboxes. Click a task to edit it; type to add one.
  const dayDialog = $('#day-dialog');
  let dayViewKey = null;

  function openDayView(k) {
    dayViewKey = k;
    if (!dayDialog.open) dayDialog.showModal(); // open first so the rows can be measured
    renderDayView();
    $('#day-add-text').value = '';
    $('#day-add-text').focus();
  }
  const TRASH_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg>';
  function delBtn(it) {
    const b = el('button', {
      type: 'button', class: 'day-del',
      title: it.kind === 'rec' ? 'Skip on this day (Delete)' : 'Delete (Delete)',
      'aria-label': it.kind === 'rec' ? `Skip "${it.text}" on this day` : `Delete "${it.text}"`,
    });
    b.innerHTML = TRASH_SVG;
    return b;
  }
  function renderDayView() {
    const k = dayViewKey;
    const d = parseKey(k);
    const items = itemsFor(k);
    const n = items.length, done = items.filter((it) => it.done).length;
    const today = todayKey();
    const rel = k === today ? 'Today · ' : k === addDays(today, 1) ? 'Tomorrow · ' : k === addDays(today, -1) ? 'Yesterday · ' : '';
    $('#day-title').textContent = `${DAY_NAMES[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
    dayDialog.style.setProperty('--month', state.settings.monthColors[d.getMonth()]);
    $('#day-count').textContent = rel + (!n ? 'Nothing planned' : done === n ? `All ${n} done` : `${done} of ${n} done`);
    dayDialog.classList.toggle('complete', n > 0 && done === n);
    renderSegments($('#day-bar'), n, done);
    $('#day-list').replaceChildren(...items.map((it) => {
      const tag = tagById(it.tag);
      return el('li', {
        class: 'day-item' + (it.done ? ' done' : ''), dataset: { kind: it.kind, id: it.id },
        style: tag ? `--tag:${tag.color}` : null,
      },
      el('input', { type: 'checkbox', checked: it.done, 'aria-label': `Mark "${it.text}" done` }),
      el('span', { class: 'day-time' }, it.time ? el('span', { class: 'time' }, fmtTime(it.time)) : null),
      el('button', { type: 'button', class: 'day-body', title: 'Edit this task' },
        el('span', { class: 'day-text' }, it.text, it.kind === 'rec' ? el('span', { class: 'rep', title: describeRule(it.rule) }, ' ↻') : null),
        it.notes ? el('span', { class: 'day-notes' }, it.notes) : null),
      tag ? el('span', { class: 'day-tag' }, el('span', { class: 'tag-dot' }), tag.name) : null,
      delBtn(it));
    }));
    // Always the same size: the usual number of rows (blank ones fill in), and it
    // scrolls when a day has more than fits.
    const rows = Math.max(1, Number(state.settings.minRows) || 1);
    const list = $('#day-list');
    list.style.setProperty('--day-rows', rows);
    // Blank rows fill whatever room is left (a task with a long description takes more).
    const rowH = 40;
    let used = [...list.children].reduce((sum, li) => sum + li.offsetHeight, 0);
    for (; used + rowH <= list.clientHeight; used += rowH) list.append(el('li', { class: 'day-item blank', 'aria-hidden': 'true' }));
    list.scrollTop = 0;
  }
  $('#day-list').addEventListener('change', (e) => {
    const row = e.target.closest('.day-item');
    if (row) setDone(dayViewKey, row.dataset.kind, row.dataset.id, e.target.checked);
  });
  $('#day-list').addEventListener('click', (e) => {
    const del = e.target.closest('.day-del');
    if (del) {
      const r = del.closest('.day-item');
      removeTask(dayViewKey, r.dataset.kind, r.dataset.id);
      return;
    }
    const row = e.target.closest('.day-body') && e.target.closest('.day-item');
    if (row) openTaskDialog(dayViewKey, row.dataset.kind, row.dataset.id); // opens on top; closing it comes back here
  });
  $('#day-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#day-add-text').value.trim();
    if (!text) return;
    const k = dayViewKey;
    const t = withAutoTime(text, null);
    mutate(() => { (state.tasks[k] = state.tasks[k] || []).push({ id: uid(), text: t.text, done: false, tag: defaultTag(), time: t.time }); });
    $('#day-add-text').value = '';
  });
  const stepDay = (n) => openDayView(addDays(dayViewKey, n));
  $('#day-prev').addEventListener('click', () => stepDay(-1));
  $('#day-next').addEventListener('click', () => stepDay(1));
  $('#day-close').addEventListener('click', () => dayDialog.close());
  dayDialog.addEventListener('keydown', (e) => {
    // Delete on a focused task (Tab to it) removes it; focus moves to the next one.
    const row = e.target.closest && e.target.closest('.day-item');
    if (e.key === 'Delete' && row && !row.classList.contains('blank')) {
      e.preventDefault();
      const idx = [...$('#day-list').children].indexOf(row);
      removeTask(dayViewKey, row.dataset.kind, row.dataset.id);
      const next = $('#day-list').children[idx]?.querySelector('.day-body') || $('#day-list').children[idx - 1]?.querySelector('.day-body');
      (next || $('#day-add-text')).focus();
      return;
    }
    if (e.target.matches('input[type="text"]') && e.target.value) return; // arrows move the text cursor
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'y' || (e.shiftKey && key === 'z'))) { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); undo(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepDay(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepDay(1); }
  });

  /** Bottom bar: how many of today's tasks are done, with a slim bar that turns
      green with a check once everything is done. Redrawn on every change. */
  let todayWasDone = null; // the buddy cheers when the last task of the day gets checked off
  function renderTodayProgress() {
    const items = itemsFor(todayKey());
    const n = items.length, d = items.filter((it) => it.done).length;
    const all = n > 0 && d === n;
    if (all && todayWasDone === false && window.TallyBuddy) TallyBuddy.celebrate();
    todayWasDone = all;
    const btn = $('#today-progress');
    btn.classList.toggle('complete', all);
    btn.classList.toggle('empty', !n);
    btn.querySelector('.sb-progress-label').textContent = !n ? 'Nothing planned today'
      : `${all ? '✓ ' : ''}Today ${d}/${n} done`;
    renderSegments(btn.querySelector('.sb-bar'), n, d);
  }

  /** One segment per task today; a segment fills in when its task is checked off. */
  function renderSegments(bar, n, d) {
    bar.replaceChildren(...Array.from({ length: n }, (_, i) => el('span', { class: 'sb-seg' + (i < d ? ' done' : '') })));
  }

  /** The tab icon is the logo in this month's colors. */
  let faviconFor = null, colorProbe = null;
  function updateFavicon() {
    // Read the colors off hidden spans (the logo itself fades, so it would lag a month behind).
    if (!colorProbe) {
      colorProbe = [el('span', { hidden: true, style: 'color: var(--brand)' }), el('span', { hidden: true, style: 'color: var(--brand-2)' })];
      document.body.append(...colorProbe);
    }
    const probe = $('.brand-logo');
    const [t, c] = colorProbe.map((n) => getComputedStyle(n).color);
    if (faviconFor === t + c) return;
    faviconFor = t + c;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="160 26 344 264">${probe.innerHTML}</svg>`
      .replace(/class="t"/g, `fill="${t}"`).replace(/class="tl"/g, `stroke="${t}"`).replace(/class="cl"/g, `stroke="${c}"`);
    let link = document.querySelector('link#live-icon');
    if (!link) {
      document.querySelectorAll('link[rel~="icon"]').forEach((n) => n.remove());
      link = el('link', { id: 'live-icon', rel: 'icon', type: 'image/svg+xml' });
      document.head.append(link);
    }
    link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  /** "December 13 – 19, 2026", "Nov 29 – Dec 5, 2026", "Dec 27, 2026 – Jan 2, 2027" */
  function weekTitle(startKey) {
    const a = parseKey(startKey), b = parseKey(addDays(startKey, 6));
    const mon = (d) => MONTH_NAMES[d.getMonth()].slice(0, 3);
    if (a.getFullYear() !== b.getFullYear()) return `${mon(a)} ${a.getDate()}, ${a.getFullYear()} – ${mon(b)} ${b.getDate()}, ${b.getFullYear()}`;
    if (a.getMonth() !== b.getMonth()) return `${mon(a)} ${a.getDate()} – ${mon(b)} ${b.getDate()}, ${b.getFullYear()}`;
    return `${MONTH_NAMES[a.getMonth()]} ${a.getDate()} – ${b.getDate()}, ${a.getFullYear()}`;
  }

  /** Twelve small months. A day with tasks is tinted in its month's color;
      fully tinted once everything that day is checked off. */
  function renderYear() {
    const { y } = view;
    const today = todayKey();
    const frag = document.createDocumentFragment();
    for (let m = 0; m < 12; m++) {
      const first = new Date(y, m, 1);
      const days = new Date(y, m + 1, 0).getDate();
      const grid = el('div', { class: 'mini-grid' }, ...inWeekOrder(DAY_SHORT).map((s) => el('span', { class: 'mini-dow' }, s)));
      for (let i = 0; i < lead(first); i++) grid.append(el('span'));
      let total = 0, done = 0;
      for (let d = 1; d <= days; d++) {
        const k = `${y}-${pad(m + 1)}-${pad(d)}`;
        const items = itemsFor(k);
        const n = items.length, nd = items.filter((it) => it.done).length;
        total += n; done += nd;
        grid.append(el('button', {
          type: 'button',
          class: 'mini-day' + (n ? (nd === n ? ' all-done' : ' has-tasks') : '') + (k === today ? ' today' : ''),
          dataset: { date: k },
          // Brighter the more of the day got done: a faint tint with nothing done, full color when all are.
          style: n ? `--fill:${Math.round(15 + 85 * (nd / n))}%` : null,
          title: n ? `${shortDate(k)}: ${nd} of ${n} done` : shortDate(k),
        }, String(d)));
      }
      frag.append(el('section', { class: 'mini-month' + (y === new Date().getFullYear() && m === new Date().getMonth() ? ' current' : ''), style: `--month:${state.settings.monthColors[m]}` },
        el('button', { type: 'button', class: 'mini-head', dataset: { month: m }, title: `Open ${MONTH_NAMES[m]}` },
          el('span', {}, MONTH_NAMES[m]),
          total ? el('span', { class: 'mini-count' }, `${done}/${total}`) : null),
        grid));
    }
    calendarEl.className = 'calendar year';
    calendarEl.replaceChildren(frag);
  }

  function renderItem(it, k) {
    const tag = tagById(it.tag);
    const li = el('li', {
      class: 'task' + (it.done ? ' done' : ''),
      draggable: 'true',
      style: tag ? `--tag:${tag.color}` : null, // the time pill uses the tag's color
      dataset: { id: it.id, kind: it.kind },
      title: [[tag ? tag.name : '', it.kind === 'rec' ? describeRule(it.rule) : ''].filter(Boolean).join(' · '), it.notes || '']
        .filter(Boolean).join('\n') || null,
    },
    el('input', { type: 'checkbox', checked: it.done, 'aria-label': `Mark "${it.text}" done` }),
    it.time ? el('span', { class: 'time' }, fmtTime(it.time)) : null,
    el('span', { class: 'text' }, it.text));
    if (it.kind === 'rec') li.append(el('span', { class: 'rep', 'aria-label': 'Repeating' }, '↻'));
    // Has a description: a small notes mark just before the tag dot. The week view
    // has room to show the description itself, under the task.
    if (it.notes && view.mode === 'week') li.append(el('span', { class: 'task-notes' }, it.notes));
    else if (it.notes) li.append(el('span', { class: 'notes-mark', 'aria-label': 'Has a description' }));
    // Tag: a small colored dot on the right side of the row.
    if (tag) li.append(el('span', { class: 'tag-dot task-tag', style: `--tag:${tag.color}`, 'aria-label': `${tag.name} tag` }));
    return li;
  }

  // ---------- Calendar interactions ----------
  calendarEl.addEventListener('change', (e) => {
    if (!e.target.matches('.task input[type="checkbox"]')) return;
    const li = e.target.closest('.task');
    const k = li.closest('.day').dataset.date;
    setDone(k, li.dataset.kind, li.dataset.id, e.target.checked);
  });
  function setDone(k, kind, id, checked) {
    mutate(() => {
      if (kind === 'rec') {
        const r = findRule(id);
        r.done = r.done || {};
        if (checked) r.done[k] = true; else delete r.done[k];
      } else {
        findTask(k, id).done = checked;
      }
    });
  }

  calendarEl.addEventListener('click', (e) => {
    if (view.mode === 'year') {
      const pick = e.target.closest('.mini-day, .mini-head');
      if (!pick) return;
      if (pick.dataset.date) return setView({ ...dateView(parseKey(pick.dataset.date)), mode: 'month' });
      return setView({ m: Number(pick.dataset.month), d: 1, mode: 'month' });
    }
    if (suppressClick) { suppressClick = false; return; } // the end of a Ctrl+drag box
    if (e.target.matches('input')) return;
    const day = e.target.closest('.day');
    if (!day) return;
    const task = e.target.closest('.task');
    const k = day.dataset.date;
    if (task) {
      cursor = { k, i: [...day.querySelectorAll('.task')].indexOf(task) };
      paintCursor(false);
      if (e.ctrlKey || e.metaKey) { // Ctrl+click adds or removes it from the selection
        const key = keyOf(task);
        if (!selected.delete(key)) selected.add(key);
        selectedDays.clear(); // tasks or days are selected, not both
        return paintSelection();
      }
      if (e.shiftKey) return cycleTag(k, task);
      clearSelection();
      return; // a single click just highlights; double-click opens the editor
    }
    if (e.ctrlKey || e.metaKey) { // Ctrl+click on a date bar or empty space selects the day (for pasting)
      if (!selectedDays.delete(k)) selectedDays.add(k);
      selected = new Set();
      return paintSelection();
    }
    clearSelection();
    cursor = { k, i: day.querySelectorAll('.task').length };
    const slot = e.target.closest('.slot');
    if (slot) return startInlineAdd(k, slot);
    // Date bar or other empty space: put the highlight on the day's empty row,
    // ready for Ctrl+V or Enter.
    paintCursor(false);
  });
  calendarEl.addEventListener('dblclick', (e) => {
    if (view.mode === 'year' || e.shiftKey || e.target.matches('input')) return;
    const task = e.target.closest('.task');
    const day = e.target.closest('.day');
    if (!day) return;
    getSelection().removeAllRanges(); // double-click selects a word; clear it
    if (task) openTaskDialog(day.dataset.date, task.dataset.kind, task.dataset.id);
    else openDayView(day.dataset.date); // the date bar or an empty row
  });
  // Shift+click shouldn't select text.
  calendarEl.addEventListener('mousedown', (e) => { if (e.shiftKey && e.target.closest('.task')) e.preventDefault(); });

  /** Move a task to the next tag in TAG_CYCLE (skipping tags that were removed). */
  function cycleTag(k, li) {
    const { kind, id } = li.dataset;
    const src = kind === 'rec' ? findRule(id) : findTask(k, id);
    if (!src) return;
    let next = TAG_CYCLE[src.tag] || 'normal';
    for (let n = 0; n < 3 && !tagById(next); n++) next = TAG_CYCLE[next];
    if (!tagById(next)) return;
    // A repeating task changes from this day on, like editing it in the dialog.
    mutate(() => { (kind === 'rec' ? splitRule(findRule(id), k) : findTask(k, id)).tag = next; });
  }

  // ---------- Keyboard cursor ----------
  // Arrow keys move a highlight between tasks (and each day's first empty row).
  // Up from a day's top row goes to the bottom of the day above; left/right go
  // to the neighbouring day. Enter edits (or adds), Space checks off, Esc hides it.
  let cursor = null;       // { k: date, i: row index; i === number of tasks means the empty row }
  const dayEl = (k) => calendarEl.querySelector(`.day[data-date="${k}"]`);
  function cursorEl() {
    const day = cursor && dayEl(cursor.k);
    if (!day) return null;
    const tasks = day.querySelectorAll('.task');
    return cursor.i < tasks.length ? tasks[cursor.i] : day.querySelector('.slot');
  }
  function paintCursor(scroll) {
    calendarEl.querySelectorAll('.cursor').forEach((n) => n.classList.remove('cursor'));
    const n = view.mode === 'year' ? null : cursorEl();
    if (!n) return;
    n.classList.add('cursor');
    if (scroll) keepInView(n);
  }
  /** Scroll so the highlighted row is visible without hiding its date: when it
      leaves the screen, the page lines up its whole week (date bar included)
      just under the pinned headers. */
  function keepInView(n) {
    const dow = calendarEl.querySelector('.dow');
    const top = $('.topbar').offsetHeight + (dow ? dow.offsetHeight : 0) + 6;
    const bottom = window.innerHeight - $('.statusbar').offsetHeight - 6;
    const day = n.closest('.day').getBoundingClientRect();
    const row = n.getBoundingClientRect();
    if (day.top >= top && row.bottom <= bottom) return;
    // Week top under the headers if the row then fits; otherwise just bring the row up.
    const delta = row.bottom - day.top <= bottom - top ? day.top - top : row.bottom - bottom;
    window.scrollTo({ top: window.scrollY + delta, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  function moveCursor(dDays, dRows) {
    if (view.mode === 'year') return;
    if (!cursor || !dayEl(cursor.k)) {
      const t = todayKey();
      cursor = { k: dayEl(t) ? t : calendarEl.querySelector('.day:not(.outside)').dataset.date, i: 0 };
    } else {
      let { k, i } = cursor;
      if (dRows) {
        i += dRows;
        if (i < 0) { k = addDays(k, -7); i = Math.max(0, itemsFor(k).length - 1); }
        else if (i > itemsFor(k).length) { k = addDays(k, 7); i = 0; }
      }
      if (dDays) { k = addDays(k, dDays); i = Math.min(i, itemsFor(k).length); }
      cursor = { k, i };
      // Walked off the page: follow it, then show the highlight once it's drawn.
      if (!dayEl(k)) return setView(dateView(parseKey(k))).then(() => paintCursor(true));
    }
    paintCursor(true);
  }
  function cursorEnter() {
    const n = cursorEl();
    if (!n) return;
    if (n.classList.contains('task')) startInlineEdit(cursor.k, n);
    else startInlineAdd(cursor.k, n);
  }
  /** Ctrl+arrow: first/last task of the day, or start/end of the week. */
  function jumpCursor(dDays, dRows) {
    if (view.mode === 'year') return;
    if (!cursor || !dayEl(cursor.k)) return moveCursor(0, 0);
    let { k, i } = cursor;
    if (dRows < 0) i = 0;
    if (dRows > 0) i = Math.max(0, itemsFor(k).length - 1);
    if (dDays) {
      const dow = lead(parseKey(k));
      k = addDays(k, dDays < 0 ? -dow : 6 - dow);
      i = Math.min(i, itemsFor(k).length);
    }
    cursor = { k, i };
    paintCursor(true);
  }
  /** Take tasks off their days (no undo step of its own): one-off tasks are
      removed, repeating ones are skipped on that day. */
  function dropFromDays(list) {
    for (const { k, kind, id } of list) {
      if (kind === 'rec') {
        const r = findRule(id);
        if (r) { (r.skip = r.skip || {})[k] = true; if (r.done) delete r.done[k]; }
      } else if (state.tasks[k]) {
        state.tasks[k] = state.tasks[k].filter((x) => x.id !== id);
        if (!state.tasks[k].length) delete state.tasks[k];
      }
    }
  }
  /** Delete (or cut) several tasks as one undo step. */
  function removeMany(list, message) {
    mutate(() => dropFromDays(list), message || `Deleted ${list.length} task${list.length === 1 ? '' : 's'}`);
    selected = new Set();
    paintSelection();
  }
  /** Remove a one-off task; a repeating task is skipped for that day. */
  function removeTask(k, kind, id, message) {
    if (kind === 'rec') {
      const r = findRule(id);
      if (!r) return render(); // already gone
      mutate(() => { (r.skip = r.skip || {})[k] = true; if (r.done) delete r.done[k]; }, message || `Skipped "${r.text}" on ${shortDate(k)}`);
    } else {
      const t = findTask(k, id);
      if (!t) return render(); // already gone
      mutate(() => {
        state.tasks[k] = state.tasks[k].filter((x) => x.id !== id);
        if (!state.tasks[k].length) delete state.tasks[k];
      }, message || `Deleted "${t.text}"`);
    }
    // Keep the highlight on the same row, or the new last task if the bottom one went.
    if (cursor && cursor.k === k) {
      cursor.i = Math.min(cursor.i, Math.max(0, itemsFor(k).length - 1));
      paintCursor(false);
    }
  }
  /** Delete key on the highlighted task. */
  function cursorDelete() {
    const n = cursorEl();
    if (n && n.classList.contains('task')) removeTask(cursor.k, n.dataset.kind, n.dataset.id);
  }
  function cursorToggle() {
    const n = cursorEl();
    const box = n && n.querySelector('input[type="checkbox"]');
    if (box) { box.checked = !box.checked; box.dispatchEvent(new Event('change', { bubbles: true })); }
  }

  /** Edit a task's wording in place. Enter saves, Esc cancels. */
  function startInlineEdit(k, li) {
    const span = li.querySelector('.text');
    const old = span.textContent;
    const input = el('input', { type: 'text', class: 'edit-text', value: old, 'aria-label': 'Edit task' });
    li.draggable = false;
    span.replaceWith(input);
    input.focus();
    input.select();
    let finished = false;
    const finish = (save, moveDown) => {
      if (finished) return;
      finished = true;
      const text = input.value.trim();
      const { kind, id } = li.dataset;
      if (!save || !text || text === old) render();
      else mutate(() => {
        const src = kind === 'rec' ? splitRule(findRule(id), k) : findTask(k, id);
        const t = withAutoTime(text, src.time);
        src.text = t.text; src.time = t.time;
      });
      // Enter: highlight the row below (the task may have moved if it got a time).
      if (moveDown) {
        const at = [...(dayEl(k) || calendarEl).querySelectorAll('.task')].findIndex((n) => n.dataset.id === id);
        cursor = { k, i: at < 0 ? itemsFor(k).length : at + 1 };
        paintCursor(true);
      }
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true, true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      else if (e.key === 'Tab') { e.preventDefault(); finish(true); addOnDay(addDays(k, e.shiftKey ? -1 : 1)); }
    });
    input.addEventListener('blur', () => finish(true));
  }

  // ---------- Time auto-detect (core.js, shared with the phone page) ----------
  const { parseTime } = TallyCore;
  /** Tidy what was typed: pull out a time (if on and none set yet), then capitalize (if on). */
  function withAutoTime(text, time) {
    let out = { text, time: time || null };
    if (!time && state.settings.autoTime !== false) out = parseTime(text) || out;
    if (state.settings.autoCap !== false) out.text = capitalize(out.text);
    return out;
  }
  const { capitalize } = TallyCore;

  /** Tab: start typing a new task on another day (the next one; Shift+Tab the one before). */
  function addOnDay(k) {
    cursor = { k, i: itemsFor(k).length };
    const go = dayEl(k) ? Promise.resolve() : setView(dateView(parseKey(k)));
    go.then(() => {
      paintCursor(true);
      const slot = cursorEl();
      if (slot && slot.classList.contains('slot')) startInlineAdd(k, slot);
    });
  }

  /** Type straight into an empty row, like a spreadsheet. Enter adds and highlights the next row. */
  function startInlineAdd(k, slot) {
    const input = el('input', { type: 'text', 'aria-label': `New task for ${shortDate(k)}` });
    slot.replaceChildren(input);
    input.focus();
    let finished = false;
    const finish = (keepGoing) => {
      if (finished) return;
      finished = true;
      const text = input.value.trim();
      if (!text) { render(); return; }
      const t = withAutoTime(text, null);
      mutate(() => { (state.tasks[k] = state.tasks[k] || []).push({ id: uid(), text: t.text, done: false, tag: defaultTag(), time: t.time }); });
      if (cursor && cursor.k === k) { cursor.i = itemsFor(k).length; paintCursor(false); }
      // Enter: highlight the next row; typing fills it in, the arrows move on.
      if (keepGoing) { cursor = { k, i: itemsFor(k).length }; paintCursor(true); }
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { finished = true; render(); }
      else if (e.key === 'Tab') { e.preventDefault(); finish(false); addOnDay(addDays(k, e.shiftKey ? -1 : 1)); }
    });
    input.addEventListener('blur', () => finish(false));
    // Pasting a copied task into an empty row keeps its tag and time.
    input.addEventListener('paste', (e) => {
      const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
      const copiedText = copied && copied.map((i) => i.text).join('\n');
      if (!copied || input.value || (text && text.replace(/\r\n/g, '\n').trim() !== copiedText.trim())) return;
      e.preventDefault();
      finished = true;
      pasteTo(k);
    });
  }

  // ---------- Copy / paste ----------
  // Keyboard actions only ever use the highlight box (or the selection), never
  // the mouse position: copy the highlighted task, click or arrow to a day,
  // then Ctrl+V. Tag, time and description come along; copies start unchecked.
  let copied = null;       // [{ text, tag, time, notes }]

  function itemAt(k, kind, id) {
    const src = kind === 'rec' ? findRule(id) : findTask(k, id);
    return src ? { text: src.text, tag: src.tag || null, time: src.time || null, notes: src.notes || '' } : null;
  }
  const itemsLabel = (items) => (items.length === 1 ? `"${items[0].text}"` : `${items.length} tasks`);
  function copyItems(items, quiet) {
    items = items.filter(Boolean);
    if (!items.length) return;
    copied = items;
    try { navigator.clipboard.writeText(items.map((i) => i.text).join('\n')).catch(() => {}); } catch (e) { /* not allowed here */ }
    if (!quiet) toast(`Copied ${itemsLabel(items)}. Click a day and press Ctrl+V to paste`);
  }
  /** Paste the copied task(s) into one day or several, as one undo step. */
  function pasteTo(days) {
    if (!copied) return;
    const items = copied;
    days = [].concat(days).sort();
    mutate(() => days.forEach((k) => items.forEach((item) => insertTask(k, { id: uid(), ...item, done: false }, null, false))),
      `Pasted ${itemsLabel(items)} to ${days.length === 1 ? shortDate(days[0]) : `${days.length} days`}`);
  }

  // ---------- Multi-select ----------
  // Ctrl+click adds or removes a task; Ctrl+drag draws a box that selects every
  // task it touches. Copy, cut, Delete and drag-and-drop then act on all of them.
  let selected = new Set(); // 'date|kind|id'
  const selKey = (k, kind, id) => `${k}|${kind}|${id}`;
  const keyOf = (li) => selKey(li.closest('.day').dataset.date, li.dataset.kind, li.dataset.id);
  // Days can be selected the same way (Ctrl+click or Ctrl+drag starting on a date
  // bar or empty space), so Ctrl+V can paste into all of them at once.
  const selectedDays = new Set(); // date keys
  function paintSelection() {
    for (const li of calendarEl.querySelectorAll('.task')) li.classList.toggle('selected', selected.has(keyOf(li)));
    for (const d of calendarEl.querySelectorAll('.day')) d.classList.toggle('day-selected', selectedDays.has(d.dataset.date));
  }
  function clearSelection() {
    if (!selected.size && !selectedDays.size) return;
    selected = new Set();
    selectedDays.clear();
    paintSelection();
  }
  /** Selected tasks that still exist, in date order, then their order within the day. */
  function selectedList() {
    const out = [];
    for (const s of selected) {
      const [k, kind, id] = s.split('|');
      const idx = itemsFor(k).findIndex((it) => it.kind === kind && it.id === id);
      if (idx >= 0) out.push({ k, kind, id, idx });
    }
    return out.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.idx - b.idx));
  }

  let marquee = null;        // Ctrl+drag box: { x, y (page coords), base selection, box element }
  let suppressClick = false; // the click that ends a box shouldn't also toggle a task
  calendarEl.addEventListener('mousedown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.button !== 0 || view.mode === 'year' || e.target.matches('input')) return;
    e.preventDefault(); // with Ctrl held, no native drag or text selection
    // Starting on a task selects tasks; starting on a date bar or empty space selects days.
    const days = !e.target.closest('.task');
    marquee = { x: e.clientX, y: e.clientY + window.scrollY, days, base: new Set(days ? selectedDays : selected), box: null };
  });
  document.addEventListener('mousemove', (e) => {
    if (!marquee) return;
    const y0 = marquee.y - window.scrollY;
    if (!marquee.box) {
      if (Math.hypot(e.clientX - marquee.x, e.clientY - y0) < 5) return; // still a click
      marquee.box = el('div', { class: 'marquee' });
      document.body.append(marquee.box);
    }
    const r = {
      left: Math.min(marquee.x, e.clientX), right: Math.max(marquee.x, e.clientX),
      top: Math.min(y0, e.clientY), bottom: Math.max(y0, e.clientY),
    };
    Object.assign(marquee.box.style, {
      left: `${r.left}px`, top: `${r.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px`,
    });
    const hits = (n) => {
      const b = n.getBoundingClientRect();
      return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
    };
    if (marquee.days) {
      selected = new Set();
      selectedDays.clear();
      marquee.base.forEach((k) => selectedDays.add(k));
      for (const d of calendarEl.querySelectorAll('.day')) if (hits(d)) selectedDays.add(d.dataset.date);
    } else {
      selectedDays.clear();
      selected = new Set(marquee.base);
      for (const li of calendarEl.querySelectorAll('.task')) if (hits(li)) selected.add(keyOf(li));
    }
    paintSelection();
  });
  document.addEventListener('mouseup', () => {
    if (!marquee) return;
    if (marquee.box) {
      marquee.box.remove();
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }); // in case the click lands outside the calendar
    }
    marquee = null;
  });

  // ---------- Drag and drop ----------
  let drag = null; // { kind, id, from }

  calendarEl.addEventListener('dragstart', (e) => {
    const li = e.target.closest && e.target.closest('.task');
    if (!li) return;
    // Dragging one of several selected tasks takes them all.
    const multi = li.classList.contains('selected') && selected.size > 1 ? selectedList() : null;
    drag = { kind: li.dataset.kind, id: li.dataset.id, from: li.closest('.day').dataset.date, multi };
    e.dataTransfer.effectAllowed = 'copyMove'; // hold Alt (or Ctrl) while dropping to copy
    e.dataTransfer.setData('text/plain', multi ? `${multi.length} tasks` : li.querySelector('.text').textContent);
    requestAnimationFrame(() => (multi ? calendarEl.querySelectorAll('.task.selected') : [li]).forEach((n) => n.classList.add('dragging')));
  });
  calendarEl.addEventListener('dragend', () => { drag = null; clearDropMarks(); render(); });

  function clearDropMarks() {
    calendarEl.querySelectorAll('.drop-target, .drop-before').forEach((n) => n.classList.remove('drop-target', 'drop-before'));
  }
  /** Which row the pointer is above: the task to insert before, or null for "end of list". */
  function dropBefore(day, y) {
    for (const li of day.querySelectorAll('.task:not(.dragging), .slot')) {
      const r = li.getBoundingClientRect();
      if (y < r.top + r.height / 2) return li.classList.contains('task') ? li : null;
    }
    return null;
  }
  calendarEl.addEventListener('dragover', (e) => {
    const day = e.target.closest('.day');
    if (!drag || !day) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = e.ctrlKey || e.altKey ? 'copy' : 'move';
    clearDropMarks();
    day.classList.add('drop-target');
    const before = dropBefore(day, e.clientY);
    const marker = before || day.querySelector('.slot');
    if (marker) marker.classList.add('drop-before');
  });
  calendarEl.addEventListener('dragleave', (e) => {
    if (!calendarEl.contains(e.relatedTarget)) clearDropMarks();
  });
  calendarEl.addEventListener('drop', (e) => {
    const day = e.target.closest('.day');
    if (!drag || !day) return;
    e.preventDefault();
    const to = day.dataset.date;
    const before = dropBefore(day, e.clientY);
    const beforeId = before && before.dataset.kind === 'task' ? before.dataset.id : null;
    const beforeIsRec = before && before.dataset.kind === 'rec';
    const { kind, id, from, multi } = drag;
    drag = null;

    if (multi) {
      // Copying never duplicates tasks onto the day they're already on: those are
      // left alone (or, if every selected task is on that day, just reordered).
      let copy = e.ctrlKey || e.altKey;
      let list = multi;
      if (copy) {
        list = multi.filter((s) => s.k !== to);
        if (!list.length) { copy = false; list = multi; }
      }
      let entries = [];
      mutate(() => {
        entries = list.map((s) => {
          const src = s.kind === 'rec' ? findRule(s.id) : findTask(s.k, s.id);
          if (!src) return null;
          const done = s.kind === 'rec' ? !!(src.done && src.done[s.k]) : !!src.done;
          // Moved one-off tasks keep their id; copies and moved repeats become new one-off tasks.
          const newId = copy || s.kind === 'rec' ? uid() : s.id;
          return { id: newId, text: src.text, tag: src.tag || null, time: src.time || null, notes: src.notes || '', done: copy ? false : done };
        }).filter(Boolean);
        if (!copy) dropFromDays(list);
        const bId = beforeId && !entries.some((t) => t.id === beforeId) ? beforeId : null;
        const atStart = beforeIsRec && !bId;
        for (const t of atStart ? [...entries].reverse() : entries) insertTask(to, t, bId, atStart);
      }, `${copy ? 'Copied' : 'Moved'} ${list.length} task${list.length === 1 ? '' : 's'} to ${shortDate(to)}`);
      if (!copy) { selected = new Set(entries.map((t) => selKey(to, 'task', t.id))); paintSelection(); }
      return;
    }

    // Alt/Ctrl copies to another day; dropped back on its own day it just moves (no duplicate).
    if ((e.ctrlKey || e.altKey) && from !== to) {
      const item = itemAt(from, kind, id);
      if (!item) return render();
      mutate(() => insertTask(to, { id: uid(), ...item, done: false }, beforeId, beforeIsRec), `Copied "${item.text}" to ${shortDate(to)}`);
      return;
    }

    if (kind === 'rec') {
      if (from === to) return render(); // repeating tasks stay at the top of their day
      mutate(() => {
        const r = findRule(id);
        r.skip = r.skip || {};
        r.skip[from] = true;
        const done = !!(r.done && r.done[from]);
        if (r.done) delete r.done[from];
        insertTask(to, { id: uid(), text: r.text, tag: r.tag || null, time: r.time || null, notes: r.notes || '', done }, beforeId, beforeIsRec);
      }, `Moved "${findRule(id).text}" to ${shortDate(to)} (just this once)`);
      return;
    }
    if (from === to && beforeId === id) return render(); // dropped onto itself
    mutate(() => {
      const list = state.tasks[from] || [];
      const idx = list.findIndex((t) => t.id === id);
      if (idx < 0) return;
      const [task] = list.splice(idx, 1);
      if (!list.length) delete state.tasks[from];
      insertTask(to, task, beforeId, beforeIsRec);
    });
  });
  function insertTask(k, task, beforeId, atStart) {
    const list = (state.tasks[k] = state.tasks[k] || []);
    let at = atStart ? 0 : list.length;
    if (beforeId) { const i = list.findIndex((t) => t.id === beforeId); if (i >= 0) at = i; }
    list.splice(at, 0, task);
  }

  // ---------- Task dialog ----------
  const taskDialog = $('#task-dialog');
  const taskForm = $('#task-form');
  let editing = null; // { k, kind, id }
  let pickedTag = null;

  // Weekday buttons for weekly repeats
  $('#repeat-weekly').append(...DAY_SHORT.map((s, i) =>
    el('label', { title: DAY_NAMES[i] }, el('input', { type: 'checkbox', value: String(i) }), s)));

  function renderTagPicker() {
    $('#task-tags').replaceChildren(...state.settings.tags.map((t) => el('button', {
      type: 'button', class: 'tag-chip', 'aria-pressed': String((pickedTag || null) === t.id),
      style: t.color ? `--tag:${t.color}` : null,
      onclick: () => { pickedTag = t.id; renderTagPicker(); },
    }, t.color ? el('span', { class: 'tag-dot', style: `--tag:${t.color}` }) : null, t.name)));
  }

  function syncRepeatFields() {
    const v = $('#task-repeat').value;
    $('#repeat-weekly').hidden = v !== 'weekly';
    $('#repeat-interval').hidden = v !== 'interval';
  }
  $('#task-repeat').addEventListener('change', syncRepeatFields);

  function openTaskDialog(k, kind, id) {
    editing = { k, kind, id };
    const isRec = kind === 'rec';
    const src = isRec ? findRule(id) : findTask(k, id);
    if (!src) return;
    $('#task-dialog-title').textContent = `${isRec ? 'Repeating task' : 'Task'} · ${DAY_NAMES[parseKey(k).getDay()]} ${shortDate(k)}`;
    $('#task-text').value = src.text;
    $('#task-notes').value = src.notes || '';
    pickedTag = src.tag || null;
    $('#task-time').value = src.time || '';
    renderTagPicker();
    $('#task-repeat').value = isRec ? src.freq : 'none';
    const days = isRec && src.freq === 'weekly' ? src.days : [parseKey(k).getDay()];
    $('#repeat-weekly').querySelectorAll('input').forEach((c) => { c.checked = days.includes(Number(c.value)); });
    $('#task-every').value = isRec && src.every ? src.every : 2;
    syncRepeatFields();
    $('#repeat-note').hidden = !isRec;
    $('#task-delete').hidden = isRec;
    $('#task-skip').hidden = !isRec;
    $('#task-end').hidden = !isRec;
    taskDialog.showModal();
    $('#task-text').select();
  }

  function readRepeat() {
    const freq = $('#task-repeat').value;
    if (freq === 'none') return null;
    const days = [...$('#repeat-weekly').querySelectorAll('input:checked')].map((c) => Number(c.value));
    const every = Math.max(2, Math.min(365, Number($('#task-every').value) || 2));
    return { freq, days, every };
  }

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!$('#task-text').value.trim() || !editing) return;
    const rep = readRepeat();
    // A time typed into the wording fills the time box when that's empty.
    const { text, time } = withAutoTime($('#task-text').value.trim(), $('#task-time').value || null);
    const notes = $('#task-notes').value.trim();
    if (rep && rep.freq === 'weekly' && !rep.days.length) {
      toast('Pick at least one day for a weekly repeat');
      return;
    }
    const { k, kind, id } = editing;
    mutate(() => {
      if (kind === 'task') {
        const t = findTask(k, id);
        if (!rep) { t.text = text; t.tag = pickedTag; t.time = time; t.notes = notes; return; }
        // One-off → repeating: the series starts on this day.
        state.tasks[k] = state.tasks[k].filter((x) => x.id !== id);
        if (!state.tasks[k].length) delete state.tasks[k];
        const rule = { id: uid(), text, tag: pickedTag, time, notes, ...rep, start: k, end: null, done: {}, skip: {} };
        if (rep.freq === 'weekly' && !rep.days.includes(parseKey(k).getDay())) {
          // This day isn't one of the chosen weekdays: keep it as a one-off too.
          insertTask(k, { id: uid(), text, tag: pickedTag, time, notes, done: t.done }, null, false);
        } else if (t.done) rule.done[k] = true;
        state.recurring.push(rule);
      } else {
        const rule = findRule(id);
        if (!rep) {
          // Repeating → one-off: stop the series here, keep this day as a single task.
          const done = !!(rule.done && rule.done[k]);
          endRule(rule, k);
          insertTask(k, { id: uid(), text, tag: pickedTag, time, notes, done }, null, true);
          return;
        }
        const r = splitRule(rule, k);
        Object.assign(r, { text, tag: pickedTag, time, notes, freq: rep.freq, days: rep.days, every: rep.every });
      }
    });
    taskDialog.close();
  });

  $('#task-cancel').addEventListener('click', () => taskDialog.close());
  $('#task-time-clear').addEventListener('click', () => { $('#task-time').value = ''; });
  $('#task-delete').addEventListener('click', () => {
    const { k, id } = editing;
    const t = findTask(k, id);
    if (!t) return taskDialog.close(); // already gone
    mutate(() => {
      state.tasks[k] = state.tasks[k].filter((x) => x.id !== id);
      if (!state.tasks[k].length) delete state.tasks[k];
    }, `Deleted "${t.text}"`);
    taskDialog.close();
  });
  $('#task-copy').addEventListener('click', () => {
    const { k, kind, id } = editing;
    copyItems([itemAt(k, kind, id)]);
    taskDialog.close();
  });
  $('#task-skip').addEventListener('click', () => {
    const { k, id } = editing;
    mutate(() => {
      const r = findRule(id);
      (r.skip = r.skip || {})[k] = true;
      if (r.done) delete r.done[k];
    }, `Skipped ${shortDate(k)}`);
    taskDialog.close();
  });
  $('#task-end').addEventListener('click', () => {
    const { k, id } = editing;
    const name = findRule(id)?.text;
    if (name === undefined) return taskDialog.close(); // already gone
    mutate(() => endRule(findRule(id), k), `"${name}" no longer repeats from ${shortDate(k)} on`);
    taskDialog.close();
  });

  // ---------- Theme ----------
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  // Four themes. The seasonal ones tint the page with the viewed month's color
  // and add a few drifting snowflakes, petals, sparkles or leaves.
  // The page gets data-theme="light|dark" (the base) plus data-seasonal.
  const THEMES = ['light', 'dark', 'seasonal', 'seasonal-dark'];
  const THEME_ICON = { light: '☀', dark: '☾', seasonal: '❀', 'seasonal-dark': '✾' };
  const THEME_NAME = { light: 'Light', dark: 'Dark', seasonal: 'Seasonal', 'seasonal-dark': 'Seasonal dark' };
  // Inside the Life Dashboard, theme and settings are chosen there, once for every app:
  // window.TALLY_HOST = { theme(), setTheme(t), onTheme(fn), openSettings(page) -> handled? }.
  const HOST = window.TALLY_HOST || null;
  const chosenTheme = () => (HOST ? HOST.theme() : state.settings.theme) || 'system';
  const currentTheme = () => {
    const t = chosenTheme();
    return THEMES.includes(t) ? t : (systemDark.matches ? 'dark' : 'light');
  };
  function applyTheme() {
    const t = currentTheme();
    const root = document.documentElement;
    root.dataset.theme = t.endsWith('dark') ? 'dark' : 'light';
    if (t.startsWith('seasonal')) root.dataset.seasonal = ''; else delete root.dataset.seasonal;
    updateThemeButton();
    renderSeason();
  }
  function setTheme(t) {
    if (HOST) return HOST.setTheme(t); // it calls applyTheme back
    state.settings.theme = t;
    persist();
    applyTheme();
  }
  if (HOST) HOST.onTheme(applyTheme);
  function stepTheme(delta) {
    const i = THEMES.indexOf(currentTheme());
    setTheme(THEMES[(i + delta + THEMES.length) % THEMES.length]);
  }
  function updateThemeButton() {
    const cur = currentTheme();
    const btn = $('#theme-btn');
    btn.textContent = THEME_ICON[cur]; // icon only; the name shows on hover
    btn.title = THEME_NAME[cur];
    btn.setAttribute('aria-label', `Theme: ${THEME_NAME[cur]}`);
    if (!$('#theme-menu').hidden) renderThemeMenu();
  }
  function renderThemeMenu() {
    const cur = chosenTheme();
    const item = (value, icon, name) => el('button', {
      type: 'button', role: 'menuitemradio', class: 'theme-item', 'aria-checked': String(cur === value),
      onclick: () => { closeThemeMenu(); setTheme(value); },
    }, el('span', { class: 'theme-icon' }, icon), name);
    $('#theme-menu').replaceChildren(
      ...THEMES.map((t) => item(t, THEME_ICON[t], THEME_NAME[t])),
      el('div', { class: 'theme-sep' }),
      item('system', '◐', 'Match system'));
  }
  function closeThemeMenu() {
    $('#theme-menu').hidden = true;
    $('#theme-btn').setAttribute('aria-expanded', 'false');
  }
  systemDark.addEventListener('change', applyTheme);
  $('#theme-prev').addEventListener('click', () => stepTheme(-1));
  $('#theme-next').addEventListener('click', () => stepTheme(1));
  $('#theme-btn').addEventListener('click', () => {
    const menu = $('#theme-menu');
    if (!menu.hidden) return closeThemeMenu();
    renderThemeMenu();
    menu.hidden = false;
    $('#theme-btn').setAttribute('aria-expanded', 'true');
  });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.theme-switch')) closeThemeMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#theme-menu').hidden) { e.stopImmediatePropagation(); closeThemeMenu(); }
  }, true);

  // ---------- Seasonal theme decorations ----------
  const SEASON_OF = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0]; // winter, spring, summer, autumn
  const PARTICLES = [['❄', '❅', '❆'], ['🌸', '✿'], ['✦', '✧'], ['🍂', '🍁']];
  let shownSeason = null;
  reduceMotion.addEventListener('change', () => { shownSeason = null; renderSeason(); });
  function renderSeason() {
    if (window.TallyBuddy) { // this month's little character
      TallyBuddy.setEnabled(state.settings.buddy !== false);
      TallyBuddy.setMonth(view.m);
    }
    const on = 'seasonal' in document.documentElement.dataset;
    const fx = $('#season-fx');
    const season = on ? SEASON_OF[view.m] : null;
    if (season === shownSeason) return;
    shownSeason = season;
    fx.replaceChildren();
    fx.dataset.season = season === null ? '' : ['winter', 'spring', 'summer', 'autumn'][season];
    if (season === null || reduceMotion.matches) return;
    const chars = PARTICLES[season];
    // A few small, slow, faint particles: a hint of the season, not a snowstorm.
    for (let i = 0; i < 7; i++) {
      fx.append(el('span', {
        class: 'flake',
        style: `left:${(i * 11 + Math.random() * 8) % 100}%;`
          + `font-size:${7 + Math.random() * 4}px;`
          + `animation-duration:${26 + Math.random() * 16}s;`
          + `animation-delay:${-Math.random() * 34}s;`
          + `--sway:${(Math.random() * 60 - 30).toFixed(0)}px;`,
      }, chars[i % chars.length]));
    }
  }

  // ---------- Settings dialog ----------
  const settingsDialog = $('#settings-dialog');

  function openSettings() {
    $('#settings-dialog h2').after($('#account-section')); // (the notes settings borrow it)
    $('#set-theme').value = chosenTheme();
    $('#set-min-rows').value = state.settings.minRows;
    $('#set-continuous').checked = !!state.settings.continuous;
    $('#set-buddy').checked = state.settings.buddy !== false;
    $('#set-holidays').value = holidayStyle();
    $('#set-auto-time').checked = state.settings.autoTime !== false;
    $('#set-auto-cap').checked = state.settings.autoCap !== false;
    renderMonthColorInputs();
    renderTagEditor();
    renderImportInfo();
    settingsDialog.showModal();
  }
  // The Notes page has its own settings.
  $('#settings-btn').addEventListener('click', () => {
    if (HOST && HOST.openSettings(page)) return;
    settingsDialog.classList.remove('tools');
    if (page === 'notes') openNotesSettings(); else openSettings();
  });
  /** For the dashboard's settings: what only Tally itself can do. */
  window.TallyApp = {
    openTools() { settingsDialog.classList.add('tools'); openSettings(); },
    /** Opened again in the dashboard: the calendar comes back on today. False on the notes, which stay where they were. */
    showToday() {
      if (page === 'notes') return false;
      const now = new Date();
      if (view.y !== now.getFullYear() || view.m !== now.getMonth() || view.d !== now.getDate() || !calendarEl.querySelector('.day.today')) {
        view = { ...view, ...dateView(now) };
        sessionStorage.setItem(VIEW_KEY, JSON.stringify(view));
        cont = null;
        render();
      }
      openAtToday();
      return true;
    },
    /** Weeks start on Sunday (0) or Monday (1). */
    setWeekStart(n) {
      n = n === 1 ? 1 : 0;
      if (n === weekStartDay) return;
      weekStartDay = n;
      localStorage.setItem(WEEK_START, String(n));
      render();
    },
    exportNotes: () => $('#nset-export').click(),
    /** The task editor, for a task the dashboard shows. Resolves false if the task isn't here. */
    taskEditor: '#task-dialog',
    async editTask(k, kind, id) {
      // Catch up first: it may have just been added or ticked on the dashboard.
      if (sync && sync.syncNow) await Promise.race([sync.syncNow().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
      if (kind === 'rec' ? !findRule(id) : !findTask(k, id)) return false;
      openTaskDialog(k, kind, id);
      return true;
    },
  };

  $('#set-theme').addEventListener('change', (e) => setTheme(e.target.value));
  $('#set-min-rows').addEventListener('change', (e) => {
    state.settings.minRows = Math.max(1, Math.min(20, Number(e.target.value) || 1));
    persist(); render();
  });

  $('#set-auto-time').addEventListener('change', (e) => { state.settings.autoTime = e.target.checked; persist(); });
  $('#set-buddy').addEventListener('change', (e) => {
    state.settings.buddy = e.target.checked;
    persist();
    if (window.TallyBuddy) TallyBuddy.setEnabled(e.target.checked);
  });
  $('#set-holidays').addEventListener('change', (e) => { state.settings.holidayStyle = e.target.value; persist(); render(); });
  // Run time detection over tasks that already exist (one-offs and repeating ones without a time).
  $('#detect-old-times').addEventListener('click', () => {
    const found = [];
    for (const [k, list] of Object.entries(state.tasks)) {
      for (const t of list) if (!t.time) { const r = parseTime(t.text); if (r) found.push({ t, r, k }); }
    }
    for (const t of state.recurring) if (!t.time) { const r = parseTime(t.text); if (r) found.push({ t, r, k: t.start }); }
    if (!found.length) return toast('No times found in tasks without one');
    found.sort((a, b) => (a.k < b.k ? 1 : -1)); // newest first in the examples
    const examples = found.slice(0, 5).map(({ t, r }) => `  “${t.text}” → “${r.text}” at ${fmtClock(new Date(2000, 0, 1, ...r.time.split(':').map(Number)))}`).join('\n');
    const more = found.length > 5 ? `\n  …and ${found.length - 5} more` : '';
    if (!confirm(`Found a time in ${found.length} task${found.length === 1 ? '' : 's'}:\n\n${examples}${more}\n\nMove these times into the time slot? (Ctrl+Z undoes it.)`)) return;
    mutate(() => {
      for (const { t, r } of found) { t.text = r.text; t.time = r.time; }
    }, `Set the time on ${found.length} task${found.length === 1 ? '' : 's'}`);
  });
  $('#set-auto-cap').addEventListener('change', (e) => { state.settings.autoCap = e.target.checked; persist(); });
  // The ⓘ bubbles sit inside the setting's label: clicking one shouldn't flip the setting.
  $('#settings-dialog').addEventListener('click', (e) => { if (e.target.closest('.info')) e.preventDefault(); });
  $('#set-continuous').addEventListener('change', (e) => {
    state.settings.continuous = e.target.checked;
    cont = null;
    persist(); render();
    if (!e.target.checked) window.scrollTo(0, 0);
  });

  function renderMonthColorInputs() {
    $('#set-month-colors').replaceChildren(...MONTH_NAMES.map((name, i) => el('label', {},
      el('input', {
        type: 'color', value: state.settings.monthColors[i],
        oninput: (e) => { state.settings.monthColors[i] = e.target.value; persist(); render(); },
      }), name.slice(0, 3))));
  }
  $('#reset-colors').addEventListener('click', () => {
    state.settings.monthColors = DEFAULT_MONTH_COLORS.slice();
    persist(); render(); renderMonthColorInputs();
  });

  function renderTagEditor() {
    $('#set-tags').replaceChildren(...state.settings.tags.map((t) => el('div', { class: 'tag-row' },
      el('input', { type: 'color', value: t.color, 'aria-label': `${t.name} color`,
        oninput: (e) => { t.color = e.target.value; persist(); render(); } }),
      el('input', { type: 'text', value: t.name, 'aria-label': 'Tag name',
        onchange: (e) => { t.name = e.target.value.trim() || t.name; persist(); render(); } }),
      el('button', { type: 'button', class: 'btn btn-quiet', title: 'Remove tag', onclick: () => {
        mutate(() => {
          state.settings.tags = state.settings.tags.filter((x) => x !== t);
          for (const list of Object.values(state.tasks)) for (const x of list) if (x.tag === t.id) x.tag = defaultTag();
          for (const r of state.recurring) if (r.tag === t.id) r.tag = defaultTag();
          tagNotes(state);
        }, `Removed tag "${t.name}"`);
        renderTagEditor();
      } }, '✕'))));
  }
  $('#add-tag').addEventListener('click', () => {
    state.settings.tags.push({ id: uid(), name: 'New tag', color: '#8e63ce' });
    persist(); render(); renderTagEditor();
    const inputs = $('#set-tags').querySelectorAll('input[type="text"]');
    inputs[inputs.length - 1].select();
  });

  // ---------- Spreadsheet import ----------
  function importSheet() {
    const data = window.TODO_IMPORT;
    if (!data || !data.tasks) return 0;
    let added = 0;
    for (const [k, list] of Object.entries(data.tasks)) {
      const existing = state.tasks[k] = state.tasks[k] || [];
      for (const t of list) {
        if (existing.some((x) => x.text.toLowerCase() === t.text.toLowerCase())) continue;
        existing.push({ id: uid(), text: t.text, done: !!t.done, tag: defaultTag() });
        added++;
      }
    }
    state.meta.importedSheet = { source: data.source, generated: data.generated, at: new Date().toISOString() };
    return added;
  }
  function renderImportInfo() {
    const data = window.TODO_IMPORT;
    const info = state.meta.importedSheet;
    $('#set-import-info').textContent = !data
      ? 'No spreadsheet data found. Run: python tools/import_xlsx.py "To Do.xlsx"'
      : (info ? `Imported from ${info.source} on ${new Date(info.at).toLocaleDateString()}. Importing again only adds tasks that aren't already there.`
        : `Ready to import from ${data.source}.`);
    $('#import-sheet').disabled = !data;
  }
  $('#import-sheet').addEventListener('click', () => {
    let n = 0;
    mutate(() => { n = importSheet(); });
    toast(`Imported ${n} task${n === 1 ? '' : 's'}`, true);
    renderImportInfo();
  });

  // ---------- Backups ----------
  // Backups go through the local helper (tools/serve.py, started by
  // "Open Tally.cmd"), which writes backups/tally-backup-YYYY-MM-DD.json.
  // Chrome won't let a page opened straight from a file write to folders,
  // so a file:// copy can only download a copy or move its tasks over.
  const HELPER = 'http://127.0.0.1:8765';
  // Any 127.0.0.1 http page is served by the helper (tests use another port).
  const viaHelper = location.protocol === 'http:' && location.hostname === '127.0.0.1';
  // Hosted as a website (e.g. GitHub Pages): there's no helper, and that's expected.
  // Tasks live in this browser. In Chrome/Edge you can pick a backup folder and
  // the page writes the same daily files there itself; otherwise Backups offers a
  // download and a restore.
  const onWeb = !viaHelper && location.protocol !== 'file:';
  const canPickFolder = onWeb && 'showDirectoryPicker' in window;
  let backupDir = null; // the folder picked on the website (a FileSystemDirectoryHandle)
  // pending | ok | error | file | web (website, no folder) | perm (website, folder needs a click to allow)
  let backupState = viaHelper ? 'pending' : onWeb ? 'web' : 'file';
  let bannerDismissed = false;
  const NUDGE_KEY = 'tally.backupFolderNudgeOff'; // "don't suggest a backup folder again"

  // The folder handle is kept in IndexedDB so it's remembered between visits.
  function folderStore(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('tally', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('handles');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('handles', mode);
        const req = fn(tx.objectStore('handles'));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  /** Website: write today's backup into the picked folder and keep the newest BACKUPS_TO_KEEP. */
  async function writeFolderBackup(snapshot) {
    if (await backupDir.queryPermission({ mode: 'readwrite' }) !== 'granted') return 'perm';
    const file = await backupDir.getFileHandle(`tally-backup-${snapshot.meta.lastBackupDate}.json`, { create: true });
    const out = await file.createWritable();
    await out.write(JSON.stringify(snapshot, null, 2));
    await out.close();
    const names = [];
    for await (const [name, h] of backupDir.entries()) if (h.kind === 'file' && /^tally-backup-\d{4}-\d{2}-\d{2}\.json$/.test(name)) names.push(name);
    names.sort();
    for (const name of names.slice(0, Math.max(0, names.length - BACKUPS_TO_KEEP))) await backupDir.removeEntry(name);
    return 'ok';
  }

  async function chooseBackupFolder() {
    try {
      backupDir = await window.showDirectoryPicker({ id: 'tally-backups', mode: 'readwrite', startIn: 'documents' });
      await folderStore('readwrite', (s) => s.put(backupDir, 'backupDir'));
      backupState = 'pending'; backupFails = 0;
      if (await writeBackup()) toast(`Backing up to “${backupDir.name}” every day`);
    } catch (e) {
      if (e.name !== 'AbortError') toast('Couldn’t use that folder: ' + e.message);
    }
    renderBackupStatus();
    if (backupDialog.open) renderBackupInfo();
  }

  /** Chrome sometimes asks again on a later visit; this needs a click. */
  async function allowBackupFolder() {
    try {
      if (await backupDir.requestPermission({ mode: 'readwrite' }) === 'granted') { backupFails = 0; await writeBackup(); }
    } catch (e) { toast('Couldn’t open the backup folder: ' + e.message); }
    renderBackupStatus();
    if (backupDialog.open) renderBackupInfo();
  }

  async function stopFolderBackups() {
    backupDir = null;
    backupState = 'web';
    try { await folderStore('readwrite', (s) => s.delete('backupDir')); } catch (e) { /* nothing stored */ }
    renderBackupStatus();
    renderBackupInfo();
  }

  async function writeBackup() {
    if (!viaHelper && !backupDir) { renderBackupStatus(); return false; }
    const today = todayKey();
    const snapshot = { ...state, meta: { ...state.meta, lastBackupDate: today, lastBackupAt: new Date().toISOString() } };
    try {
      if (backupDir) {
        if (await writeFolderBackup(snapshot) === 'perm') { backupState = 'perm'; renderBackupStatus(); return false; }
      } else {
        const res = await fetch(`/api/backup?date=${today}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshot),
        });
        if (!res.ok) throw new Error(`helper said ${res.status}`);
      }
      // Only mark as backed up once the file is really written.
      state.meta.lastBackupDate = snapshot.meta.lastBackupDate;
      state.meta.lastBackupAt = snapshot.meta.lastBackupAt;
      saved.write();
      backupState = 'ok';
      backupFails = 0;
      clearTimeout(backupRetry);
    } catch (e) {
      console.warn('Backup failed', e);
      // Right after the computer wakes, the network is still coming back (Wi-Fi,
      // Tailscale) and requests fail even to this PC. Try again soon, a few times,
      // before calling it an error.
      backupFails++;
      clearTimeout(backupRetry);
      if (backupFails <= BACKUP_RETRIES.length) {
        if (backupState !== 'ok') backupState = 'pending';
        backupRetry = setTimeout(writeBackup, BACKUP_RETRIES[backupFails - 1]);
      } else backupState = 'error'; // still checked again every minute
    }
    renderBackupStatus();
    return backupState === 'ok';
  }
  const BACKUP_RETRIES = [5000, 15000, 30000];
  let backupFails = 0, backupRetry = null;

  // ---------- Sync (your account in the cloud, or the phone through the helper) ----------
  // There's one shared copy, in the cloud when signed in or on the helper
  // otherwise; every device merges its changes into it (see sync.js, cloud.js).
  const cloud = window.TallyCloud && TallyCloud.available ? TallyCloud : null;
  let lastSyncAt = null;
  function renderSyncStatus(st, at) {
    const n = $('#sync-status');
    if (!n) return;
    const where = cloud && cloud.user() ? 'your account' : 'your phone';
    n.hidden = false;
    n.className = 'sb-icon sb-sync ' + st;
    if (st === 'synced' && at) lastSyncAt = at;
    const tip = st === 'synced' ? `Synced with ${where} at ${fmtClock(at || new Date())}`
      : st === 'syncing' ? (lastSyncAt ? `Syncing… (last synced at ${fmtClock(lastSyncAt)})` : `Syncing with ${where}…`)
        : (st === 'offline' ? 'Not synced: you’re offline.' : 'Not synced: couldn’t reach the sync copy.')
          + ' Changes are saved here and will sync later.'
          + (lastSyncAt ? ` Last synced at ${fmtClock(lastSyncAt)}.` : '');
    n.dataset.tip = tip;
    n.setAttribute('aria-label', tip);
  }
  const syncOpts = {
    getState: () => { saved.catchUp(); return state; },
    setState: (s) => {
      state = normalize(s);
      saved.write();
      // Older undo steps would quietly take back what came in from the phone.
      undoStack.length = 0;
      redoStack.length = 0;
      applyTheme();
      render();
    },
    // Don't swap the data while something is being typed or a window is open.
    isBusy: () => {
      const a = document.activeElement;
      return !!(a && a.matches && a.matches('input, textarea, select, [contenteditable]')) || !!document.querySelector('dialog[open]');
    },
    onStatus: renderSyncStatus,
  };
  function startSync() {
    if (sync) sync.stop();
    sync = null;
    lastSyncAt = null;
    $('#sync-status').hidden = true;
    if (!window.TallySync) return;
    if (cloud && cloud.user()) {
      sync = cloud.startSync({
        ...syncOpts,
        // This device last held someone else's tasks: start blank, theirs are safe in their account.
        onSwitch: () => syncOpts.setState(defaultState()),
      });
    } else if (viaHelper) {
      sync = TallySync.create({ ...syncOpts, key: 'tally' });
      sync.schedule(100);
    }
  }

  // ---------- Account ----------
  const SIGNIN_PROMPT_OFF = 'tally.signinPromptOff';
  function renderAccount() {
    const sec = $('#account-section');
    sec.hidden = !cloud;
    if (!cloud) return;
    const u = cloud.user();
    $('#account-info').textContent = u
      ? `Signed in as ${u.email}. Syncs to every device you sign in on.`
      : 'Sign in to keep track of your tasks and notes on all your devices.';
    $('#account-signin').hidden = !!u;
    $('#account-signout').hidden = !u;
  }
  async function signIn() {
    const { error } = await cloud.signInWithGoogle();
    if (error) toast('Couldn’t start the Google sign-in. Check your connection and try again.');
  }
  if (cloud) {
    cloud.onChange((u) => {
      startSync();
      renderAccount();
      renderBackupStatus();
      if (u) toast(`Signed in as ${u.email}`);
    });
    $('#account-signin').addEventListener('click', signIn);
    $('#signin-google').addEventListener('click', signIn);
    $('#account-signout').addEventListener('click', async () => {
      if (!confirm('Sign out on this device? Your tasks stay here and in your account, but stop syncing until you sign in again.')) return;
      // Send the last changes up first. (It waits while a window is open, so close this one.)
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      if (document.activeElement) document.activeElement.blur();
      const safe = !!sync && await sync.flush();
      await cloud.signOut();
      if (safe && onWeb && confirm('Also remove your tasks and notes from this browser? Choose OK on a shared computer. They stay in your account.')) {
        cloud.forgetDevice();
        syncOpts.setState(defaultState());
      }
      toast('Signed out');
    });
    $('#signin-dialog').addEventListener('close', () => {
      if ($('#signin-dialog').returnValue === 'skip') { localStorage.setItem(SIGNIN_PROMPT_OFF, '1'); maybeTour(); }
    });
  }

  // ---------- Tour ----------
  // A quick look around, once: after the first sign-in (or "Use without an
  // account"). Settings > Help > Take the tour shows it again.
  const TOUR_DONE = 'tally.tourDone';
  function tourSteps() {
    return [
      { title: 'Welcome to Tally', text: 'A quick look around. It takes a minute.' },
      {
        el: '#calendar .day.today', before: () => { setPage('calendar'); goToday(); },
        title: 'Add a task',
        text: ['Click an empty row, type, press Enter.', 'Times like “3pm” are picked up.', 'Click the box to check it off.', 'Double-click to edit, drag to move.'],
      },
      { el: '.seg.cal-only', title: 'Views', text: ['Week, month or year.', 'Week shows task notes in full.'] },
      { el: '.title-wrap', title: 'Move around', text: ['Arrows: back and forward.', 'Click the month to jump anywhere.', 'Today brings you back.'] },
      { el: () => $('#page-notes').parentElement, title: 'Notes', text: ['Folders, notes and stickies.', 'Press Q for a quick sticky.'] },
      { el: '#settings-btn', title: 'Settings', text: 'Account, theme, holidays, tags and colors.' },
      { el: '#shortcuts-btn', title: 'Shortcuts', text: 'Press ? to see every keyboard shortcut.' },
      { el: ['#save-status', '#sync-status', '#backup-status'], title: 'Saved, synced, backed up', text: 'Point at an icon for details.' },
      {
        title: 'You’re all set',
        text: ['Open this link on your phone and add it to your Home Screen.',
          ...(state.settings.buddy !== false ? ['Click the little buddy, or toss it around.'] : [])],
      },
    ];
  }
  function startTour() {
    if (!window.TallyTour) return;
    TallyTour.start(tourSteps(), { doneLabel: 'Start using Tally', onEnd: () => localStorage.setItem(TOUR_DONE, '1') });
  }
  function maybeTour() {
    if (localStorage.getItem(TOUR_DONE) || document.querySelector('dialog[open]')) return;
    setTimeout(startTour, 400);
  }
  $('#take-tour').addEventListener('click', () => { $('#settings-dialog').close(); startTour(); });
  $('#open-shortcuts').addEventListener('click', () => { $('#settings-dialog').close(); $('#shortcuts-btn').click(); });

  // Refresh today's backup a few seconds after each change.
  let quietTimer = null;
  function scheduleQuietBackup() {
    if (!viaHelper && !(backupDir && backupState !== 'perm')) return;
    clearTimeout(quietTimer);
    quietTimer = setTimeout(writeBackup, 3000);
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `tally-backup-${todayKey()}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** From a file:// copy: send this browser's tasks to the helper and open the helper's page. */
  function moveToHelper() {
    const form = el('form', { method: 'POST', action: `${HELPER}/api/handoff` },
      el('input', { type: 'hidden', name: 'data', value: JSON.stringify(state) }));
    document.body.append(form);
    form.submit();
  }

  /** On the helper's page: pick up tasks sent over from a file:// copy. */
  async function takeHandoff() {
    history.replaceState(null, '', location.pathname);
    try {
      const res = await fetch('/api/handoff');
      if (!res.ok) return false;
      const data = await res.json();
      // Always ask: another website could have sent these.
      if (!confirm('Replace the tasks on this page with the ones you just moved over? Choose Cancel if you didn’t move any. (Ctrl+Z undoes it.)')) return false;
      mutate(() => { state = normalize(data); }, 'Your tasks were moved over. Backups are on.');
      return true;
    } catch (e) { return false; }
  }

  /** On the helper's page with empty storage: bring back the newest backup. */
  async function restoreLatestBackup() {
    try {
      const res = await fetch('/api/backup/latest');
      if (!res.ok) return false;
      state = normalize(await res.json());
      persist();
      setTimeout(() => toast('Restored your latest backup'), 300);
      return true;
    } catch (e) { return false; }
  }

  function renderBackupStatus() {
    const btn = $('#backup-status');
    const backedUpToday = state.meta.lastBackupDate === todayKey() && backupState !== 'error';
    btn.classList.toggle('warn', ['error', 'file', 'perm'].includes(backupState));
    btn.classList.toggle('ok', backedUpToday && backupState === 'ok');
    btn.classList.toggle('busy', !backedUpToday && !['file', 'error', 'web', 'perm'].includes(backupState));
    const last = state.meta.lastBackupAt ? new Date(state.meta.lastBackupAt) : null;
    const tip = backupState === 'web' ? (canPickFolder ? 'Saved in this browser only: choose a backup folder' : 'Saved in this browser')
      : backupState === 'perm' ? 'Backups paused: allow the backup folder again'
      : backedUpToday && backupState !== 'file' ? `Backed up at ${fmtClock(last)}`
      : backupState === 'file' ? 'Backups off: this page was opened as a plain file'
        : backupState === 'error' ? (backupDir ? 'Not backed up: couldn’t write to the backup folder' : 'Not backed up: the backup helper isn’t running')
          : 'Backing up…';
    btn.dataset.tip = `${tip}${tip.endsWith("…") ? "" : "."} Click for Backups.`;
    btn.setAttribute('aria-label', btn.dataset.tip);

    let text = '', action = '';
    if (!bannerDismissed && backupState === 'file') {
      text = 'This page was opened as a plain file, so it can’t save backups. Run “Open Tally.cmd”, then move your tasks over (one time).';
      action = 'Move my tasks';
    } else if (!bannerDismissed && backupState === 'web' && canPickFolder && !localStorage.getItem(NUDGE_KEY)) {
      text = (cloud && cloud.user() ? 'Your tasks sync to your account.' : 'Your tasks are saved in this browser only.')
        + ' Choose a folder and Tally will back them up there every day.';
      action = 'Choose folder';
    } else if (!bannerDismissed && backupState === 'perm') {
      text = `Backups are paused until you let Tally use your backup folder (“${backupDir.name}”) again.`;
      action = 'Allow';
    } else if (!bannerDismissed && backupState === 'error' && backupDir) {
      text = `Couldn’t save today’s backup to “${backupDir.name}”. Try again, or pick another folder in Backups.`;
      action = 'Try again';
    } else if (!bannerDismissed && backupState === 'error') {
      text = 'Couldn’t reach the backup helper. Run “Open Tally.cmd” again, then try again.';
      action = 'Try again';
    }
    $('#backup-banner').hidden = !text;
    $('#backup-banner-text').textContent = text;
    $('#backup-banner-btn').textContent = action;
  }

  /** Date -> '4:49pm' */
  const fmtClock = (d) => `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}${d.getHours() < 12 ? 'am' : 'pm'}`;

  const backupDialog = $('#backup-dialog');
  function openBackups() {
    renderBackupInfo();
    backupDialog.showModal();
  }

  function renderBackupInfo() {
    const last = state.meta.lastBackupAt ? new Date(state.meta.lastBackupAt).toLocaleString() : 'never';
    const where = backupDir ? `“${backupDir.name}”` : '';
    $('#set-backup-info').textContent = backupState === 'web' && canPickFolder
      ? 'Your tasks and notes are saved in this browser only. Choose a backup folder (for example a new “Tally backups” folder in Documents) and Tally saves a copy there every day, keeping the last ' + BACKUPS_TO_KEEP + ' days. Restore from file brings one back.'
      : backupState === 'web'
      ? 'Your tasks and notes are saved in this browser only. Automatic backups to a folder need Chrome or Edge; here, download a copy now and then. Restore from file brings it back.'
      : backupState === 'perm'
      ? `Backups to ${where} are paused: the browser needs your OK to use that folder again.`
      : backupDir && backupState === 'error'
      ? `Couldn’t save to ${where}. Try again, or choose another folder.`
      : backupDir
      ? `Saved automatically to ${where} every day (last ${BACKUPS_TO_KEEP} days kept). Last backup: ${last}.`
      : backupState === 'file'
      ? 'This page was opened as a plain file, so it can’t save backups. Run “Open Tally.cmd”, then move your tasks over (one time). You can still download a copy.'
      : backupState === 'error'
        ? 'Couldn’t reach the backup helper. Run “Open Tally.cmd” again, then try again.'
        : `Saved automatically to the backups folder in this project (last ${BACKUPS_TO_KEEP} days kept). Last backup: ${last}.`;
    const fix = backupState === 'file' ? 'Move my tasks' : backupState === 'perm' ? 'Allow' : backupState === 'error' ? 'Try again' : '';
    $('#backup-fix-row').hidden = !fix;
    $('#backup-fix').textContent = fix;
    $('#backup-now').hidden = !viaHelper && !(backupDir && backupState !== 'perm');
    $('#choose-backup-folder').hidden = !canPickFolder;
    $('#choose-backup-folder').textContent = backupDir ? 'Change folder…' : 'Choose backup folder…';
    $('#stop-backup-folder').hidden = !backupDir;
    $('#load-backup-section').hidden = !viaHelper;
    if (viaHelper) renderBackupList();
  }

  /** Fill the "Load a backup" list from the backups folder (newest first). */
  async function renderBackupList() {
    const sel = $('#backup-list');
    try {
      const res = await fetch('/api/backups');
      if (!res.ok) throw new Error(res.status === 404 ? 'restart the helper to see backups' : `helper said ${res.status}`);
      const files = await res.json();
      sel.replaceChildren(...files.map((f) => el('option', { value: f.name },
        `${parseKey(f.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}${f.date === todayKey() ? ' (today)' : ''}${f.name.startsWith('todo-') ? ' · from before the rename' : ''}`)));
      if (!files.length) sel.append(el('option', { value: '' }, 'No backups yet'));
    } catch (e) {
      sel.replaceChildren(el('option', { value: '' }, `Couldn't list backups: ${e.message}`));
    }
    $('#load-backup').disabled = !sel.value;
  }

  $('#load-backup').addEventListener('click', async () => {
    const name = $('#backup-list').value;
    if (!name) return;
    const label = $('#backup-list').selectedOptions[0].textContent;
    if (!confirm(`Replace everything with the backup from ${label}? (You can undo with Ctrl+Z.)`)) return;
    try {
      const res = await fetch(`/api/backups/${encodeURIComponent(name)}`);
      if (!res.ok) throw new Error(`helper said ${res.status}`);
      const data = await res.json();
      mutate(() => { state = normalize(data); }, `Loaded the backup from ${label}`);
      applyTheme();
      backupDialog.close();
    } catch (err) {
      toast('Could not load backup: ' + err.message);
    }
  });

  function onBackupAction() {
    if (backupState === 'file') return moveToHelper();
    if (backupState === 'web' && canPickFolder) return chooseBackupFolder();
    if (backupState === 'perm') return allowBackupFolder();
    return writeBackup().then((ok) => ok && toast('Backed up'));
  }

  $('#backup-banner-btn').addEventListener('click', onBackupAction);
  $('#backup-banner-close').addEventListener('click', () => {
    bannerDismissed = true;
    if (backupState === 'web') localStorage.setItem(NUDGE_KEY, '1'); // the folder suggestion stays dismissed
    renderBackupStatus();
  });
  $('#choose-backup-folder').addEventListener('click', chooseBackupFolder);
  $('#stop-backup-folder').addEventListener('click', stopFolderBackups);
  $('#backup-status').addEventListener('click', openBackups);
  $('#backup-fix').addEventListener('click', async () => {
    await onBackupAction();
    renderBackupInfo();
  });
  $('#backup-now').addEventListener('click', async () => {
    if (await writeBackup()) toast('Backed up');
    renderBackupInfo();
  });
  $('#download-backup').addEventListener('click', downloadBackup);
  $('#restore-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !data.tasks || typeof data.tasks !== 'object' || Array.isArray(data.tasks)) throw new Error('not a Tally backup file');
      if (!confirm(`Replace everything with the backup "${file.name}"? (You can undo with Ctrl+Z.)`)) return;
      mutate(() => { state = normalize(data); }, `Restored ${file.name}`);
      applyTheme();
      backupDialog.close();
    } catch (err) {
      toast('Could not restore: ' + err.message);
    }
  });

  // The page is meant to stay open for days: make the new day's backup on its own.
  // Checked every minute, right after midnight, and whenever the tab or computer
  // wakes up (sleep doesn't count as hiding the tab). A failed try is retried.
  function checkDailyBackup() {
    // Redraw only if the date changed (moves the "today" highlight).
    if (!calendarEl.querySelector(`.day.today[data-date="${todayKey()}"]`) && !calendarEl.querySelector('.slot input')) render();
    if ((viaHelper || backupDir) && (state.meta.lastBackupDate !== todayKey() || backupState === 'error')) writeBackup();
    else renderBackupStatus();
  }
  // Website: pick up the folder chosen on an earlier visit and back up if today's is missing.
  if (canPickFolder) {
    folderStore('readonly', (s) => s.get('backupDir')).then((dir) => {
      if (!dir) return;
      backupDir = dir;
      backupState = 'pending';
      checkDailyBackup();
    }).catch(() => { /* no IndexedDB: folder backups just stay off */ });
  }
  setInterval(checkDailyBackup, 60 * 1000);
  (function atMidnight() {
    const t = new Date(), next = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 0, 0, 5);
    setTimeout(() => { checkDailyBackup(); atMidnight(); }, next - t);
  })();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDailyBackup(); });
  window.addEventListener('focus', checkDailyBackup);
  window.addEventListener('online', checkDailyBackup);

  // ---------- Appointments (bell) ----------
  // An appointment is any task with a time. The bell gets a blue dot when one
  // today or tomorrow hasn't been looked at yet; hovering it in the list marks
  // it seen. The list runs from the past month (greyed out, scroll up) to the
  // next three months, grouped Today / Tomorrow / This week / Next week / Later.
  const notifPanel = $('#notif-panel');
  const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const apptKey = (a) => `${a.k}|${a.kind}|${a.id}`;
  const seenAlerts = () => (state.meta.seenAlerts = state.meta.seenAlerts || {});

  const byWhen = (a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
  /** Today and the next three months. */
  function appointments() {
    const today = todayKey();
    const out = [];
    for (let k = today; k <= addDays(today, 90); k = addDays(k, 1)) {
      for (const it of itemsFor(k)) if (it.time) out.push({ ...it, k });
    }
    return out.sort(byWhen);
  }
  /** The most recent past appointments before today, as far back as there are tasks.
      Returns up to `limit` (oldest first) and whether there are more before them. */
  function pastAppointments(limit) {
    const keys = Object.keys(state.tasks).sort();
    let first = keys[0] || todayKey();
    for (const r of state.recurring) if (r.start < first) first = r.start;
    const found = [];
    for (let k = addDays(todayKey(), -1); k >= first && found.length <= limit; k = addDays(k, -1)) {
      const day = itemsFor(k).filter((it) => it.time).map((it) => ({ ...it, k })).sort(byWhen).reverse();
      found.push(...day);
    }
    return { items: found.slice(0, limit).reverse(), more: found.length > limit };
  }
  let pastLimit = 5;
  function apptInfo(a) {
    const today = todayKey(), tomorrow = addDays(today, 1);
    const past = a.k < today || (a.k === today && a.time < nowHM());
    const soon = !past && (a.k === today || a.k === tomorrow);
    return { past, soon, unseen: soon && !seenAlerts()[apptKey(a)] };
  }
  function apptGroup(a, past) {
    const today = todayKey();
    const weekEnd = addDays(today, 6 - lead(parseKey(today))); // the week's last day
    if (a.k < today) return 'Earlier';
    if (a.k === today) return 'Today';
    if (a.k === addDays(today, 1)) return 'Tomorrow';
    if (a.k <= weekEnd) return 'This week';
    if (a.k <= addDays(weekEnd, 7)) return 'Next week';
    return 'Later';
  }

  function updateBell() {
    const unseen = appointments().some((a) => apptInfo(a).unseen);
    $('#notif-dot').hidden = !unseen;
    $('#notif-btn').title = unseen ? 'Scheduled (something new today or tomorrow)' : 'Scheduled';
    if (!notifPanel.hidden) renderNotifications(false);
  }

  function renderNotifications(scrollToNow) {
    const list = $('#notif-list');
    const keep = list.scrollTop;
    const past = pastAppointments(pastLimit);
    const appts = [...past.items, ...appointments()];
    const frag = document.createDocumentFragment();
    // Older ones load five at a time, above everything (you only see them by scrolling up).
    if (past.more) frag.append(el('button', { type: 'button', class: 'notif-more' }, 'Show 5 earlier'));
    let group = null, firstUpcoming = null;
    for (const a of appts) {
      const info = apptInfo(a);
      const g = apptGroup(a);
      if (g !== group) { group = g; frag.append(el('div', { class: 'notif-group' + (g === 'Earlier' ? ' past' : '') }, g)); }
      const tag = tagById(a.tag);
      const d = parseKey(a.k);
      const row = el('button', {
        type: 'button',
        class: 'notif-item' + (info.past ? ' past' : '') + (info.unseen ? ' unseen' : '') + (a.done ? ' done' : ''),
        style: tag ? `--tag:${tag.color}` : null,
        dataset: { k: a.k, kind: a.kind, id: a.id },
        title: 'Go to this task',
      },
      el('span', { class: 'notif-dot-sm', 'aria-label': info.unseen ? 'New' : null }),
      el('span', { class: 'notif-when' },
        el('span', { class: 'notif-date' }, ['Today', 'Tomorrow'].includes(g) ? g : `${DAY_NAMES[d.getDay()].slice(0, 3)} ${shortDate(a.k)}`),
        el('span', { class: 'time' }, fmtTime(a.time))),
      el('span', { class: 'notif-body' },
        el('span', { class: 'notif-text' }, a.text),
        a.notes ? el('span', { class: 'notif-notes' }, a.notes.split('\n')[0]) : null),
      tag ? el('span', { class: 'tag-dot', title: tag.name }) : null);
      if (!info.past && !firstUpcoming) firstUpcoming = row;
      frag.append(row);
    }
    let empty = null;
    if (!firstUpcoming) {
      empty = el('div', { class: 'notif-group' }, 'Upcoming');
      frag.append(empty, el('p', { class: 'notif-empty' }, 'Nothing scheduled. Give a task a time and it shows up here.'));
    }
    list.replaceChildren(frag);
    // Where "now" starts: the next upcoming one (or its group heading).
    let anchor = empty || firstUpcoming, top = anchor.offsetTop;
    const prev = anchor.previousElementSibling;
    if (prev?.classList.contains('notif-group')) top = prev.offsetTop;      // its group heading starts the list
    else if (anchor === firstUpcoming) {                                      // mid-group: leave room for the pinned heading
      let h = prev; while (h && !h.classList.contains('notif-group')) h = h.previousElementSibling;
      if (h) top -= h.offsetHeight;
    }
    // The panel is always the same height. With little coming up, blank space fills
    // the bottom so it can still open at "now" with everything past above, out of sight.
    // (Measured from the last row: scrollHeight never reports less than the box itself.)
    const last = list.lastElementChild;
    const contentEnd = last.offsetTop + last.offsetHeight + parseFloat(getComputedStyle(list).paddingBottom);
    const room = list.clientHeight - (contentEnd - top);
    if (room > 0) list.append(el('div', { class: 'notif-spacer', style: `height:${room}px` }));
    list.scrollTop = scrollToNow ? top : keep;
  }

  // "Show 5 earlier": add them above without moving what you're looking at.
  $('#notif-list').addEventListener('click', (e) => {
    if (!e.target.closest('.notif-more')) return;
    const list = $('#notif-list');
    const below = list.scrollHeight - list.scrollTop;
    pastLimit += 5;
    renderNotifications(false);
    list.scrollTop = list.scrollHeight - below;
  });

  function openNotifications() {
    pastLimit = 5;
    notifPanel.hidden = false;
    $('#notif-btn').setAttribute('aria-expanded', 'true');
    renderNotifications(true);
  }
  function closeNotifications() {
    if (notifPanel.hidden) return;
    notifPanel.hidden = true;
    $('#notif-btn').setAttribute('aria-expanded', 'false');
  }
  $('#notif-btn').addEventListener('click', () => (notifPanel.hidden ? openNotifications() : closeNotifications()));
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.notif')) closeNotifications(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !notifPanel.hidden) { e.stopImmediatePropagation(); closeNotifications(); }
  }, true);

  // Hovering a new appointment marks it seen (no undo step; it's not a task change).
  $('#notif-list').addEventListener('mouseover', (e) => {
    const row = e.target.closest('.notif-item.unseen');
    if (!row) return;
    row.classList.remove('unseen');
    const seen = seenAlerts();
    seen[`${row.dataset.k}|${row.dataset.kind}|${row.dataset.id}`] = true;
    // Forget acknowledgements for days that are long gone.
    const cutoff = addDays(todayKey(), -2);
    for (const key of Object.keys(seen)) if (key.slice(0, 10) < cutoff) delete seen[key];
    try { saved.write(); } catch (err) { /* ignore */ }
    $('#notif-dot').hidden = !appointments().some((a) => apptInfo(a).unseen);
  });

  // Clicking an appointment goes to it and highlights it.
  $('#notif-list').addEventListener('click', (e) => {
    const row = e.target.closest('.notif-item');
    if (!row) return;
    closeNotifications();
    const { k, kind, id } = row.dataset;
    const idx = itemsFor(k).findIndex((it) => it.kind === kind && it.id === id);
    cursor = { k, i: Math.max(0, idx) };
    clearSelection();
    const shown = view.mode !== 'year' && dayEl(k);
    const go = shown ? Promise.resolve() : setView({ ...dateView(parseKey(k)), mode: view.mode === 'year' ? 'month' : view.mode });
    go.then(() => {
      paintCursor(true);
      const n = cursorEl();
      if (n) { n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); }
    });
  });
  // Keep the dot honest as time passes (an appointment can become "today").
  setInterval(updateBell, 60 * 1000);

  // ---------- Click outside a dialog closes it ----------
  for (const d of document.querySelectorAll('dialog')) {
    let downOutside = false;
    const outside = (e) => {
      const r = d.getBoundingClientRect();
      return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    };
    d.addEventListener('mousedown', (e) => { downOutside = outside(e); });
    d.addEventListener('click', (e) => { if (downOutside && outside(e)) d.close(); downOutside = false; });
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(msg, withUndo) {
    const t = $('#toast');
    // Inside an open window, so its Undo button can be clicked (a window blocks the page behind it).
    const open = [...document.querySelectorAll('dialog[open]')].pop();
    if (t.parentElement !== (open || document.body)) (open || document.body).append(t);
    t.replaceChildren(el('span', {}, msg));
    if (withUndo) t.append(el('button', { type: 'button', onclick: () => { t.hidden = true; undo(); } }, 'Undo'));
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, withUndo ? 6000 : 3500);
  }

  // ---------- Keyboard ----------
  // ` switches between the calendar and the notes; Alt+` does it even while typing
  // (Ctrl+` never gets here in Opera: it switches browser tabs).
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || document.querySelector('dialog[open]')) return;
    const typing = e.target instanceof Element && e.target.matches('input, select, textarea, [contenteditable]');
    if (typing && !e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // saves what's being typed
    setPage(page === 'notes' ? 'calendar' : 'notes');
  }, true);
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = (t instanceof Element && t.matches('input, select, textarea, [contenteditable]')) || document.querySelector('dialog[open]');
    if (typing) return;
    if (page === 'notes') return notesKeydown(e);
    const mod = e.ctrlKey || e.metaKey || e.altKey;
    const key = e.key.toLowerCase();
    const arrow = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    const hasCursor = view.mode !== 'year' && cursor && cursorEl();
    // Keys pressed on the page itself (not on a focused button or link).
    const onPage = !(t instanceof Element) || t === document.body || t === document.documentElement;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && arrow && view.mode !== 'year') {
      e.preventDefault();
      jumpCursor(...arrow);
    }
    else if (!mod && arrow && (hasCursor || (view.mode !== 'year' && arrow[1]))) {
      // Up/Down start the cursor; once it's showing, Left/Right move it too.
      e.preventDefault();
      moveCursor(...arrow);
    }
    else if (!mod && e.key === 'ArrowLeft') goMonth(-1);
    else if (!mod && e.key === 'ArrowRight') goMonth(1);
    else if (!mod && e.key === 'Enter' && e.shiftKey && hasCursor) {
      e.preventDefault();
      if (cursorEl().classList.contains('task')) cycleTag(cursor.k, cursorEl());
    }
    else if (!mod && e.key === 'Enter' && hasCursor) { e.preventDefault(); cursorEnter(); }
    else if (!mod && e.key === 'Tab' && hasCursor && onPage) { e.preventDefault(); addOnDay(addDays(cursor.k, e.shiftKey ? -1 : 1)); }
    else if (!mod && e.key === 'Enter' && onPage && view.mode !== 'year') toast('Click a day or task first');
    else if (!mod && e.key === 'Delete' && selectedList().length) { e.preventDefault(); removeMany(selectedList()); }
    else if (!mod && e.key === 'Delete' && hasCursor) { e.preventDefault(); cursorDelete(); }
    // Typing on a highlighted box starts writing in it, like a spreadsheet: the
    // focus moves to the new input during keydown, so the key lands there.
    else if (!mod && hasCursor && onPage && e.key.length === 1 && e.key !== ' ') cursorEnter();
    else if (!mod && e.key === '?') openShortcuts();
    else if (!mod && e.key === ' ' && hasCursor) { e.preventDefault(); cursorToggle(); }
    else if (e.key === 'Escape' && (cursor || selected.size || selectedDays.size)) { cursor = null; paintCursor(false); clearSelection(); }
    else if (!mod && key === 't') goToday();
    else if (!mod && key === 'q') { e.preventDefault(); openQuickSticky(); }
    else if (!mod && key === 'y') setView({ mode: 'year' });
    else if (!mod && key === 'm') setView({ mode: 'month' });
    else if (!mod && key === 'w') setView({ mode: 'week' });
    else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'x') && !getSelection().toString() && selectedList().length) {
      e.preventDefault();
      const list = selectedList();
      const items = list.map((s) => itemAt(s.k, s.kind, s.id));
      if (key === 'c') return copyItems(items);
      copyItems(items, true);
      removeMany(list, `Cut ${itemsLabel(items)}. Press Ctrl+V on a day to paste`);
    }
    else if ((e.ctrlKey || e.metaKey) && (key === 'c' || key === 'x') && !getSelection().toString() && onPage) {
      // The highlighted task, never the one under the mouse.
      const src = hasCursor && cursorEl();
      e.preventDefault();
      if (!src || !src.classList.contains('task')) return toast('Click a task first');
      const k = src.closest('.day').dataset.date;
      const item = itemAt(k, src.dataset.kind, src.dataset.id);
      if (!item) return;
      if (key === 'c') return copyItems([item]);
      copyItems([item], true); // cut: copy, then remove it from this day
      removeTask(k, src.dataset.kind, src.dataset.id, `Cut "${item.text}". Press Ctrl+V on a day to paste it`);
    } else if ((e.ctrlKey || e.metaKey) && key === 'v' && onPage && (copied || selectedDays.size)) {
      e.preventDefault();
      if (!copied) return toast('Copy a task first');
      if (selectedDays.size) { // paste into every selected day, then clear them
        pasteTo([...selectedDays]);
        selectedDays.clear();
        return paintSelection();
      }
      if (!hasCursor) return toast('Click a day first');
      pasteTo(cursor.k);
    }
  });

  // ---------- Month / year picker (click the title) ----------
  const picker = $('#picker');
  let pickerYear = view.y;
  function renderPicker() {
    const t = new Date();
    $('#picker-year').textContent = String(pickerYear);
    $('#picker-months').replaceChildren(...MONTH_NAMES.map((name, m) => el('button', {
      type: 'button',
      class: 'picker-month'
        + (view.mode !== 'year' && pickerYear === view.y && m === view.m ? ' current' : '')
        + (pickerYear === t.getFullYear() && m === t.getMonth() ? ' this-month' : ''),
      style: `--month:${state.settings.monthColors[m]}`,
      onclick: () => {
        closePicker();
        // This month opens on today (so week view shows this week); others on the 1st.
        const d = pickerYear === t.getFullYear() && m === t.getMonth() ? t.getDate() : 1;
        setView({ y: pickerYear, m, d, mode: view.mode === 'year' ? 'month' : view.mode });
      },
    }, name.slice(0, 3))));
  }
  function openPicker() {
    pickerYear = view.y;
    renderPicker();
    picker.hidden = false;
    $('#month-title').setAttribute('aria-expanded', 'true');
  }
  function closePicker() {
    if (picker.hidden) return;
    picker.hidden = true;
    $('#month-title').setAttribute('aria-expanded', 'false');
  }
  $('#month-title').addEventListener('click', () => (picker.hidden ? openPicker() : closePicker()));
  $('#picker-prev').addEventListener('click', () => { pickerYear--; renderPicker(); });
  $('#picker-next').addEventListener('click', () => { pickerYear++; renderPicker(); });
  $('#picker-year').addEventListener('click', () => { closePicker(); setView({ y: pickerYear, mode: 'year' }); });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.title-picker')) closePicker(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !picker.hidden) { e.stopImmediatePropagation(); closePicker(); } }, true);

  $('#prev-month').addEventListener('click', () => goMonth(-1));
  $('#next-month').addEventListener('click', () => goMonth(1));
  $('#today-btn').addEventListener('click', goToday);
  $('#view-month').addEventListener('click', () => setView({ mode: 'month' }));
  $('#view-week').addEventListener('click', () => setView({ mode: 'week' }));
  $('#undo-btn').addEventListener('click', undo);
  $('#redo-btn').addEventListener('click', redo);
  $('#today-progress').addEventListener('click', goToday);
  $('#shortcuts-btn').addEventListener('click', () => openShortcuts());
  /** The shortcuts window has a tab per page; it opens on the page you're on. */
  function showShortcutsTab(which) {
    for (const b of document.querySelectorAll('[data-sc]')) b.setAttribute('aria-selected', String(b.dataset.sc === which));
    for (const b of document.querySelectorAll('[data-sc]')) b.setAttribute('aria-pressed', String(b.dataset.sc === which));
    for (const p of document.querySelectorAll('[data-sc-page]')) p.hidden = p.dataset.scPage !== which;
  }
  function openShortcuts() {
    showShortcutsTab(page);
    $('#shortcuts-dialog').showModal();
  }
  for (const b of document.querySelectorAll('[data-sc]')) b.addEventListener('click', () => showShortcutsTab(b.dataset.sc));
  $('#app-version').textContent = `Tally v${APP_VERSION}`;
  // The weekday row sticks just under the top bar, so it needs the bar's height.
  new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty('--topbar-h', `${entry.target.offsetHeight}px`);
  }).observe($('.topbar'));
  // Week view sizes its rows to the window, so redraw when the window changes size.
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (view.mode !== 'week') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!calendarEl.querySelector('.slot input')) render(); }, 150);
  });
  $('#view-year').addEventListener('click', () => setView({ mode: 'year' }));

  // ---------- Notes ----------
  // A page of its own: folders (which nest, rename and take a color) on the
  // left, quick sticky notes of plain text on the right. Notes live in the same
  // saved data as the tasks, so they're backed up and undone the same way.
  const FOLDER_COLORS = ['#e57373', '#f0a35e', '#e9cf5c', '#7cc08a', '#6fb3d9', '#9b8be0', '#e48fbf', '#9e9e9e'];
  let notesFolder = sessionStorage.getItem('tally.notesFolder') || ''; // '' = All Notes
  const ns = { q: '', matchCase: false, word: false, ranges: [], idx: -1 }; // the notes search
  let openPage = sessionStorage.getItem('tally.openNote') || null; // a full note that's open
  let freshNote = null; // a note just made: left empty, it disappears without an undo step
  let dragNote = null, dragFolder = null;

  const folderById = (id) => state.notes.folders.find((f) => f.id === id);
  const noteById = (id) => state.notes.items.find((n) => n.id === id);
  const childFolders = (parent) => state.notes.folders.filter((f) => (f.parent || null) === parent);
  /** A folder without its own color takes its parent's. */
  function folderColor(id) {
    for (let f = folderById(id); f; f = folderById(f.parent)) if (f.color) return f.color;
    return null;
  }
  function descendants(id) {
    const out = [];
    const walk = (p) => childFolders(p).forEach((f) => { out.push(f.id); walk(f.id); });
    walk(id);
    return out;
  }
  function folderPath(id) {
    const names = [];
    for (let f = folderById(id); f; f = folderById(f.parent)) names.unshift(f.name);
    return names.join(' › ');
  }
  function syncUndoButtons() {
    $('#undo-btn').disabled = !undoStack.length;
    $('#redo-btn').disabled = !redoStack.length;
  }
  const FOLDER_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const STACK_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>';
  const TRAY_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 13.5 6.2 6a2 2 0 0 1 1.9-1.5h7.8A2 2 0 0 1 17.8 6l2.2 7.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20"/></svg>';
  const UNFILED = '__unfiled'; // the list of notes that aren't in any folder
  const STARRED = '__starred'; // the list of starred notes
  const TRASH = '__trash'; // Recently Deleted
  const BIN_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5M10 11v6M14 11v6"/></svg>';
  const STAR_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';
  const icon = (svg, cls) => { const s = el('span', { class: cls }); s.innerHTML = svg; return s; };

  // ----- Switching pages -----
  function applyPage() {
    document.body.dataset.page = page;
    $('#calendar-page').hidden = page === 'notes';
    $('#notes-page').hidden = page !== 'notes';
    $('#page-calendar').setAttribute('aria-pressed', String(page === 'calendar'));
    $('#page-notes').setAttribute('aria-pressed', String(page === 'notes'));
  }
  let calendarAt = null; // where the calendar was scrolled to when you left it for the notes
  const calendarSpot = () => JSON.stringify([view, continuousOn()]);
  function setPage(p) {
    if (p === page) return;
    page = p;
    sessionStorage.setItem('tally.page', p);
    hideFolderMenu();
    if (p === 'notes') {
      if (findOpen()) closeFind();
      closePicker();
      cursor = null;
    }
    // Slide like the calendar's next/previous: notes sit to the right of the calendar.
    const draw = () => {
      if (p === 'notes') calendarAt = { y: window.scrollY, spot: calendarSpot(), cont };
      const back = p === 'calendar' && calendarAt?.spot === calendarSpot() && calendarAt.cont === cont ? calendarAt.y : 0;
      if (p === 'calendar' && !back) cont = null; // continuous month view rebuilds around the month it was on
      applyPage();
      window.scrollTo(0, 0);
      render();
      if (back) window.scrollTo(0, back);
      else if (p === 'calendar') centerToday(); // the first look at it since Tally opened on the notes
    };
    if (!document.startViewTransition || reduceMotion.matches) return draw();
    document.documentElement.dataset.vt = p === 'notes' ? 'next' : 'prev';
    const t = document.startViewTransition(draw);
    t.ready.catch(() => {}); // skipped when another change comes right after: fine
    t.finished.finally(() => { delete document.documentElement.dataset.vt; }).catch(() => {});
  }
  $('#page-calendar').addEventListener('click', () => setPage('calendar'));
  $('#page-notes').addEventListener('click', () => setPage('notes'));
  applyPage();

  // ----- Drawing -----
  function renderNotes() {
    if (notesFolder && ![UNFILED, STARRED, TRASH].includes(notesFolder) && !folderById(notesFolder)) notesFolder = '';
    renderFolderTree();
    renderNoteGrid();
  }

  function renderFolderTree() {
    const counts = {};
    for (const n of state.notes.items) if (n.folder) counts[n.folder] = (counts[n.folder] || 0) + 1;
    const rows = [
      folderRow(null, 0, state.notes.items.length, { id: '', name: 'All Notes', svg: STACK_SVG }),
      folderRow(null, 0, state.notes.items.filter((n) => n.starred).length, { id: STARRED, name: 'Starred', svg: STAR_SVG }),
      folderRow(null, 0, state.notes.items.filter((n) => !n.folder).length, { id: UNFILED, name: 'Unfiled', svg: TRAY_SVG }),
    ];
    const walk = (parent, depth) => {
      for (const f of childFolders(parent)) {
        rows.push(folderRow(f, depth, counts[f.id] || 0));
        if (f.open !== false) walk(f.id, depth + 1);
      }
    };
    walk(null, 0);
    rows.push(folderRow(null, 0, state.notes.trash.length, { id: TRASH, name: 'Recently Deleted', svg: BIN_SVG }));
    $('#folder-tree').replaceChildren(...rows);
  }

  /** A folder, or one of the two lists above them (special: All Notes, Unfiled). */
  function folderRow(f, depth, count, special) {
    const id = f ? f.id : special.id;
    // Dropping on All Notes or Unfiled takes things out of their folder; on Starred, stars a note.
    const target = f ? f.id : id === STARRED || id === TRASH ? id : null;
    const kids = f ? childFolders(f.id).length : 0;
    const open = f && f.open !== false;
    const color = f ? folderColor(f.id) : null;
    const row = el('div', {
      class: 'folder-row' + (f ? '' : ' special') + (id === UNFILED ? ' unfiled' : '') + (id === STARRED ? ' starred' : '') + (id === TRASH ? ' trash' : '') + (notesFolder === id && !ns.q ? ' current' : '') + (color ? ' colored' : ''),
      role: 'treeitem', tabindex: '0', dataset: { id },
      style: `--depth:${depth}` + (color ? `;--fc:${color}` : ''),
      'aria-expanded': kids ? String(open) : null,
      draggable: f ? 'true' : null,
    },
    kids ? el('button', {
      type: 'button', class: 'folder-caret', tabindex: '-1',
      'aria-label': open ? 'Collapse' : 'Expand',
      onclick: (e) => { e.stopPropagation(); f.open = !open; persist(); renderFolderTree(); },
    }, '›') : el('span', { class: 'folder-caret' }),
    icon(f ? FOLDER_SVG : special.svg, 'folder-icon'),
    el('span', { class: 'folder-name' }, f ? f.name : special.name),
    el('span', { class: 'folder-count' }, count ? String(count) : ''),
    f ? el('button', {
      type: 'button', class: 'folder-more', tabindex: '-1', title: 'Folder options', 'aria-label': `Options for ${f.name}`,
      onclick: (e) => { e.stopPropagation(); showFolderMenu(f, e.currentTarget); },
    }, '⋯') : null);

    row.addEventListener('click', () => selectFolder(id));
    row.addEventListener('keydown', (e) => {
      if (e.target !== row) return;
      if (e.key === 'Enter') { e.preventDefault(); selectFolder(id); }
      else if (e.key === 'F2' && f) { e.preventDefault(); renameFolder(f.id); }
    });
    if (f) row.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) renameFolder(f.id); });

    // Drop notes and folders here ("All Notes" takes them out of their folder).
    if (f) row.addEventListener('dragstart', (e) => {
      if (e.target !== row) return;
      dragFolder = f.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', f.name);
    });
    row.addEventListener('dragover', (e) => {
      if (!canDrop(target)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      row.classList.add('drop');
    });
    row.addEventListener('dragleave', () => row.classList.remove('drop'));
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      row.classList.remove('drop');
      if (!canDrop(target)) return;
      const [note, folder] = [dragNote, dragFolder];
      dragNote = dragFolder = null; // the dragged card may be redrawn away before its dragend
      if (target === TRASH) { if (note) deleteNote(note); else if (folder) deleteFolder(folder); }
      else if (note && target === STARRED) setStar(note, true);
      else if (note) moveNote(note, target);
      else if (folder) moveFolder(folder, target);
    });
    return row;
  }
  function canDrop(target) {
    if (target === TRASH) return !!(dragNote || dragFolder);
    if (target === STARRED) { const n = dragNote && noteById(dragNote); return !!n && !n.starred; }
    if (dragNote) { const n = noteById(dragNote); return !!n && (n.folder || null) !== target; }
    if (dragFolder) {
      const f = folderById(dragFolder);
      return !!f && target !== f.id && (f.parent || null) !== target && !descendants(f.id).includes(target);
    }
    return false;
  }
  document.addEventListener('dragend', () => {
    dragNote = dragFolder = null;
    document.querySelectorAll('.folder-row.drop').forEach((n) => n.classList.remove('drop'));
  });

  // ----- Sorting and the tag filter (the ⇅ button) -----
  const byText = (x, y) => (x || '').localeCompare(y || '');
  const newest = (a, b) => byText(b.created, a.created);
  const noteTitle = (n) => (n.text.trim().split('\n')[0] || '').replace(/^(?:\t*[•◦▪☐☑]|#{1,3}) /, '');
  const tagRank = (n) => { const i = state.settings.tags.findIndex((t) => t.id === n.tag); return i < 0 ? 1e6 : i; };
  const NOTE_SORTS = {
    created: ['Newest first', newest],
    oldest: ['Oldest first', (a, b) => byText(a.created, b.created)],
    edited: ['Recently edited', (a, b) => byText(b.updated, a.updated)],
    title: ['Title A–Z', (a, b) => noteTitle(a).localeCompare(noteTitle(b), undefined, { sensitivity: 'base', numeric: true })],
    longest: ['Longest first', (a, b) => b.text.length - a.text.length],
    shortest: ['Shortest first', (a, b) => a.text.length - b.text.length],
    tag: ['By tag', (a, b) => tagRank(a) - tagRank(b)],
  };
  const noteSort = () => (NOTE_SORTS[state.settings.notesSort] ? state.settings.notesSort : 'created');
  const noteTagFilter = () => {
    const f = state.settings.notesTag || 'all';
    return f === 'all' || state.settings.tags.some((t) => t.id === f) ? f : 'all';
  };

  function visibleNotes() {
    let list = state.notes.items;
    if (ns.q) { const re = notesRegex(false); list = list.filter((n) => re.test(n.text)); }
    else if (notesFolder === UNFILED) list = list.filter((n) => !n.folder);
    else if (notesFolder === STARRED) list = list.filter((n) => n.starred);
    else if (notesFolder) list = list.filter((n) => n.folder === notesFolder);
    const tag = noteTagFilter();
    if (tag !== 'all') list = list.filter((n) => n.tag === tag);
    return list.slice().sort(noteCompare);
  }
  /** Starred notes always come first, then the chosen order. */
  function noteCompare(a, b) {
    return (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || NOTE_SORTS[noteSort()][1](a, b) || newest(a, b);
  }

  function renderSortButton() {
    const tag = noteTagFilter();
    const t = state.settings.tags.find((x) => x.id === tag);
    const btn = $('#notes-sort-btn');
    btn.replaceChildren(...[
      icon('<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/></svg>', 'sort-icon'),
      el('span', {}, NOTE_SORTS[noteSort()][0]),
      t ? el('span', { class: 'sort-filter', style: `--tc:${t.color}` }, t.name) : null,
    ].filter(Boolean));
    btn.classList.toggle('filtered', tag !== 'all');
  }
  function showSortMenu(anchor) {
    const radio = (label, on, fn, dot) => el('button', {
      type: 'button', role: 'menuitemradio', 'aria-checked': String(on), class: 'menu-radio' + (on ? ' on' : ''),
      onclick: () => { fn(); hideFolderMenu(); },
    }, dot !== undefined ? el('span', { class: 'menu-dot' + (dot ? '' : ' empty'), style: dot ? `--tc:${dot}` : '' }) : null, label);
    const setSort = (k) => () => { state.settings.notesSort = k; persist(); renderNotes(); };
    const setTag = (k) => () => { state.settings.notesTag = k; persist(); renderNotes(); };
    const sort = noteSort(), tag = noteTagFilter();
    popMenu(anchor, 'sort', [
      el('div', { class: 'folder-menu-label' }, 'Sort'),
      ...Object.entries(NOTE_SORTS).map(([k, [label]]) => radio(label, sort === k, setSort(k))),
      el('div', { class: 'folder-menu-label' }, 'Show'),
      radio('All tags', tag === 'all', setTag('all')),
      ...state.settings.tags.map((t) => radio(t.name, tag === t.id, setTag(t.id), t.color)),
    ]);
  }
  $('#notes-sort-btn').addEventListener('click', (e) => showSortMenu(e.currentTarget));

  // ----- Starring: the ☆ in a note's top-right corner -----
  function noteStar(n) {
    return el('button', {
      type: 'button', class: 'note-star' + (n.starred ? ' on' : ''), 'aria-pressed': String(!!n.starred),
      title: n.starred ? 'Unstar' : 'Star (keeps it at the top)', 'aria-label': n.starred ? 'Unstar' : 'Star',
      onclick: (e) => { e.stopPropagation(); setStar(n.id, !(noteById(n.id) || n).starred); },
    }, icon(STAR_SVG, 'star-icon'));
  }
  function setStar(id, on) {
    if (!noteById(id)) return;
    mutate(() => { noteById(id).starred = on; }, on ? 'Starred' : 'Unstarred');
  }

  // ----- A note's tag: the dot in its bottom-right corner -----
  function noteTagDot(n) {
    const t = state.settings.tags.find((x) => x.id === n.tag);
    return el('button', {
      type: 'button', class: 'note-tag' + (t ? ' set' : ''), style: t ? `--tc:${t.color}` : '',
      title: t ? `${t.name} (click to change)` : 'Add a tag', 'aria-label': t ? `Tag: ${t.name}` : 'Add a tag',
      onclick: (e) => { e.stopPropagation(); showTagMenu(n.id, e.currentTarget); },
    });
  }
  function showTagMenu(id, anchor) {
    const n = noteById(id);
    if (!n) return;
    const set = (tag) => () => {
      hideFolderMenu();
      if ((noteById(id) || {}).tag === tag) return;
      mutate(() => { noteById(id).tag = tag; });
    };
    const item = (label, tag, color) => el('button', {
      type: 'button', role: 'menuitemradio', 'aria-checked': String((n.tag || null) === tag),
      class: 'menu-radio' + ((n.tag || null) === tag ? ' on' : ''), onclick: set(tag),
    }, el('span', { class: 'menu-dot' + (color ? '' : ' empty'), style: color ? `--tc:${color}` : '' }), label);
    popMenu(anchor, 'tag:' + id, [
      el('div', { class: 'folder-menu-label' }, 'Tag'),
      ...state.settings.tags.map((t) => item(t.name, t.id, t.color)),
    ], true);
  }

  function renderNoteGrid() {
    const grid = $('#notes-grid');
    const opened = openPage && noteById(openPage);
    if (openPage && !opened) openPage = null;
    const f = folderById(opened ? opened.folder : notesFolder);
    const title = $('#notes-title');
    const label = ns.q && !opened ? 'Search results' : f ? folderPath(f.id) : notesFolder === UNFILED && !opened ? 'Unfiled' : notesFolder === STARRED && !opened ? 'Starred' : notesFolder === TRASH && !opened ? 'Recently Deleted' : 'All Notes';
    title.replaceChildren(...[
      opened ? el('button', { type: 'button', class: 'btn btn-quiet notes-back', title: 'Back (Esc)', onclick: closePage }, '‹ Back') : null,
      el('span', { class: 'notes-title-text' }, label)].filter(Boolean));
    const color = f && !(ns.q && !opened) ? folderColor(f.id) : null;
    title.style.cssText = color ? `--fc:${color}` : '';
    title.classList.toggle('colored', !!color);
    // Don't redraw under a note that's being typed in.
    const active = document.activeElement;
    if (active && active.classList && active.classList.contains('note-text') && grid.contains(active)) return;
    grid.classList.toggle('page-open', !!opened);
    $('#notes-sort-btn').hidden = !!opened || (notesFolder === TRASH && !ns.q);
    $('.notes-view').hidden = notesFolder === TRASH && !ns.q && !opened;
    renderSortButton();
    if (!opened && notesFolder === TRASH && !ns.q) { masonryRO.disconnect(); renderTrash(grid); return; }
    if (opened) {
      // Redrawn (a star, a tag…): stay at the same place in the note.
      const old = grid.querySelector('.page-paper'), top = old && old.dataset.id === opened.id ? old.querySelector('.page-text').scrollTop : 0;
      grid.replaceChildren(pageEditor(opened));
      grid.querySelector('.page-text').scrollTop = top;
      paintNotesSearch();
      return;
    }
    const list = visibleNotes();
    const showFolder = !!ns.q || !notesFolder;
    masonryRO.disconnect();
    syncNotesView();
    if (state.settings.notesView === 'dynamic') {
      // One packed board: stickies and full notes side by side, newest first,
      // each as tall as its writing (full notes take two columns).
      grid.replaceChildren(el('div', { class: 'notes-board' },
        list.map((n) => (n.kind === 'page' ? pageTile(n, showFolder, true) : stickyCard(n, showFolder)))));
      grid.querySelectorAll('.notes-board > *').forEach((c) => masonryRO.observe(c));
    }
    else {
    const pages = list.filter((n) => n.kind === 'page'), stickies = list.filter((n) => n.kind !== 'page');
    const section = (name, cls, items, make) => items.length
      ? [el('h3', { class: 'notes-section' }, name), el('div', { class: cls }, items.map((n) => make(n, showFolder)))]
      : [];
    grid.replaceChildren(
      ...section('Notes', 'pages-grid', pages, pageTile),
      ...section('Stickies', 'stickies-grid', stickies, stickyCard));
    }
    if (!list.length) {
      grid.append(el('p', { class: 'notes-empty' },
        ns.q ? 'No notes match.' : 'Nothing here yet. Click + Note (N) for a full note or + Sticky (S) for a quick one.'));
    }
    paintNotesSearch();
  }

  function noteDate(iso) {
    if (!iso) return '';
    const d = new Date(iso), t = new Date();
    if (d.toDateString() === t.toDateString()) return fmtClock(d);
    const md = `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
    return d.getFullYear() === t.getFullYear() ? md : `${md}, ${d.getFullYear()}`;
  }
  const noteText = (n, cls, label) => {
    const t = el('div', {
      class: 'note-text ' + cls, contenteditable: 'plaintext-only', spellcheck: 'true',
      role: 'textbox', 'aria-multiline': 'true', 'aria-label': label,
    });
    if (cls === 'page-text' && n.va) t.dataset.va = n.va; // the whole note in the middle or at the bottom
    if (cls === 'page-text') t.tally = TallyRich.mount(t, TallyRich.forNote(n)); // full notes take formatting
    else t.textContent = n.text;
    wireWritingHelp(t);
    wireNoteClicks(t);
    t.addEventListener('input', queueDecor);
    return t;
  };
  const dateEl = (n) => el('span', { class: 'note-date', title: n.updated ? `Edited ${new Date(n.updated).toLocaleString()}` : '' }, noteDate(n.updated));
  const noteDelBtn = (n) => el('button', {
    type: 'button', class: 'note-del', title: 'Delete', 'aria-label': 'Delete',
    onclick: (e) => { e.stopPropagation(); deleteNote(n.id); },
  }, '×');
  function makeDraggable(card, n, handle) {
    if (handle) handle.addEventListener('mousedown', (e) => { if (!e.target.closest('button')) card.draggable = true; });
    else card.draggable = true;
    card.addEventListener('dragstart', (e) => {
      dragNote = n.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', n.text.slice(0, 80));
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => { dragNote = null; if (handle) card.draggable = false; card.classList.remove('dragging'); });
  }

  // ----- Photos and videos in notes (media.js) -----
  const media = window.TallyMedia;
  /** A note's photos and videos in a row. Clicking one shows it large; on a note being edited each can be taken off. */
  function noteMediaStrip(n, removable) {
    const list = media && n.media ? n.media : [];
    if (!list.length) return null;
    return el('div', { class: 'note-media-strip' }, list.map((m) => el('figure', { class: 'note-media-item' + (m.type === 'video' ? ' video' : '') },
      el('button', {
        type: 'button', class: 'note-media-open', title: m.type === 'video' ? 'Play video' : 'View photo', 'aria-label': m.type === 'video' ? 'Play video' : 'View photo',
        onclick: (e) => { e.stopPropagation(); showMedia(m); },
      }, media.view(m)),
      removable ? el('button', {
        type: 'button', class: 'note-media-x', title: 'Remove', 'aria-label': m.type === 'video' ? 'Remove video' : 'Remove photo',
        onclick: (e) => { e.stopPropagation(); mutate(() => { const it = noteById(n.id); it.media = (it.media || []).filter((x) => x.id !== m.id); it.updated = new Date().toISOString(); }); },
      }, '×') : null)));
  }
  /** One photo or video over everything, closed by a click or Escape. */
  function showMedia(m) {
    const d = el('dialog', { class: 'media-view', 'aria-label': m.type === 'video' ? 'Video' : 'Photo' }, media.view(m, { controls: m.type === 'video' }));
    d.addEventListener('click', (e) => { if (e.target === d || m.type !== 'video') d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
  }
  /** Picks photos or videos from the computer and adds them to a note. */
  function addNoteMedia(id) {
    const input = el('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true });
    input.addEventListener('change', async () => {
      const files = [...input.files];
      input.remove();
      const added = [];
      for (const f of files) {
        try { added.push(await media.add(f)); } catch (e) { toast(`${f.name || 'That file'} couldn’t be added`); }
      }
      if (!added.length || !noteById(id)) return;
      mutate(() => { const it = noteById(id); it.media = [...(it.media || []), ...added]; it.updated = new Date().toISOString(); });
    });
    document.body.append(input);
    input.click();
  }

  /** A quick sticky: edited right on its card, dragged by its bottom edge. */
  function stickyCard(n, showFolder) {
    const color = noteColor(n);
    const text = noteText(n, '', 'Sticky note');
    const date = dateEl(n);
    const foot = el('div', { class: 'note-foot', title: 'Drag onto a folder to move this sticky' },
      showFolder && n.folder ? el('span', { class: 'note-folder' }, folderPath(n.folder)) : null, date, noteMenuBtn(n), noteDelBtn(n), noteTagDot(n));
    const card = el('article', { class: 'sticky' + (color ? ' colored' : ''), dataset: { id: n.id }, style: color ? `--nc:${color}` : '' }, noteStar(n), text, noteMediaStrip(n, true), foot);
    makeDraggable(card, n, foot);
    wireReorder(card, n);
    wireEditing(text, card, n, date, () => { card.remove(); if (!$('#notes-grid .sticky, #notes-grid .page-tile')) renderNoteGrid(); });
    return card;
  }

  function tileBody(n, rest) {
    const b = el('div', { class: 'note-text page-tile-body' });
    if (n.rich) { b.classList.add('rt-view'); TallyRich.render(b, TallyRich.body(TallyRich.forNote(n))); }
    else b.textContent = rest.join('\n').trim();
    return b;
  }
  /** A full note shows as a page in the list; click it to open it. */
  function pageTile(n, showFolder, big) {
    const color = noteColor(n);
    const [first, ...rest] = n.text.split('\n');
    const tile = el('article', {
      class: 'page-tile' + (big ? ' big' : '') + (color ? ' colored' : ''), dataset: { id: n.id }, tabindex: '0', role: 'button',
      title: 'Open', style: color ? `--nc:${color}` : '',
    },
    noteStar(n),
    el('div', { class: 'page-tile-title' }, noteTitle(n) || 'Untitled'),
    // The whole text is here (clipped), so the search can light up any of it.
    tileBody(n, rest),
    noteMediaStrip(n, false),
    el('div', { class: 'note-foot' },
      showFolder && n.folder ? el('span', { class: 'note-folder' }, folderPath(n.folder)) : null, dateEl(n), noteMenuBtn(n), noteDelBtn(n), noteTagDot(n)));
    tile.addEventListener('click', () => openPageNote(n.id));
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === tile) openPageNote(n.id); });
    makeDraggable(tile, n, null);
    wireReorder(tile, n);
    wireNoteClicks(tile.querySelector('.page-tile-body'));
    return tile;
  }

  // Dynamic view: the board is a grid of 1px rows; each card spans as many rows
  // as it is tall, so cards of any height pack together with no gaps.
  const BOARD_GAP = 14;
  const masonryRO = new ResizeObserver((entries) => {
    for (const e of entries) {
      const card = e.target;
      card.style.gridRowEnd = `span ${Math.ceil(card.getBoundingClientRect().height) + BOARD_GAP}`;
      // Fade the bottom only when a long full note is cut off.
      const body = card.querySelector('.page-tile-body');
      if (body) card.classList.toggle('clipped', body.scrollHeight > body.clientHeight + 1);
    }
  });
  function syncNotesView() {
    for (const b of document.querySelectorAll('[data-notes-view]')) {
      b.setAttribute('aria-pressed', String(b.dataset.notesView === (state.settings.notesView || 'sections')));
    }
  }
  for (const b of document.querySelectorAll('[data-notes-view]')) {
    b.addEventListener('click', () => {
      closePage(); // from an open note: back to the list, in this layout
      if (state.settings.notesView === b.dataset.notesView) return;
      state.settings.notesView = b.dataset.notesView;
      persist();
      renderNoteGrid();
    });
  }

  /** An open full note: a whole page of text, with its formatting buttons on top. */
  function pageEditor(n) {
    const color = noteColor(n);
    const text = noteText(n, 'page-text', 'Note');
    text.dataset.placeholder = 'Start writing. The first line is the title.';
    const date = dateEl(n);
    const paper = el('article', { class: 'page-paper' + (color ? ' colored' : ''), dataset: { id: n.id }, style: color ? `--nc:${color}` : '' },
      noteStar(n),
      formatBar(text),
      text,
      text.tableBar,
      noteMediaStrip(n, true),
      el('div', { class: 'note-foot' }, date, noteMenuBtn(n), noteDelBtn(n), noteTagDot(n)));
    wireEditing(text, paper, n, date, () => closePage());
    if (n.text === '') text.classList.add('empty');
    text.addEventListener('input', () => text.classList.toggle('empty', !text.textContent && !text.querySelector('table')));
    return paper;
  }

  // ----- Formatting buttons over an open note -----
  // [name, the color stored in the note, the shade shown in this theme (rich.css)]
  const INKS = [['Red', '#d6453d', 'red'], ['Orange', '#c26a12', 'orange'], ['Gold', '#a07a00', 'gold'], ['Green', '#2f8a4c', 'green'],
    ['Teal', '#12869a', 'teal'], ['Blue', '#2f6fd0', 'blue'], ['Purple', '#7d55c7', 'purple'], ['Pink', '#c2448c', 'pink'], ['Gray', '#7a7a7a', 'gray']];
  const MARKERS = [['Yellow', '#ffd400'], ['Green', '#5fd068'], ['Blue', '#4fb3ff'], ['Pink', '#ff6fb5'], ['Orange', '#ff9a3c'], ['Purple', '#a98bff']];
  const TEXT_SIZES = [[2, 'Small'], [3, 'Normal'], [4, 'Large'], [5, 'Larger'], [6, 'Huge']];
  const fmtSvg = (d) => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">${d}</svg>`;
  let refreshFormatBar = null; // the open note's, so the buttons follow the cursor
  document.addEventListener('selectionchange', () => { if (refreshFormatBar) refreshFormatBar(); });

  function formatBar(text) {
    const ed = text.tally;
    const run = (fn) => () => {
      if (document.activeElement !== text) {
        // Nothing picked yet: work at the end of the note.
        const s = TallyRich.selection(text), all = TallyRich.scopes(text), last = all.length - 1;
        TallyRich.select(text, ...(s ? [s.a, s.f] : [[last, all[last].textContent.length]]));
      }
      fn();
      refresh();
    };
    const btn = (title, inner, fn, cls = '') => {
      const b = el('button', { type: 'button', class: 'fmt-btn ' + cls, title, 'aria-label': title, onclick: fn });
      b.innerHTML = inner;
      return b;
    };
    const toggle = (title, inner, cmd, cls) => btn(title, inner, run(() => ed.format(cmd)), cls);
    const gap = () => el('span', { class: 'fmt-gap' });
    const menuBtn = (title, inner, open, cls = '') => { const b = btn(title, inner, () => run(() => open(b))(), 'fmt-menu ' + cls); return b; };

    const size = menuBtn('Text size', '<span class="fmt-size">Normal</span>', (b) => {
      const now = ed.look().z;
      popMenu(b, 'fmt-size', TEXT_SIZES.map(([z, name]) => {
        const it = fmtItem(name, () => ed.size(z), now === z);
        it.firstChild.style.fontSize = { 2: '12px', 3: '14px', 4: '17px', 5: '21px', 6: '26px' }[z];
        return it;
      }));
    });
    const bold = toggle('Bold (Ctrl+B)', '<b>B</b>', 'bold'), ital = toggle('Italic (Ctrl+I)', '<i>I</i>', 'italic', 'fmt-serif');
    const under = toggle('Underline (Ctrl+U)', '<u>U</u>', 'underline'), strike = toggle('Strikethrough (Ctrl+Shift+X)', '<s>S</s>', 'strikeThrough');
    const ink = menuBtn('Text color', '<span class="fmt-ink">A</span>', (b) => {
      const now = ed.look().c;
      popMenu(b, 'fmt-ink', [el('div', { class: 'folder-menu-label' }, 'Text color'),
        fmtSwatches(INKS.map(([name, hex, v]) => [name, hex, `var(--ink-${v})`]), now, 'Automatic', ed.color)]);
    });
    const mark = menuBtn('Highlight', fmtSvg('<path d="m9 14.5 7.8-9.3a1.6 1.6 0 0 1 2.3-.2l.9.8a1.6 1.6 0 0 1 .1 2.3L12 17z"/><path d="m9 14.5 3 2.5-1.6 1.6-3.9.4z"/>') + '<span class="fmt-bar"></span>', (b) => {
      const now = ed.look().h;
      popMenu(b, 'fmt-mark', [el('div', { class: 'folder-menu-label' }, 'Highlight'),
        fmtSwatches(MARKERS.map(([name, hex]) => [name, hex, hex]), now, 'No highlight', ed.highlight)]);
    }, 'fmt-marker');
    const table = menuBtn('Table', fmtSvg('<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15"/>'), (b) => {
      const cell = ed.look().table;
      popMenu(b, 'fmt-table', cell ? tableMenu(cell) : [tablePicker()]);
    });
    // The table buttons pop up at the table while the cursor is in it (or cells are picked).
    const X = (x, y) => `<path class="fmt-red" d="m${x - 2.6} ${y - 2.6} 5.2 5.2m0-5.2-5.2 5.2"/>`, P = (x, y) => `<path d="M${x - 3} ${y}h6M${x} ${y - 3}v6"/>`;
    const ICONS = {
      rowAbove: P(12, 5) + '<rect x="3.5" y="11" width="17" height="9" rx="1.2"/><path d="M3.5 15.5h17"/>',
      rowBelow: '<rect x="3.5" y="4" width="17" height="9" rx="1.2"/><path d="M3.5 8.5h17"/>' + P(12, 19),
      delRow: '<rect x="3" y="4" width="18" height="6" rx="1.2"/><path d="M9 4v6M15 4v6"/>' + X(12, 17),
      colLeft: P(5, 12) + '<rect x="11" y="3.5" width="9" height="17" rx="1.2"/><path d="M15.5 3.5v17"/>',
      colRight: '<rect x="4" y="3.5" width="9" height="17" rx="1.2"/><path d="M8.5 3.5v17"/>' + P(19, 12),
      delCol: '<rect x="4" y="3" width="6" height="18" rx="1.2"/><path d="M4 9h6M4 15h6"/>' + X(17, 12),
      head: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path class="fmt-solid" d="M3.5 6A1.5 1.5 0 0 1 5 4.5h14A1.5 1.5 0 0 1 20.5 6v4h-17z"/><path d="M12 10v9.5M3.5 14.7h17"/>',
      even: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M12 4.5v15M6 12h3.5M14.5 12H18"/>',
      del: '<path class="fmt-red" d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5M10 11v6M14 11v6"/>',
    };
    const tool = (op, title) => btn(title, fmtSvg(ICONS[op]), run(() => ed.table(op)));
    const cellInk = menuBtn('Cell color', '<span class="fmt-cell"></span>', (b) => {
      const now = ed.look().fill;
      popMenu(b, 'fmt-cell', [el('div', { class: 'folder-menu-label' }, 'Cell color'),
        fmtSwatches(MARKERS.map(([n, hex]) => [n, hex, hex]), now, 'No color', ed.fill),
        el('div', { class: 'fmt-hint' }, 'Drag across cells to color several at once.')]);
    });
    const headBtn = tool('head', 'Header row');
    const tableBar = text.tableBar = el('div', { class: 'fmt-table', role: 'toolbar', 'aria-label': 'Table', hidden: true },
      tool('rowAbove', 'Add a row above'), tool('rowBelow', 'Add a row below'), tool('delRow', 'Delete row'), gap(),
      tool('colLeft', 'Add a column to the left'), tool('colRight', 'Add a column to the right'), tool('delCol', 'Delete column'), gap(),
      cellInk, headBtn, tool('even', 'Even out column widths'), gap(), tool('del', 'Delete table'));
    tableBar.addEventListener('mousedown', (e) => e.preventDefault()); // the cursor stays in the cell
    /** Just above the table, or under it when there's no room; it stays in view as the note scrolls. */
    function placeTableBar() {
      const t = tableNow && tableNow.isConnected && tableNow.getBoundingClientRect();
      if (!t) return;
      const paper = tableBar.offsetParent.getBoundingClientRect(), view = text.getBoundingClientRect(), h = tableBar.offsetHeight, w = tableBar.offsetWidth;
      let top = t.top - h - 5;
      if (top < view.top + 3) top = t.bottom + 5 + h < view.bottom ? t.bottom + 5 : view.top + 3;
      const left = Math.max(view.left + 8, Math.min(Math.min(t.right, view.right - 14) - w, view.right - w - 14));
      tableBar.style.top = `${Math.min(top, view.bottom - h - 3) - paper.top - tableBar.offsetParent.clientTop}px`;
      tableBar.style.left = `${left - paper.left - tableBar.offsetParent.clientLeft}px`;
    }
    let tableNow = null, pressing = false;

    // Alignment: side to side for lines, up and down for the note; in a table, both for its cells.
    const LINES = { left: 'M4 6h16M4 10h10M4 14h16M4 18h10', center: 'M4 6h16M7 10h10M4 14h16M7 18h10', right: 'M4 6h16M10 10h10M4 14h16M10 18h10' };
    const UPDOWN = { top: 'M4 4.5h16M12 20V9M8 13l4-4 4 4', middle: 'M4 12h16M12 3v5.5M9.5 6 12 8.5 14.5 6M12 21v-5.5M9.5 18l2.5-2.5 2.5 2.5', bottom: 'M4 19.5h16M12 4v11M8 11l4 4 4-4' };
    const path = (d) => fmtSvg(`<path d="${d}"/>`);
    const alignBtn = menuBtn('Align', path(LINES.left), (b) => {
      const k = ed.look();
      const pick = (title, d, on, fn) => btn(title, path(d), () => { hideFolderMenu(); run(fn)(); }, on ? 'on' : '');
      popMenu(b, 'fmt-align', [
        el('div', { class: 'folder-menu-label' }, 'Side to side'),
        el('div', { class: 'fmt-picks' }, pick('Left', LINES.left, !k.a, () => ed.align(null)), pick('Center', LINES.center, k.a === 'c', () => ed.align('c')), pick('Right', LINES.right, k.a === 'r', () => ed.align('r'))),
        el('div', { class: 'folder-menu-label' }, 'Up and down'),
        el('div', { class: 'fmt-picks' }, pick('Top', UPDOWN.top, !k.v, () => ed.valign(null)), pick('Middle', UPDOWN.middle, k.v === 'm', () => ed.valign('m')), pick('Bottom', UPDOWN.bottom, k.v === 'b', () => ed.valign('b'))),
        el('div', { class: 'fmt-hint' }, k.table ? 'For this cell, or the cells you dragged across.' : 'Side to side is for the selected lines, up and down for the whole note.')]);
    });
    const bar = el('div', { class: 'fmt-tools', role: 'toolbar', 'aria-label': 'Formatting' },
      size, gap(), bold, ital, under, strike, gap(), ink, mark, gap(),
      btn('Bullets', fmtSvg('<path d="M9.5 6.5h11M9.5 12h11M9.5 17.5h11"/><circle cx="4.7" cy="6.5" r="1.2"/><circle cx="4.7" cy="12" r="1.2"/><circle cx="4.7" cy="17.5" r="1.2"/>'), run(() => toggleList(text, '•'))),
      btn('Checklist', fmtSvg('<rect x="3.5" y="4" width="6" height="6" rx="1"/><path d="m4.9 7 1.2 1.2 2-2.4M13 7h7.5M13 17h7.5"/><rect x="3.5" y="14" width="6" height="6" rx="1"/>'), run(() => toggleList(text, '☐'))),
      alignBtn, table, gap(),
      btn('Clear formatting', fmtSvg('<path d="M6 5h12M12 5l-2.2 11M7.5 19.5h5"/><path d="m16 15 4.5 4.5M20.5 15 16 19.5"/>'), run(() => ed.clear())));
    bar.addEventListener('mousedown', (e) => e.preventDefault()); // the cursor stays in the note

    function fmtItem(label, fn, on, cls) {
      return el('button', { type: 'button', role: 'menuitem', class: (cls || '') + (on ? ' on' : ''), onclick: () => { hideFolderMenu(); run(fn)(); } }, el('span', {}, label));
    }
    /** Colors to pick from; null takes the color off. */
    function fmtSwatches(colors, now, noneTitle, pick) {
      const keep = TallyRich.selection(text); // the color window takes the focus
      const choose = (c) => { hideFolderMenu(); run(() => pick(c))(); };
      const custom = now && !colors.some((c) => c[1] === now);
      const input = el('input', { type: 'color', value: now || colors[0][1], 'aria-label': 'Any color' });
      input.addEventListener('change', () => { if (keep) TallyRich.select(text, keep.a, keep.f); choose(input.value); });
      input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== text) text.dispatchEvent(new FocusEvent('blur')); }, 0));
      return el('div', { class: 'folder-swatches' },
        el('button', { type: 'button', class: 'swatch none' + (now ? '' : ' on'), title: noneTitle, 'aria-label': noneTitle, onclick: () => choose(null) }),
        ...colors.map(([name, hex, shown]) => el('button', {
          type: 'button', class: 'swatch' + (now === hex ? ' on' : ''), style: `--sw:${shown}`, title: name, 'aria-label': name, onclick: () => choose(hex),
        })),
        el('label', { class: 'swatch swatch-custom' + (custom ? ' on' : ''), title: 'Any color', style: custom ? `--sw:${now}` : '' }, input));
    }
    /** Point at how many rows and columns, like in Word. */
    function tablePicker() {
      const COLS = 8, ROWS = 8, label = el('div', { class: 'folder-menu-label' }, 'Insert table');
      const grid = el('div', { class: 'fmt-grid' });
      const light = (r, c) => {
        label.textContent = r ? `${r} row${r === 1 ? '' : 's'} × ${c} column${c === 1 ? '' : 's'}` : 'Insert table';
        [...grid.children].forEach((b, i) => b.classList.toggle('on', Math.floor(i / COLS) < r && i % COLS < c));
      };
      for (let r = 1; r <= ROWS; r++) {
        for (let c = 1; c <= COLS; c++) {
          const b = el('button', { type: 'button', 'aria-label': `${r} by ${c}`, onclick: () => { hideFolderMenu(); run(() => ed.addTable(r, c))(); } });
          b.addEventListener('mouseenter', () => light(r, c));
          b.addEventListener('focus', () => light(r, c));
          grid.append(b);
        }
      }
      grid.addEventListener('mouseleave', () => light(0, 0));
      return el('div', {}, label, grid);
    }
    function tableMenu(cell) {
      const op = (label, name, cls, on) => fmtItem(label, () => ed.table(name), on, cls);
      const line = () => el('div', { class: 'fmt-line' });
      return [op('Insert row above', 'rowAbove'), op('Insert row below', 'rowBelow'), op('Insert column left', 'colLeft'), op('Insert column right', 'colRight'), line(),
        op('Header row', 'head', '', cell.head), op('Even out sizes', 'even'), line(),
        op('Delete row', 'delRow', 'danger'), op('Delete column', 'delCol', 'danger'), op('Delete table', 'del', 'danger'),
        el('div', { class: 'fmt-hint' }, 'Drag a line in the table to resize it.')];
    }

    const refresh = refreshFormatBar = () => {
      if (!text.isConnected) { if (refreshFormatBar === refresh) refreshFormatBar = null; return; }
      const here = document.activeElement === text;
      if (!here && !folderMenu.hidden) return;
      const k = here ? ed.look() : { z: 3 };
      for (const [b, on] of [[bold, k.b], [ital, k.i], [under, k.u], [strike, k.s], [table, k.table]]) {
        b.classList.toggle('on', !!on);
        if (b !== table) b.setAttribute('aria-pressed', String(!!on));
      }
      tableNow = k.table ? k.table.td.closest('table') : null;
      if (!tableNow) tableBar.hidden = true;
      else if (!pressing || !tableBar.hidden) { tableBar.hidden = false; placeTableBar(); } // (not in the middle of dragging across cells)
      alignBtn.querySelector('path').setAttribute('d', LINES[{ c: 'center', r: 'right' }[k.a] || 'left']);
      headBtn.classList.toggle('on', !!(k.table && k.table.head));
      tableBar.style.setProperty('--fmt-cell', k.fill ? k.fill + '73' : 'transparent');
      size.querySelector('.fmt-size').textContent = (TEXT_SIZES.find((s) => s[0] === k.z) || ['', 'Normal'])[1];
      const shade = INKS.find((c) => c[1] === k.c);
      bar.style.setProperty('--fmt-ink', shade ? `var(--ink-${shade[2]})` : k.c || 'var(--text)');
      bar.style.setProperty('--fmt-mark', k.h || 'var(--text-dim)');
    };
    text.addEventListener('input', refresh);
    // The cursor can move without the browser saying so (an emptied cell, say): look again after every click and key.
    const later = () => setTimeout(refresh, 0);
    for (const ev of ['focus', 'blur', 'keyup', 'click', 'cut', 'paste']) text.addEventListener(ev, later);
    text.addEventListener('mousedown', () => {
      pressing = true;
      document.addEventListener('mouseup', () => { pressing = false; later(); }, { once: true });
    });
    text.addEventListener('scroll', placeTableBar, { passive: true });
    new ResizeObserver(placeTableBar).observe(text);
    bar.style.setProperty('--fmt-ink', 'var(--text)');
    return bar;
  }

  /** Bullets or checkboxes on the selected lines, or off if they all have them. */
  function toggleList(text, mark) {
    const s = TallyRich.selection(text);
    if (!s) return;
    const one = s.lo[0] === s.hi[0];
    const zone = TallyRich.scopes(text)[s.f[0]];
    let a = one ? s.lo[1] : s.f[1], b = one ? s.hi[1] : s.f[1];
    const all = zone.textContent, lines = [];
    for (let at = lineAt(all, a).start; at <= b; ) {
      const l = lineAt(all, at);
      lines.push(l);
      at = l.end + 1;
      if (l.end >= all.length) break;
    }
    const want = isBox(mark), has = (l) => { const m = BULLET_LINE.exec(l.text); return m && isBox(m[2]) === want; };
    const off = lines.every(has), many = lines.length > 1;
    for (const l of lines.reverse()) {
      if (many && !l.text.trim()) continue;
      const m = BULLET_LINE.exec(l.text), old = m ? m[0].length : 0, depth = m ? m[1].length : 0;
      const put = off ? '' : has(l) ? m[0] : listPrefix(depth, mark);
      if (m && put === m[0]) continue;
      replaceText(zone, l.start, l.start + old, put);
      const shift = put.length - old;
      if (l.start <= a) a = Math.max(l.start, a + shift);
      b = Math.max(l.start, b + shift);
    }
    selectOffsets(TallyRich.scopes(text)[s.f[0]], a, b);
  }

  /** Typing saves as you go; leaving the note makes it one undo step. A sticky
      left empty disappears; a new full note left empty too. */
  function wireEditing(text, card, n, date, onRemoved) {
    let before = null, startText = '', held = false, others = 0;
    const stamp = (x) => JSON.stringify([x.text, x.rich, x.va]);
    text.addEventListener('focus', () => {
      if (held) { held = false; return; } // back from picking a color
      before = JSON.stringify(state);
      others = othersChanges;
      startText = stamp(noteById(n.id) || n);
      card.classList.add('editing');
    });
    text.addEventListener('input', () => {
      const item = noteById(n.id);
      if (!item) return;
      if (text.tally) {
        TallyRich.store(item, TallyRich.read(text));
        if (text.dataset.va) item.va = text.dataset.va; else delete item.va;
      }
      else item.text = text.innerText.replace(/\n$/, '');
      item.updated = new Date().toISOString();
      date.textContent = noteDate(item.updated);
      clearTimeout(noteSaveTimer);
      showSaving();
      noteSaveTimer = setTimeout(persist, 400);
      if (ns.q) { clearTimeout(nsPaintTimer); nsPaintTimer = setTimeout(paintNotesSearch, 150); }
    });
    text.addEventListener('blur', (e) => {
      if (e.relatedTarget && e.relatedTarget.closest('.folder-menu')) { held = true; return; }
      held = false;
      card.classList.remove('editing');
      clearTimeout(noteSaveTimer);
      const item = noteById(n.id);
      if (!item) return;
      const fresh = freshNote === n.id;
      if (fresh) freshNote = null;
      if (item.rich) TallyRich.store(item, TallyRich.trim(TallyRich.clean(item.rich)));
      item.text = item.text.replace(/\s+$/, '');
      if (!item.text.trim() && (fresh || item.kind !== 'page')) {
        // A new one goes as if it was never made.
        state.notes.items = state.notes.items.filter((x) => x.id !== n.id);
        if (fresh) undoStack.pop();
        else if (others === othersChanges) { undoStack.push(before); redoStack.length = 0; }
        persist();
        syncUndoButtons();
        renderFolderTree();
        onRemoved();
        return;
      }
      if (stamp(item) !== startText && !fresh && others === othersChanges) {
        undoStack.push(before);
        if (undoStack.length > 100) undoStack.shift();
        redoStack.length = 0;
      }
      persist();
      syncUndoButtons();
      renderFolderTree();
    });
    text.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); text.blur(); }
      else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.code === 'Minus' || e.key === '_' || e.key === '-')) {
        e.preventDefault();
        splitNote(n.id, text);
      }
    });
  }
  let noteSaveTimer = null, nsPaintTimer = null;
  // Closing the tab right after typing: save the last words too.
  window.addEventListener('pagehide', () => { if (document.activeElement?.closest?.('#notes-grid .note-text')) { clearTimeout(noteSaveTimer); persist(); } });
  document.addEventListener('mouseup', () => {
    document.querySelectorAll('.sticky[draggable="true"]:not(.dragging)').forEach((c) => { c.draggable = false; });
  });

  // ----- Notes and folders -----
  function selectFolder(id) {
    notesFolder = id;
    sessionStorage.setItem('tally.notesFolder', id);
    if (ns.q) { ns.q = ''; $('#notes-search').value = ''; }
    setOpenPage(null);
    renderNotes();
  }
  function setOpenPage(id) {
    openPage = id;
    if (id) sessionStorage.setItem('tally.openNote', id); else sessionStorage.removeItem('tally.openNote');
  }
  function openPageNote(id) {
    setOpenPage(id);
    renderNotes();
    window.scrollTo(0, 0);
    const t = $('#notes-grid .page-text');
    if (t && !ns.q) {
      t.focus();
      // Caret at the end, ready to keep writing.
      const all = TallyRich.scopes(t), last = all.length - 1;
      TallyRich.select(t, [last, all[last].textContent.length]);
    }
  }
  function closePage() {
    if (!openPage) return;
    const t = $('#notes-grid .page-text');
    if (t && document.activeElement === t) t.blur(); // saves (or drops an empty new note)
    setOpenPage(null);
    renderNotes();
  }

  // Clicking anywhere outside an open note closes it (buttons, menus and such do their own thing).
  let pressedOutside = false;
  document.addEventListener('mousedown', (e) => {
    pressedOutside = !!openPage && page === 'notes' && e.button === 0 && folderMenu.hidden && !document.querySelector('dialog[open]')
      && e.clientX < document.documentElement.clientWidth // not the scroll bar
      && !e.target.closest('.page-paper, button, input, select, textarea, a, label, [role="button"], [tabindex], .folder-row, .folder-menu, .notes-search, .statusbar, .toast, .buddy, .picker, .notif-panel, .theme-menu');
  }, true); // (before the folder menu closes itself)
  document.addEventListener('click', (e) => {
    if (pressedOutside && !e.target.closest('.page-paper')) closePage();
    pressedOutside = false;
  });

  /** kind 'page' is a full note that opens as a page; otherwise a sticky. */
  function newNote(kind) {
    if (ns.q) { ns.q = ''; $('#notes-search').value = ''; }
    if (openPage) closePage();
    const now = new Date().toISOString();
    const n = { id: uid(), kind: kind === 'page' ? 'page' : 'sticky', folder: folderById(notesFolder) ? notesFolder : null, starred: notesFolder === STARRED, tag: defaultTag(), text: '', created: now, updated: now };
    mutate(() => { state.notes.items.push(n); });
    freshNote = n.id;
    if (n.kind === 'page') return openPageNote(n.id);
    const t = $(`.sticky[data-id="${n.id}"] .note-text`);
    if (t) { t.focus(); t.scrollIntoView({ block: 'nearest' }); }
  }
  function deleteNote(id) {
    if (!noteById(id)) return;
    if (openPage === id) setOpenPage(null);
    mutate(() => {
      const n = noteById(id);
      state.notes.items = state.notes.items.filter((x) => x.id !== id);
      state.notes.trash.push({ id: uid(), deleted: new Date().toISOString(), notes: [n] });
    }, 'Moved to Recently Deleted');
  }
  function moveNote(id, folder) {
    const n = noteById(id);
    if (!n) return;
    mutate(() => { n.folder = folder; }, folder ? `Moved to ${folderById(folder).name}` : 'Taken out of its folder');
  }
  function moveFolder(id, parent) {
    const f = folderById(id);
    if (!f) return;
    mutate(() => {
      f.parent = parent;
      if (parent) folderById(parent).open = true;
    }, parent ? `Moved into ${folderById(parent).name}` : 'Moved to the top');
  }

  function newFolder(parent) {
    const f = { id: uid(), name: 'New folder', color: null, parent: parent || null, open: true };
    mutate(() => {
      state.notes.folders.push(f);
      if (parent) folderById(parent).open = true;
    });
    selectFolder(f.id);
    renameFolder(f.id);
  }
  function renameFolder(id) {
    const f = folderById(id);
    const name = $(`.folder-row[data-id="${id}"] .folder-name`);
    if (!f || !name) return;
    const row = name.closest('.folder-row');
    row.draggable = false;
    const input = el('input', { type: 'text', class: 'folder-rename', value: f.name, 'aria-label': 'Folder name', spellcheck: 'false' });
    name.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (save && v && v !== f.name) mutate(() => { folderById(id).name = v; });
      else renderNotes();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    for (const t of ['click', 'dblclick', 'mousedown']) input.addEventListener(t, (e) => e.stopPropagation());
  }
  function setFolderColor(id, color) {
    hideFolderMenu();
    mutate(() => { folderById(id).color = color; });
  }
  function deleteFolder(id) {
    const f = folderById(id);
    if (!f) return;
    const ids = [id, ...descendants(id)];
    // The folder, its folders and their notes go to Recently Deleted together.
    mutate(() => {
      const folders = ids.map(folderById), notes = state.notes.items.filter((n) => ids.includes(n.folder));
      state.notes.folders = state.notes.folders.filter((x) => !ids.includes(x.id));
      state.notes.items = state.notes.items.filter((n) => !ids.includes(n.folder));
      state.notes.trash.push({ id: uid(), deleted: new Date().toISOString(), folders, notes });
    }, `Moved "${f.name}" to Recently Deleted`);
  }

  // ----- Folder menu (⋯) -----
  const folderMenu = $('#folder-menu');
  // Picking from a formatting menu leaves the cursor in the note (the color window needs its click).
  folderMenu.addEventListener('mousedown', (e) => { if (/^fmt/.test(folderMenu.dataset.key || '') && !e.target.closest('input, label')) e.preventDefault(); });
  function showFolderMenu(f, anchor) {
    const item = (label, fn, cls) => el('button', { type: 'button', role: 'menuitem', class: cls || '', onclick: () => { hideFolderMenu(); fn(); } }, label);
    const picker = el('input', { type: 'color', value: f.color || '#6fb3d9', 'aria-label': 'Any color' });
    picker.addEventListener('change', () => setFolderColor(f.id, picker.value));
    const isCustom = f.color && !FOLDER_COLORS.includes(f.color);
    const custom = el('label', { class: 'swatch swatch-custom' + (isCustom ? ' on' : ''), title: 'Any color', style: isCustom ? `--sw:${f.color}` : '' }, picker);
    popMenu(anchor, 'folder:' + f.id, [
      item('New folder inside', () => newFolder(f.id)),
      item('Rename', () => renameFolder(f.id)),
      el('div', { class: 'folder-menu-label' }, 'Color'),
      el('div', { class: 'folder-swatches' },
        el('button', { type: 'button', class: 'swatch none' + (f.color ? '' : ' on'), title: 'No color (uses the folder above)', 'aria-label': 'No color', onclick: () => setFolderColor(f.id, null) }),
        ...FOLDER_COLORS.map((c) => el('button', {
          type: 'button', class: 'swatch' + (f.color === c ? ' on' : ''), style: `--sw:${c}`, 'aria-label': `Color ${c}`,
          onclick: () => setFolderColor(f.id, c),
        })),
        custom),
      item('Download (.md)', () => downloadFolder(f.id)),
      item('Delete folder', () => deleteFolder(f.id), 'danger')]);
  }
  /** Show a small menu under anchor (the same pop-up the folder ⋯ uses).
      Clicking the same button again closes it. */
  function popMenu(anchor, key, items, alignRight) {
    if (!folderMenu.hidden && folderMenu.dataset.key === key) return hideFolderMenu();
    folderMenu.replaceChildren(...items);
    folderMenu.dataset.key = key;
    folderMenu.hidden = false;
    const r = anchor.getBoundingClientRect(), w = folderMenu.offsetWidth, h = folderMenu.offsetHeight;
    const left = alignRight ? r.right - w : r.left;
    folderMenu.style.left = `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`;
    // Open upward when there's no room below (tag dots sit at the bottom of cards).
    folderMenu.style.top = `${r.bottom + 4 + h > innerHeight - 34 ? Math.max(8, r.top - 4 - h) : r.bottom + 4}px`;
  }
  function hideFolderMenu() { folderMenu.hidden = true; delete folderMenu.dataset.key; }
  document.addEventListener('mousedown', (e) => {
    if (!folderMenu.hidden && !e.target.closest('.folder-menu, .folder-more, .note-tag, #notes-sort-btn, .fmt-menu')) hideFolderMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !folderMenu.hidden) { e.stopImmediatePropagation(); hideFolderMenu(); }
  }, true);

  $('#new-folder').addEventListener('click', () => newFolder(null));
  $('#new-note').addEventListener('click', () => newNote('page'));
  $('#new-sticky').addEventListener('click', () => newNote('sticky'));

  // ----- Writing help in notes (stickies and full notes) -----
  // Autocorrect common slips, capitalize the first word of a line or sentence,
  // "- " starts a bullet (Enter continues it, Enter on an empty one ends it, Tab
  // indents). Every change goes through insertText so Ctrl+Z undoes it.
  const BULLETS = ['•', '◦', '▪'];
  const BULLET_LINE = /^(\t*)([•◦▪☐☑]) /; // bullets and checklist items
  const isBox = (c) => c === '☐' || c === '☑';
  /** A list line's start at this depth: a checkbox stays a checkbox, a bullet takes the depth's bullet. */
  const listPrefix = (depth, mark) => (isBox(mark) ? '\t'.repeat(depth) + mark + ' ' : bulletPrefix(depth));
  const bulletPrefix = (depth) => '\t'.repeat(depth) + BULLETS[depth % BULLETS.length] + ' ';
  const AUTOCORRECT = {
    teh: 'the', hte: 'the', adn: 'and', nad: 'and', taht: 'that', thta: 'that', waht: 'what', wiht: 'with',
    jsut: 'just', knwo: 'know', konw: 'know', yuo: 'you', abotu: 'about', becuase: 'because', beacuse: 'because',
    becasue: 'because', recieve: 'receive', recieved: 'received', beleive: 'believe', acheive: 'achieve',
    wierd: 'weird', freind: 'friend', freinds: 'friends', thier: 'their', seperate: 'separate', definately: 'definitely',
    definatly: 'definitely', occured: 'occurred', occurence: 'occurrence', untill: 'until', wich: 'which', alot: 'a lot',
    aswell: 'as well', tommorow: 'tomorrow', tomorow: 'tomorrow', tommorrow: 'tomorrow', calender: 'calendar',
    goverment: 'government', enviroment: 'environment', begining: 'beginning', accomodate: 'accommodate',
    embarass: 'embarrass', existance: 'existence', independant: 'independent', neccessary: 'necessary',
    necesary: 'necessary', noticable: 'noticeable', recomend: 'recommend', relevent: 'relevant', succesful: 'successful',
    sucessful: 'successful', truely: 'truly', arguement: 'argument', comming: 'coming', dissapoint: 'disappoint',
    excercise: 'exercise', foward: 'forward', grammer: 'grammar', happend: 'happened', immediatly: 'immediately',
    occassion: 'occasion', persue: 'pursue', posession: 'possession', prefered: 'preferred', remeber: 'remember',
    rember: 'remember', schedual: 'schedule', shedule: 'schedule', similiar: 'similar', speach: 'speech',
    suprise: 'surprise', togehter: 'together', wendesday: 'Wednesday', wedensday: 'Wednesday', febuary: 'February',
    dont: "don't", cant: "can't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", wasnt: "wasn't", werent: "weren't",
    couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", havent: "haven't", hasnt: "hasn't", hadnt: "hadn't",
    arent: "aren't", im: "I'm", ive: "I've", youre: "you're", youve: "you've", theyre: "they're", thats: "that's",
    whats: "what's", theres: "there's", i: 'I',
  };
  /** Keep the case the word was typed in: "Teh" → "The", "TEH" → "THE". */
  function matchCase(typed, fix) {
    if (typed.length > 1 && typed === typed.toUpperCase()) return fix.toUpperCase();
    if (typed[0] === typed[0].toUpperCase()) return fix[0].toUpperCase() + fix.slice(1);
    return fix;
  }
  /** The word just before the caret, corrected: { len, word } or null if it's fine. */
  function fixWord(all, lineStart, pos) {
    const m = /[\p{L}\p{N}']+$/u.exec(all.slice(lineStart, pos));
    if (!m) return null;
    const typed = m[0];
    const prev = all[pos - typed.length - 1];
    if (prev && !/[\s("'“‘\-]/.test(prev)) return null; // part of a link, path or email: leave it
    let out = typed;
    if (state.settings.notesAutocorrect !== false) {
      const fix = AUTOCORRECT[typed.toLowerCase()];
      if (fix && (typed === typed.toLowerCase() || typed === typed.toUpperCase() || typed.slice(1) === typed.slice(1).toLowerCase())) {
        out = typed.toLowerCase() === 'i' ? 'I' : matchCase(typed, fix);
      }
    }
    if (state.settings.notesAutoCap !== false) {
      const lead = all.slice(lineStart, pos - typed.length).replace(/^(?:\t*[•◦▪☐☑]|#{1,3}) /, '');
      const sentenceStart = /^\s*$/.test(lead) || /[.!?]["')\]”’]?\s+$/.test(lead);
      if (sentenceStart && /^\p{Ll}[^\p{Lu}]*$/u.test(out)) out = out[0].toUpperCase() + out.slice(1);
    }
    return out !== typed ? { len: typed.length, word: out } : null;
  }

  function caretOffset(el) {
    const sel = getSelection();
    if (!sel.rangeCount || !el.contains(sel.focusNode)) return null;
    const r = document.createRange();
    r.setStart(el, 0);
    r.setEnd(sel.focusNode, sel.focusOffset);
    return r.toString().length;
  }
  const lastText = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n = null; while (w.nextNode()) n = w.currentNode; return n; };
  function selectOffsets(el, a, b = a) {
    const boxed = !!el.querySelector('.rt-al'); // centered lines start in a box of their own, not at the end of the line before
    const at = (off) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (off < n.data.length || (off === n.data.length && !(boxed && n.data.endsWith('\n') && n !== lastText(el)))) return [n, off];
        off -= n.data.length;
      }
      return [el, el.childNodes.length];
    };
    const r = document.createRange();
    r.setStart(...at(a));
    r.setEnd(...at(b));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  }
  /** Replace characters a..b of the note with s, as one undoable edit. */
  function replaceText(el, a, b, s) {
    selectOffsets(el, a, b);
    if (s) document.execCommand('insertText', false, s);
    else if (a !== b) document.execCommand('delete');
  }
  /** Swap in the finished word, then a line break (a real newline character:
      insertText with "\n" would make <div>s), then the next line's start. */
  function newLine(el, from, pos, word, next) {
    const ed = el.closest('.note-text').tally, look = word && ed && ed.nextLook();
    if (word) replaceText(el, from, pos, word);
    if (look) ed.setLook(look);
    document.execCommand('insertLineBreak');
    if (next) document.execCommand('insertText', false, next);
  }
  /** Where the caret's line starts and ends. */
  function lineAt(all, pos) {
    const start = all.lastIndexOf('\n', pos - 1) + 1;
    const end = all.indexOf('\n', pos);
    return { start, end: end < 0 ? all.length : end, text: all.slice(start, end < 0 ? all.length : end) };
  }

  /** Scroll the note (and then the page) so the line being typed is in view. */
  function showCaret(text) {
    const sel = getSelection(), node = sel.focusNode, at = sel.focusOffset;
    if (!node || !text.contains(node)) return;
    const line = parseFloat(getComputedStyle(text).lineHeight) || 20, r = document.createRange();
    let down = 0;
    // The letter (or line break) at the cursor has a box even when the cursor itself has none.
    if (node.nodeType !== 3) r.selectNodeContents(node.childNodes[Math.min(at, node.childNodes.length - 1)] || node);
    else if (at < node.data.length) { r.setStart(node, at); r.setEnd(node, at + 1); }
    else if (at) { r.setStart(node, at - 1); r.setEnd(node, at); down = node.data[at - 1] === '\n' ? line : 0; }
    const box = [...r.getClientRects()].pop();
    if (!box) return;
    const view = text.getBoundingClientRect(), was = text.scrollTop;
    const top = box.top + down, bottom = box.bottom + down;
    if (bottom + line / 2 > view.bottom) text.scrollTop += bottom + line / 2 - view.bottom;
    else if (top < view.top) text.scrollTop -= view.top - top + 4;
    const bar = document.querySelector('.statusbar').getBoundingClientRect().top - 12, end = bottom - (text.scrollTop - was);
    if (end > bar && !text.closest('dialog')) window.scrollBy(0, end - bar + line);
  }

  function wireWritingHelp(root) {
    root.addEventListener('input', () => showCaret(root));
    root.addEventListener('beforeinput', (e) => {
      const text = TallyRich.scope(root); // a full note is made of blocks and table cells: the one being typed in
      if (e.inputType !== 'insertText' || !e.data || e.isComposing || !getSelection().isCollapsed) return;
      const pos = caretOffset(text);
      if (pos == null) return;
      const all = text.textContent;
      const line = lineAt(all, pos);
      const before = all.slice(line.start, pos);
      // "- " (or "* ") at the start of a line becomes a bullet.
      if (e.data === ' ' && state.settings.notesBullets !== false && /^\t*[-*]$/.test(before)) {
        e.preventDefault();
        replaceText(text, line.start, pos, bulletPrefix(before.length - 1));
        return;
      }
      // "[] " (or "[ ] ", "[x] ") starts a checklist item.
      const box = /^(\t*)\[( |x|X)?\]$/.exec(before);
      if (e.data === ' ' && state.settings.notesBullets !== false && box) {
        e.preventDefault();
        replaceText(text, line.start, pos, box[1] + (box[2] && box[2] !== ' ' ? '☑' : '☐') + ' ');
        return;
      }
      if (/^[\s.,!?;:)]$/.test(e.data)) {
        const fixed = fixWord(all, line.start, pos);
        const look = fixed && root.tally && root.tally.nextLook(); // bold just switched off, say: it stays off
        if (fixed) e.preventDefault();
        if (look) {
          replaceText(text, pos - fixed.len, pos, fixed.word);
          root.tally.setLook(look);
          document.execCommand('insertText', false, e.data);
        } else if (fixed) replaceText(text, pos - fixed.len, pos, fixed.word + e.data);
      }
    });

    root.addEventListener('keydown', (e) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const text = TallyRich.scope(root);
      const sel = getSelection();
      if (e.key === 'Enter') {
        e.preventDefault(); // always a plain newline character, never a <br>
        if (!sel.isCollapsed) { document.execCommand('insertLineBreak'); return; }
        const pos = caretOffset(text);
        const all = text.textContent;
        const line = lineAt(all, pos);
        const fixed = fixWord(all, line.start, pos);
        const from = fixed ? pos - fixed.len : pos, word = fixed ? fixed.word : '';
        const b = state.settings.notesBullets !== false && !e.shiftKey && BULLET_LINE.exec(line.text);
        if (b && pos >= line.start + b[0].length) {
          if (!line.text.slice(b[0].length).trim()) {
            // Enter on an empty bullet: step out one level, or back to plain text.
            const depth = b[1].length;
            replaceText(text, line.start, line.end, depth ? listPrefix(depth - 1, isBox(b[2]) ? '☐' : b[2]) : '');
            return;
          }
          newLine(text, from, pos, word, b[1] + (isBox(b[2]) ? '☐' : b[2]) + ' ');
          return;
        }
        newLine(text, from, pos, word, '');
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault(); // Tab stays in the note
        if (!sel.isCollapsed) return;
        const pos = caretOffset(text);
        const all = text.textContent;
        const line = lineAt(all, pos);
        const b = BULLET_LINE.exec(line.text);
        if (b) {
          // Tab on a bullet: a sub-bullet; Shift+Tab back out.
          const depth = Math.max(0, Math.min(6, b[1].length + (e.shiftKey ? -1 : 1)));
          const prefix = listPrefix(depth, b[2]);
          replaceText(text, line.start, line.start + b[0].length, prefix);
          selectOffsets(text, Math.max(line.start + prefix.length, pos + prefix.length - b[0].length));
        } else if (e.shiftKey) {
          if (line.text.startsWith('\t')) { replaceText(text, line.start, line.start + 1, ''); selectOffsets(text, Math.max(line.start, pos - 1)); }
        } else document.execCommand('insertText', false, '\t');
        return;
      }
      if (e.key === 'Backspace' && sel.isCollapsed) {
        // Backspace just after a bullet: step out one level, or remove the bullet.
        const pos = caretOffset(text);
        const all = text.textContent;
        const line = lineAt(all, pos);
        const b = BULLET_LINE.exec(line.text);
        if (b && pos === line.start + b[0].length) {
          e.preventDefault();
          const depth = b[1].length;
          replaceText(text, line.start, pos, depth ? listPrefix(depth - 1, b[2]) : '');
        }
      }
    });
  }

  /** Ctrl+Shift+- : split the note at the caret into two notes of the same kind. */
  function splitNote(id, text) {
    const item = noteById(id);
    const pos = caretOffset(text);
    if (!item || pos == null) return;
    const all = text.textContent;
    const cut = text.tally && (TallyRich.split(TallyRich.read(text), TallyRich.selection(text).f) || []); // nothing inside a table
    const a = cut && cut[0] && TallyRich.trim(cut[0]), b = cut && cut[0] && TallyRich.trim(cut[1], true);
    const first = cut ? (a ? TallyRich.plain(a) : '') : all.slice(0, pos).replace(/\s+$/, '');
    const second = cut ? (b ? TallyRich.plain(b) : '') : all.slice(pos).replace(/^[ \t]*\n+/, '').replace(/\s+$/, '');
    if (!first.trim() || !second.trim()) {
      toast(`Put the cursor where the ${item.kind === 'page' ? 'note' : 'sticky'} should split, then press Ctrl+Shift+−`);
      return;
    }
    text.blur(); // what was typed becomes its own undo step
    const now = new Date().toISOString();
    // One millisecond older than the original, so it sits right after it.
    const created = new Date(new Date(item.created || now).getTime() - 1).toISOString();
    const part = { id: uid(), kind: item.kind || 'sticky', folder: item.folder, tag: item.tag || defaultTag(), color: item.color || null, text: second, created, updated: now };
    mutate(() => {
      const it = noteById(id);
      it.text = first;
      if (a) { TallyRich.store(it, a); TallyRich.store(part, b); }
      it.updated = now;
      state.notes.items.push(part);
    }, part.kind === 'page' ? 'Split into 2 notes' : 'Split into 2 stickies');
    const t = $(`.sticky[data-id="${part.id}"] .note-text`);
    if (t) { t.focus(); selectOffsets(t, 0); t.closest('.sticky').scrollIntoView({ block: 'nearest' }); }
  }

  // ----- Notes settings (its own window, separate from the calendar's) -----
  function openNotesSettings() {
    $('#notes-settings-dialog h2').after($('#account-section')); // one account, shown in whichever settings are open
    $('#nset-autocorrect').checked = state.settings.notesAutocorrect !== false;
    $('#nset-autocap').checked = state.settings.notesAutoCap !== false;
    $('#nset-bullets').checked = state.settings.notesBullets !== false;
    $('#nset-view').value = state.settings.notesView || 'sections';
    $('#notes-settings-dialog').showModal();
  }
  $('#nset-autocorrect').addEventListener('change', (e) => { state.settings.notesAutocorrect = e.target.checked; persist(); });
  $('#nset-autocap').addEventListener('change', (e) => { state.settings.notesAutoCap = e.target.checked; persist(); });
  $('#nset-bullets').addEventListener('change', (e) => { state.settings.notesBullets = e.target.checked; persist(); });
  $('#nset-export').addEventListener('click', () => downloadText(`Tally notes ${todayKey()}.md`, notesMarkdown() || '# Notes\n'));
  $('#nset-view').addEventListener('change', (e) => { state.settings.notesView = e.target.value; persist(); renderNoteGrid(); });

  // ----- Recently Deleted: notes and folders wait here for 30 days -----
  const TRASH_DAYS = 30;
  const trash = () => state.notes.trash;
  function purgeTrash() {
    const cutoff = Date.now() - TRASH_DAYS * 86400000;
    const keep = trash().filter((t) => Date.parse(t.deleted) > cutoff);
    if (keep.length !== trash().length) { state.notes.trash = keep; persist(); }
  }
  function restoreTrash(id) {
    const t = trash().find((x) => x.id === id);
    if (!t) return;
    mutate(() => {
      state.notes.trash = trash().filter((x) => x.id !== id);
      for (const f of t.folders || []) {
        if (f.parent && !folderById(f.parent) && !(t.folders || []).some((g) => g.id === f.parent)) f.parent = null;
        state.notes.folders.push(f);
      }
      for (const n of t.notes || []) {
        if (n.folder && !folderById(n.folder)) n.folder = null; // its folder is gone: back as unfiled
        state.notes.items.push(n);
      }
    }, t.folders ? `Restored folder "${t.folders[0].name}"` : 'Restored note');
  }
  function forgetTrash(id) {
    mutate(() => { state.notes.trash = trash().filter((x) => x.id !== id); }, 'Deleted forever');
  }
  function emptyTrash() {
    if (!trash().length || !confirm(`Delete everything in Recently Deleted forever? (${trash().length} item${trash().length === 1 ? '' : 's'})`)) return;
    mutate(() => { state.notes.trash = []; }, 'Emptied Recently Deleted');
  }
  function renderTrash(grid) {
    purgeTrash();
    const list = trash().slice().sort((a, b) => byText(b.deleted, a.deleted));
    const daysLeft = (t) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - Date.parse(t.deleted)) / 86400000));
    const card = (t) => {
      const folder = t.folders && t.folders[0];
      const notes = t.notes || [];
      const first = folder ? null : notes[0];
      return el('article', { class: 'trash-card', dataset: { id: t.id } },
        el('div', { class: 'trash-title' },
          folder ? icon(FOLDER_SVG, 'folder-icon') : null,
          folder ? folder.name : (noteTitle(first) || 'Untitled')),
        el('div', { class: 'trash-body' }, folder
          ? `Folder with ${notes.length} note${notes.length === 1 ? '' : 's'}${t.folders.length > 1 ? ` and ${t.folders.length - 1} folder${t.folders.length === 2 ? '' : 's'}` : ''}`
          : first.text.split('\n').slice(1).join('\n').trim()),
        // When it was deleted on the left; days left centred over Restore.
        el('div', { class: 'trash-foot' },
          el('span', { class: 'trash-when' }, `Deleted ${noteDate(t.deleted)}`),
          el('span', { class: 'trash-left' }, `${daysLeft(t)} day${daysLeft(t) === 1 ? '' : 's'} left`),
          el('button', { type: 'button', class: 'btn trash-forget', onclick: () => forgetTrash(t.id) }, 'Delete forever'),
          el('button', { type: 'button', class: 'btn trash-restore', onclick: () => restoreTrash(t.id) }, 'Restore')));
    };
    grid.replaceChildren(
      el('div', { class: 'trash-bar' },
        el('span', {}, `Deleted notes and folders are kept for ${TRASH_DAYS} days.`),
        list.length ? el('button', { type: 'button', class: 'btn trash-empty', onclick: emptyTrash }, icon(BIN_SVG, 'trash-empty-icon'), 'Empty') : null),
      list.length ? el('div', { class: 'stickies-grid' }, list.map(card)) : el('p', { class: 'notes-empty' }, 'Nothing here.'));
  }

  // ----- A note's ⋯ menu: star, color, download, delete -----
  /** A row of color swatches; null means "no color of its own". */
  function swatchRow(current, pick, noneTitle) {
    const picker = el('input', { type: 'color', value: current || '#6fb3d9', 'aria-label': 'Any color' });
    picker.addEventListener('change', () => pick(picker.value));
    const isCustom = current && !FOLDER_COLORS.includes(current);
    return el('div', { class: 'folder-swatches' },
      el('button', { type: 'button', class: 'swatch none' + (current ? '' : ' on'), title: noneTitle, 'aria-label': noneTitle, onclick: () => pick(null) }),
      ...FOLDER_COLORS.map((c) => el('button', {
        type: 'button', class: 'swatch' + (current === c ? ' on' : ''), style: `--sw:${c}`, 'aria-label': `Color ${c}`,
        onclick: () => pick(c),
      })),
      el('label', { class: 'swatch swatch-custom' + (isCustom ? ' on' : ''), title: 'Any color', style: isCustom ? `--sw:${current}` : '' }, picker));
  }
  function noteMenuBtn(n) {
    return el('button', {
      type: 'button', class: 'note-more', title: 'More', 'aria-label': 'More options',
      onclick: (e) => { e.stopPropagation(); showNoteMenu(n.id, e.currentTarget); },
    }, '⋯');
  }
  function showNoteMenu(id, anchor) {
    const n = noteById(id);
    if (!n) return;
    const item = (label, fn, cls) => el('button', { type: 'button', role: 'menuitem', class: cls || '', onclick: () => { hideFolderMenu(); fn(); } }, label);
    popMenu(anchor, 'note:' + id, [
      item(n.starred ? 'Unstar' : 'Star', () => setStar(id, !n.starred)),
      el('div', { class: 'folder-menu-label' }, 'Color'),
      swatchRow(n.color || null, (c) => {
        hideFolderMenu();
        mutate(() => { noteById(id).color = c; });
      }, 'Folder color'),
      ...(media ? [item('Add photo or video…', () => addNoteMedia(id))] : []),
      item('Download (.md)', () => downloadText(fileName(noteTitle(n) || 'note') + '.md', noteMarkdown(n))),
      item('Delete', () => deleteNote(id), 'danger'),
    ], true);
  }
  const noteColor = (n) => n.color || folderColor(n.folder);

  // ----- Download as Markdown -----
  /** Bullets and checklists as Markdown lists. */
  const noteMarkdown = (n, noTitle) => (n.rich ? TallyRich.toMarkdown(noTitle ? TallyRich.body(TallyRich.forNote(n)) : TallyRich.forNote(n))
    : noTitle ? n.text.split('\n').slice(1).join('\n') : n.text).split('\n').map((line) => line
    .replace(/^(\t*)☐ /, (m, t) => '  '.repeat(t.length) + '- [ ] ')
    .replace(/^(\t*)☑ /, (m, t) => '  '.repeat(t.length) + '- [x] ')
    .replace(/^(\t*)[•◦▪] /, (m, t) => '  '.repeat(t.length) + '- ')).join('\n');
  const fileName = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60) || 'notes';
  function downloadText(name, body) {
    const a = el('a', { href: URL.createObjectURL(new Blob([body], { type: 'text/markdown' })), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  /** Notes as one Markdown file: a heading per folder, then each note. */
  function notesMarkdown(folderIds) {
    const out = [];
    const write = (title, notes) => {
      if (!notes.length) return;
      out.push(`# ${title}`, '');
      for (const n of notes.slice().sort(newest)) {
        out.push(n.kind === 'page' ? `## ${noteTitle(n) || 'Untitled'}\n\n${noteMarkdown(n, true).trim()}` : noteMarkdown(n), '', '---', '');
      }
    };
    if (!folderIds) write('Unfiled', state.notes.items.filter((n) => !n.folder));
    for (const id of folderIds || state.notes.folders.map((f) => f.id)) write(folderPath(id), state.notes.items.filter((n) => n.folder === id));
    return out.join('\n');
  }
  function downloadFolder(id) {
    downloadText(fileName(folderById(id).name) + '.md', notesMarkdown([id, ...descendants(id)]) || `# ${folderById(id).name}\n`);
  }

  // ----- Checklists, links and headings: drawn over the plain text -----
  // The text stays plain; these only change how parts of it look
  // (done items struck through, links underlined, "# " lines as headings).
  function rangeIn(el, a, b) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const r = new Range();
    let off = 0, startSet = false;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const len = n.data.length;
      if (!startSet && a <= off + len) { r.setStart(n, a - off); startSet = true; }
      if (startSet && b <= off + len) { r.setEnd(n, b - off); return r; }
      off += len;
    }
    return null;
  }
  const LINK_RE = /\b(?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,;:!?)\]'"]/g;
  /** A formatted note's blocks and cells, each its own stretch of text; a plain note is one. */
  const noteZones = (t) => { const z = TallyRich.scopes(t); return z.length ? z : [t]; };
  function paintDecor() {
    const hl = window.CSS && CSS.highlights;
    if (!hl) return;
    const done = [], links = [], heads = [];
    for (const t of [...document.querySelectorAll('#notes-grid .note-text, #quick-text')].flatMap(noteZones)) {
      const all = t.textContent;
      const add = (list, a, b) => { const r = rangeIn(t, a, b); if (r) list.push(r); };
      for (const m of all.matchAll(/^\t*☑ (.*)$/gm)) add(done, m.index + m[0].length - m[1].length, m.index + m[0].length);
      for (const m of all.matchAll(/^#{1,3} .*$/gm)) add(heads, m.index, m.index + m[0].length);
      for (const m of all.matchAll(LINK_RE)) add(links, m.index, m.index + m[0].length);
    }
    const set = (name, ranges, priority) => {
      if (!ranges.length) return hl.delete(name);
      const h = new Highlight(...ranges);
      h.priority = priority;
      hl.set(name, h);
    };
    set('note-done', done, 0);
    set('note-head', heads, 0);
    set('note-link', links, 1);
  }
  let decorTimer = null;
  const queueDecor = () => { clearTimeout(decorTimer); decorTimer = setTimeout(paintDecor, 120); };

  /** The text position under the mouse, or null. */
  function offsetAtPoint(el, x, y) {
    const p = document.caretPositionFromPoint ? document.caretPositionFromPoint(x, y) : null;
    const node = p ? p.offsetNode : document.caretRangeFromPoint?.(x, y)?.startContainer;
    const off = p ? p.offset : document.caretRangeFromPoint?.(x, y)?.startOffset;
    if (!node || !el.contains(node)) return null;
    const r = document.createRange();
    r.setStart(el, 0);
    r.setEnd(node, off);
    return r.toString().length;
  }
  /** Clicks inside note text: a checkbox ticks; Ctrl+click on a link opens it. */
  function wireNoteClicks(root) {
    root.addEventListener('click', (e) => {
      const zones = TallyRich.scopes(root), text = zones.length ? zones.find((z) => z.contains(e.target)) : root;
      if (!text) return;
      const all = text.textContent;
      if (e.ctrlKey || e.metaKey) {
        const pos = offsetAtPoint(text, e.clientX, e.clientY);
        if (pos == null) return;
        for (const m of all.matchAll(LINK_RE)) {
          if (pos >= m.index && pos <= m.index + m[0].length) {
            e.preventDefault();
            e.stopPropagation();
            window.open(/^www\./.test(m[0]) ? 'https://' + m[0] : m[0], '_blank', 'noopener');
            return;
          }
        }
        return;
      }
      if (!text.isContentEditable) return;
      // Was the click on a ☐ / ☑ itself?
      for (const m of all.matchAll(/^(\t*)([☐☑]) /gm)) {
        const at = m.index + m[1].length;
        const r = rangeIn(text, at, at + 1);
        const box = r && r.getBoundingClientRect();
        if (box && e.clientX >= box.left - 3 && e.clientX <= box.right + 3 && e.clientY >= box.top - 2 && e.clientY <= box.bottom + 2) {
          const pos = caretOffset(text);
          replaceText(text, at, at + 1, m[2] === '☐' ? '☑' : '☐');
          selectOffsets(text, pos == null ? at + 2 : pos);
          return;
        }
      }
    });
  }

  // ----- Custom order: drag a note onto another to put it there -----
  const ord = (n) => (typeof n.order === 'number' ? n.order : -Date.parse(n.created || 0));
  NOTE_SORTS.custom = ['Custom order', (a, b) => ord(a) - ord(b)];
  function wireReorder(card, n) {
    card.addEventListener('dragover', (e) => {
      if (!dragNote || dragNote === n.id || !card.closest('#notes-grid')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = card.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      card.classList.toggle('drop-before', !after);
      card.classList.toggle('drop-after', after);
    });
    card.addEventListener('dragleave', () => card.classList.remove('drop-before', 'drop-after'));
    card.addEventListener('drop', (e) => {
      if (!dragNote || dragNote === n.id) return;
      e.preventDefault();
      const after = card.classList.contains('drop-after');
      card.classList.remove('drop-before', 'drop-after');
      const moving = dragNote;
      dragNote = null;
      // Place it between this card and its neighbour, in the order shown now.
      const ids = [...$('#notes-grid').querySelectorAll('.sticky[data-id], .page-tile[data-id]')].map((c) => c.dataset.id).filter((x) => x !== moving);
      const switching = noteSort() !== 'custom';
      mutate(() => {
        // Switching to custom keeps every note where it is now, then moves this one.
        if (switching) state.notes.items.slice().sort(noteCompare).forEach((x, k) => { x.order = k * 1000; });
        const shown = ids.map(noteById).filter(Boolean);
        const i = shown.findIndex((x) => x.id === n.id);
        const prev = after ? shown[i] : shown[i - 1], next = after ? shown[i + 1] : shown[i];
        noteById(moving).order = prev && next ? (ord(prev) + ord(next)) / 2 : prev ? ord(prev) + 500 : ord(next) - 500;
        state.settings.notesSort = 'custom';
      }, switching ? 'Moved (sorting by Custom order now)' : 'Moved');
    });
  }

  // ----- Quick sticky from the calendar (Q) -----
  const quickDialog = $('#quick-dialog');
  const quickText = $('#quick-text');
  let quickDiscard = false, quickStar = false, quickTag = null;
  /** The star and tag choices under the box. */
  function renderQuickOpts() {
    const star = $('#quick-star');
    star.replaceChildren(icon(STAR_SVG, 'star-icon'));
    star.classList.toggle('on', quickStar);
    star.setAttribute('aria-pressed', String(quickStar));
    star.title = quickStar ? 'Starred (click to unstar)' : 'Star';
    $('#quick-tags').replaceChildren(...state.settings.tags.map((t) => el('button', {
      type: 'button', role: 'radio', class: 'quick-tag' + (quickTag === t.id ? ' on' : ''), style: `--tc:${t.color}`,
      'aria-checked': String(quickTag === t.id), title: t.name,
      onclick: () => { quickTag = t.id; renderQuickOpts(); quickText.focus(); },
    }, t.name)));
  }
  $('#quick-star').addEventListener('click', () => { quickStar = !quickStar; renderQuickOpts(); quickText.focus(); });
  wireWritingHelp(quickText);
  wireNoteClicks(quickText);
  quickText.addEventListener('input', queueDecor);
  function openQuickSticky() {
    quickDiscard = false;
    quickStar = false;
    quickTag = defaultTag();
    renderQuickOpts();
    quickText.textContent = '';
    quickDialog.showModal();
    quickText.focus();
  }
  quickText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); quickDialog.close(); }
  });
  $('#quick-discard').addEventListener('click', () => { quickDiscard = true; quickDialog.close(); });
  // Closing saves (Esc and clicking outside too) unless it was Discard: writing is never lost.
  quickDialog.addEventListener('close', () => {
    const text = quickText.innerText.replace(/\s+$/, '');
    quickText.textContent = '';
    if (quickDiscard || !text.trim()) return;
    const now = new Date().toISOString();
    mutate(() => {
      state.notes.items.push({ id: uid(), kind: 'sticky', folder: null, starred: quickStar, tag: quickTag || defaultTag(), text, created: now, updated: now });
    }, 'Sticky saved to Unfiled');
  });

  // ----- Search (Ctrl+F on this page): every note, not the calendar -----
  function notesRegex(global) {
    let src = ns.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (ns.word) src = `(?<![\\p{L}\\p{N}_])${src}(?![\\p{L}\\p{N}_])`;
    return new RegExp(src, (global ? 'g' : '') + (ns.matchCase ? '' : 'i') + 'u');
  }
  function paintNotesSearch() {
    paintDecor();
    ns.ranges = [];
    const hl = window.CSS && CSS.highlights;
    if (hl) { hl.delete('note-find'); hl.delete('note-find-current'); }
    const count = $('#ns-count');
    if (!ns.q) { count.textContent = ''; ns.idx = -1; return; }
    const re = notesRegex(true);
    for (const t of [...$('#notes-grid').querySelectorAll('.note-text')].flatMap(noteZones)) {
      for (const m of t.textContent.matchAll(re)) {
        const r = m[0] && rangeIn(t, m.index, m.index + m[0].length);
        if (r) ns.ranges.push(r);
      }
    }
    if (ns.idx >= ns.ranges.length) ns.idx = ns.ranges.length - 1;
    if (hl && ns.ranges.length) hl.set('note-find', new Highlight(...ns.ranges));
    paintCurrentNoteMatch();
  }
  function paintCurrentNoteMatch() {
    const hl = window.CSS && CSS.highlights;
    const n = ns.ranges.length;
    if (hl) hl.delete('note-find-current');
    if (hl && ns.idx >= 0) hl.set('note-find-current', new Highlight(ns.ranges[ns.idx]));
    $('#ns-count').textContent = !n ? 'No matches' : ns.idx >= 0 ? `${ns.idx + 1} of ${n}` : `${n} match${n === 1 ? '' : 'es'}`;
  }
  function stepNotesMatch(dir) {
    const n = ns.ranges.length;
    if (!n) return;
    ns.idx = ns.idx < 0 ? (dir > 0 ? 0 : n - 1) : (ns.idx + dir + n) % n;
    paintCurrentNoteMatch();
    const card = ns.ranges[ns.idx].startContainer.parentElement.closest('.sticky, .page-tile, .page-paper');
    // Inside a note that scrolls, bring the match itself into view.
    const box = ns.ranges[ns.idx].startContainer.parentElement.closest('.page-text, .sticky .note-text');
    if (box) box.scrollTop += ns.ranges[ns.idx].getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
    if (card) card.scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  function clearNotesSearch() {
    ns.q = '';
    ns.idx = -1;
    $('#notes-search').value = '';
    renderNotes();
  }
  function openNotesSearch() {
    const input = $('#notes-search');
    input.focus();
    input.select();
  }
  function setNsToggle(key, btn) {
    ns[key] = !ns[key];
    btn.setAttribute('aria-pressed', String(ns[key]));
    ns.idx = -1;
    if (ns.q) renderNotes();
  }
  const nsInput = $('#notes-search');
  nsInput.addEventListener('input', () => { ns.q = nsInput.value; ns.idx = -1; renderNotes(); });
  nsInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); stepNotesMatch(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); clearNotesSearch(); nsInput.blur(); }
    else if (e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); setNsToggle('matchCase', $('#ns-case')); }
    else if (e.altKey && e.key.toLowerCase() === 'w') { e.preventDefault(); setNsToggle('word', $('#ns-word')); }
  });
  $('#ns-case').addEventListener('click', () => setNsToggle('matchCase', $('#ns-case')));
  $('#ns-word').addEventListener('click', () => setNsToggle('word', $('#ns-word')));
  $('#ns-next').addEventListener('click', () => stepNotesMatch(1));
  $('#ns-prev').addEventListener('click', () => stepNotesMatch(-1));

  /** Keys on the notes page (not while typing in a box). */
  function notesKeydown(e) {
    const mod = e.ctrlKey || e.metaKey || e.altKey;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'y' || (e.shiftKey && key === 'z'))) { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); undo(); }
    else if (!mod && key === 'n') { e.preventDefault(); newNote('page'); }
    else if (!mod && key === 's') { e.preventDefault(); newNote('sticky'); }
    else if (e.key === 'Escape' && openPage) closePage();
    else if (!mod && e.key === '?') openShortcuts();
    else if (e.key === 'Escape' && ns.q) clearNotesSearch();
    else if (e.key === 'F3' && ns.q) { e.preventDefault(); stepNotesMatch(e.shiftKey ? -1 : 1); }
  }

  // ----- Stickies from the Quick Sticky hotkey (quick.html) wait in an inbox -----
  // The lock tells that window a Tally tab is open and will take them.
  let leaveTab = () => {};
  const holdTab = () => { if (navigator.locks) navigator.locks.request('tally.open', { mode: 'shared' }, () => new Promise((done) => { leaveTab = done; })); };
  holdTab();
  window.addEventListener('pagehide', () => leaveTab()); // gone to another page: not open anymore
  window.addEventListener('pageshow', (e) => { if (e.persisted) { holdTab(); takeInbox(); } });
  const INBOX = 'tally.inbox';
  let inboxTimer = null;
  function takeInbox() {
    clearTimeout(inboxTimer);
    if (!localStorage.getItem(INBOX)) return;
    if (syncOpts.isBusy()) { inboxTimer = setTimeout(takeInbox, 2000); return; } // don't redraw under typing
    let list = [];
    try { list = JSON.parse(localStorage.getItem(INBOX)); } catch { /* nothing readable in it */ }
    localStorage.removeItem(INBOX);
    list = (Array.isArray(list) ? list : []).filter((n) => n && n.id && typeof n.text === 'string' && !noteById(n.id));
    if (list.length) mutate(() => { state.notes.items.push(...list); }, 'Quick sticky saved to Unfiled');
  }
  window.addEventListener('storage', (e) => { if (e.key === INBOX && e.newValue) takeInbox(); });
  window.addEventListener('focus', takeInbox);

  // ---------- Start ----------
  (async () => {
    // Save right away so any data-format upgrade (migrate) sticks.
    if (!isFirstRun) { try { saved.write(); } catch (e) { showSaveError(); } }
    let loaded = false;
    if (viaHelper && new URLSearchParams(location.search).has('handoff')) loaded = await takeHandoff();
    if (!loaded && isFirstRun && viaHelper) loaded = await restoreLatestBackup();
    if (!loaded && isFirstRun && window.TODO_IMPORT) {
      const n = importSheet();
      persist();
      setTimeout(() => toast(`Imported ${n} tasks from ${window.TODO_IMPORT.source}`), 300);
    }
    applyTheme();
    render();
    if (calendarEl.isConnected) openAtToday();
    writeBackup();
    if (cloud) await cloud.init();
    renderAccount();
    renderBackupStatus();
    startSync();
    takeInbox();
    // First visit with the cloud set up: offer to sign in (once).
    // Started off screen (the dashboard opening a task): no prompts until it's shown.
    if (!$('#signin-dialog').isConnected) return;
    if (cloud && !cloud.user() && !localStorage.getItem(SIGNIN_PROMPT_OFF)) $('#signin-dialog').showModal();
    else maybeTour();
  })();
})();
