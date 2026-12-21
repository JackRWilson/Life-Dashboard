/* Tally rich notes: bold, colors, text sizes and tables in full notes, shared by
   the computer and phone pages.

   A note always keeps its plain `text` (search, titles, export and older copies
   of Tally use it). A note with formatting also has `rich`, a list of blocks:
     text block:  [run, run, …]   a run is "text" or { t: "text", b, i, u, s, c, h, z, a }
                  (bold, italic, underline, strike, color, highlight, size 1-7, and
                  a: the line is centered "c" or on the right "r")
     table block: { w: [column widths], h: [row heights, 0 = auto], head, rows: [[cell, …], …], f, x, y }
                  where a cell is a list of runs; f, x and y (only when used) hold each cell's
                  color, side-to-side "c"/"r" and up-and-down "m"/"b" alignment, row by row
   It's data, never HTML: the page is built from it piece by piece, so nothing
   that was pasted or synced can run. Lines are "\n" characters inside a block.
   A note always starts and ends with a text block, so there's room to type. */
(() => {
  'use strict';

  const KEYS = ['b', 'i', 'u', 's', 'c', 'h', 'z', 'a'];
  const MATS = { f: (v) => typeof v === 'string' && HEX.test(v.toLowerCase()) && v.toLowerCase(), x: (v) => (v === 'c' || v === 'r') && v, y: (v) => (v === 'm' || v === 'b') && v };
  const HEX = /^#[0-9a-f]{6}$/;
  const AUTO = '#010101'; // "automatic" text color: dropped when read back
  const COL_W = 130, MIN_W = 36, MAX_W = 1600, MAX_H = 800, MAX_ROWS = 300, MAX_COLS = 30;
  const isTable = (b) => !Array.isArray(b);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

  // ---------- Runs ----------
  const marksOf = (r) => (typeof r === 'string' ? {} : r);
  const textOf = (r) => (typeof r === 'string' ? r : r.t);
  const runsText = (runs) => runs.map(textOf).join('');
  const sameMarks = (a, b) => KEYS.every((k) => marksOf(a)[k] === marksOf(b)[k]);
  function makeRun(t, marks) {
    const out = { t };
    let any = false;
    for (const k of KEYS) {
      let v = marks[k];
      if (k === 'c' || k === 'h') { v = typeof v === 'string' ? v.toLowerCase() : null; if (!HEX.test(v || '')) v = null; }
      else if (k === 'z') v = Number.isInteger(v) && v >= 1 && v <= 7 && v !== 3 ? v : null;
      else if (k === 'a') v = v === 'c' || v === 'r' ? v : null;
      else v = v ? 1 : null;
      if (v) { out[k] = v; any = true; }
    }
    return any ? out : t;
  }
  /** Valid runs only, with neighbours that look the same joined. */
  function cleanRuns(runs) {
    const out = [];
    for (const r of Array.isArray(runs) ? runs : []) {
      const t = typeof r === 'string' ? r : r && typeof r.t === 'string' ? r.t : '';
      if (!t) continue;
      const run = makeRun(t, marksOf(r)), last = out[out.length - 1];
      if (last !== undefined && sameMarks(last, run)) out[out.length - 1] = makeRun(textOf(last) + t, marksOf(run));
      else out.push(run);
    }
    return out;
  }
  function sliceRuns(runs, a, b = Infinity) {
    const out = [];
    let at = 0;
    for (const r of runs) {
      const t = textOf(r), x = Math.max(0, a - at), y = Math.min(t.length, b - at);
      if (y > x) out.push(makeRun(t.slice(x, y), marksOf(r)));
      at += t.length;
    }
    return out;
  }

  /** Give the lines from a to b (whole lines) this alignment; null is the usual left. */
  function alignLines(runs, a, b, how) {
    const t = runsText(runs), from = t.lastIndexOf('\n', a - 1) + 1, nl = t.indexOf('\n', b), to = nl < 0 ? t.length : nl + 1;
    return [...sliceRuns(runs, 0, from), ...sliceRuns(runs, from, to).map((r) => makeRun(textOf(r), { ...marksOf(r), a: how })), ...sliceRuns(runs, to)];
  }
  /** Runs with every line aligned one way: the way it starts. */
  function evenLines(runs) {
    if (!runs.some((r) => marksOf(r).a)) return runs;
    const out = [];
    let a = null, fresh = true;
    for (const r of runs) {
      for (const piece of textOf(r).split(/(?<=\n)/)) {
        if (fresh) a = marksOf(r).a;
        out.push(makeRun(piece, { ...marksOf(r), a }));
        fresh = piece.endsWith('\n');
      }
    }
    return cleanRuns(out);
  }

  // ---------- The whole note ----------
  /** A valid model from anything: regular tables, text blocks around them. */
  function clean(m) {
    const out = [];
    for (const b of Array.isArray(m) ? m : []) {
      const last = out[out.length - 1];
      if (Array.isArray(b)) {
        const runs = evenLines(cleanRuns(b));
        if (last && !isTable(last)) out[out.length - 1] = evenLines(cleanRuns([...last, '\n', ...runs]));
        else out.push(runs);
      } else if (b && Array.isArray(b.rows)) {
        const rows = b.rows.filter((r) => Array.isArray(r) && r.length).slice(0, MAX_ROWS);
        const n = Math.min(MAX_COLS, Math.max(0, ...rows.map((r) => r.length)));
        if (!n) continue;
        if (!last || isTable(last)) out.push([]);
        const t = {
          w: Array.from({ length: n }, (_, i) => clamp(Number(b.w && b.w[i]) || COL_W, MIN_W, MAX_W)),
          h: rows.map((_, i) => clamp(Number(b.h && b.h[i]) || 0, 0, MAX_H)),
          rows: rows.map((r) => Array.from({ length: n }, (_, i) => noAlign(cleanRuns(r[i])))),
        };
        if (b.head) t.head = 1;
        for (const [k, ok] of Object.entries(MATS)) {
          const mat = t.rows.map((r, i) => r.map((_, c) => (b[k] && b[k][i] && ok(b[k][i][c])) || 0));
          if (mat.some((r) => r.some(Boolean))) t[k] = mat;
        }
        out.push(t);
      }
    }
    if (!out.length || isTable(out[out.length - 1])) out.push([]);
    return out;
  }
  /** (A cell is aligned as a whole, not line by line.) */
  const noAlign = (runs) => (runs.some((r) => marksOf(r).a) ? cleanRuns(runs.map((r) => makeRun(textOf(r), { ...marksOf(r), a: 0 }))) : runs);
  const blockText = (b) => (isTable(b) ? b.rows.map((r) => r.map((c) => runsText(c).replace(/\n/g, ' ')).join(' | ')).join('\n') : runsText(b));
  /** The same note as plain text; a table row reads "a | b | c". */
  const plain = (m) => m.map(blockText).join('\n');
  const isRich = (m) => m.some((b) => isTable(b) || b.some((r) => typeof r !== 'string'));
  const fromText = (t) => clean([[t || '']]);

  /** The note's model. If its text was changed by something that doesn't know
      about formatting (an older copy of the app), the change is fitted in and the
      formatting around it stays. */
  function forNote(n) {
    if (!n.rich) return fromText(n.text);
    const m = clean(n.rich), text = n.text || '';
    return plain(m).trimEnd() === text.trimEnd() ? m : patch(m, text);
  }
  /** Text put in at x: it looks like the run it's in the middle of, if any. */
  function likeAround(runs, x, t) {
    const a = sliceRuns(runs, x - 1, x)[0], b = sliceRuns(runs, x, x + 1)[0];
    return makeRun(t, x > 0 && a && b && sameMarks(a, b) ? marksOf(a) : {});
  }
  function patch(m, text) {
    const old = plain(m);
    let p = 0, q = 0;
    const max = Math.min(old.length, text.length);
    while (p < max && old[p] === text[p]) p++;
    while (q < max - p && old[old.length - 1 - q] === text[text.length - 1 - q]) q++;
    const from = p, to = old.length - q; // old[from..to] became text[from..text.length - q]
    let at = 0;
    const spans = m.map((b) => { const s = { b, start: at, end: at + blockText(b).length }; at = s.end + 1; return s; });
    // Inside one cell: only that cell changes.
    for (const s of spans) {
      if (!isTable(s.b) || from < s.start || to > s.end) continue;
      let c0 = s.start;
      for (const row of s.b.rows) {
        for (let c = 0; c < row.length; c++) {
          const len = runsText(row[c]).length;
          if (from >= c0 && to <= c0 + len) {
            row[c] = cleanRuns([...sliceRuns(row[c], 0, from - c0), likeAround(row[c], from - c0, text.slice(from, text.length - q)), ...sliceRuns(row[c], to - c0)]);
            return clean(m);
          }
          c0 += len + (c < row.length - 1 ? 3 : 1);
        }
      }
    }
    // Otherwise the blocks it touches: text keeps what's outside the change, a table becomes plain text.
    const i = spans.findIndex((s) => from <= s.end), j = Math.max(i, spans.findIndex((s) => to <= s.end));
    const A = spans[i], B = spans[j];
    const a = isTable(A.b) ? A.start : from, b = isTable(B.b) ? B.end : to;
    const mid = text.slice(a, text.length - (old.length - b));
    return clean([...m.slice(0, i),
      [...(isTable(A.b) ? [] : sliceRuns(A.b, 0, a - A.start)), isTable(A.b) ? mid : likeAround(A.b, a - A.start, mid), ...(isTable(B.b) ? [] : sliceRuns(B.b, b - B.start))],
      ...m.slice(j + 1)]);
  }
  /** Put a model on a note: plain text always, `rich` only when there's formatting. */
  function store(n, m) {
    n.text = plain(m);
    if (isRich(m)) n.rich = m; else delete n.rich;
  }

  /** Everything after the title line, for the note's card. */
  function body(m) {
    const out = m.slice(), t = runsText(out[0]);
    if (t.trim()) {
      const start = t.length - t.trimStart().length, nl = t.indexOf('\n', start);
      const rest = nl < 0 ? [] : sliceRuns(out[0], nl + 1);
      const lead = /^\s*\n/.exec(runsText(rest));
      out[0] = lead ? sliceRuns(rest, lead[0].length) : rest;
    } else out[0] = [];
    if (out.length > 1 && !runsText(out[0]).trim()) out.shift();
    return out;
  }

  /** As Markdown (colors and sizes have no Markdown, so they go). */
  function toMarkdown(m) {
    const line = (runs) => {
      let out = '';
      const flat = [];
      for (const r of runs) { // only what Markdown can show, joined
        const k = marksOf(r), mk = { b: k.b, i: k.i, u: k.u, s: k.s, h: k.h && '#ffff00' }, last = flat[flat.length - 1];
        if (last && KEYS.every((x) => last.mk[x] === mk[x])) last.t += textOf(r); else flat.push({ t: textOf(r), mk });
      }
      for (const { t, mk } of flat) {
        out += t.split('\n').map((s) => {
          const [, pre, mid, post] = /^((?:\t*[•◦▪☐☑] )?\s*)([\s\S]*?)(\s*)$/.exec(s);
          if (!mid) return s;
          let x = mid;
          if (mk.h) x = `<mark>${x}</mark>`;
          if (mk.u) x = `<u>${x}</u>`;
          if (mk.s) x = `~~${x}~~`;
          if (mk.i) x = `*${x}*`;
          if (mk.b) x = `**${x}**`;
          return pre + x + post;
        }).join('\n');
      }
      return out;
    };
    const cell = (c) => line(c).replace(/\|/g, '\\|').replace(/\n/g, '<br>');
    return m.map((b) => {
      if (!isTable(b)) return line(b);
      const rows = b.rows.map((r) => `| ${r.map(cell).join(' | ')} |`);
      const rule = `|${b.w.map(() => ' --- |').join('')}`;
      const head = b.head ? rows.shift() : `|${b.w.map(() => '  |').join('')}`; // Markdown tables need a header row
      return ['', head, rule, ...rows, ''].join('\n');
    }).join('\n');
  }

  // ---------- Page <-> model ----------
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  function runNode(r) {
    const k = marksOf(r);
    let n = document.createTextNode(textOf(r));
    const wrap = (tag, set) => { const w = make(tag); if (set) set(w); w.append(n); n = w; };
    if (k.s) wrap('strike');
    if (k.u) wrap('u');
    if (k.i) wrap('i');
    if (k.b) wrap('b');
    if (k.h) wrap('span', (w) => { w.style.backgroundColor = k.h + HL_ALPHA; });
    if (k.c || k.z) wrap('font', (w) => { if (k.c) w.color = k.c; if (k.z) w.size = String(k.z); });
    return n;
  }
  const HL_ALPHA = '73'; // see-through, so a highlight works on light and dark pages
  function fillScope(el, runs) {
    // Centered and right-hand lines sit in a box of their own (with their line breaks, so the text stays whole).
    let box = el, a;
    for (const r of runs) {
      if (marksOf(r).a !== a) { a = marksOf(r).a; box = a ? alignBox(a) : el; if (a) el.append(box); }
      box.append(runNode(r));
    }
    const t = runsText(runs);
    if (!t || t.endsWith('\n')) box.append(make('br')); // an empty last line needs something in it to show
    return el;
  }
  const CSS_X = { c: 'center', r: 'right' }, CSS_Y = { m: 'middle', b: 'bottom' };
  const keyOf = (map, v) => Object.keys(map).find((k) => map[k] === v) || 0;
  const alignBox = (a) => { const d = make('div', 'rt-al'); d.style.textAlign = CSS_X[a]; return d; };
  function tableNode(b) {
    const t = make('table', 'rt-table' + (b.head ? ' head' : ''));
    const cols = make('colgroup'), tb = make('tbody');
    b.w.forEach((w) => { const c = make('col'); c.style.width = `${w}px`; cols.append(c); });
    t.style.width = `${b.w.reduce((x, y) => x + y, 0)}px`;
    b.rows.forEach((r, i) => {
      const tr = make('tr');
      if (b.h[i]) tr.style.height = `${b.h[i]}px`;
      tr.append(...r.map((c, x) => {
        const td = fillScope(make('td'), c);
        if (b.f && b.f[i][x]) td.style.backgroundColor = b.f[i][x] + HL_ALPHA;
        if (b.x && b.x[i][x]) td.style.textAlign = CSS_X[b.x[i][x]];
        if (b.y && b.y[i][x]) td.style.verticalAlign = CSS_Y[b.y[i][x]];
        return td;
      }));
      tb.append(tr);
    });
    t.append(cols, tb);
    return t;
  }
  const render = (root, m) => root.replaceChildren(...m.map((b) => (isTable(b) ? tableNode(b) : fillScope(make('div', 'rt-seg'), b))));

  const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'DL', 'DT', 'DD', 'FIGURE', 'FIGCAPTION', 'ADDRESS', 'HR', 'TR', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'CAPTION', 'BODY', 'FORM', 'CENTER']);
  const SKIP = new Set(['STYLE', 'SCRIPT', 'HEAD', 'TITLE', 'META', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'OBJECT', 'IFRAME', 'SVG', 'COLGROUP', 'COL', 'SELECT', 'TEXTAREA', 'INPUT', 'BUTTON']);
  let pen = null;
  /** Any CSS color as { hex, a, sat }, or null. */
  function parseColor(v) {
    if (!v || /inherit|initial|current|window|var\(/i.test(v)) return null;
    pen = pen || document.createElement('canvas').getContext('2d');
    pen.fillStyle = '#000000'; pen.fillStyle = v;
    let s = pen.fillStyle, a = 1;
    const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(s);
    if (m) { a = Number(m[4]); s = '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join(''); }
    if (!HEX.test(s)) return null;
    const ch = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    return { hex: s, a, sat: Math.max(...ch) - Math.min(...ch) };
  }
  /** The look of el's text, given the look around it. `foreign`: pasted from somewhere else. */
  function elMarks(el, around, foreign) {
    const k = { ...around }, st = el.style, tag = el.tagName;
    if (tag === 'B' || tag === 'STRONG' || (foreign && tag === 'TH')) k.b = 1;
    if (tag === 'I' || tag === 'EM') k.i = 1;
    if (tag === 'U' || tag === 'INS') k.u = 1;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') k.s = 1;
    if (tag === 'MARK') k.h = '#ffe14d';
    if (foreign && /^H[1-6]$/.test(tag)) { k.b = 1; if (tag < 'H4') k.z = tag === 'H1' ? 5 : 4; }
    if (st.fontWeight) k.b = st.fontWeight === 'bold' || Number(st.fontWeight) >= 600 ? 1 : 0;
    if (st.fontStyle) k.i = /italic|oblique/.test(st.fontStyle) ? 1 : 0;
    const deco = `${st.textDecorationLine} ${st.textDecoration}`;
    if (/underline/.test(deco) && tag !== 'A') k.u = 1;
    if (/line-through/.test(deco)) k.s = 1;
    if (foreign ? BLOCKS.has(tag) && (st.textAlign || el.align) : el.className === 'rt-al') k.a = keyOf(CSS_X, st.textAlign || el.align);
    if (tag === 'FONT' && !foreign && el.size) k.z = Number(el.size);
    // Outside colors count only when they're really colors: black, white and grays
    // are just that page's theme.
    const fg = parseColor(tag === 'FONT' && el.color ? el.color : foreign ? st.color : '');
    if (fg && (!foreign || (fg.sat > 60 && tag !== 'A'))) k.c = fg.hex === AUTO ? null : fg.hex;
    const bg = parseColor(st.backgroundColor || (foreign ? st.background : ''));
    if (bg && bg.a === 0) { if (!foreign) k.h = null; }
    else if (bg && (!foreign || bg.sat > 40) && !(foreign && BLOCKS.has(tag))) k.h = bg.hex;
    return k;
  }
  /** Read a page (or pasted HTML) into blocks. */
  function readBlocks(root, foreign) {
    const out = []; // text chunks (each on its own line) and tables
    let cur = [];
    const flush = () => {
      if (!cur.length) return;
      let t = runsText(cur);
      if (foreign && / $/.test(t)) { cur = sliceRuns(cur, 0, t.trimEnd().length); t = t.trimEnd(); }
      if (t.endsWith('\n')) cur = sliceRuns(cur, 0, t.length - 1); // a block's last line break doesn't show
      out.push(cur);
      cur = [];
    };
    const walk = (node, marks, pre, inCell) => {
      for (const c of node.childNodes) {
        if (c.nodeType === 3) {
          let s = c.data.replace(/\r/g, '');
          if (foreign) {
            if (!pre) {
              s = s.replace(/[ \t\n\f]+/g, ' ');
              if (s[0] === ' ' && (!cur.length || /\s$/.test(runsText(cur)))) s = s.slice(1);
            }
            s = s.replace(/\u00a0/g, ' ');
          }
          if (s) cur.push(makeRun(s, marks));
        } else if (c.nodeType === 1) {
          const tag = c.tagName.toUpperCase();
          if (SKIP.has(tag)) continue;
          if (tag === 'BR') { cur.push('\n'); continue; }
          const ws = c.style ? c.style.whiteSpace : '';
          const k = c.style ? elMarks(c, marks, foreign) : marks, p = ws ? /^pre/.test(ws) : pre || tag === 'PRE';
          if (tag === 'TABLE' && !inCell) {
            const t = readTable(c, k, foreign);
            if (t) { flush(); out.push(t); continue; }
          }
          if (!foreign && c.className === 'rt-al') { // lines of their own, line breaks included
            const line = () => { if (cur.length && !runsText(cur).endsWith('\n')) cur.push('\n'); };
            line(); walk(c, k, p, inCell);
            if (c.nextSibling) line();
            continue;
          }
          if (!BLOCKS.has(tag)) { walk(c, k, p, inCell); continue; }
          flush();
          if (foreign && tag === 'LI') cur.push('• ');
          walk(c, k, p, inCell);
          flush();
        }
      }
    };
    walk(root, {}, !foreign, false);
    flush();
    return out;
  }
  function readTable(el, marks, foreign) {
    const rows = [], h = [], f = [], x = [], y = [];
    for (const tr of el.rows) {
      const row = [], fr = [], xr = [], yr = [];
      for (const td of tr.cells) {
        row.push(readCell(td, marks, foreign));
        const bg = parseColor(td.style.backgroundColor || (foreign ? td.getAttribute('bgcolor') || td.style.background : ''));
        xr.push(keyOf(CSS_X, td.style.textAlign || (foreign && td.align)));
        yr.push(keyOf(CSS_Y, td.style.verticalAlign || (foreign && td.vAlign)));
        fr.push(bg && bg.a && (!foreign || bg.sat > 40) ? bg.hex : 0);
        for (let i = 1; i < Math.min(td.colSpan, MAX_COLS); i++) { row.push([]); fr.push(0); xr.push(0); yr.push(0); }
      }
      if (row.length) { rows.push(row); f.push(fr); x.push(xr); y.push(yr); h.push(foreign ? 0 : parseFloat(tr.style.height) || 0); }
    }
    if (!rows.length || (foreign && rows.length === 1 && rows[0].length === 1)) return null; // used for layout, not a table
    const w = foreign ? [] : [...el.querySelectorAll('col')].map((c) => parseFloat(c.style.width));
    const head = foreign ? [...el.rows[0].cells].every((c) => c.tagName === 'TH') || !!el.tHead : el.classList.contains('head');
    if (foreign && head) rows[0] = rows[0].map((c) => c.map((r) => makeRun(textOf(r), { ...marksOf(r), b: 0 }))); // the header is bold already
    return { w, h, head: head ? 1 : 0, rows, f, x, y };
  }
  function readCell(td, marks, foreign) {
    const box = make('div');
    const wrap = document.createDocumentFragment();
    box.append(...[...td.childNodes].map((n) => n.cloneNode(true)));
    wrap.append(box);
    // Nested tables and paragraphs become lines in the cell.
    for (const t of box.querySelectorAll('table')) t.replaceWith(...[...t.rows].map((r) => { const d = make('div'); d.append(r.textContent); return d; }));
    const k = { ...(foreign ? elMarks(td, marks, true) : marks), h: null };
    const parts = readBlocks(wrap, foreign).filter(Array.isArray);
    const runs = parts.flatMap((p, i) => (i ? ['\n', ...p] : p));
    return k.b && foreign ? runs.map((r) => makeRun(textOf(r), { ...marksOf(r), b: 1 })) : runs;
  }
  const read = (root) => clean(readBlocks(root, false));

  // ---------- Places in a note ----------
  // A "scope" is one stretch of text: a text block or a table cell. A place is
  // [which scope, how many characters in].
  const scopesOf = (root) => [...root.querySelectorAll('.rt-seg, td')];
  function scopeAt(root, node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    const s = el && el.closest('.rt-seg, td');
    return s && root.contains(s) ? s : null;
  }
  /** Where each scope is in the model: { b, r, c } (r and c for cells). */
  function locs(m) {
    const out = [];
    m.forEach((b, i) => { if (isTable(b)) b.rows.forEach((row, r) => row.forEach((_, c) => out.push({ b: i, r, c }))); else out.push({ b: i }); });
    return out;
  }
  const getRuns = (m, l) => (l.r === undefined ? m[l.b] : m[l.b].rows[l.r][l.c]);
  const setRuns = (m, l, runs) => { if (l.r === undefined) m[l.b] = cleanRuns(runs); else m[l.b].rows[l.r][l.c] = cleanRuns(runs); };
  const scopeIndex = (m, b, r, c) => locs(m).findIndex((l) => l.b === b && l.r === r && l.c === c);

  function placeOf(root, node, off) {
    let s = scopeAt(root, node);
    const all = scopesOf(root);
    if (!s) { // between blocks, or on the note itself
      const r = document.createRange();
      r.setStart(node, off);
      const next = all.findIndex((x) => { const q = document.createRange(); q.selectNodeContents(x); return r.compareBoundaryPoints(Range.START_TO_START, q) <= 0; });
      if (next >= 0) return [next, 0];
      s = all[all.length - 1];
      return [all.length - 1, s.textContent.length];
    }
    const r = document.createRange();
    r.setStart(s, 0);
    r.setEnd(node, off);
    return [all.indexOf(s), r.toString().length];
  }
  function selection(root) {
    const sel = getSelection();
    if (!sel.rangeCount || !root.contains(sel.anchorNode) || !root.contains(sel.focusNode)) return null;
    const a = placeOf(root, sel.anchorNode, sel.anchorOffset), f = placeOf(root, sel.focusNode, sel.focusOffset);
    const back = a[0] > f[0] || (a[0] === f[0] && a[1] > f[1]);
    return { a, f, lo: back ? f : a, hi: back ? a : f };
  }
  function pointAt(scope, off) {
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let last = null;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (off < n.data.length || (off === n.data.length && !n.data.endsWith('\n'))) return [n, off];
      off -= n.data.length; // (just after a line break is the start of what follows it)
      last = n;
    }
    return last ? [last, last.data.length] : [scope, 0];
  }
  function select(root, a, f = a) {
    const all = scopesOf(root);
    if (!all.length) return;
    const at = (p) => pointAt(all[Math.min(p[0], all.length - 1)], p[1]);
    if (document.activeElement !== root) root.focus({ preventScroll: true });
    getSelection().setBaseAndExtent(...at(a), ...at(f));
  }

  // ---------- Changes to the model ----------
  /** Delete from lo to hi; tables wholly inside go, cells partly inside are emptied. Returns the caret's place. */
  function cut(m, lo, hi) {
    const L = locs(m), A = L[lo[0]], B = L[hi[0]];
    if (lo[0] === hi[0]) {
      const runs = getRuns(m, A);
      setRuns(m, A, [...sliceRuns(runs, 0, lo[1]), ...sliceRuns(runs, hi[1])]);
      return lo;
    }
    const head = sliceRuns(getRuns(m, A), 0, lo[1]), tail = sliceRuns(getRuns(m, B), hi[1]);
    for (let i = lo[0] + 1; i < hi[0]; i++) setRuns(m, L[i], []);
    if (A.r === undefined && B.r === undefined) m.splice(A.b, B.b - A.b + 1, cleanRuns([...head, ...tail]));
    else {
      setRuns(m, A, head);
      setRuns(m, B, tail);
      if (B.b - A.b > 1) m.splice(A.b + 1, B.b - A.b - 1, ...(isTable(m[A.b]) && isTable(m[B.b]) ? [[]] : []));
    }
    return lo;
  }
  /** The part from lo to hi as its own note. */
  function copyOf(m, lo, hi) {
    const L = locs(m), A = L[lo[0]], B = L[hi[0]];
    if (lo[0] === hi[0]) return clean([sliceRuns(getRuns(m, A), lo[1], hi[1])]);
    if (A.b === B.b) { // some cells of one table
      const t = m[A.b], c0 = Math.min(A.c, B.c), c1 = Math.max(A.c, B.c) + 1;
      return clean([{ ...t, w: t.w.slice(c0, c1), h: t.h.slice(A.r, B.r + 1), head: t.head && !A.r, rows: t.rows.slice(A.r, B.r + 1).map((r) => r.slice(c0, c1)), ...Object.fromEntries(Object.keys(MATS).map((k) => [k, t[k] && t[k].slice(A.r, B.r + 1).map((r) => r.slice(c0, c1))])) }]);
    }
    return clean(m.slice(A.b, B.b + 1).map((b, i, all) => (isTable(b) ? b
      : i === 0 ? sliceRuns(b, lo[1]) : i === all.length - 1 ? sliceRuns(b, 0, hi[1]) : b)));
  }
  /** Put blocks (a clean model) in at a place. Returns { m, pos: after them, first: the first new table's block }. */
  function insert(m, at, add) {
    const l = locs(m)[at[0]], runs = getRuns(m, l);
    let before = sliceRuns(runs, 0, at[1]), after = sliceRuns(runs, at[1]);
    if (l.r !== undefined || add.length === 1) {
      const inside = add.length === 1 ? add[0] : [plain(add).trim()];
      setRuns(m, l, [...before, ...inside, ...after]);
      return { m, pos: [at[0], at[1] + runsText(inside).length] };
    }
    const first = add[0], last = add[add.length - 1];
    // A table sits on its own line already: no empty line left over around it.
    const bt = runsText(before);
    if (!first.length && bt.endsWith('\n')) before = sliceRuns(before, 0, bt.length - 1);
    if (!last.length && runsText(after).startsWith('\n')) after = sliceRuns(after, 1);
    const blocks = [cleanRuns([...before, ...first]), ...add.slice(1, -1), cleanRuns([...last, ...after])];
    m.splice(l.b, 1, ...blocks);
    return { m, pos: [scopeIndex(m, l.b + blocks.length - 1), runsText(last).length], first: l.b + 1 };
  }

  // Each takes the table and the picked cells (g: rows r0-r1, columns c0-c1; one
  // cell when nothing is picked) and returns where the cursor goes, or null when the table is gone.
  const TABLE_OPS = {
    rowAbove: (t, g) => { addRow(t, g.r0, g.r0); return [g.r0, g.c0]; },
    rowBelow: (t, g) => { addRow(t, g.r1 + 1, g.r1); return [g.r1 + 1, g.c0]; },
    colLeft: (t, g) => { addCol(t, g.c0, g.c0); return [g.r0, g.c0]; },
    colRight: (t, g) => { addCol(t, g.c1 + 1, g.c1); return [g.r0, g.c1 + 1]; },
    delRow: (t, g) => {
      for (const a of [t.rows, t.h, t.f, t.x, t.y]) a.splice(g.r0, g.r1 - g.r0 + 1);
      return t.rows.length ? [Math.min(g.r0, t.rows.length - 1), g.c0] : null;
    },
    delCol: (t, g) => {
      for (const a of [...t.rows, ...t.f, ...t.x, ...t.y, t.w]) a.splice(g.c0, g.c1 - g.c0 + 1);
      return t.w.length ? [g.r0, Math.min(g.c0, t.w.length - 1)] : null;
    },
    head: (t, g) => { t.head = t.head ? 0 : 1; return [g.r0, g.c0]; },
    even: (t, g) => { const w = t.w.reduce((x, y) => x + y, 0) / t.w.length; t.w = t.w.map(() => w); t.h = t.h.map(() => 0); return [g.r0, g.c0]; },
    del: () => null,
  };
  const fills = (t) => { for (const k in MATS) if (!t[k]) t[k] = t.rows.map((r) => r.map(() => 0)); return t; }; // (clean drops the empty ones again)
  // New rows and columns are aligned like the one beside them, but not colored.
  const addRow = (t, i, like) => { if (t.rows.length < MAX_ROWS) { for (const k of ['x', 'y']) t[k].splice(i, 0, t[k][like].slice()); t.rows.splice(i, 0, t.w.map(() => [])); t.h.splice(i, 0, 0); t.f.splice(i, 0, t.w.map(() => 0)); } };
  const addCol = (t, i, like) => { if (t.w.length < MAX_COLS) { for (const k of ['x', 'y']) t[k].forEach((r) => r.splice(i, 0, r[like])); t.rows.forEach((r) => r.splice(i, 0, [])); t.f.forEach((r) => r.splice(i, 0, 0)); t.w.splice(i, 0, t.w[like]); } };
  const eachCell = (g, fn) => { for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) fn(r, c); };

  // ---------- The editor ----------
  /** Make root an editor for a note. Every change fires `input` on root; the page
      saves from there with read(root). Returns the calls the toolbar uses. */
  function mount(root, model) {
    render(root, clean(model));
    root.contentEditable = 'true';
    root.classList.add('rich');
    const doc = document;
    let ours = false; // an input event we fired ourselves

    // ----- Undo: whole steps, so typing, colors and table changes all come back the same way -----
    const hist = [{ m: JSON.stringify(read(root)), pos: null, va: root.dataset.va || '' }];
    let at = 0, timer = null, lastType = '', lastTime = 0, pendType = '';
    const snap = () => { const s = selection(root); return { m: JSON.stringify(read(root)), pos: s && [s.a, s.f], va: root.dataset.va || '' }; };
    function record() {
      clearTimeout(timer); timer = null;
      const now = snap();
      if (now.m === hist[at].m && now.va === hist[at].va) { hist[at].pos = now.pos; return; }
      const t = Date.now();
      // Typing in one go is one step.
      if (pendType && pendType === lastType && t - lastTime < 900 && at === hist.length - 1 && at > 0) hist[at] = now;
      else { hist.length = at + 1; hist.push(now); if (hist.length > 150) hist.shift(); at = hist.length - 1; }
      lastType = pendType; lastTime = t; pendType = '';
    }
    function go(dir) {
      if (timer) record();
      if (!hist[at + dir]) return;
      const where = dir < 0 ? hist[at].pos : null;
      at += dir;
      lastType = '';
      const h = hist[at];
      render(root, JSON.parse(h.m));
      root.dataset.va = h.va;
      const p = h.pos || where;
      if (p) select(root, ...p);
      changed();
    }
    const changed = () => { ours = true; root.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'tally' })); ours = false; };
    /** Show a changed model, as one undo step. */
    function apply(m, a, f) {
      if (timer) record();
      render(root, clean(m));
      if (a) select(root, a, f);
      pendType = '';
      record();
      changed();
    }

    /** The browser can leave odd pieces behind (merged blocks, stray tags): put them right. */
    function tidy(force) {
      const kids = [...root.childNodes];
      const ok = !force && kids.length % 2 === 1 && kids.every((k, i) => (i % 2 ? k.tagName === 'TABLE' : k.tagName === 'DIV' && k.className === 'rt-seg'))
        && !root.querySelector('.rt-seg :not(b,strong,i,em,u,s,strike,font,span,br,.rt-al), .rt-al .rt-al, .rt-al:empty, td :not(b,strong,i,em,u,s,strike,font,span,br)')
        && [...root.querySelectorAll('.rt-al')].every((d) => (!d.nextSibling || d.textContent.endsWith('\n')) && (!d.previousSibling || d.previousSibling.textContent.endsWith('\n')))
        && [...root.querySelectorAll('table')].every((t) => { const n = t.querySelectorAll('col').length; return t.rows.length && [...t.rows].every((r) => r.cells.length === n); });
      if (ok) return;
      const sel = getSelection(), MARK = '\ue000';
      if (sel.rangeCount && root.contains(sel.focusNode)) {
        const r = doc.createRange();
        r.setStart(sel.focusNode, sel.focusOffset);
        r.insertNode(doc.createTextNode(MARK));
      }
      const m = read(root);
      let pos = null;
      locs(m).forEach((l, i) => {
        const x = runsText(getRuns(m, l)).indexOf(MARK);
        if (x >= 0) { pos = [i, x]; setRuns(m, l, [...sliceRuns(getRuns(m, l), 0, x), ...sliceRuns(getRuns(m, l), x + 1)]); }
      });
      render(root, m);
      if (pos) select(root, pos);
    }

    root.addEventListener('input', (e) => {
      if (ours) return;
      if (e.isComposing) return;
      tidy(e.inputType === 'insertFromDrop');
      pendType = /^insertText|^deleteContent/.test(e.inputType) ? e.inputType : '';
      clearTimeout(timer);
      timer = setTimeout(record, 0); // an autocorrect or a new bullet is several edits at once: one step
    });
    root.addEventListener('compositionend', () => { clearTimeout(timer); timer = setTimeout(() => { tidy(); record(); }, 0); });

    // ----- Picking several cells: dragging from one cell to another picks the box between them -----
    /** The picked cells { b, r0, r1, c0, c1 }, or null when the selection isn't cell to cell in one table. */
    function picked(s = selection(root)) {
      if (!s || s.lo[0] === s.hi[0]) return null;
      const all = scopesOf(root), A = all[s.a[0]], F = all[s.f[0]], t = A.closest('table');
      if (!t || t !== F.closest('table')) return null;
      const r = [A.parentElement.rowIndex, F.parentElement.rowIndex], c = [A.cellIndex, F.cellIndex];
      return { b: [...root.children].indexOf(t), r0: Math.min(...r), r1: Math.max(...r), c0: Math.min(...c), c1: Math.max(...c) };
    }
    /** The picked cells, or the one the cursor is in. */
    function cellsHere() {
      const g = picked(), at = g ? null : cellAt();
      return g || (at && { b: at.b, r0: at.r, r1: at.r, c0: at.c, c1: at.c });
    }
    const onSelection = () => {
      if (!root.isConnected) { if (shown) doc.removeEventListener('selectionchange', onSelection); return; }
      shown = true;
      const g = picked();
      root.classList.toggle('rt-picking', !!g);
      for (const td of root.querySelectorAll('td.rt-picked')) td.classList.remove('rt-picked');
      if (g) eachCell(g, (r, c) => root.children[g.b].rows[r].cells[c].classList.add('rt-picked'));
    };
    let shown = false;
    doc.addEventListener('selectionchange', onSelection);
    /** Delete what's selected from m (picked cells are emptied). Returns the caret's place. */
    const overLines = (s) => { const el = scopesOf(root)[s.lo[0]]; return el.querySelector('.rt-al') && el.textContent.slice(s.lo[1], s.hi[1]).includes('\n'); };
    const ownCut = (s) => s.lo[0] !== s.hi[0] || overLines(s);
    function cutOut(m, s) {
      const g = picked(s);
      if (!g) return cut(m, s.lo, s.hi);
      eachCell(g, (r, c) => { m[g.b].rows[r][c] = []; });
      return [scopeIndex(m, g.b, g.r0, g.c0), 0];
    }

    /** A selection that runs over more than one block or cell is deleted here, not by the browser. */
    function cutAcross() {
      const s = selection(root);
      if (!s || !ownCut(s)) return false;
      const m = read(root);
      apply(m, cutOut(m, s));
      return true;
    }
    root.addEventListener('beforeinput', (e) => {
      const t = e.inputType;
      if (t === 'historyUndo' || t === 'historyRedo') { e.preventDefault(); go(t === 'historyUndo' ? -1 : 1); return; }
      if (/^format/.test(t) && !/^format(Bold|Italic|Underline|StrikeThrough|Remove)/.test(t)) { e.preventDefault(); return; }
      if (/^insert(OrderedList|UnorderedList|HorizontalRule|Link)/.test(t)) { e.preventDefault(); return; }
      const s = selection(root);
      if (!s) return;
      if (ownCut(s)) {
        if (!/^(delete|insert)/.test(t) || t === 'insertFromDrop' || t === 'deleteByDrag') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        cutAcross();
        if (t === 'insertText' && e.data) doc.execCommand('insertText', false, e.data);
        else if (t === 'insertParagraph' || t === 'insertLineBreak') doc.execCommand('insertLineBreak');
        return;
      }
      if (t === 'insertParagraph') { e.preventDefault(); doc.execCommand('insertLineBreak'); return; }
      if (s.lo[1] !== s.hi[1] || !/^delete/.test(t)) return;
      // At the very start or end of a block: never pull a table apart, step into it instead.
      const all = scopesOf(root), el = all[s.lo[0]];
      const back = /Backward/.test(t), all_ = el.textContent;
      // Joining lines where one is centered or on the right: done in the note's data, the browser would leave pieces.
      if (el.querySelector('.rt-al')) {
        const x = back ? s.lo[1] - 1 : s.lo[1];
        if (all_[x] === '\n' && (back || x < all_.length - 1)) {
          e.preventDefault();
          const m = read(root);
          apply(m, cut(m, [s.lo[0], x], [s.lo[0], x + 1]));
          return;
        }
      }
      const end = el.textContent.replace(/\n$/, '').length;
      if (back && s.lo[1] === 0) {
        e.preventDefault();
        if (el.tagName !== 'TD' && s.lo[0] > 0) select(root, [s.lo[0] - 1, all[s.lo[0] - 1].textContent.length]);
      } else if (/Forward/.test(t) && s.lo[1] >= end && el.textContent.length <= end + 1 && !(s.lo[1] < el.textContent.length && el.textContent.length > end + 1)) {
        e.preventDefault();
        if (el.tagName !== 'TD' && all[s.lo[0] + 1]) select(root, [s.lo[0] + 1, 0]);
      }
    });

    root.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
      if (mod && !e.altKey) {
        if (key === 'z') { e.preventDefault(); e.stopPropagation(); go(e.shiftKey ? 1 : -1); }
        else if (key === 'y') { e.preventDefault(); e.stopPropagation(); go(1); }
        else if (key === 'x' && e.shiftKey) { e.preventDefault(); e.stopPropagation(); format('strikeThrough'); }
        else if ('biu'.includes(key) && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); format({ b: 'bold', i: 'italic', u: 'underline' }[key]); }
        return;
      }
      if (e.altKey) return;
      if (e.key === 'Enter') cutAcross();
      else if (e.key === 'Tab') {
        const cell = cellAt();
        if (!cell) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const i = selection(root).f[0] + (e.shiftKey ? -1 : 1), next = scopesOf(root)[i];
        if (next && next.tagName === 'TD' && next.closest('table') === cell.td.closest('table')) select(root, [i, 0], [i, next.textContent.length]);
        else if (!e.shiftKey) table('rowBelow', 0); // Tab in the last cell: a new row
      }
    });

    // ----- Copy and paste -----
    function toClipboard(e, remove) {
      const s = selection(root);
      if (!s || (s.lo[0] === s.hi[0] && s.lo[1] === s.hi[1])) return;
      e.preventDefault();
      const g = picked(s), m = read(root), box = make('div');
      // Picked cells: the box of them, whole, whichever way it was dragged.
      const part = g ? copyOf(m, [scopeIndex(m, g.b, g.r0, g.c0), 0], [scopeIndex(m, g.b, g.r1, g.c1), 0]) : copyOf(m, s.lo, s.hi);
      render(box, part);
      box.setAttribute('data-tally', JSON.stringify(part));
      for (const t of box.querySelectorAll('table')) { t.setAttribute('border', '1'); t.style.borderCollapse = 'collapse'; }
      const w = doc.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [];
      while (w.nextNode()) nodes.push(w.currentNode);
      for (const n of nodes) if (n.data.includes('\n')) n.replaceWith(...n.data.split('\n').flatMap((x, i) => (i ? [make('br'), x] : [x])));
      e.clipboardData.setData('text/html', box.outerHTML);
      e.clipboardData.setData('text/plain', plain(part).replace(/^\n|\n$/g, ''));
      if (remove) apply(m, cutOut(m, s));
    }
    root.addEventListener('copy', (e) => toClipboard(e, false));
    root.addEventListener('cut', (e) => toClipboard(e, true));
    function fromHtml(html) {
      const d = new DOMParser().parseFromString(html, 'text/html'); // never runs anything in it
      const own = d.querySelector('[data-tally]');
      if (own) { try { return clean(JSON.parse(own.getAttribute('data-tally'))); } catch { /* read it like any page */ } }
      const m = clean(readBlocks(d.body, true));
      // Columns of a pasted table share the note's width.
      const room = root.clientWidth - 60;
      for (const b of m) if (isTable(b)) b.w = b.w.map(() => clamp(Math.min(COL_W * 1.3, room / b.w.length), 70, MAX_W));
      return m;
    }
    root.addEventListener('paste', (e) => {
      e.preventDefault();
      const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
      let add = html ? fromHtml(html) : null;
      if (!add || !isRich(add)) add = text ? fromText(text) : add;
      if (!add || !plain(add)) return;
      pasteModel(add);
    });
    function pasteModel(add) {
      const s = selection(root);
      if (!s) return;
      if (add.length === 1 && !isRich(add) && !plain(add).includes('\n')) { // a few plain words: they take the look around them
        cutAcross();
        doc.execCommand('insertText', false, plain(add));
        return;
      }
      const m = read(root), r = insert(m, cutOut(m, s), add);
      apply(r.m, r.pos);
    }

    // ----- Formatting -----
    const MARK_OF = { bold: 'b', italic: 'i', underline: 'u', strikeThrough: 's', foreColor: 'c', fontSize: 'z' };
    /** The same look for all the text in the picked cells. */
    function formatCells(g, key, val) {
      const s = selection(root), m = read(root), t = m[g.b], runs = [];
      eachCell(g, (r, c) => runs.push(...t.rows[r][c]));
      const v = 'bius'.includes(key) ? (runs.length && runs.every((x) => marksOf(x)[key]) ? 0 : 1) : val === AUTO ? null : val;
      eachCell(g, (r, c) => { t.rows[r][c] = t.rows[r][c].map((x) => makeRun(textOf(x), { ...marksOf(x), [key]: v })); });
      apply(m, s.a, s.f);
    }
    /** Color the picked cells (or the one the cursor is in); null takes it off. */
    function fill(hex) {
      const g = cellsHere(), s = selection(root);
      if (!g) return;
      const m = read(root), t = fills(m[g.b]);
      eachCell(g, (r, c) => { t.f[r][c] = hex || 0; });
      apply(m, s.a, s.f);
    }
    /** Side to side: 'c', 'r' or null (left), for the cells here or the selected lines. */
    function align(how) {
      const s = selection(root), g = cellsHere();
      if (!s) return;
      const m = read(root);
      if (g) { const t = fills(m[g.b]); eachCell(g, (r, c) => { t.x[r][c] = how || 0; }); return apply(m, s.a, s.f); }
      const L = locs(m);
      for (let i = s.lo[0]; i <= s.hi[0]; i++) {
        const l = L[i], runs = getRuns(m, l);
        if (l.r !== undefined) { fills(m[l.b]).x[l.r][l.c] = how || 0; continue; }
        setRuns(m, l, alignLines(runs, i === s.lo[0] ? s.lo[1] : 0, i === s.hi[0] ? s.hi[1] : Infinity, how));
      }
      apply(m, s.a, s.f);
      // An empty last line has no text to carry it yet: set the line itself, and what's typed takes it.
      const el = scopesOf(root)[s.f[0]], t = el.textContent, br = el.querySelector('br');
      if (s.f[1] < t.length || (t && !t.endsWith('\n')) || !br) return;
      const box = how ? alignBox(how) : null;
      br.remove();
      if (box) { box.append(br); el.append(box); } else el.append(br);
      getSelection().collapse(box || el, box ? 0 : el.childNodes.length - 1);
    }
    /** Up and down: 'm', 'b' or null (top), for the cells here, or the whole note outside a table. */
    function valign(how) {
      const s = selection(root), g = cellsHere();
      if (g) { const m = read(root), t = fills(m[g.b]); eachCell(g, (r, c) => { t.y[r][c] = how || 0; }); return apply(m, s.a, s.f); }
      if (timer) record();
      root.dataset.va = how || '';
      record();
      changed();
    }
    function format(cmd, val) {
      const g = picked();
      if (g) { if (MARK_OF[cmd]) formatCells(g, MARK_OF[cmd], val); return; }
      doc.execCommand('styleWithCSS', false, false);
      const sel = getSelection(), here = sel.isCollapsed && sel.rangeCount ? selection(root) : null;
      doc.execCommand(cmd, false, val);
      if (!here) return;
      // Nothing selected: it's for what's typed next. Remember it, in case the word before gets autocorrected first.
      if (next && String(next.at) === String(here.f)) next.list.push([cmd, val]); else next = { at: here.f, list: [[cmd, val]] };
    }
    let next = null;
    /** The look chosen for what's typed next, when the cursor is still where it was chosen (or null). */
    const nextLook = () => { const s = next && selection(root); return s && String(next.at) === String(s.f) ? next.list : null; };
    const setLook = (list) => { doc.execCommand('styleWithCSS', false, false); for (const [cmd, val] of list) doc.execCommand(cmd, false, val); next = null; };
    const color = (hex) => format('foreColor', hex || AUTO);
    /** Highlights the selected text; with several cells picked, or just the cursor in one, the cells. */
    const highlight = (hex) => (picked() || (cellAt() && getSelection().isCollapsed) ? fill(hex) : highlightText(hex));
    const highlightText = (hex) => format('hiliteColor', hex ? hex + HL_ALPHA : 'transparent');
    const size = (z) => format('fontSize', z);
    function clear() {
      const s = selection(root);
      if (!s) return;
      if (s.lo[0] === s.hi[0] && s.lo[1] === s.hi[1]) { // nothing selected: what's typed next is plain
        for (const c of ['bold', 'italic', 'underline', 'strikeThrough']) if (doc.queryCommandState(c)) format(c);
        color(null); highlightText(null); size(3);
        return;
      }
      const m = read(root), L = locs(m), g = picked(s);
      if (g) {
        const t = fills(m[g.b]);
        eachCell(g, (r, c) => { t.rows[r][c] = [runsText(t.rows[r][c])]; t.f[r][c] = t.x[r][c] = t.y[r][c] = 0; });
        apply(m, s.a, s.f);
        return;
      }
      for (let i = s.lo[0]; i <= s.hi[0]; i++) {
        const runs = getRuns(m, L[i]), a = i === s.lo[0] ? s.lo[1] : 0, b = i === s.hi[0] ? s.hi[1] : Infinity;
        setRuns(m, L[i], [...sliceRuns(runs, 0, a), runsText(sliceRuns(runs, a, b)), ...sliceRuns(runs, b)]);
      }
      apply(m, s.a, s.f);
    }
    /** How the text at the cursor looks, for the toolbar. */
    function look() {
      const sel = getSelection(), q = (c) => { try { return doc.queryCommandState(c); } catch { return false; } };
      const out = { b: q('bold'), i: q('italic'), u: q('underline'), s: q('strikeThrough'), c: null, h: null, z: 3, table: cellAt() };
      const chain = [];
      let n = sel.focusNode;
      // At the edge of a selection, look at the text inside it.
      if (!sel.isCollapsed && sel.rangeCount) { const r = sel.getRangeAt(0); n = r.startContainer.nodeType === 3 && r.startOffset === r.startContainer.data.length ? nextText(r.startContainer) || n : r.startContainer; }
      for (; n && n !== root; n = n.parentNode) if (n.nodeType === 1) chain.unshift(n);
      let k = {};
      for (const el of chain) k = elMarks(el, k, false);
      const bg = out.table && parseColor(out.table.td.style.backgroundColor), cell = bg ? bg.hex : null;
      return Object.assign(out, { c: k.c || null, h: (out.table && (picked() || sel.isCollapsed) ? cell : k.h) || null, fill: cell, z: k.z || 3,
        a: (out.table ? keyOf(CSS_X, out.table.td.style.textAlign) : k.a) || null,
        v: (out.table ? keyOf(CSS_Y, out.table.td.style.verticalAlign) : root.dataset.va) || null });
    }
    function nextText(node) {
      const w = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      w.currentNode = node;
      return w.nextNode();
    }

    // ----- Tables -----
    function cellAt() {
      const sel = getSelection();
      const s = sel.rangeCount && root.contains(sel.focusNode) ? scopeAt(root, sel.focusNode) : null;
      if (!s || s.tagName !== 'TD') return null;
      const t = s.closest('table');
      return { td: s, r: s.parentElement.rowIndex, c: s.cellIndex, b: [...root.children].indexOf(t), head: t.classList.contains('head') };
    }
    /** Change the table the cursor is in; `col` puts the cursor in that column after. */
    function table(op, col) {
      const cell = cellsHere();
      if (!cell) return;
      const m = read(root), t = fills(m[cell.b]), where = TABLE_OPS[op](t, cell);
      if (where) return apply(m, [scopeIndex(m, cell.b, where[0], col ?? where[1]), 0]);
      // The table is gone: the text above and below it becomes one block again.
      const above = runsText(m[cell.b - 1]).length;
      const [x, y] = [m[cell.b - 1], m[cell.b + 1]];
      m.splice(cell.b - 1, 3, x.length && y.length ? [...x, '\n', ...y] : x.length ? x : y);
      apply(m, [scopeIndex(m, cell.b - 1), above]);
    }
    function addTable(rows, cols) {
      const s = selection(root);
      if (!s || cellAt()) return;
      const st = getComputedStyle(root), room = root.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 4;
      const w = Math.max(60, Math.min(180, room / cols));
      const t = { w: Array(cols).fill(w), h: [], rows: Array.from({ length: rows }, () => Array.from({ length: cols }, () => [])) };
      const m = read(root);
      // With the cursor partway through a line, the table goes under that line.
      const l = locs(m)[s.hi[0]], txt = runsText(getRuns(m, l)), nl = txt.indexOf('\n', s.hi[1]);
      const r = insert(m, [s.hi[0], nl < 0 ? txt.length : nl], clean([t]));
      apply(r.m, [scopeIndex(r.m, r.first, 0, 0), 0]);
    }

    // Drag a line of the table to size its columns and rows.
    let drag = null;
    function edgeAt(e) {
      const td = e.target.closest && e.target.closest('td');
      if (!td || !root.contains(td)) return null;
      const b = td.getBoundingClientRect(), tr = td.parentElement, t = td.closest('table');
      if (b.right - e.clientX < 6) return { t, td, col: td.cellIndex };
      if (e.clientX - b.left < 4 && td.cellIndex) return { t, td, col: td.cellIndex - 1 };
      if (b.bottom - e.clientY < 5) return { t, td, row: tr.rowIndex };
      if (e.clientY - b.top < 3 && tr.rowIndex) return { t, td, row: tr.rowIndex - 1 };
      return null;
    }
    root.addEventListener('mousemove', (e) => {
      if (drag) return;
      const g = e.buttons ? null : edgeAt(e);
      root.classList.toggle('rt-col', !!g && g.col !== undefined);
      root.classList.toggle('rt-row', !!g && g.row !== undefined);
    });
    // Pressing on picked cells starts a new pick; it doesn't drag their text somewhere else.
    root.addEventListener('dragstart', (e) => { if (picked()) e.preventDefault(); });
    root.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !e.shiftKey && picked() && e.target.closest('td') && !edgeAt(e)) getSelection().removeAllRanges();
      const g = e.button === 0 && edgeAt(e);
      if (!g) return;
      e.preventDefault(); // keep the cursor where it is
      if (timer) record();
      const cols = [...g.t.querySelectorAll('col')], tr = g.t.rows[g.row];
      drag = { ...g, cols, tr, x: e.clientX, y: e.clientY, w: g.col !== undefined && parseFloat(cols[g.col].style.width), h: tr && tr.getBoundingClientRect().height };
      let moved = false;
      const move = (ev) => {
        if (!moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 3) return;
        moved = true;
        if (drag.col !== undefined) {
          cols[drag.col].style.width = `${clamp(drag.w + ev.clientX - drag.x, MIN_W, MAX_W)}px`;
          drag.t.style.width = `${cols.reduce((x, c) => x + parseFloat(c.style.width), 0)}px`;
        } else tr.style.height = `${clamp(drag.h + ev.clientY - drag.y, 24, MAX_H)}px`;
      };
      const up = () => {
        doc.removeEventListener('mousemove', move);
        doc.removeEventListener('mouseup', up);
        drag = null;
        if (!moved) { select(root, [scopesOf(root).indexOf(g.td), g.td.textContent.length]); return; } // just a click: the cursor goes in the cell
        pendType = '';
        record();
        changed();
      };
      doc.addEventListener('mousemove', move);
      doc.addEventListener('mouseup', up);
    });

    return { format, color, highlight, fill, align, valign, size, clear, look, table, addTable, nextLook, setLook };
  }

  window.TallyRich = {
    mount, render, read, plain, isRich, forNote, store, body, toMarkdown, clean, fromText,
    selection, select, locs, scopes: scopesOf,
    /** The stretch of text (block or cell) the cursor is in; plain notes are one stretch. */
    scope(root) {
      if (!root.classList.contains('rich')) return root;
      const sel = getSelection();
      return (sel.rangeCount && scopeAt(root, sel.focusNode)) || root.querySelector('.rt-seg') || root;
    },
    /** Split a note's model in two at a place (not inside a table), or null. */
    split(m, at) {
      const l = locs(m)[at[0]];
      if (!l || l.r !== undefined) return null;
      return [clean([...m.slice(0, l.b), sliceRuns(m[l.b], 0, at[1])]), clean([sliceRuns(m[l.b], at[1]), ...m.slice(l.b + 1)])];
    },
    /** Drop empty lines at the end (and the start, if asked). */
    trim(m, start) {
      const out = m.slice(), last = out.length - 1;
      if (!isTable(out[last])) out[last] = sliceRuns(out[last], 0, runsText(out[last]).trimEnd().length);
      if (start && !isTable(out[0])) { const t = runsText(out[0]), x = /^(?:[ \t]*\n)+/.exec(t); if (x) out[0] = sliceRuns(out[0], x[0].length); }
      return clean(out);
    },
  };
})();
