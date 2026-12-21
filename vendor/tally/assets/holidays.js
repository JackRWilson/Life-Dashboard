/* Tally holidays: which days are holidays, and how they're decorated. Two styles:
   - subtle:  the day's outline drawn thin in the holiday's colors (green with the
              odd red berry on Christmas, tiny lights on Christmas Eve...), plus a
              small icon by the holiday's name;
   - festive: a full garland in the gap around the day (holly and bows, bunting...).

   Each border is an SVG used as a CSS border-image: 12px corner pieces plus a
   36px strip that repeats along every edge. The strip is drawn for the top edge
   (outside at y=0) and turned for the other edges. Pieces marked "upright"
   (hearts, eggs, leaves) are moved but never turned. */
(() => {
  'use strict';

  // ---------- Dates ----------
  const FIXED = {
    '01-01': ['newyear', "New Year's Day"],
    '02-14': ['valentine', "Valentine's Day"],
    '03-17': ['stpatrick', "St. Patrick's Day"],
    '07-04': ['july4', 'Independence Day'],
    '10-31': ['halloween', 'Halloween'],
    '12-24': ['xmaseve', 'Christmas Eve'],
    '12-25': ['christmas', 'Christmas'],
    '12-31': ['nye', "New Year's Eve"],
  };

  function easter(y) { // Anonymous Gregorian algorithm: [month, day]
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1];
  }
  // 4th Thursday of November.
  const thanksgiving = (y) => 1 + ((4 - new Date(y, 10, 1).getDay() + 7) % 7) + 21;

  /** The holiday on a 'YYYY-MM-DD' day: { id, name }, or null. */
  function on(key) {
    const [y, m, d] = key.split('-').map(Number);
    const f = FIXED[key.slice(5)];
    if (f) return { id: f[0], name: f[1] };
    const [em, ed] = easter(y);
    if (m === em && d === ed) return { id: 'easter', name: 'Easter' };
    if (m === 11 && d === thanksgiving(y)) return { id: 'thanksgiving', name: 'Thanksgiving' };
    return null;
  }

  // ---------- Art ----------
  const heart = (s, fill) => `<path transform="scale(${s})" fill="${fill}" d="M0 3.2C-1.2 2.2-4 .4-4-1.6-4-3.1-2.9-4-1.8-4-.9-4-.3-3.4 0-2.8.3-3.4.9-4 1.8-4 2.9-4 4-3.1 4-1.6 4 .4 1.2 2.2 0 3.2z"/>`;
  const star = (r, fill) => {
    const p = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; p.push(`${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`); }
    return `<polygon fill="${fill}" points="${p.join(' ')}"/>`;
  };
  const sparkle = (r, fill) => `<path fill="${fill}" d="M0 ${-r}Q${r * .18} ${-r * .18} ${r} 0Q${r * .18} ${r * .18} 0 ${r}Q${-r * .18} ${r * .18} ${-r} 0Q${-r * .18} ${-r * .18} 0 ${-r}z"/>`;
  const leaf = (rot, fill) => `<path transform="rotate(${rot})" fill="${fill}" d="M0 0Q2.6-3.4 6 0Q2.6 3.4 0 0z"/>`;
  // A holly leaf from (0,0) outwards, with spiky edges and a light vein.
  const holly = (rot) => `<g transform="rotate(${rot})"><path fill="#388e3c" stroke="#1b5e20" stroke-width=".35" d="M0 0l1.1-1.9 1 .9 1.1-1.6 1 1 1.6-.9-.3 1.5 1 .9-1 .6.3 1.5-1.6-.9-1 1-1.1-1.6-1 .9z"/><path d="M.4 0H6" stroke="#a5d6a7" stroke-width=".35"/></g>`;
  const shamrock = (fill) => `<g fill="${fill}"><circle cx="0" cy="-2.1" r="1.9"/><circle cx="-1.9" cy=".6" r="1.9"/><circle cx="1.9" cy=".6" r="1.9"/><path d="M0 0q.6 2.4 1.8 3.6" stroke="${fill}" stroke-width=".9" fill="none"/></g>`;
  const egg = (rot, fill, band) => `<g transform="rotate(${rot})"><ellipse rx="3" ry="3.9" fill="${fill}"/><path d="M-2.9 .2q1.45-1.1 2.9 0t2.9 0" stroke="${band}" stroke-width=".9" fill="none"/></g>`;
  const bulb = (fill) => `<g><circle cy="3.4" r="3.4" fill="${fill}" opacity=".25"/><rect x="-.9" y="-.4" width="1.8" height="1.6" rx=".4" fill="#78909c"/><ellipse cy="3.4" rx="1.8" ry="2.5" fill="${fill}"/></g>`;
  const pumpkin = `<g><ellipse rx="3.6" ry="2.8" fill="#ef6c00"/><ellipse rx="1.4" ry="2.8" fill="#f57c00"/><path d="M0-2.6q.2-1.2 1.2-1.6" stroke="#5d4037" stroke-width="1" fill="none"/></g>`;
  const bat = `<path fill="#6a3fa0" d="M0-1.2c.5 0 .8.4 1 1 .9-.9 2.3-1.5 4-1.2-.6.5-.8 1.2-.6 2-.8-.4-1.6-.3-2.2.3-.3-.5-.7-.6-1.1-.4L0 1.6l-1.1-1.1c-.4-.2-.8-.1-1.1.4-.6-.6-1.4-.7-2.2-.3.2-.8 0-1.5-.6-2 1.7-.3 3.1.3 4 1.2.2-.6.5-1 1-1z"/>`;
  const flag = (fill) => `<path d="M-3.4 0h6.8L0 6z" fill="${fill}" stroke="rgba(0,0,0,.18)" stroke-width=".4"/>`;
  const confetti = (x, y, rot, fill, round) => round
    ? `<circle cx="${x}" cy="${y}" r="1" fill="${fill}"/>`
    : `<rect x="${x - 1.4}" y="${y - .6}" width="2.8" height="1.2" rx=".3" fill="${fill}" transform="rotate(${rot} ${x} ${y})"/>`;
  const wave = 'M0 6Q9 3.6 18 6T36 6';
  const flat = 'M0 6H36';

  // line: the garland's path along the strip (a stroke). items: [x, yOffset, svg, upright?].
  // corner: the piece where two edges meet, centered on (0,0).
  const FESTIVE = {
    christmas: {
      // A holly garland: dark pine, pairs of holly leaves, berry clusters, a red bow at each corner.
      line: wave, stroke: '#1b5e20', width: 3.4,
      items: [[8, 0, holly(-150) + holly(-30)], [18, 0, '<g fill="#e53935" stroke="#b71c1c" stroke-width=".4"><circle cx="-1.5" cy="-.7" r="1.6"/><circle cx="1.5" cy="-.7" r="1.6"/><circle cy="1.5" r="1.6"/></g>', true],
        [28, 0, holly(150) + holly(30)]],
      corner: '<g fill="#d32f2f"><ellipse cx="-2.6" cy="-1.2" rx="2.7" ry="1.8" transform="rotate(-25 -2.6 -1.2)"/><ellipse cx="2.6" cy="-1.2" rx="2.7" ry="1.8" transform="rotate(25 2.6 -1.2)"/><path d="M-.7 0L-2.8 5H-1.2L0 2.8 1.2 5H2.8L.7 0z"/></g><circle cy="-.6" r="1.2" fill="#b71c1c"/>',
    },
    xmaseve: {
      line: 'M0 4Q9 7 18 4T36 4', stroke: '#546e7a', width: 1,
      items: [[6, 0, bulb('#e53935')], [18, -1, bulb('#fbc02d')], [30, 0, bulb('#43a047')]],
      corner: bulb('#1e88e5').replace('<g>', '<g transform="translate(0 -3)">'),
    },
    newyear: {
      line: 'M0 6C6 2.5 12 9.5 18 6S30 2.5 36 6', stroke: '#f9a825', width: 1.3,
      items: [[0, -6, confetti(5, 2.5, 30, '#ec407a') + confetti(11, 9.5, 0, '#42a5f5', true) + confetti(16, 2, -25, '#66bb6a')
        + confetti(23, 10, 50, '#ab47bc') + confetti(29, 3, 0, '#ffa726', true) + confetti(33, 9.5, -40, '#26c6da')]],
      corner: star(4.6, '#fbc02d'),
    },
    nye: {
      line: flat, stroke: 'rgba(249,168,37,.55)', width: .8,
      items: [[6, 0, sparkle(4, '#fbc02d'), true], [15, -2.5, '<circle r=".9" fill="#b0bec5"/>', true], [21, 2.5, sparkle(2.6, '#cfd8dc'), true],
        [30, 0, sparkle(4, '#fbc02d'), true]],
      corner: sparkle(5.6, '#fbc02d'),
    },
    valentine: {
      line: wave, stroke: '#f48fb1', width: 1,
      items: [[6, 0, heart(.95, '#e53935'), true], [18, 0, heart(.7, '#f06292'), true], [30, 0, heart(.95, '#e53935'), true]],
      corner: heart(1.3, '#d81b60'),
    },
    stpatrick: {
      line: wave, stroke: '#43a047', width: 1,
      items: [[8, -.4, shamrock('#2e7d32'), true], [18, 0, '<circle r="1.5" fill="#fbc02d" stroke="#f57f17" stroke-width=".5"/>', true], [28, -.4, shamrock('#43a047'), true]],
      corner: `<g transform="rotate(45)"><circle cy="-2.2" r="2" fill="#2e7d32"/><circle cx="2.2" r="2" fill="#2e7d32"/><circle cy="2.2" r="2" fill="#2e7d32"/><circle cx="-2.2" r="2" fill="#2e7d32"/></g>`,
    },
    easter: {
      line: flat, stroke: '#aed581', width: 1.6,
      items: [[6, 0, egg(-15, '#f8bbd0', '#ec407a'), true], [18, 0, egg(10, '#b3e5fc', '#29b6f6'), true], [30, 0, egg(-8, '#fff59d', '#fbc02d'), true]],
      corner: '<g fill="#fff" stroke="#d7ccc8" stroke-width=".4"><circle cy="-2.6" r="1.8"/><circle cx="2.6" r="1.8"/><circle cy="2.6" r="1.8"/><circle cx="-2.6" r="1.8"/></g><circle r="1.7" fill="#fbc02d"/>',
    },
    july4: {
      line: 'M0 2Q9 4 18 2T36 2', stroke: '#90a4ae', width: .8,
      items: [[6, -4, flag('#e53935')], [18, -4, flag('#f5f5f5')], [30, -4, flag('#1e63d6')]],
      corner: '<g stroke-width="1.1" stroke-linecap="round"><path stroke="#e53935" d="M0-1.8V-4.8M0 1.8V4.8M-1.8 0H-4.8M1.8 0H4.8"/><path stroke="#1e63d6" d="M1.3-1.3L3.4-3.4M-1.3 1.3L-3.4 3.4M-1.3-1.3L-3.4-3.4M1.3 1.3L3.4 3.4"/></g><circle r="1" fill="#fbc02d"/>',
    },
    halloween: {
      line: flat, stroke: 'rgba(120,120,120,.6)', width: .7, dash: '1.5 1.5',
      items: [[9, .4, pumpkin, true], [27, 0, bat, true]],
      corner: '<g stroke="#9e9e9e" stroke-width=".6" fill="none"><path d="M0 0L5.5 0M0 0L0 5.5M0 0L4 4M0 0L-5.5 0M0 0L0 -5.5"/><path d="M2 0Q1.6 1.6 0 2M3.8 0Q3 3 0 3.8M2 0Q1.6-1.6 0-2M0 2Q-1.6 1.6-2 0"/></g><circle cx="2.6" cy="2.6" r="1" fill="#424242"/>',
    },
    thanksgiving: {
      line: wave, stroke: '#8d6e63', width: 1.3,
      items: [[6, 0, leaf(-140, '#ef6c00') + leaf(-40, '#c62828')], [18, 0, leaf(-90, '#f9a825') + leaf(90, '#ef6c00')], [30, 0, leaf(140, '#c62828') + leaf(40, '#f9a825')]],
      // An acorn.
      corner: '<ellipse cy="1" rx="2.6" ry="3.2" fill="#a1887f"/><path d="M-3.2-.6Q0-4 3.2-.6z" fill="#5d4037"/><path d="M0-2.4V-4.2" stroke="#5d4037" stroke-width="1"/>',
    },
  };

  // ---------- Building the border image ----------
  const C = 12, L = 36, N = C * 2 + L; // corner, strip length, whole image
  const EDGES = [ // maps strip coordinates (t along, s out->in) onto each edge
    { tf: `translate(${C} 0)`, at: (t, s) => [C + t, s] },
    { tf: `translate(${N} ${C}) rotate(90)`, at: (t, s) => [N - s, C + t] },
    { tf: `translate(${N - C} ${N}) rotate(180)`, at: (t, s) => [N - C - t, N - s] },
    { tf: `translate(0 ${N - C}) rotate(-90)`, at: (t, s) => [s, N - C - t] },
  ];

  function borderSvg(a) {
    const stroke = (d) => `<path d="${d}" fill="none" stroke="${a.stroke}" stroke-width="${a.width}" stroke-linecap="round"${a.dash ? ` stroke-dasharray="${a.dash}"` : ''}/>`;
    const y0 = a.line === flat || !a.line ? 6 : Number(a.line.match(/^M0 ([\d.]+)/)[1]); // where the line meets the corners
    let out = '';
    for (const e of EDGES) {
      out += `<g transform="${e.tf}">${stroke(a.line)}`;
      for (const [x, dy, art, upright] of a.items) if (!upright) out += `<g transform="translate(${x} ${6 + dy})">${art}</g>`;
      out += '</g>';
      for (const [x, dy, art, upright] of a.items) {
        if (!upright) continue;
        const [px, py] = e.at(x, 6 + dy);
        out += `<g transform="translate(${px} ${py})">${art}</g>`;
      }
    }
    // Corners: join the two lines, then the ornament on top.
    for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [N, 0, -1, 1], [N, N, -1, -1], [0, N, 1, -1]]) {
      const x = cx + sx * y0, y = cy + sy * y0;
      out += stroke(`M${x} ${cy + sy * C}V${y}H${cx + sx * C}`);
      out += `<g transform="translate(${cx + sx * 6} ${cy + sy * 6})">${a.corner}</g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 ${N} ${N}">${out}</svg>`;
  }

  // ---------- Subtle style ----------
  // segs: colors the outline cycles through (one dash each per 36px).
  // dots: small marks on the line, [x along the strip, svg]. Corners are rounded
  // to match the day card, in the first color.
  const dot = (fill, r = 1.3) => `<circle r="${r}" fill="${fill}"/>`;
  const SUBTLE = {
    christmas: { segs: ['#2e7d32'], dots: [[18, dot('#d32f2f', 1.5)]] },
    xmaseve: { segs: ['#90a4ae'], dots: [[6, dot('#e53935')], [18, dot('#fbc02d')], [30, dot('#43a047')]] },
    newyear: { segs: ['#f9a825'], dots: [[12, dot('#ec407a', 1)], [24, dot('#42a5f5', 1)]] },
    nye: { segs: ['#f9a825', '#b0bec5'], dots: [[18, sparkle(2.6, '#f9a825'), true]] },
    valentine: { segs: ['#f06292'], dots: [[18, heart(.42, '#e53935'), true]] },
    stpatrick: { segs: ['#43a047'], dots: [[18, dot('#fbc02d', 1.2)]] },
    easter: { segs: ['#f48fb1', '#81d4fa', '#fdd835'] },
    july4: { segs: ['#e53935', '#1e63d6'] },
    halloween: { segs: ['#ef6c00', '#7e57c2'] },
    thanksgiving: { segs: ['#c62828', '#ef6c00', '#f9a825'] },
  };
  const LINE = 4.5; // the outline sits where the card's own border is (outset 4px)

  function subtleSvg(a) {
    const w = 1.6;
    let out = '';
    for (const e of EDGES) {
      out += `<g transform="${e.tf}">`;
      const n = a.segs.length, step = L / n;
      a.segs.forEach((c, i) => { out += `<path d="M${i * step} ${LINE}H${(i + 1) * step}" stroke="${c}" stroke-width="${w}"/>`; });
      for (const [x, art, upright] of a.dots || []) if (!upright) out += `<g transform="translate(${x} ${LINE})">${art}</g>`;
      out += '</g>';
      for (const [x, art, upright] of a.dots || []) {
        if (!upright) continue;
        const [px, py] = e.at(x, LINE);
        out += `<g transform="translate(${px} ${py})">${art}</g>`;
      }
    }
    // Rounded corners: drawn once for the top left, then mirrored.
    const arc = `<path d="M${LINE} ${C}A${C - LINE} ${C - LINE} 0 0 1 ${C} ${LINE}" fill="none" stroke="${a.segs[0]}" stroke-width="${w}"/>`;
    for (const tf of ['', `translate(${N} 0) scale(-1 1)`, `translate(${N} ${N}) scale(-1 -1)`, `translate(0 ${N}) scale(1 -1)`]) out += `<g transform="${tf}">${arc}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 ${N} ${N}">${out}</svg>`;
  }

  // Small icons shown by the holiday's name (both styles), drawn in -6..6.
  const ICONS = {
    christmas: FESTIVE.christmas.corner,
    xmaseve: bulb('#e53935').replace('<g>', '<g transform="translate(0 -3.4)">'),
    newyear: star(5.4, '#f9a825'),
    nye: sparkle(5.8, '#f9a825'),
    valentine: heart(1.35, '#e53935'),
    stpatrick: FESTIVE.stpatrick.corner,
    easter: egg(-12, '#f8bbd0', '#ec407a').replace('rotate(-12)', 'rotate(-12) scale(1.35)'),
    july4: FESTIVE.july4.corner,
    halloween: pumpkin.replace('<g>', '<g transform="scale(1.35)">'),
    thanksgiving: FESTIVE.thanksgiving.corner,
  };
  /** A small SVG icon for a holiday id, or null. */
  function icon(id) {
    if (!ICONS[id]) return null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '-6 -6 12 12');
    svg.setAttribute('class', 'holiday-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICONS[id];
    return svg;
  }

  const url = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const css = Object.keys(FESTIVE).map((id) =>
    `.day.holiday-festive.holiday-${id}{border-image-source:${url(borderSvg(FESTIVE[id]))}}\n`
    + `.day.holiday-subtle.holiday-${id}{border-image-source:${url(subtleSvg(SUBTLE[id]))}}`).join('\n');
  document.head.append(Object.assign(document.createElement('style'), { id: 'holiday-borders', textContent: css }));

  window.TallyHolidays = { on, icon, easter, thanksgiving, STYLES: ['subtle', 'festive'] };
})();
