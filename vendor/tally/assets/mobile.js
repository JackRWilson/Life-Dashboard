/* Tally on the phone: today's list (check off, add, edit) and quick notes.
   Same data as the PC page; TallySync keeps them in step through your account (cloud.js) or the helper. */
(() => {
  'use strict';
  const { dateKey, parseKey, addDays, todayKey, uid, fmtTime, itemsFor, withAutoTime } = TallyCore;
  const STORAGE_KEY = 'todoCalendar.v1';
  const DEFAULT_TAGS = [
    { id: 'urgent', name: 'Urgent', color: '#d0675f' },
    { id: 'normal', name: 'Normal', color: '#6f9bd1' },
    { id: 'relaxed', name: 'Relaxed', color: '#6cb383' },
  ];
  const MONTH_COLORS = ['#a4c2f4', '#eab6d0', '#b6e3c1', '#cdb8ee', '#ffe599', '#9fdde3',
    '#f7a8a0', '#f9cb9c', '#e6c88f', '#f6b26b', '#b6d7a8', '#b8b9da'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid);
    return n;
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ---------- State ----------
  // The PC page owns the full clean-up of old data; here we only fill in gaps.
  function normalize(s) {
    s = s && typeof s === 'object' ? s : {};
    return TallyCore.repair({
      ...s,
      version: s.version || 7,
      tasks: s.tasks && typeof s.tasks === 'object' ? s.tasks : {},
      recurring: Array.isArray(s.recurring) ? s.recurring : [],
      settings: s.settings && typeof s.settings === 'object' ? s.settings : {},
      meta: s.meta && typeof s.meta === 'object' ? s.meta : {},
      notes: {
        folders: Array.isArray(s.notes?.folders) ? s.notes.folders : [],
        items: Array.isArray(s.notes?.items) ? s.notes.items : [],
        trash: Array.isArray(s.notes?.trash) ? s.notes.trash : [],
      },
    });
  }
  let state = normalize((() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; } })());
  let day = todayKey();
  let tab = 'day';
  let sync = null;

  const tags = () => (Array.isArray(state.settings.tags) && state.settings.tags.length ? state.settings.tags : DEFAULT_TAGS);
  const tagById = (id) => tags().find((t) => t.id === id);
  const defaultTag = () => (tagById('normal') ? 'normal' : tags()[0].id);

  // Another tab's changes: redraw, but not under someone typing.
  let redrawTimer = null;
  function redrawWhenFree() {
    clearTimeout(redrawTimer);
    if (syncOpts.isBusy()) { redrawTimer = setTimeout(redrawWhenFree, 1500); return; }
    applyTheme(); render();
  }
  const saved = TallyCore.savedCopy({
    key: STORAGE_KEY, get: () => state, set: (s) => { state = s; }, normalize,
    onChange: () => { undoSnap = null; redrawWhenFree(); },
  });
  function save() {
    try { saved.write(); } catch (e) { toast('Could not save on this phone: ' + e.message); }
    if (sync) sync.schedule(800);
  }
  /** Change the data, save it and redraw. Keeps one step to undo for the toast. */
  let undoSnap = null;
  function mutate(fn, { undo = false } = {}) {
    const before = JSON.stringify(state);
    fn();
    undoSnap = undo ? before : null;
    save();
    render();
  }

  // ---------- Look ----------
  // The phone can have its own theme (Settings); otherwise it follows Tally's.
  const PHONE_THEME = 'tally.phoneTheme';
  // Inside the Life Dashboard, theme and settings are chosen there (see app.js).
  const HOST = window.TALLY_HOST || null;
  function applyTheme() {
    const t = HOST ? HOST.theme() : localStorage.getItem(PHONE_THEME) || state.settings.theme || 'system';
    const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t.endsWith('dark');
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#111214' : '#f2f2f4';
    const colors = Array.isArray(state.settings.monthColors) && state.settings.monthColors.length === 12 ? state.settings.monthColors : MONTH_COLORS;
    document.documentElement.style.setProperty('--month', colors[parseKey(day).getMonth()]);
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  if (HOST) HOST.onTheme(applyTheme);

  // The first day of the week: 0 Sunday, 1 Monday. Orbit sets it from its own setting (TallyApp.setWeekStart).
  const WEEK_START = 'tally.weekStart';
  let weekStartDay = localStorage.getItem(WEEK_START) === '1' ? 1 : 0;
  const lead = (d) => (d.getDay() - weekStartDay + 7) % 7;

  // ---------- Header and week ----------
  function renderHeader() {
    const d = parseKey(day), t = todayKey();
    const rel = day === t ? 'Today' : day === addDays(t, 1) ? 'Tomorrow' : day === addDays(t, -1) ? 'Yesterday' : WEEKDAYS[d.getDay()];
    $('#today-btn').replaceChildren(
      el('span', { class: 'rel' }, tab === 'notes' ? 'Notes' : rel),
      ...(tab === 'notes' ? [] : [el('span', { class: 'date' }, `${MONTHS[d.getMonth()]} ${d.getDate()}`)]));
    const week = $('#week');
    week.hidden = tab !== 'day';
    if (week.hidden) return;
    const start = addDays(day, -lead(d));
    week.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const k = addDays(start, i), kd = parseKey(k);
      const open = itemsFor(state, k).filter((x) => !x.done).length;
      return el('button', {
        type: 'button', class: 'wd' + (k === day ? ' on' : '') + (k === t ? ' today' : ''),
        'aria-label': `${WEEKDAYS[kd.getDay()]} ${MONTHS[kd.getMonth()]} ${kd.getDate()}`,
        onclick: () => goDay(k),
      }, el('span', { class: 'wd-name' }, WEEKDAYS[kd.getDay()][0]), el('span', { class: 'wd-num' }, kd.getDate()),
      el('span', { class: 'wd-dot' + (open ? ' has' : '') }));
    }));
  }

  // ---------- Day list ----------
  function renderDay() {
    const items = itemsFor(state, day);
    // Timed tasks in time order first, then the rest as they were added.
    const order = items.map((it, i) => ({ it, i })).sort((a, b) =>
      (a.it.time ? 0 : 1) - (b.it.time ? 0 : 1) || (a.it.time || '').localeCompare(b.it.time || '') || a.i - b.i);
    openRow = null;
    $('#day-list').replaceChildren(...order.map(({ it }) => {
      const tag = tagById(it.tag);
      // Swipe left on a task for these (see "Swiping a task").
      const actions = it.kind === 'rec'
        ? [el('button', { type: 'button', class: 'act-del', onclick: () => deleteItem(it) }, 'Skip')]
        : [el('button', { type: 'button', class: 'act-move', onclick: () => moveItem(it) }, day === todayKey() ? 'Tomorrow' : 'Next day'),
          el('button', { type: 'button', class: 'act-del', onclick: () => deleteItem(it) }, 'Delete')];
      return el('li', { class: 'item' + (it.done ? ' done' : '') },
        el('div', { class: 'item-actions' }, actions),
        el('div', { class: 'item-row' },
          checkBox(it),
          el('button', { type: 'button', class: 'item-body', onclick: () => { if (!closeRow()) openTask(it); } },
            el('span', { class: 'item-text' }, it.text || '(untitled)'),
            el('span', { class: 'item-meta' },
              it.kind === 'rec' ? el('span', { class: 'rep', title: 'Repeats' }, '↻') : null,
              it.time ? el('span', { class: 'time' }, fmtTime(it.time)) : null,
              it.notes ? notesMark() : null,
              tag ? el('span', { class: 'tag-dot', style: `background:${tag.color}`, title: tag.name }) : null))));
    }));
    $('#day-empty').hidden = items.length > 0;
  }

  // ---------- Swiping a task ----------
  // Left reveals Tomorrow / Delete (Skip for repeating tasks). A right swipe on
  // a closed task still goes back a day, like swiping the empty part of the list.
  let openRow = null, rowSwipe = null, rowSwiped = false;
  const actionsWidth = (row) => row.previousElementSibling.offsetWidth;
  /** Closes an open task; true if there was one. */
  function closeRow() {
    if (!openRow) return false;
    openRow.style.transform = '';
    openRow = null;
    return true;
  }
  const dayList = $('#day-list');
  dayList.addEventListener('touchstart', (e) => {
    const row = e.target.closest('.item-row');
    if (openRow && row !== openRow) closeRow();
    if (!row) { rowSwipe = null; return; }
    const p = e.touches[0];
    rowSwipe = { row, x: p.clientX, y: p.clientY, dx: 0, dir: null, base: row === openRow ? -actionsWidth(row) : 0 };
  }, { passive: true });
  dayList.addEventListener('touchmove', (e) => {
    const s = rowSwipe;
    if (!s) return;
    const p = e.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (!s.dir && Math.hypot(dx, dy) > 8) s.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (s.dir !== 'x') return;
    s.dx = dx;
    if (s.base === 0 && dx > 0) return; // going back a day instead
    const w = actionsWidth(s.row);
    s.row.style.transition = 'none';
    s.row.style.transform = `translateX(${Math.min(0, Math.max(-w * 1.25, s.base + dx))}px)`;
  }, { passive: true });
  dayList.addEventListener('touchend', () => {
    const s = rowSwipe;
    rowSwipe = null;
    if (!s || s.dir !== 'x') return;
    if (s.base === 0 && s.dx > 0) return; // let the day swipe have it
    rowSwiped = true;
    s.row.style.transition = '';
    const w = actionsWidth(s.row);
    if (s.base + s.dx < -w / 2) { s.row.style.transform = `translateX(${-w}px)`; openRow = s.row; }
    else { s.row.style.transform = ''; if (openRow === s.row) openRow = null; }
  });
  document.addEventListener('touchstart', (e) => { if (openRow && !e.target.closest('.item')) closeRow(); }, { passive: true });

  function deleteItem(it) {
    mutate(() => {
      if (it.kind === 'rec') {
        const r = state.recurring.find((x) => x.id === it.id);
        if (r) { r.skip = r.skip || {}; r.skip[day] = true; if (r.done) delete r.done[day]; }
      } else {
        state.tasks[day] = (state.tasks[day] || []).filter((x) => x.id !== it.id);
        if (!state.tasks[day].length) delete state.tasks[day];
      }
    }, { undo: true });
    toast(it.kind === 'rec' ? 'Skipped for this day' : 'Task deleted', true);
  }
  function moveItem(it) {
    const to = addDays(day, 1), label = day === todayKey() ? 'tomorrow' : 'the next day';
    mutate(() => {
      const list = state.tasks[day] || [], t = list.find((x) => x.id === it.id);
      if (!t) return;
      state.tasks[day] = list.filter((x) => x !== t);
      if (!state.tasks[day].length) delete state.tasks[day];
      (state.tasks[to] = state.tasks[to] || []).push(t);
    }, { undo: true });
    toast(`Moved to ${label}`, true);
  }

  /** Three short bars: this task has a description (read it in the edit sheet). */
  function notesMark() {
    const m = el('span', { class: 'notes-mark', title: 'Has a description', 'aria-label': 'Has a description' });
    m.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h6.5"/></svg>';
    return m;
  }
  function checkBox(it) {
    const b = el('button', { type: 'button', class: 'check', role: 'checkbox', 'aria-checked': String(it.done), 'aria-label': 'Done', onclick: () => { if (!closeRow()) toggle(it); } });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
    return b;
  }
  function toggle(it) {
    mutate(() => {
      if (it.kind === 'rec') {
        const r = state.recurring.find((x) => x.id === it.id);
        if (!r) return;
        r.done = r.done || {};
        if (it.done) delete r.done[day]; else r.done[day] = true;
      } else {
        const t = (state.tasks[day] || []).find((x) => x.id === it.id);
        if (t) t.done = !it.done;
      }
    });
    if (!it.done && navigator.vibrate) navigator.vibrate(8);
  }

  function addTask(text) {
    const { text: clean, time } = withAutoTime(state.settings, text.trim(), null);
    if (!clean) return;
    mutate(() => {
      (state.tasks[day] = state.tasks[day] || []).push({ id: uid(), text: clean, done: false, tag: defaultTag(), time });
    });
  }

  /** Split a repeating rule at day k so edits from k on leave earlier days alone. */
  function splitRule(rule, k) {
    if (rule.start >= k) return rule;
    const later = clone(rule);
    later.id = uid(); later.start = k; later.done = {}; later.skip = {};
    for (const [d, v] of Object.entries(rule.done || {})) if (d >= k) { later.done[d] = v; delete rule.done[d]; }
    for (const [d, v] of Object.entries(rule.skip || {})) if (d >= k) { later.skip[d] = v; delete rule.skip[d]; }
    rule.end = addDays(k, -1);
    state.recurring.splice(state.recurring.indexOf(rule) + 1, 0, later);
    return later;
  }

  // ---------- Task sheet ----------
  let editing = null; // the item being edited
  let sheetTag = null;
  function renderTagChips(box, current, pick) {
    box.replaceChildren(...tags().map((t) => el('button', {
      type: 'button', class: 'chip' + (t.id === current ? ' on' : ''), style: `--c:${t.color}`,
      'aria-pressed': String(t.id === current), onclick: () => pick(t.id),
    }, t.name)));
  }
  function openTask(it) {
    editing = it;
    sheetTag = it.tag || defaultTag();
    $('#task-text').value = it.text;
    $('#task-time').value = it.time || '';
    $('#task-notes').value = it.notes || '';
    $('#task-rec').hidden = it.kind !== 'rec';
    $('#task-delete').textContent = it.kind === 'rec' ? 'Skip this day' : 'Delete';
    const pick = (id) => { sheetTag = id; renderTagChips($('#task-tags'), sheetTag, pick); };
    pick(sheetTag);
    $('#task-sheet').showModal();
    document.activeElement.blur(); // no keyboard until they tap the text
  }
  $('#task-form').addEventListener('submit', () => {
    const it = editing;
    if (!it) return;
    const text = $('#task-text').value.trim(), time = $('#task-time').value || null, tag = sheetTag;
    const notes = $('#task-notes').value.replace(/\s+$/, '');
    if (!text) return;
    if (text === it.text && time === (it.time || null) && tag === (it.tag || defaultTag()) && notes === (it.notes || '')) return;
    mutate(() => {
      if (it.kind === 'rec') {
        const r = state.recurring.find((x) => x.id === it.id);
        if (!r) return;
        const later = splitRule(r, day);
        Object.assign(later, { text, time, tag, notes });
      } else {
        const t = (state.tasks[day] || []).find((x) => x.id === it.id);
        if (t) Object.assign(t, { text, time, tag, notes });
      }
    });
  });
  $('#task-delete').addEventListener('click', () => {
    const it = editing;
    $('#task-sheet').close();
    if (it) deleteItem(it);
  });
  $('#task-sheet').addEventListener('close', () => { editing = null; });
  // Tap above a sheet to close it.
  $('#task-sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  // ---------- Notes ----------
  let noteQuery = '';
  const noteTitle = (n) => (n.text || '').split('\n').find((l) => l.trim())?.trim() || 'Empty note';
  function renderNotes() {
    const q = noteQuery.toLowerCase();
    const list = state.notes.items
      .filter((n) => !q || (n.text || '').toLowerCase().includes(q))
      .sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || (b.updated || '').localeCompare(a.updated || ''));
    const folders = Object.fromEntries(state.notes.folders.map((f) => [f.id, f]));
    $('#notes-list').replaceChildren(...list.map((n) => {
      const lines = (n.text || '').split('\n').filter((l) => l.trim());
      const tag = tagById(n.tag), f = folders[n.folder];
      return el('li', {},
        el('button', { type: 'button', class: 'note-card', style: n.color ? `--note:${n.color}` : null, onclick: () => openNote(n.id) },
          mediaPreview(n),
          el('span', { class: 'note-title' }, n.starred ? el('span', { class: 'star' }, '★ ') : null, noteTitle(n)),
          lines.length > 1 ? el('span', { class: 'note-preview' }, lines.slice(1, 4).join('\n')) : null,
          el('span', { class: 'note-meta' },
            f ? el('span', { class: 'folder', style: `--c:${f.color || 'currentColor'}` }, f.name) : null,
            el('span', { class: 'spacer' }),
            tag ? el('span', { class: 'tag-dot', style: `background:${tag.color}` }) : null)));
    }));
    $('#notes-empty').hidden = list.length > 0;
  }
  $('#notes-search').addEventListener('input', (e) => { noteQuery = e.target.value; renderNotes(); });

  // The header's height, so the notes' search row can stay pinned under it.
  new ResizeObserver(() => document.documentElement.style.setProperty('--tally-top-h', `${$('.top').offsetHeight}px`)).observe($('.top'), { box: 'border-box' });

  // ---------- Photos and videos in notes (media.js) ----------
  const media = window.TallyMedia;
  /** The first photo or video at the top of a note's card, with how many more there are. */
  function mediaPreview(n) {
    const list = media && n.media ? n.media : [];
    if (!list.length) return null;
    const box = el('span', { class: 'note-thumb' }, media.view(list[0]));
    if (list[0].type === 'video') box.append(el('span', { class: 'note-play', 'aria-hidden': 'true' }, '▶'));
    if (list.length > 1) box.append(el('span', { class: 'note-more' }, `+${list.length - 1}`));
    return box;
  }
  /** The open note's photos and videos, under its text, each with a way to take it off. */
  function renderNoteMedia() {
    const n = openNoteItem(), list = (n && n.media) || [];
    $('#note-media').hidden = !list.length;
    $('#note-media').replaceChildren(...list.map((m) => el('figure', { class: 'note-file' },
      media.view(m, { controls: m.type === 'video' }),
      el('button', { type: 'button', class: 'note-file-x', 'aria-label': m.type === 'video' ? 'Remove video' : 'Remove photo', onclick: () => {
        const it = openNoteItem();
        if (!it) return;
        it.media = (it.media || []).filter((x) => x.id !== m.id);
        touch(it); renderNoteMedia();
      } }, '×'))));
  }
  $('#note-media-add').hidden = !media;
  $('#note-media-add').addEventListener('click', () => $('#note-media-file').click());
  $('#note-media-file').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const id = openId;
    for (const f of files) {
      let m;
      try { m = await media.add(f); } catch (err) { toast("That file couldn't be added"); continue; }
      const n = state.notes.items.find((x) => x.id === id);
      if (!n) return;
      n.media = [...(n.media || []), m];
      touch(n);
      if (openId === id) renderNoteMedia();
    }
  });

  let openId = null, openFresh = false, noteTimer = null, listY = 0;
  const openNoteItem = () => state.notes.items.find((n) => n.id === openId);
  function renderNoteBar() {
    const n = openNoteItem();
    if (!n) return;
    $('#note-star').classList.toggle('on', !!n.starred);
    $('#note-star').setAttribute('aria-pressed', String(!!n.starred));
    renderTagChips($('#note-tags'), n.tag || defaultTag(), (id) => { n.tag = id; touch(n); renderNoteBar(); });
  }
  function touch(n) { n.updated = new Date().toISOString(); save(); }
  function openNote(id, fresh = false) {
    openId = id; openFresh = fresh;
    const n = openNoteItem();
    $('#note-text').value = n.text || '';
    // A note with formatting (made on the computer) shows it here, and typing keeps it.
    $('#note-text').hidden = !!n.rich;
    $('#note-rich-box').hidden = !n.rich;
    $('#note-rich-box').replaceChildren();
    if (n.rich) {
      const box = el('div', { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note', autocapitalize: 'sentences' });
      $('#note-rich-box').append(box);
      TallyRich.mount(box, TallyRich.forNote(n));
      box.addEventListener('input', () => {
        const it = openNoteItem();
        if (!it) return;
        TallyRich.store(it, TallyRich.read(box));
        it.updated = new Date().toISOString();
        clearTimeout(noteTimer);
        noteTimer = setTimeout(save, 400);
      });
    }
    renderNoteBar();
    renderNoteMedia();
    // Closing the note leaves the list where it was (the keyboard can scroll the page while it's open).
    listY = window.scrollY;
    $('#note-sheet').showModal();
    document.activeElement.blur();
    if (fresh) $('#note-text').focus();
  }
  $('#new-note').addEventListener('click', () => {
    const now = new Date().toISOString();
    const n = { id: uid(), kind: 'sticky', folder: null, starred: false, tag: defaultTag(), text: '', created: now, updated: now };
    state.notes.items.push(n);
    openNote(n.id, true);
  });
  $('#note-text').addEventListener('input', (e) => {
    const n = openNoteItem();
    if (!n) return;
    n.text = e.target.value;
    n.updated = new Date().toISOString();
    clearTimeout(noteTimer);
    noteTimer = setTimeout(save, 400);
  });
  $('#note-star').addEventListener('click', () => { const n = openNoteItem(); if (n) { n.starred = !n.starred; touch(n); renderNoteBar(); } });
  $('#note-done').addEventListener('click', () => $('#note-sheet').close());
  $('#note-delete').addEventListener('click', () => {
    const n = openNoteItem();
    openId = null;
    $('#note-sheet').close();
    if (!n) return;
    mutate(() => {
      state.notes.items = state.notes.items.filter((x) => x !== n);
      if ((n.text || '').trim()) state.notes.trash.push({ id: uid(), deleted: new Date().toISOString(), notes: [n] });
    }, { undo: true });
    toast('Moved to Recently Deleted', true);
  });
  $('#note-sheet').addEventListener('close', () => {
    clearTimeout(noteTimer);
    const n = openNoteItem();
    openId = null;
    if (n) {
      // A new sticky left empty isn't kept.
      if (openFresh && !(n.text || '').trim() && !(n.media || []).length) state.notes.items = state.notes.items.filter((x) => x !== n);
      else if (!$('#note-text').hidden && n.text !== $('#note-text').value) { n.text = $('#note-text').value; n.updated = new Date().toISOString(); }
      save();
    }
    render();
    const y = listY;
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
  });

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(msg, withUndo = false) {
    const t = $('#toast');
    t.replaceChildren(...[el('span', {}, msg), withUndo && undoSnap ? el('button', {
      type: 'button', onclick: () => {
        if (!undoSnap) return;
        state = normalize(JSON.parse(undoSnap)); undoSnap = null;
        save(); render(); t.hidden = true;
      },
    }, 'Undo') : null].filter(Boolean));
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  // ---------- Navigation ----------
  function goDay(k) { day = k; applyTheme(); render(); }
  function setTab(t) {
    tab = t;
    for (const b of document.querySelectorAll('.tab')) b.setAttribute('aria-current', String(b.dataset.tab === t));
    $('#view-day').hidden = t !== 'day';
    $('#view-notes').hidden = t !== 'notes';
    $('#add-form').hidden = t !== 'day';
    render();
  }
  for (const b of document.querySelectorAll('.tab')) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('#today-btn').addEventListener('click', () => { if (tab === 'day') openCal(); });

  // ---------- Jump to a date ----------
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let calY = 0, calM = 0;
  function openCal() {
    const d = parseKey(day);
    calY = d.getFullYear(); calM = d.getMonth();
    renderCal();
    $('#date-sheet').showModal();
  }
  function calStep(n) {
    const d = new Date(calY, calM + n, 1);
    calY = d.getFullYear(); calM = d.getMonth();
    renderCal();
  }
  function renderCal() {
    const t = todayKey(), first = new Date(calY, calM, 1);
    const days = new Date(calY, calM + 1, 0).getDate(), weeks = Math.ceil((lead(first) + days) / 7);
    const start = addDays(dateKey(first), -lead(first));
    $('#cal-title').textContent = `${MONTHS_LONG[calM]} ${calY}`;
    $('#cal-grid').replaceChildren(
      ...[...WEEKDAYS.slice(weekStartDay), ...WEEKDAYS.slice(0, weekStartDay)].map((w) => el('span', { class: 'cal-wd' }, w[0])),
      ...Array.from({ length: weeks * 7 }, (_, i) => {
        const k = addDays(start, i), kd = parseKey(k);
        const open = itemsFor(state, k).some((x) => !x.done);
        return el('button', {
          type: 'button', class: 'cal-day' + (kd.getMonth() !== calM ? ' out' : '') + (k === t ? ' today' : '') + (k === day ? ' on' : ''),
          'aria-label': `${WEEKDAYS[kd.getDay()]} ${MONTHS[kd.getMonth()]} ${kd.getDate()}`,
          onclick: () => { $('#date-sheet').close(); goDay(k); },
        }, el('span', { class: 'n' }, kd.getDate()), el('span', { class: 'd' + (open ? ' has' : '') }));
      }));
  }
  $('#cal-prev').addEventListener('click', () => calStep(-1));
  $('#cal-next').addEventListener('click', () => calStep(1));
  $('#cal-today').addEventListener('click', () => { $('#date-sheet').close(); goDay(todayKey()); });
  { // swipe the month grid to change month
    let s = null;
    const g = $('#cal-grid');
    g.addEventListener('touchstart', (e) => { const p = e.touches[0]; s = { x: p.clientX, y: p.clientY }; }, { passive: true });
    g.addEventListener('touchend', (e) => {
      if (!s) return;
      const p = e.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
      s = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) calStep(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  $('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#add-input');
    if (inp.value.trim()) addTask(inp.value);
    inp.value = '';
  });

  // Swipe left/right on the list to change day.
  let touchStart = null;
  const dayView = $('#view-day'), week = $('#week');
  for (const area of [dayView, week]) {
    area.addEventListener('touchstart', (e) => { const p = e.touches[0]; touchStart = { x: p.clientX, y: p.clientY, at: Date.now() }; }, { passive: true });
    area.addEventListener('touchend', (e) => {
      if (rowSwiped) { rowSwiped = false; touchStart = null; return; } // that swipe was for a task
      if (!touchStart) return;
      const p = e.changedTouches[0], dx = p.clientX - touchStart.x, dy = p.clientY - touchStart.y;
      const fast = Date.now() - touchStart.at < 600;
      touchStart = null;
      if (fast && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        const step = area === week ? 7 : 1;
        goDay(addDays(day, dx < 0 ? step : -step));
        dayView.classList.remove('slide-l', 'slide-r');
        void dayView.offsetWidth;
        dayView.classList.add(dx < 0 ? 'slide-l' : 'slide-r');
      }
    }, { passive: true });
  }

  // Keep the add bar above the on-screen keyboard (iOS doesn't resize the page for it).
  if (window.visualViewport) {
    const vv = window.visualViewport;
    let seen = '', watching = 0;
    const fit = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const now = `${kb} ${Math.round(vv.height)} ${Math.round(vv.offsetTop)}`;
      if (now === seen) return;
      seen = now;
      document.documentElement.style.setProperty('--kb', `${kb}px`);
      document.documentElement.style.setProperty('--vv-h', `${Math.round(vv.height)}px`);
      document.documentElement.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
      document.documentElement.classList.toggle('kb-up', kb > 80);
      updateBuddy();
    };
    // While the keyboard is up, iOS keeps sliding the visible part of the page to follow the caret, and doesn't
    // always say so: the note sheet (and its tags) was then left above the screen until typing stopped. So it
    // looks every frame then, and for a moment after each change.
    const watch = () => {
      fit();
      if (document.documentElement.classList.contains('kb-up') || performance.now() < watching) requestAnimationFrame(watch);
      else watching = 0;
    };
    const changed = () => {
      const idle = !watching;
      watching = performance.now() + 1000;
      if (idle) watch(); else fit();
    };
    vv.addEventListener('resize', changed);
    vv.addEventListener('scroll', changed);
    document.addEventListener('focusin', changed);
    queueMicrotask(fit); // once the rest of the page is set up
  }

  // ---------- Pull down to sync ----------
  {
    const ptr = $('#ptr'), mainEl = document.querySelector('main');
    let pull = null, busy = false;
    const PULL = 64;
    const headerBottom = () => $('.top').getBoundingClientRect().bottom;
    const show = (d) => {
      mainEl.style.transform = d ? `translateY(${d}px)` : '';
      ptr.style.opacity = String(Math.min(1, d / PULL));
      ptr.style.transform = `translateY(${headerBottom() + d - 44}px) rotate(${d * 4}deg)`;
    };
    document.addEventListener('touchstart', (e) => {
      if (busy || window.scrollY > 0 || document.querySelector('dialog[open]') || e.target.closest('.bottom, .buddy')) { pull = null; return; }
      const p = e.touches[0];
      pull = { x: p.clientX, y: p.clientY, d: 0, dir: null };
      mainEl.classList.remove('ptr-back');
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!pull || document.documentElement.classList.contains('buddy-held')) return;
      const p = e.touches[0], dx = p.clientX - pull.x, dy = p.clientY - pull.y;
      if (!pull.dir && Math.hypot(dx, dy) > 8) pull.dir = dy > 0 && dy > Math.abs(dx) ? 'down' : 'other';
      if (pull.dir !== 'down') return;
      pull.d = Math.min(PULL * 1.4, Math.max(0, dy * 0.5));
      show(pull.d);
    }, { passive: true });
    document.addEventListener('touchend', async () => {
      const p = pull;
      pull = null;
      if (!p || p.dir !== 'down') return;
      mainEl.classList.add('ptr-back');
      if (p.d < PULL) { show(0); return; }
      // Far enough: sync now (or offer to sign in), spinning while it runs.
      if (!sync) { show(0); if (cloud) openSettings(); else toast('Sign in to sync your tasks'); return; }
      busy = true;
      show(PULL * 0.75);
      ptr.style.opacity = '1';
      ptr.classList.add('spin');
      const minSpin = new Promise((r) => setTimeout(r, 700));
      try { await sync.syncNow(); } catch { /* the status button shows problems */ }
      await minSpin;
      ptr.classList.remove('spin');
      show(0);
      busy = false;
    });
  }

  // ---------- Buddy (on the empty screens) ----------
  // The same little character as on the PC, standing on the add bar while
  // there's nothing in the list. Tap empty space and it walks over; tap it to
  // make it hop; pick it up, swing it, throw it.
  const BUDDY_PLAYED = 'tally.buddyPlayed', PHONE_BUDDY = 'tally.phoneBuddy';
  const buddyOn = () => { const v = !window.TALLY_HOST && localStorage.getItem(PHONE_BUDDY); return v ? v === '1' : state.settings.buddy !== false; };
  window.TallyBuddyHost = {
    floor: () => $('.bottom').getBoundingClientRect().top,
    home: () => window.innerWidth / 2,
    page: () => (tab === 'notes' ? 'notes' : 'calendar'),
  };
  function emptyView() { return tab === 'day' ? !$('#day-empty').hidden : !$('#notes-empty').hidden; }
  function updateBuddy() {
    if (!window.TallyBuddy) return;
    const on = buddyOn() && emptyView() && !document.documentElement.classList.contains('kb-up');
    // Inside another app (Orbit) the buddy is that app's, on its own bar on every page: turning it
    // off whenever this list has tasks made it vanish there, and re-appear somewhere else later.
    if (!window.TALLY_HOST) TallyBuddy.setEnabled(on);
    // Kept between visits while another page is up: only dress it for this month while on screen.
    if (!window.TALLY_HOST || $('#view-day').isConnected) TallyBuddy.setMonth(parseKey(day).getMonth());
    const hint = on && !localStorage.getItem(BUDDY_PLAYED);
    for (const h of document.querySelectorAll('.buddy-hint')) h.hidden = !hint;
  }
  for (const v of [$('#view-day'), $('#view-notes')]) {
    v.addEventListener('click', (e) => {
      if (!window.TallyBuddy || !emptyView() || e.target.closest('button, input, a, .item')) return;
      if (TallyBuddy.walkTo(e.clientX)) markPlayed();
    });
  }
  function markPlayed() {
    if (localStorage.getItem(BUDDY_PLAYED)) return;
    localStorage.setItem(BUDDY_PLAYED, '1');
    for (const h of document.querySelectorAll('.buddy-hint')) h.hidden = true;
  }
  addEventListener('pointerup', () => { if (window.TallyBuddy && TallyBuddy.played()) markPlayed(); });

  // ---------- Render ----------
  function render() {
    renderHeader();
    if (tab === 'day') renderDay(); else renderNotes();
    updateBuddy();
  }

  // ---------- Sync ----------
  // Signed in: the account in the cloud holds the shared copy. Otherwise the
  // helper on the PC does, if this page came from it.
  const cloud = window.TallyCloud && TallyCloud.available ? TallyCloud : null;
  let mode = 'none'; // 'cloud' | 'helper' | 'none'
  // The gear (top right) gets a dot when something isn't synced right; the
  // details are in Settings.
  let syncState = 'idle', lastSynced = null;
  function renderSync(st, at) {
    syncState = st;
    if (st === 'synced' && at) lastSynced = at;
    const bad = mode !== 'none' && ['error', 'offline', 'waiting'].includes(st);
    $('#gear-dot').hidden = !bad;
    $('#gear-dot').classList.toggle('warn', st !== 'error');
    $('#settings-btn').setAttribute('aria-label', bad ? 'Settings (not synced)' : 'Settings');
    if ($('#settings-sheet').open) renderSettings();
  }
  function syncWords() {
    const clock = (d) => fmtTime(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`);
    const where = mode === 'cloud' ? 'your account' : 'the PC';
    return {
      idle: lastSynced ? `Synced ${clock(lastSynced)}` : 'Not synced yet',
      syncing: 'Syncing…',
      synced: lastSynced ? `Synced ${clock(lastSynced)}` : 'Synced',
      offline: 'Offline. Changes are kept here and sync when you’re back online.',
      error: `Couldn’t reach ${where}. Changes are kept here and sync when it’s back.`,
      waiting: 'Waiting for the PC to sync first.',
    }[syncState] || '';
  }
  const syncOpts = {
    getState: () => { saved.catchUp(); return state; },
    setState: (s) => { state = normalize(s); saved.write(); undoSnap = null; applyTheme(); render(); },
    isBusy: () => {
      const a = document.activeElement;
      // Settings and the date picker don't edit tasks, so syncing can go on under them.
      return !!(a && a.matches && a.matches('input, textarea')) || !!document.querySelector('dialog[open]:not(#settings-sheet):not(#date-sheet)');
    },
    onStatus: renderSync,
  };
  async function helperThere() {
    try {
      const res = await fetch('/api/sync/version', { cache: 'no-store' });
      return res.ok && /json/.test(res.headers.get('content-type') || '');
    } catch { return false; }
  }
  async function startSync() {
    if (sync) sync.stop();
    sync = null;
    if (cloud && cloud.user()) {
      mode = 'cloud';
      // This phone last held someone else's tasks: start blank, theirs are safe in their account.
      sync = cloud.startSync({ ...syncOpts, onSwitch: () => syncOpts.setState(null) });
    } else if (await helperThere()) {
      mode = 'helper';
      sync = TallySync.create({ ...syncOpts, key: 'tally', pullFirst: true });
      sync.syncNow();
    } else mode = 'none';
    renderSync('idle');
  }

  // ---------- Account ----------
  const SIGNIN_PROMPT_OFF = 'tally.signinPromptOff';
  /** First visit: offer to sign in. */
  function openAccount() {
    $('#account-text').textContent = 'Sign in to keep track of your tasks and notes on all your devices.';
    $('#account-sheet').showModal();
  }

  // ---------- Settings ----------
  function openSettings() {
    renderSettings();
    $('#settings-sheet').showModal();
  }
  function renderSettings() {
    const u = cloud && cloud.user();
    $('#set-account').hidden = !cloud && mode === 'none';
    $('#set-account-text').textContent = u ? `Signed in as ${u.email}`
      : cloud ? 'Sign in to sync your tasks and notes across devices.' : 'Syncing with the PC.';
    $('#set-sync-line').hidden = mode === 'none';
    $('#set-sync-line').dataset.state = syncState;
    $('#set-sync-text').textContent = syncWords();
    $('#set-signin').hidden = !cloud || !!u;
    $('#set-signout').hidden = !u;
    $('#set-sync').hidden = mode === 'none';
    const theme = HOST ? HOST.theme().replace('seasonal-', '').replace('seasonal', 'light') : localStorage.getItem(PHONE_THEME) || ((state.settings.theme || 'system') === 'system' ? 'system'
      : String(state.settings.theme).endsWith('dark') ? 'dark' : 'light');
    for (const b of document.querySelectorAll('#set-theme button')) b.setAttribute('aria-checked', String(b.dataset.v === theme));
    $('#set-buddy').checked = buddyOn();
    $('#set-install').hidden = standalone;
  }
  $('#settings-btn').addEventListener('click', () => {
    if (HOST && HOST.openSettings(tab)) return;
    $('#settings-sheet').classList.remove('tools');
    openSettings();
  });
  /** For the dashboard's settings: what only Tally itself can do. */
  window.TallyApp = {
    openTools() { $('#settings-sheet').classList.add('tools'); openSettings(); },
    /** Weeks start on Sunday (0) or Monday (1). */
    setWeekStart(n) {
      n = n === 1 ? 1 : 0;
      if (n === weekStartDay) return;
      weekStartDay = n;
      localStorage.setItem(WEEK_START, String(n));
      render();
      if (!$('#cal-sheet')?.hidden) renderCal();
    },
    /** The task sheet, for a task the dashboard shows. Resolves false if the task isn't here. */
    taskEditor: '#task-sheet',
    async editTask(k, kind, id) {
      // Catch up first: it may have just been added or ticked on the dashboard.
      if (sync && sync.syncNow) await Promise.race([sync.syncNow().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
      const it = itemsFor(state, k).find((x) => x.kind === kind && x.id === id);
      if (!it) return false;
      if (day !== k) goDay(k);
      openTask(it);
      return true;
    },
  };
  for (const b of document.querySelectorAll('#set-theme button')) {
    b.addEventListener('click', () => {
      if (HOST) HOST.setTheme(b.dataset.v); else localStorage.setItem(PHONE_THEME, b.dataset.v);
      applyTheme(); renderSettings();
    });
  }
  $('#set-buddy').addEventListener('change', (e) => { localStorage.setItem(PHONE_BUDDY, e.target.checked ? '1' : '0'); updateBuddy(); });
  $('#set-sync').addEventListener('click', () => { if (sync) sync.syncNow(); });
  $('#set-install').addEventListener('click', () => { $('#settings-sheet').close(); askInstall(); });
  $('#set-tour').addEventListener('click', () => { $('#settings-sheet').close(); startTour(); });

  // ---------- Tour ----------
  // A quick look around, once: after the first sign-in (or "Not now").
  // Settings > Take the tour shows it again.
  const TOUR_DONE = 'tally.tourDone';
  function tourSteps() {
    return [
      { title: 'Welcome to Tally', text: 'A quick look around.' },
      {
        el: '#add-form', before: () => { if (tab !== 'day') setTab('day'); if (day !== todayKey()) goDay(todayKey()); },
        title: 'Add a task', text: ['Type and tap +.', 'Times like “3pm” are picked up.'],
      },
      {
        el: () => $('#day-list .item') || $('#day-empty'), title: 'Your tasks',
        text: ['Tap the circle to check off.', 'Tap a task to edit.', 'Swipe left: tomorrow or delete.'],
      },
      { el: '#week', title: 'Your week', text: ['Tap a day to open it.', 'Swipe the list to change days.'] },
      { el: '#today-btn', title: 'Jump to a day', text: 'Tap the date for a month calendar.' },
      { el: '.tab[data-tab="notes"]', title: 'Notes', text: 'Sticky notes, synced with your computer.' },
      { el: '#settings-btn', title: 'Settings', text: ['Account, sync and theme.', 'A dot means something isn’t synced.', 'Pull down the list to sync.'] },
      { title: 'You’re all set', text: buddyOn() ? 'On empty days, tap the buddy or toss it around.' : 'Enjoy Tally!' },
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
  // Tap above a sheet to close it (e.g. opened by accident).
  for (const id of ['#account-sheet', '#install-sheet', '#settings-sheet', '#date-sheet']) {
    $(id).addEventListener('click', (e) => {
      if (e.target === e.currentTarget && e.clientY < e.currentTarget.getBoundingClientRect().top) e.currentTarget.close();
    });
  }
  if (cloud) {
    cloud.onChange(async (u) => {
      await startSync();
      if (u) toast(`Signed in as ${u.email}`);
    });
    const signIn = async () => {
      const { error } = await cloud.signInWithGoogle();
      if (error) toast('Couldn’t start the Google sign-in. Try again.');
    };
    $('#account-in').addEventListener('click', signIn);
    $('#set-signin').addEventListener('click', signIn);
    $('#set-signout').addEventListener('click', async () => {
      if (!confirm('Sign out on this phone? Your tasks stay here and in your account, but stop syncing until you sign in again.')) return;
      $('#settings-sheet').close();
      const safe = !!sync && await sync.flush(); // send the last changes up first
      await cloud.signOut();
      if (safe && confirm('Also remove your tasks and notes from this phone? They stay in your account.')) {
        cloud.forgetDevice();
        syncOpts.setState(null);
      }
      toast('Signed out');
    });
    $('#account-sheet').addEventListener('close', () => {
      if ($('#account-sheet').returnValue === 'skip') { localStorage.setItem(SIGNIN_PROMPT_OFF, '1'); maybeTour(); }
    });
  }

  // A new day at midnight: move "today" along if it was showing.
  let lastToday = todayKey();
  addEventListener('pagehide', () => { if (openId) save(); }); // the last words typed in an open note
  setInterval(() => {
    const t = todayKey();
    if (t !== lastToday) { if (day === lastToday && !document.querySelector('dialog[open]')) goDay(t); lastToday = t; }
  }, 60000);

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  // ---------- Add to Home Screen ----------
  // In the browser (not opened from the Home Screen), suggest adding it first:
  // on iPhone the Home Screen app keeps its own sign-in, separate from Safari.
  const INSTALL_PROMPT_OFF = 'tally.installPromptOff';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v11M8 7l4-3.5L16 7"/><path d="M8.5 10.5H6v10h12v-10h-2.5"/></svg>';
  let installEvent = null; // Android: Chrome's own install prompt, when it offers one
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; renderInstall(); });
  window.addEventListener('appinstalled', () => {
    if ($('#install-sheet').open) $('#install-sheet').close('installed');
    toast('Added. Open Tally from your Home Screen and sign in there.');
  });
  function renderInstall() {
    const steps = isIOS
      ? [`Tap ${SHARE_SVG} <b>Share</b> (in Safari's toolbar, or under <b>⋯</b>)`, 'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>', 'Open <b>Tally</b> from your Home Screen and sign in']
      : installEvent ? ['Tap <b>Install</b> below', 'Open <b>Tally</b> from your Home Screen and sign in']
        : ['Tap the browser menu <b>⋮</b>', 'Tap <b>Add to Home screen</b> or <b>Install app</b>', 'Open <b>Tally</b> from your Home Screen and sign in'];
    $('#install-steps').innerHTML = steps.map((s) => `<li>${s}</li>`).join('');
    $('#install-go').hidden = !installEvent || isIOS;
  }
  $('#install-go').addEventListener('click', async () => {
    if (!installEvent) return;
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    renderInstall();
    if (outcome === 'accepted') $('#install-sheet').close('installed');
  });
  /** Shows the Add to Home Screen sheet; resolves once it's closed. */
  function askInstall() {
    renderInstall();
    $('#install-sheet').showModal();
    return new Promise((resolve) => $('#install-sheet').addEventListener('close', () => {
      if ($('#install-sheet').returnValue === 'browser') localStorage.setItem(INSTALL_PROMPT_OFF, '1');
      resolve($('#install-sheet').returnValue);
    }, { once: true }));
  }

  applyTheme();
  render();
  (async () => {
    if (cloud) await cloud.init();
    await startSync();
    // Started off screen (the dashboard opening a task): no prompts until it's shown.
    if (!$('#install-sheet').isConnected) return;
    // In the browser: suggest the Home Screen first; signing in comes after, in the app.
    if (!standalone && !localStorage.getItem(INSTALL_PROMPT_OFF) && !(cloud && cloud.user())) {
      if (await askInstall() === 'installed') return;
    }
    // First visit with the cloud set up: offer to sign in (once).
    if (cloud && !cloud.user() && !localStorage.getItem(SIGNIN_PROMPT_OFF)) openAccount();
    else maybeTour();
  })();
})();
