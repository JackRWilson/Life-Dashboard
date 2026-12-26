/* Tally buddy: a small character sitting on the bottom bar, above the version
   number. A different one each month. It keeps itself busy with little routines
   (strolls along the bar with stops, waves, scratches its head, stretches, swings
   its legs, turns to look at the tasks) plus at least four specials of its own each
   month (June's beach ball springs a leak; November's turkey goes in disguise).
   The older specials are steps in calmStep; the rest are little scenes in TRICKS.
   More scenes live in buddy-acts.js: extra specials, small idle moments, and what it
   gets up to while you're away (or it just dozes off).
   It has coffee in the morning, a night cap to sleep in, cheers when today's tasks are all done, and holds a sticky note on the
   Notes page. Grab it and it dangles
   from where you hold it (spin it and it swings out); throw it and it flies,
   bounces, flails and gets back up. Click it and it hops. Settings can turn it off. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const G = 1500;           // gravity, px/s²
  const STEP = 1 / 120;     // physics step
  const HIP_Y = 12, LEG = 8, ARM = 10;

  // ---------- Characters ----------
  // Local coordinates: body centre at 0,0, feet at y = 20. Each gives its body
  // markup, where its face goes (x, y, scale), and where the arms and legs join.
  const petals = (cx, cy, r, d, n, fill, stroke) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return `<circle cx="${(cx + Math.cos(t) * d).toFixed(1)}" cy="${(cy + Math.sin(t) * d).toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
  }).join('');
  const rays = (cx, cy, r1, r2, n, fill) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2, w = Math.PI / n * 0.55;
    const p = (a, r) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    return `<path d="M${p(t - w, r1)} L${p(t, r2)} L${p(t + w, r1)}Z" fill="${fill}"/>`;
  }).join('');

  const fan = (cx, cy, d, n, from, to, colors) => Array.from({ length: n }, (_, i) => {
    const deg = from + (to - from) * i / (n - 1), t = deg * Math.PI / 180;
    const fx = (cx + Math.cos(t) * d).toFixed(1), fy = (cy + Math.sin(t) * d).toFixed(1);
    return `<ellipse cx="${fx}" cy="${fy}" rx="3.6" ry="8.5" transform="rotate(${(deg + 90).toFixed(0)} ${fx} ${fy})" fill="${colors[i % colors.length]}" stroke="#7a4a26" stroke-width=".6"/>`;
  }).join('');

  const CHARACTERS = [
    { // January: snowman
      name: 'Snowman', face: [0, -10, 0.8], shoulders: 9, shoulderY: -1, hips: 5, limb: '#7a5536', special: ['sneeze', 'snowball', 'skate', 'ski', 'thaw'],
      hat: `<rect x="-6.5" y="-18.5" width="13" height="2.2" rx="1" fill="#2c2c30"/>
        <rect x="-4.3" y="-25" width="8.6" height="7" rx="1.2" fill="#2c2c30"/>
        <rect x="-4.3" y="-20.4" width="8.6" height="1.5" fill="#d0675f"/>`,
      body: `<circle cx="0" cy="4" r="10" fill="#f4f6fa" stroke="#c3ccd8"/>
        <circle cx="0" cy="-10" r="7.5" fill="#f4f6fa" stroke="#c3ccd8"/>
        <path d="M-6.8 -4.6 Q0 -2 6.8 -4.6 L6.6 -1.8 Q0 0.8 -6.6 -1.8Z" fill="#d0675f"/>
        <path d="M2.5 -2.2 l1.6 7 l2.8 -0.8 l-1.4 -6.6z" fill="#b9534c"/>
        <circle cx="0" cy="3" r="1" fill="#3a3a3f"/><circle cx="0" cy="7.5" r="1" fill="#3a3a3f"/>`,
      extra: `<path d="M0 -9.4 l5.5 1.4 l-5.5 1.1z" fill="#f0913a"/>`,
    },
    { // February: heart
      name: 'Heart', face: [0, -3, 1], shoulders: 14, shoulderY: -3, hips: 3.5, special: ['hearts', 'cupid', 'beat', 'swoon'],
      body: `<path d="M0 14 C-5 9 -16 2 -16 -6 C-16 -13 -9 -16 -4 -14 C-2 -13 -1 -12 0 -10 C1 -12 2 -13 4 -14 C9 -16 16 -13 16 -6 C16 2 5 9 0 14Z" fill="#e8708a" stroke="#c9506b"/>
        <ellipse cx="-9" cy="-8" rx="3" ry="2" fill="#fff" opacity=".35" transform="rotate(-30 -9 -8)"/>`,
    },
    { // March: four-leaf clover
      name: 'Clover', face: [0, -3, 0.85], shoulders: 13, shoulderY: -1, hips: 3, limb: '#3f7f47', special: ['lucky', 'rainbow', 'jig', 'kite'],
      body: `<path d="M0 3 Q1 9 3.5 13" stroke="#43894b" stroke-width="3" fill="none" stroke-linecap="round"/>
        <circle cx="-6.5" cy="-9.5" r="7" fill="#62b06a" stroke="#43894b"/>
        <circle cx="6.5" cy="-9.5" r="7" fill="#62b06a" stroke="#43894b"/>
        <circle cx="-6.5" cy="3.5" r="7" fill="#62b06a" stroke="#43894b"/>
        <circle cx="6.5" cy="3.5" r="7" fill="#62b06a" stroke="#43894b"/>
        <circle cx="0" cy="-3" r="7.5" fill="#62b06a"/>
        <path d="M-10.5 -13.5 l3 3 M10.5 -13.5 l-3 3 M-10.5 7.5 l3 -3 M10.5 7.5 l-3 -3" stroke="#43894b" stroke-width=".9" stroke-linecap="round"/>`,
    },
    { // April: raindrop
      name: 'Raindrop', face: [0, 2, 1], shoulders: 12.5, shoulderY: 1, hips: 5, special: ['puddle', 'umbrella', 'boat', 'zap'],
      body: `<path d="M0 -20 C5 -11 13 -6 13 1 A13 13 0 0 1 -13 1 C-13 -6 -5 -11 0 -20Z" fill="#7cb8e8" stroke="#4f8fc4"/>
        <ellipse cx="-6.5" cy="-3" rx="2" ry="3.5" fill="#fff" opacity=".45" transform="rotate(20 -6.5 -3)"/>`,
    },
    { // May: flower
      name: 'Flower', face: [0, -3, 0.82], shoulders: 13, shoulderY: 0, hips: 3, limb: '#4f8a46', special: ['butterfly', 'bee', 'water', 'petals'],
      body: `<g class="bd-stem"><path d="M0 0 V13" stroke="#4f8a46" stroke-width="2.6" stroke-linecap="round"/><path d="M0 11 q5 -1 6 -5 q-5 0 -6 5z" fill="#62a857" stroke="#4f8a46" stroke-width=".6"/></g>${petals(0, -3, 6, 9, 6, '#f3a6c8', '#d77fa6')}<circle cx="0" cy="-3" r="7.5" fill="#f6d55c" stroke="#d9b43a"/>`,
    },
    { // June: beach ball
      name: 'Beach ball', face: [0, 0, 0.95], shoulders: 12.5, shoulderY: 1, hips: 4.5, special: ['shades', 'surf', 'leak', 'castle'],
      body: `<clipPath id="bd-ball"><circle cx="0" cy="-1" r="13.5"/></clipPath>
        <circle cx="0" cy="-1" r="13.5" fill="#f6d55c"/>
        <g clip-path="url(#bd-ball)">
          <ellipse cx="-12" cy="-1" rx="7.5" ry="16" fill="#e0524f"/>
          <ellipse cx="12" cy="-1" rx="7.5" ry="16" fill="#4f8fd6"/>
        </g>
        <circle cx="0" cy="-1" r="13.5" fill="none" stroke="#00000030"/>
        <circle cx="0" cy="-13.4" r="2" fill="#fbfbf7" stroke="#00000030" stroke-width=".6"/>
        <ellipse cx="-7" cy="-8" rx="2.4" ry="1.4" fill="#fff" opacity=".5" transform="rotate(-35 -7 -8)"/>`,
    },
    { // July: firework
      name: 'Firework', face: [0, 1.5, 0.9], shoulders: 8.5, shoulderY: -1, hips: 4, special: ['fuse', 'launch', 'sparkler', 'burger', 'parade'], wick: [-12.5, 16], // on the left: the sticky note is in its right hand
      body: `<path d="M-6 11 q-5 0 -6.5 5" stroke="#6b4a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <rect x="-8.5" y="-11" width="17" height="24" rx="2.5" fill="#d9434f" stroke="#a92f3a"/>
        <rect x="-8.5" y="-7.5" width="17" height="2.2" fill="#f6d55c"/>
        <rect x="-8.5" y="8.5" width="17" height="2.2" fill="#f6d55c"/>
        <path d="M-9.5 -10.5 L0 -23 L9.5 -10.5Z" fill="#b8323e" stroke="#a92f3a" stroke-linejoin="round"/>
        <path d="M-2.5 -19.7 L0 -23 L2.5 -19.7Z" fill="#f6d55c"/>
        <ellipse cx="-5" cy="0" rx="1.3" ry="5" fill="#fff" opacity=".25"/>`,
    },
    { // August: ice cream cone
      name: 'Ice cream', face: [0, -8, 0.9], shoulders: 10, shoulderY: -5, hips: 2.5, limb: '#a87a45', special: ['melt', 'freeze', 'sprinkles', 'gull'],
      body: `<path d="M-8.5 -2 L8.5 -2 L0 14 Z" fill="#e2b071" stroke="#c08d4f" stroke-linejoin="round"/>
        <path d="M-5 -2 L3 11 M0 -2 L5.5 6 M5 -2 L-3 11 M0 -2 L-5.5 6" stroke="#c08d4f" stroke-width=".8"/>
        <circle cx="0" cy="-8" r="9.5" fill="#f7f0da" stroke="#d8c99b"/>
        <path d="M-9.4 -5 Q-7 -1 -4.5 -3.5 Q-2 0 1 -3 Q4 0.5 6 -3.2 Q8 -1 9.4 -5" fill="#f7f0da" stroke="#d8c99b"/>
        <circle cx="-4" cy="-11" r=".5" fill="#3b2a1e"/><circle cx="3.5" cy="-13" r=".5" fill="#3b2a1e"/><circle cx="5" cy="-7.5" r=".5" fill="#3b2a1e"/>
        <g class="bd-cherry"><circle cx="0" cy="-19" r="2.6" fill="#d9434f"/><path d="M0 -21.5 q1 -3 3 -4" stroke="#5c8a3a" stroke-width="1" fill="none"/></g>`,
    },
    { // September: maple leaf (broad, with big lower lobes)
      name: 'Maple leaf', face: [0, -4, 0.85], shoulders: 10.5, shoulderY: -1, hips: 2.5, limb: '#a8451c', special: ['gust', 'study', 'pile', 'football'],
      body: `<path d="M0 8 L0 14.5" stroke="#a8451c" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M0 -21 L2 -17.5 L4.2 -18.6 L3.6 -12.5 L8 -15.6 L8.4 -12.6 L13.2 -14.6 L12 -10 L16.8 -8.6 L13.6 -6 L15 -3.4 L9.6 -1.6 L14.4 1.4 L12.6 3.6 L14 7.4 L8.2 6.2 L7.2 9.4 L3.2 7.6 L1 8.8 L-1 8.8 L-3.2 7.6 L-7.2 9.4 L-8.2 6.2 L-14 7.4 L-12.6 3.6 L-14.4 1.4 L-9.6 -1.6 L-15 -3.4 L-13.6 -6 L-16.8 -8.6 L-12 -10 L-13.2 -14.6 L-8.4 -12.6 L-8 -15.6 L-3.6 -12.5 L-4.2 -18.6 L-2 -17.5Z" fill="#e8692f" stroke="#b94a1a" stroke-linejoin="round"/>
        <path d="M0 8.5 V1.5 M0 -10.5 V-17.5 M4.2 -2 L15 -8 M-4.2 -2 L-15 -8 M3.2 2.5 L12.6 6.4 M-3.2 2.5 L-12.6 6.4 M8.8 -5 L11.8 -12 M-8.8 -5 L-11.8 -12" stroke="#b94a1a" stroke-width=".8" stroke-linecap="round" fill="none"/>`,
    },
    { // October: pumpkin
      name: 'Pumpkin', face: [0, 1.5, 1], shoulders: 14.5, shoulderY: 0, hips: 5, special: ['glow', 'ghost', 'broom', 'candy'], glowsAtNight: true,
      body: `<path d="M-1 -10 q-1 -5 2 -7 l1.6 1.2 q-2 2 -1 5.8z" fill="#5f8a3a"/>
        <ellipse cx="-7.5" cy="1.5" rx="8" ry="11" fill="#f0913a" stroke="#cf7024"/>
        <ellipse cx="7.5" cy="1.5" rx="8" ry="11" fill="#f0913a" stroke="#cf7024"/>
        <ellipse cx="0" cy="1.5" rx="8" ry="11.5" fill="#f39c45" stroke="#cf7024"/>`,
    },
    { // November: turkey
      name: 'Turkey', face: [0, -1, 0.95], shoulders: 10, shoulderY: 2, hips: 4, limb: '#d98a3a', special: ['gobble', 'disguise', 'pie', 'fork'],
      back: fan(0, 1, 12, 7, -170, -10, ['#c0392b', '#e67e22', '#f1c40f', '#a0522d']),
      body: `<circle cx="0" cy="1" r="10.5" fill="#8b5a33" stroke="#6b4325"/>
        <path d="M-6 6 q6 5 12 0" stroke="#6b4325" stroke-width=".8" fill="none"/>`,
      extra: `<path d="M-1.8 1 L1.8 1 L0 4.2Z" fill="#f0a23a" stroke="#c97f1f" stroke-width=".5" stroke-linejoin="round"/>
        <path d="M1.2 2.4 q2.6 2.4 .6 5.2 q-1.6 -1.4 -.6 -5.2z" fill="#d9434f"/>`,
    },
    { // December: Christmas tree
      name: 'Tree', face: [0, 3, 0.9], shoulders: 11.5, shoulderY: 3, hips: 2.5, limb: '#7a5536', special: ['twinkle', 'santa', 'gift', 'sled'],
      body: `<rect x="-3" y="9" width="6" height="5" fill="#8a5a35"/>
        <path d="M0 -18 L10 -5 L-10 -5Z" fill="#3f9a5a" stroke="#2e7a44" stroke-linejoin="round"/>
        <path d="M0 -11 L13 2.5 L-13 2.5Z" fill="#3f9a5a" stroke="#2e7a44" stroke-linejoin="round"/>
        <path d="M0 -3 L15.5 11 L-15.5 11Z" fill="#3f9a5a" stroke="#2e7a44" stroke-linejoin="round"/>
        <path class="bd-star" d="M0 -24.5 l1.6 3.4 3.7 .4 -2.8 2.5 .8 3.7 -3.3 -1.9 -3.3 1.9 .8 -3.7 -2.8 -2.5 3.7 -.4z" fill="#f6d55c" stroke="#d9b43a" stroke-width=".7"/>
        <circle class="bd-orn" cx="-10" cy="9" r="1.6" fill="#d9434f"/><circle class="bd-orn" cx="10" cy="9" r="1.6" fill="#f6d55c"/>
        <circle class="bd-orn" cx="-4.5" cy="-7.5" r="1.4" fill="#6fb3e0"/><circle class="bd-orn" cx="5" cy="-1" r="1.4" fill="#d9434f"/>`,
    },
  ];

  // Points used to find where the character touches the floor and walls.
  const HULL = [[-15, 0], [15, 0], [0, -19], [-5, 20], [5, 20], [-11, 13], [11, 13], [-11, -13], [11, -13]];

  // ---------- Faces ----------
  const FACES = {
    normal: `<g class="bd-eyes"><ellipse cx="-3.3" cy="-1" rx="1.3" ry="1.8"/><ellipse cx="3.3" cy="-1" rx="1.3" ry="1.8"/></g>
      <path d="M-2 2.4 Q0 4.2 2 2.4" class="bd-line"/>`,
    surprised: `<g class="bd-eyes"><circle cx="-3.3" cy="-1.2" r="1.9"/><circle cx="3.3" cy="-1.2" r="1.9"/></g>
      <ellipse cx="0" cy="3.6" rx="1.3" ry="1.7"/>`,
    happy: `<path d="M-4.6 -0.4 Q-3.3 -2.6 -2 -0.4 M2 -0.4 Q3.3 -2.6 4.6 -0.4" class="bd-line"/>
      <path d="M-2.8 1.8 Q0 5.4 2.8 1.8Z"/>`,
    dizzy: `<path d="M-4.5 -2.5 l2.4 2.4 m0 -2.4 l-2.4 2.4 M2.1 -2.5 l2.4 2.4 m0 -2.4 l-2.4 2.4" class="bd-line"/>
      <path d="M-2.5 3 q1.25 -1.2 2.5 0 t2.5 0" class="bd-line"/>`,
    sleep: `<path d="M-4.6 -0.6 Q-3.3 0.8 -2 -0.6 M2 -0.6 Q3.3 0.8 4.6 -0.6" class="bd-line"/><path d="M-1.2 3 h2.4" class="bd-line"/>`,
    yawn: `<path d="M-4.6 -1 h2.6 M2 -1 h2.6" class="bd-line"/><ellipse cx="0" cy="3.4" rx="1.8" ry="2.4"/>`,
    oof: `<path d="M-4.6 -1.8 l2.6 1 M4.6 -1.8 l-2.6 1" class="bd-line"/><circle cx="-3.3" cy="0" r=".9"/><circle cx="3.3" cy="0" r=".9"/>
      <path d="M-2 3.6 Q0 2.2 2 3.6" class="bd-line"/>`,
    sad: `<g class="bd-eyes"><ellipse cx="-3.3" cy="-.6" rx="1.2" ry="1.6"/><ellipse cx="3.3" cy="-.6" rx="1.2" ry="1.6"/></g>
      <path d="M-5 -2.8 l2.4 -1 M5 -2.8 l-2.4 -1 M-2 4.2 Q0 2 2 4.2" class="bd-line"/>`,
    love: `<path d="M-3.3 1.2 q-3.6 -2.4 -2 -4 q1.4 -.9 2 .8 q.6 -1.7 2 -.8 q1.6 1.6 -2 4z M3.3 1.2 q-3.6 -2.4 -2 -4 q1.4 -.9 2 .8 q.6 -1.7 2 -.8 q1.6 1.6 -2 4z" fill="#c2183c"/>
      <path d="M-2.4 2.6 Q0 5.6 2.4 2.6Z"/>`,
    wink: `<g class="bd-eyes"><ellipse cx="-3.3" cy="-1" rx="1.3" ry="1.8"/></g><path d="M2 -1 Q3.3 -2.2 4.6 -1 M-2 2.2 Q.6 4.6 2.6 1.8" class="bd-line"/>`,
    tongue: `<path d="M-4.6 -0.4 Q-3.3 -2.6 -2 -0.4 M2 -0.4 Q3.3 -2.6 4.6 -0.4 M-2.8 2 Q0 3.4 2.8 2" class="bd-line"/>
      <path d="M-.2 2.8 h2.6 v1.6 q-1.3 2 -2.6 0z" fill="#e8708a"/>`,
  };


  // ---------- Build ----------
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'buddy');
  svg.setAttribute('viewBox', '-40 -40 80 80');
  svg.setAttribute('aria-hidden', 'true');
  const LEG_SVG = `<g class="bd-leg-in"><line class="bd-limb" x1="0" y1="0" x2="0" y2="${LEG - 1.5}"/><ellipse class="bd-hand" cx="0" cy="${LEG - 1}" rx="2.2" ry="1.3"/></g>`;
  const ARM_SVG = `<line class="bd-limb" x1="0" y1="0" x2="0" y2="${ARM}"/><circle class="bd-hand" cx="0" cy="${ARM}" r="1.7"/>`;
  // Things it can hold: a coffee mug or a sticky note in the right hand. On the
  // Notes page in the morning the sticky takes the right hand and the mug moves
  // to the left one.
  const MUG_SVG = (cls) => `<g class="bd-prop ${cls}"><rect x="-2.7" y="-1" width="5.4" height="6" rx=".9" fill="#f4f1ea" stroke="#b9b2a6" stroke-width=".6"/>
      <path d="M2.7 .4 q2.3 0 2.3 1.9 q0 1.9 -2.3 1.9" stroke="#b9b2a6" stroke-width="1" fill="none"/><rect x="-2.2" y="-.6" width="4.4" height="1.1" fill="#6b4a2b"/></g>`;
  const PROPS_SVG = `${MUG_SVG('bd-mug')}
    <g class="bd-prop bd-sticky"><rect x="-3.4" y="-1.6" width="6.8" height="6.8" rx=".6" fill="#f6e27a" stroke="#d9c04f" stroke-width=".5"/>
      <path d="M-2.2 .6 h4.4 M-2.2 2.3 h3.4" stroke="#b89f3a" stroke-width=".5"/></g>`;
  svg.innerHTML = `<g class="bd-scene-back"></g><g class="bd-root">
      <g class="bd-back"></g>
      <g class="bd-leg">${LEG_SVG}</g><g class="bd-leg">${LEG_SVG}</g>
      <g class="bd-body"></g>
      <g class="bd-top"><g class="bd-hat"></g>
      <g class="bd-face"></g>
      <g class="bd-extra"></g>
      <g class="bd-shades"><path d="M-6.4 -2.8 h5.2 v1.2 q0 2.8 -2.6 2.8 q-2.6 0 -2.6 -2.8z M1.2 -2.8 h5.2 v1.2 q0 2.8 -2.6 2.8 q-2.6 0 -2.6 -2.8z" fill="#1d1d22"/>
        <path d="M-1.4 -2.3 h2.8" stroke="#1d1d22" stroke-width="1"/><path d="M-5.4 -2 h1.6 M2.2 -2 h1.6" stroke="#fff" stroke-width=".6" opacity=".55"/></g>
      <g class="bd-cap"><path d="M-7 0 Q-6 -9 4 -12 Q9 -13 11 -7.5 Q6 -9 7 0Z" fill="#5b6fd0" stroke="#3f4fa8" stroke-width=".6"/>
        <path d="M-3.5 -5.5 Q1 -8.5 5.5 -9.6" stroke="#8fa0ea" stroke-width="1.2" fill="none"/>
        <rect x="-7.6" y="-1.6" width="15.2" height="3.2" rx="1.6" fill="#f4f1ea"/><circle cx="11" cy="-7.5" r="2.1" fill="#f4f1ea"/></g>
      <g class="bd-trick-hat"></g></g><g class="bd-wear"></g>
      <g class="bd-arm">${ARM_SVG}<g class="bd-props-l">${MUG_SVG('bd-mug-l')}</g></g><g class="bd-arm">${ARM_SVG}<g class="bd-props">${PROPS_SVG}</g></g>
      <circle class="bd-hit" cx="0" cy="-1" r="24"/>
    </g><g class="bd-scene-front"></g>`;
  const $ = (s) => svg.querySelector(s);
  const root = $('.bd-root'), bodyG = $('.bd-body'), backG = $('.bd-back'), hatG = $('.bd-hat'), faceG = $('.bd-face');
  const topG = $('.bd-top'), extraG = $('.bd-extra'), shadesG = $('.bd-shades'), capG = $('.bd-cap'), propsG = $('.bd-props'), hit = $('.bd-hit');
  const mugG = $('.bd-mug'), stickyG = $('.bd-sticky'), propsLG = $('.bd-props-l'), mugLG = $('.bd-mug-l');
  const arms = [...svg.querySelectorAll('.bd-arm')], legs = [...svg.querySelectorAll('.bd-leg')];
  // For the month tricks: scenery behind and in front, things worn, held and on its head.
  const sceneBack = $('.bd-scene-back'), sceneFront = $('.bd-scene-front'), wearG = $('.bd-wear'), trickHat = $('.bd-trick-hat');
  const holdG = document.createElementNS(NS, 'g'), holdG2 = document.createElementNS(NS, 'g');
  const legsIn = [...svg.querySelectorAll('.bd-leg-in')];
  // Sparks, smoke, hearts, puddles and butterflies live on their own layer over the page.
  const fxLayer = document.createElementNS(NS, 'svg');
  fxLayer.setAttribute('class', 'buddy-fx');
  fxLayer.setAttribute('aria-hidden', 'true');
  fxLayer.innerHTML = `<ellipse class="bd-puddle" rx="0" ry="0" fill="#7cb8e8" opacity="0"/>
    <g class="bd-fly" style="display:none"><ellipse class="bd-wing" cx="-2.6" cy="0" rx="2.8" ry="3.6" fill="#f2a1c8" stroke="#c76f9c" stroke-width=".5"/>
      <ellipse class="bd-wing" cx="2.6" cy="0" rx="2.8" ry="3.6" fill="#f2a1c8" stroke="#c76f9c" stroke-width=".5"/>
      <ellipse cx="0" cy=".5" rx=".7" ry="3" fill="#5b3b2a"/></g>`;
  const puddleEl = fxLayer.querySelector('.bd-puddle'), flyEl = fxLayer.querySelector('.bd-fly');
  const wings = [...fxLayer.querySelectorAll('.bd-wing')];

  // How the night cap sits on each character: x, y (where the brim goes), tilt, size.
  const CAP = [
    [0, -15.5, -8, 0.95],  // snowman (the top hat comes off for it)
    [0, -12.5, -6, 1.2],   // heart: across both bumps
    [0, -13.5, -6, 1.25],  // clover
    [0, -12, -5, 1.1],     // raindrop: over the tip
    [0, -14.5, -8, 1.05],  // flower: on the top petal
    [0, -11.5, -8, 1.3],   // beach ball
    [0, -14, -5, 1],       // firework: over the cone
    [0, -14.5, -8, 1.05],  // ice cream: over the cherry
    [0, -13.5, -6, 0.95],  // maple leaf: on the top lobe
    [0, -7.5, -6, 1.3],    // pumpkin: over the stem
    [0, -7, -6, 1.05],     // turkey
    [0, -11.5, -5, 1.1],   // tree (the star comes off for it)
  ];

  let ch = CHARACTERS[new Date().getMonth()], month = -1;
  function setMonth(m) {
    if (m === month) return;
    const first = month === -1;
    month = m;
    ch = CHARACTERS[m];
    bodyG.innerHTML = ch.body;
    backG.innerHTML = ch.back || '';
    hatG.innerHTML = ch.hat || '';
    extraG.innerHTML = ch.extra || '';
    svg.style.setProperty('--bd-limb', ch.limb || '');
    const [cx, cy, ct, cs] = CAP[m];
    capSpot = [cx, cy, ct, cs];
    trickHat.setAttribute('transform', `translate(${cx} ${cy}) rotate(${ct}) scale(${cs})`);
    shownFace = null;
    shadesGoal = 0; shadesAmt = 0;
    if (!first) {
      squashV -= 5; setFace('happy', 1); // a new face for a new month
      if (mode === 'calm' && (SPECIALS.includes(act) || trick?.afk)) { plan = []; advance(); }
    }
  }

  // ---------- State ----------
  let x = 0, y = 0, vx = 0, vy = 0, a = 0, w = 0;    // position, velocity, angle, spin
  let mode = 'calm';                                  // calm | held | air | ground | rocket
  let homeX = 0, floor = 0, ready = false, enabled = true;
  let squash = 0, squashV = 0, flail = 0, t = 0, groundT = 0;
  let accX = 0, accY = 0;                             // smoothed acceleration (for limbs)
  const limb = [0, 0, 0, 0], limbV = [0, 0, 0, 0];    // arm L, arm R, leg L, leg R
  let grab = null, played = false;
  let face = 'normal', faceUntil = 0, shownFace = null, blinkAt = 2, dizzy = 0, charUntil = 0;
  let lookX = 0, lookY = 0, mouseX = -1, mouseY = -1;
  // Calm life on the bar: a plan of small steps (walk, pause, wave, sit…).
  let plan = [], act = 'sit', actT = 0, actDur = 6;
  let sit = 1, sitGoal = 1, lean = -0.22, leanGoal = -0.22;
  let mishapAt = 0;                                   // where on this walk it trips or gets blown back (0: nowhere)
  let walking = false, targetX = 0, walkPhase = 0, hopY = 0;
  let swing = 0, swingUntil = 0, swingPhase = 0, turn = 0, twirl = 0, wasNear = false, nearLeftAt = -99;
  let shadesAmt = 0, shadesGoal = 0, shadesUntil = 0;
  let rocketT = 0, rocketDir = 1;
  let hatY = 0, hatVy = 0, hatR = 0, hatW = 0, tail = 0, tailGoal = 0, emitT = 0;
  // prop: what the right hand holds ('mug' | 'sticky' | null); propL: the left hand
  // ('mug' | null). Kept apart so going to the Notes page (sticky) never takes away the coffee.
  // The night cap is only for sleeping: capUp is how far it is from its hands (0) to its
  // head (1), capShow how much of it there is to see.
  let prop = null, propL = null, capUp = 0, capShow = 0, capFrom = 0, capSpot = [0, 0, 0, 1], lastActive = performance.now();

  const SPECIALS = ['unshades', // (buddy-acts.js adds to these)
    ...CHARACTERS.flatMap((c) => c.special)];
  const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function setFace(f, secs = 0) { face = f; faceUntil = secs ? t + secs : 0; }
  /** A point on the body (local coordinates) in page coordinates. */
  const toWorld = (lx, ly) => [x + lx * Math.cos(a) - ly * Math.sin(a), y + lx * Math.sin(a) + ly * Math.cos(a)];
  /** Arm angle that points from a shoulder at (sx, sy) toward (px, py). */
  const aim = (sx, sy, px, py) => Math.atan2(-(px - sx), py - sy);
  /** Shoulders and hips; they tuck in to the stem when the flower loses its petals. */
  const shoulderX = () => ch.shoulders + (1.5 - ch.shoulders) * pose.tuck, shoulderY = () => ch.shoulderY + (7.5 - ch.shoulderY) * pose.tuck;
  const hipX = () => ch.hips * (1 - 0.55 * pose.tuck);
  /** The right hand, in page coordinates. */
  const rightHand = () => toWorld(shoulderX() - Math.sin(limb[1]) * ARM * pose.reach, shoulderY() + Math.cos(limb[1]) * ARM * pose.reach);
  const leftHand = () => toWorld(-shoulderX() - Math.sin(limb[0]) * ARM * pose.reach, shoulderY() + Math.cos(limb[0]) * ARM * pose.reach);
  /** Height of hops at time tt for a list of [start, duration, height]. */
  const hops = (tt, list) => { for (const [s, d, h] of list) if (tt >= s && tt < s + d) { const p = (tt - s) / d; return 4 * h * p * (1 - p); } return 0; };
  const hour = () => new Date().getHours();
  const isNight = () => { const h = hour(); return h >= 21 || h < 5; };
  const isMorning = () => { const h = hour(); return h >= 5 && h < 10; };
  const idleSecs = () => (performance.now() - lastActive) / 1000;
  // What it's standing on: the bar. When the bar moves (a phone's keyboard opening or closing under it), it
  // follows the bar there over a moment instead of jumping in one frame.
  let shownFloor = null;
  const base = () => shownFloor ?? floor;
  function followFloor(dt) {
    if (shownFloor === null || Math.abs(floor - shownFloor) > 2000) { shownFloor = floor; return; }
    shownFloor += (floor - shownFloor) * (1 - Math.exp(-dt * 12));
    if (Math.abs(floor - shownFloor) < 0.5) shownFloor = floor;
  }

  // A page can give it somewhere else to stand (the phone page does):
  // window.TallyBuddyHost = { floor() -> y, home() -> x, page() -> 'notes' | 'calendar' }.
  const host = () => window.TallyBuddyHost || null;
  // The left wall. The bar starts further right when Tally runs beside another app's sidebar.
  let wall = 0;
  function measure() {
    const h = host();
    if (h) { floor = h.floor(); homeX = h.home(); return floor > 0; }
    const bar = document.querySelector('.statusbar'), ver = document.getElementById('app-version');
    if (!bar || !ver) return false;
    const edge = bar.getBoundingClientRect(), r = ver.getBoundingClientRect();
    // A bar that isn't showing (hidden, or mid page change) measures 0 everywhere: that would put the wall at the
    // screen's edge and the floor at its top, and let the buddy wander over a sidebar. It keeps what it had.
    if (!edge.width || !edge.height && !edge.top || !r.width) return false;
    floor = edge.top; wall = Math.max(0, edge.left);
    homeX = r.left + r.width / 2;
    return true;
  }

  /** Stretches of the bar with no buttons under them, so sitting there blocks nothing. */
  function freeSpans() {
    const bar = document.querySelector('.statusbar'), W = window.innerWidth;
    const blocks = host() ? [] : [...bar.querySelectorAll('button, input, select, a')]
      .map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0)
      .map((r) => [r.left - 26, r.right + 26]);
    blocks.push([-1e9, wall + 30], [W - 30, 1e9]);
    blocks.sort((p, q) => p[0] - q[0]);
    const free = [];
    let cur = -1e9;
    for (const [l, r] of blocks) { if (l > cur) free.push([cur, l]); cur = Math.max(cur, r); }
    return free.filter(([l, r]) => r - l > 4);
  }
  /** Anywhere free along the whole bar. */
  function randomFree() {
    const spans = freeSpans(), total = spans.reduce((n, [l, r]) => n + r - l, 0);
    let k = Math.random() * total;
    for (const [l, r] of spans) { if (k <= r - l) return l + k; k -= r - l; }
    return homeX;
  }
  function nearestFree(x0) {
    let best = homeX, bestD = Math.abs(x0 - homeX);
    for (const [l, r] of freeSpans()) {
      const c = Math.min(Math.max(x0, l + 2), r - 2), d = Math.abs(c - x0);
      if (d < bestD) { best = c; bestD = d; }
    }
    return best;
  }
  /** A free spot a good stroll away (150–650px), or anywhere free if none. */
  function strollSpot(from) {
    for (let i = 0; i < 12; i++) {
      const c = from + (Math.random() < 0.5 ? -1 : 1) * rand(150, 650);
      const f = nearestFree(c);
      if (Math.abs(f - c) < 2 && Math.abs(f - from) > 40) return f;
    }
    return nearestFree(from + rand(-300, 300));
  }

  /** A free spot well away from here, a different one each time. */
  function elsewhere() {
    const least = Math.min(160, window.innerWidth * 0.25);
    for (let i = 0; i < 20; i++) { const f = randomFree(); if (Math.abs(f - x) > least) return f; }
    return nearestFree(x);
  }

  // Extents of the rotated character, relative to its centre.
  function extents() {
    const c = Math.cos(a), s = Math.sin(a);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [lx, ly] of HULL) {
      const px = lx * c - ly * s, py = lx * s + ly * c;
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    return { minX, maxX, minY, maxY };
  }

  /** What it holds or wears right now: depends on the page, the time and the day. */
  let propOverride;
  function timeProp() {
    const h = hour(), weekend = [0, 6].includes(new Date().getDay());
    return isMorning() && !(weekend && h < 9) ? 'mug' : null; // sleeping in on weekends
  }
  function chooseProps() {
    let time = propOverride !== undefined ? propOverride : timeProp();
    const notes = (host() ? host().page() : document.body.dataset.page) === 'notes' || time === 'sticky';
    if (time === 'sticky') time = null;
    prop = notes ? 'sticky' : time === 'mug' ? 'mug' : null;
    propL = notes && time === 'mug' ? 'mug' : null;
  }
  const hasMug = () => prop === 'mug' || propL === 'mug';

  // ---------- Particles ----------
  const SHAPES = {
    heart: 'M0 1.7 C-.7 1.1 -2 .3 -2 -.6 C-2 -1.6 -.8 -1.9 0 -.9 C.8 -1.9 2 -1.6 2 -.6 C2 .3 .7 1.1 0 1.7Z',
    twinkle: 'M0 -2 L.45 -.45 L2 0 L.45 .45 L0 2 L-.45 .45 L-2 0 L-.45 -.45Z',
    leaf: 'M-2 0 Q0 -1.5 2 0 Q0 1.5 -2 0Z',
    confetti: 'M-1 -.6 h2 v1.2 h-2z',
  };
  const parts = [];
  function emit(px, py, pvx, pvy, life, r, color, kind = 'spark', txt = 'z') {
    if (parts.length > 300) return;
    let n;
    if (SHAPES[kind]) { n = document.createElementNS(NS, 'path'); n.setAttribute('d', SHAPES[kind]); }
    else if (kind === 'z' || kind === 'word') { n = document.createElementNS(NS, 'text'); n.textContent = txt; n.setAttribute('class', 'bd-z'); if (kind === 'word') n.setAttribute('text-anchor', 'middle'); }
    else n = document.createElementNS(NS, 'circle');
    n.setAttribute('fill', color);
    fxLayer.append(n);
    parts.push({ n, x: px, y: py, vx: pvx, vy: pvy, life, max: life, r, kind, rot: rand(0, 360), spin: rand(-400, 400) });
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { p.n.remove(); parts.splice(i, 1); continue; }
      switch (p.kind) {
        case 'smoke': p.vy -= 25 * dt; p.vx *= 0.98; p.r += 7 * dt; break;
        case 'flash': p.r += 260 * dt; break;
        case 'heart': case 'z': p.vx = Math.sin((p.max - p.life) * 4 + p.rot) * 12 + (p.kind === 'z' ? 10 : 0); p.r += dt * 0.6; break;
        case 'word': p.vy *= 0.985; break;
        case 'snow': p.vx = Math.sin((p.max - p.life) * 3 + p.rot) * 12; break;
        case 'twinkle': p.vx = 0; p.vy = 0; break;
        case 'leaf': p.vy += 60 * dt; p.rot += p.spin * dt; break;
        case 'confetti': p.vy += 380 * dt; p.vx *= 0.97; p.vy *= 0.985; p.rot += p.spin * dt; break;
        default: p.vy += 500 * dt; p.vx *= 0.99;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function drawParts() {
    for (const p of parts) {
      let fade = Math.min(1, p.life / p.max * 1.6);
      if (p.kind === 'smoke') fade *= 0.45; else if (p.kind === 'flash') fade *= 0.5;
      if (p.kind === 'twinkle') fade *= Math.abs(Math.sin((p.max - p.life) * 9));
      if (p.n.tagName === 'circle') {
        p.n.setAttribute('cx', p.x.toFixed(1)); p.n.setAttribute('cy', p.y.toFixed(1)); p.n.setAttribute('r', p.r.toFixed(2));
      } else {
        const rot = p.kind === 'leaf' || p.kind === 'confetti' ? ` rotate(${p.rot.toFixed(0)})` : '';
        p.n.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.r.toFixed(2)})${rot}`);
      }
      p.n.setAttribute('opacity', fade.toFixed(2));
    }
  }
  const SPARK = ['#ffd34d', '#ff9a3c', '#fff3b0'];
  const PARTY = ['#ff4d4d', '#ffd34d', '#4fc3ff', '#7dff8a', '#ff7ad9', '#ffffff', '#ff9a3c'];
  const every = (dt, perSec) => Math.random() < dt * perSec;
  function sparks(dt) { // from the firework's lit wick
    if (!ch.wick || !every(dt, 70)) return;
    const [px, py] = toWorld(...ch.wick);
    emit(px, py, rand(-90, 90), rand(-170, -40), rand(0.2, 0.45), rand(0.6, 1.4), pick(SPARK));
  }
  function puff(px, py, n = 8, color = '#9a9a9a') {
    for (let i = 0; i < n; i++) emit(px + rand(-3, 3), py + rand(-3, 3), rand(-25, 25), rand(-40, -10), rand(0.6, 1.1), rand(1.5, 3), color, 'smoke');
  }
  function boom(px, py) {
    emit(px, py, 0, 0, 0.25, 6, '#fff7d6', 'flash');
    for (let i = 0; i < 70; i++) {
      const ang = Math.random() * Math.PI * 2, sp = rand(140, 560);
      emit(px, py, Math.cos(ang) * sp, Math.sin(ang) * sp, rand(0.6, 1.3), rand(1, 2.3), pick(PARTY));
    }
    puff(px, py, 12);
  }
  function confetti(px, py, n = 30) {
    for (let i = 0; i < n; i++) emit(px, py, rand(-220, 220), rand(-420, -160), rand(1, 1.8), rand(1.1, 1.8), pick(PARTY), 'confetti');
  }
  function splash(px, py) {
    for (let i = 0; i < 9; i++) emit(px + rand(-8, 8), py, rand(-90, 90), rand(-200, -90), rand(0.3, 0.6), rand(0.8, 1.4), '#7cb8e8', 'drop');
  }

  // ---------- Month tricks ----------
  // Little scenes, a few for each month (CHARACTERS[m].special says whose is whose).
  // Scenery is drawn from the spot where it stands: 0,0 is the floor under it, its
  // middle is at 0,-20, and +x is the side with more room (everything is mirrored,
  // arms included, when that's the left). A scene can have:
  //   d     how long it lasts (or a function that works it out, after setting up S)
  //   run   true: it ends up at the far end of the bar; a number: that many px along
  //   sit   stay sitting (otherwise it stands)
  //   back, front   scenery behind / in front of it
  //   wear  on its body (body coordinates)   hold, hold2  in its hands   hat  on its head
  //   go(T, dt, once)  moves things: `pose` for the body, K.name for [data-k=name]
  //   arms(T, to)      [left arm, right arm, left leg, right leg]; gaps stay as they are
  //   gaze(T)          where it looks
  // pose.s is its size: one number, so it always keeps its proportions. pose.sx and
  // pose.sy are for squashing and stretching on purpose, pose.y lifts it (below 0 it
  // sinks: use sink: true to hide what's under the floor), pose.o fades it, pose.twirl
  // turns it round, pose.top moves its head, pose.reach is
  // how long its arms are (1 as usual). Also: way (face the way it was walking),
  // rarity ('uncommon' or 'rare'), afk (for when you're away).
  // S is the trick's own notebook, emptied each time.
  const K = {}, S = {};
  let trick = null, dir = 1, originX = 0;
  let loose = false, tumble = 0;             // crashed out of its own trick (the scenery plays on); 1: flying, 2: has hit something
  let far = 0, rear = 0, tall = 0, D = 0;   // px to the far end, px behind it, height of the sky, length of the trick
  const pose = {};
  const resetPose = () => Object.assign(pose, { x: 0, y: 0, r: 0, s: 1, sx: 1, sy: 1, o: 1, twirl: 0, top: '', glow: false, tint: '', tuck: 0, reach: 1 });
  resetPose();
  const TAU = Math.PI * 2, HALF = Math.PI / 2;
  const span = (T, p, q) => Math.min(1, Math.max(0, (T - p) / (q - p)));            // 0 to 1 between two times
  const ease = (T, p, q) => { const v = span(T, p, q); return v * v * (3 - 2 * v); };
  const pop = (T, p) => { const v = T - p; return v <= 0 ? 0 : 1 - Math.exp(-7 * v) * Math.cos(16 * v); }; // springs up to 1
  const put = (el, px, py, deg = 0, s = 1, o = 1, s2 = s) => {
    el.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${s.toFixed(3)} ${s2.toFixed(3)})`);
    el.setAttribute('opacity', o.toFixed(2));
  };
  const at = (sx, sy) => [originX + dir * sx, base() + sy];                        // scenery spot in page coordinates
  const fx = (sx, sy, svx, svy, ...rest) => emit(...at(sx, sy), svx * dir, svy, ...rest);
  const say = (txt, sx, sy, color = 'currentColor', size = 1.2) => {
    const [px, py] = at(sx, sy), half = txt.length * size * 2.8 + 6; // kept on the screen
    emit(Math.min(Math.max(px, wall + half), window.innerWidth - half), py, 0, -24, 1.3, size, color, 'word', txt);
  };
  const burst = (sx, sy, n, colors, kind, speed = 110, r = 1.8) => {
    for (let i = 0; i < n; i++) fx(sx, sy, rand(-speed, speed), rand(-speed * 1.6, -speed * 0.3), rand(0.7, 1.3), rand(r * 0.7, r * 1.2), pick(colors), kind);
  };
  const handSpot = (other) => { const [hx, hy] = (dir > 0) !== !!other ? rightHand() : leftHand(); return [(hx - originX) * dir, hy - base()]; }; // (the hand that holds things, or the other)
  const trip = (speed, least, most) => Math.min(most, Math.max(least, far / speed));   // seconds to cross the bar
  /** 0 to 1 between two times at a steady pace, with r seconds of speeding up and slowing down. */
  const glide = (T, p, q, r = 0.5) => {
    const u = T - p, L = q - p, v = 1 / (L - r);
    return u <= 0 ? 0 : u >= L ? 1 : u < r ? v * u * u / (2 * r) : u > L - r ? 1 - v * (L - u) ** 2 / (2 * r) : v * (u - r / 2);
  };
  /** Like glide, but it never slows down: past q it just keeps going (above 1). S.v is its speed in px/s. */
  const dash = (T, p, q, r = 0.5) => {
    const u = T - p, v = 1 / (q - p - r / 2);
    S.v = far * v;
    return u <= 0 ? 0 : u < r ? v * u * u / (2 * r) : v * (u - r / 2);
  };
  /** Lose control: from here on it's thrown, like when you let go of it (vx ahead, up, spin forwards). */
  const crash = (cvx, up, spin) => { S.crash = [cvx, up, spin]; };
  function letGo() {
    const [cvx, up, spin] = S.crash;
    S.crash = null; loose = true; tumble = 1; mode = 'air';
    x = originX + dir * pose.x; y = base() - 20 - hopY - pose.y; a = wrap(dir * pose.r);
    vx = dir * cvx; vy = -up; w = dir * spin;
    sit = 0; lean = 0; tailGoal = 0; flail = 1; setFace('normal');
    resetPose(); hopY = 0; twirl = 0;
  }
  /** The first thing it hits (side: -1 left wall, 1 right wall, 0 the floor) sends it spinning. */
  function slam(side) {
    tumble = 2; dizzy = 2.6; flail = 1; squashV -= 9;
    puff(x + side * 14, y + (side ? 0 : 16), 8, '#b9b2a6');
    for (let i = 0; i < 12; i++) emit(x + side * 14, y, rand(-190, 190) - side * 90, rand(-260, -40), rand(0.5, 0.9), rand(1, 1.8), pick(GOLD));
    if (side) { vx = -side * Math.max(210, Math.abs(vx) * 0.55); vy = Math.min(vy, -rand(230, 340)); w = -side * rand(10, 15); }
  }
  /** A smooth path through some points: at(0 to 1) moves along it at an even speed. */
  function flight(pts) {
    const pt = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))], out = [[...pts[0], 0]];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 1; k <= 24; k++) {
      const u = k / 24, c = [0, 1].map((n) => { const [p0, p1, p2, p3] = [pt(i - 1)[n], pt(i)[n], pt(i + 1)[n], pt(i + 2)[n]]; return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3); });
      c[1] = Math.max(0, c[1]);
      const l = out[out.length - 1];
      out.push([...c, l[2] + Math.hypot(c[0] - l[0], c[1] - l[1])]);
    }
    const len = out[out.length - 1][2];
    return { len, at(u) {
      const want = u * len; let lo = 0, hi = out.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (out[m][2] <= want) lo = m; else hi = m; }
      const [p, q] = [out[lo], out[hi]], f = Math.min(1, Math.max(0, (want - p[2]) / (q[2] - p[2] || 1)));
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    } };
  }
  /** Outline of some ground, snow or water with heights h(x), from x0 to x1. */
  const land = (h, x0, x1, by = 6) => {
    let z = `M${x0.toFixed(0)} 3`;
    for (let s = x0; s < x1; s += by) z += `L${s.toFixed(0)} ${(-h(s)).toFixed(1)}`;
    return `${z}L${x1.toFixed(0)} ${(-h(x1)).toFixed(1)}V3Z`;
  };
  /** The take-off ramp: S.lip high, its edge at S.ramp. */
  const ramp = (s) => s > S.ramp - 80 && s <= S.ramp ? S.lip * ((s - S.ramp + 80) / 80) ** 2 : 0;
  /** Slide over the ground S.h to px: sets S.y, S.tilt and, off the ramp, S.air and S.airP (0 to 1). */
  function ride(dt, px) {
    S.px ??= px; S.tilt ??= 0; S.y ??= 0;
    const g = S.h(px), G2 = 620;
    if (!S.air && S.px <= S.ramp && px > S.ramp) { S.air = true; S.airT = 0; S.y = S.lip; S.vy = S.jump; }
    if (S.air) {
      S.airT += dt; S.vy -= G2 * dt; S.y += S.vy * dt;
      S.airP = Math.min(1, S.airT / ((S.jump + Math.sqrt(S.jump ** 2 + 2 * G2 * S.lip)) / G2));
      if (S.y <= g && S.vy < 0) { S.air = false; S.landed = true; }
    }
    if (!S.air) S.y = g;
    const lip = px > S.ramp - 90 && px < S.ramp + 10; // (look back on the ramp, not over its edge)
    const to = S.air ? 0 : lip ? -Math.atan((g - S.h(px - 8)) / 8) : -Math.atan((S.h(px + 6) - S.h(px - 6)) / 12);
    S.tilt += (to - S.tilt) * Math.min(1, dt * 14);
    S.px = px;
  }
  /** Running away, arms in the air. */
  const panic = (T) => { const s = Math.sin(T * 14); return [2.5 + s * 0.4, -2.5 + s * 0.4, s * 0.7, -s * 0.7]; };
  const POLE = '<path d="M1 -3 L-10 14" stroke="#4a4d55" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="-8" cy="11" rx="2.6" ry="1.1" fill="#23252b" transform="rotate(30 -8 11)"/><path d="M1.4 -3.6 L-.6 -.4" stroke="#d9434f" stroke-width="2.2" stroke-linecap="round"/>';
  const SNOW = ['#dfe8f3', '#c9d8ea', '#eef4fb'], PINK = ['#e8708a', '#f29bb0', '#d9435f'], FALL = ['#e8873a', '#c4661f', '#d9a441', '#b5442a'];
  const GOLD = ['#ffd34d', '#f1b92e', '#fff3b0'], CANDY = ['#d9434f', '#8f5fc4', '#f0913a', '#4fa65a', '#4f8fd6'];
  const cloud = (c) => `<g data-k="cloud"><ellipse cx="0" cy="0" rx="24" ry="8" fill="${c}"/><circle cx="-9" cy="-5" r="8" fill="${c}"/><circle cx="5" cy="-7" r="10" fill="${c}"/><circle cx="15" cy="-2" r="6" fill="${c}"/></g>`;
  const leafPile = Array.from({ length: 54 }, () => {
    const px = rand(-30, 30), py = -rand(0, 27) * (1 - (px / 34) ** 2);
    return [py, `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="6" ry="3.4" transform="rotate(${rand(-60, 60).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${pick(FALL)}" stroke="#8f3f16" stroke-width=".5"/>`];
  }).sort((p, q) => p[0] - q[0]).map((p) => p[1]).join('');

  const TRICKS = {
    // January: throws a snowball straight up, and it comes straight down
    snowball: {
      d: 4.8, front: '<circle data-k="ball" r="4.5" fill="#f4f6fa" stroke="#b9c6d6"/>',
      wear: '<path data-k="pile" d="M-8 0 Q-6 -5 -2 -5 Q1 -8 4 -5 Q8 -4 8 0Z" fill="#f4f6fa" stroke="#b9c6d6"/>',
      go(T, dt, once) {
        const p = span(T, 1.4, 2.8);
        put(K.ball, 4 * (1 - p), p > 0 ? -18 - 30 * p - Math.min(900, tall * 3) * p * (1 - p) : -15, T * 300, 0.35 + 0.65 * span(T, 0.2, 1.2), T < 2.8 ? 1 : 0);
        put(K.pile, 0, -24, 0, pop(T, 2.8), T < 4 ? 1 : 0);
        if (once(1.4)) setFace('happy', 1.1);
        if (once(2.8)) { squashV -= 11; setFace('oof', 1.2); burst(0, -46, 14, SNOW, 'spark'); }
        pose.x = T > 3.5 && T < 4 ? Math.sin(T * 60) * 1.4 : 0; // shakes it off
        if (once(4)) { burst(0, -44, 12, SNOW, 'spark'); setFace('happy', 0.8); }
      },
      arms: (T, to) => T < 1.2 ? [to.L(3, 6) + Math.sin(T * 18) * 0.25, to.R(5, 6) - Math.sin(T * 18) * 0.25] : T < 1.9 ? [2.6, -2.7] : [0.5, -0.5],
      gaze: (T) => T < 1.3 ? [0.2, 1] : [0, -1.2],
    },
    // January: skates the length of the bar, with a jump and a spin, and no idea how to stop
    skate: {
      run: true, back: '<path data-k="ice" stroke="#bfe0f5" stroke-width="5" stroke-linecap="round" fill="none"/>',
      wear: '<path d="M-8.5 21.5 h7 M1.5 21.5 h7" stroke="#8b97a6" stroke-width="1.4" stroke-linecap="round"/>',
      d() { S.q = 0.6 + trip(320, 2.2, 5.2); return S.q + 1.6; },
      go(T, dt, once) {
        const q = S.q, px = far * Math.min(1, dash(T, 0.6, q)), on = ease(T, 0, 0.5), mid = 0.6 + (q - 0.6) * 0.3, tw = 0.6 + (q - 0.6) * 0.66, moving = T > 0.6 && T < q;
        K.ice.setAttribute('d', `M${(-28 * on).toFixed(1)} 2.5 H${(px + 30 * on).toFixed(1)}`);
        K.ice.setAttribute('opacity', (0.85 * (1 - ease(T, q + 0.8, q + 1.4))).toFixed(2));
        hopY = hops(T, [[mid, 0.75, 52]]);
        pose.x = px; pose.r = moving && !hopY ? 0.14 * Math.sin(T * 5) : 0;
        const jump = span(T, mid, mid + 0.75), s = span(T, tw, tw + 0.8);
        twirl = jump > 0 && jump < 1 ? (2 * jump) % 1 : s > 0 && s < 1 ? (3 * s) % 1 : 0;
        if (moving && !hopY && every(dt, 30)) fx(px - 8, -1, rand(-70, 0), rand(-60, -10), 0.4, rand(0.6, 1.1), pick(SNOW));
        if (once(mid)) setFace('happy', 1.4);
        if (once(mid + 0.75)) { squashV -= 5; burst(px, -2, 10, SNOW, 'spark', 70, 1.1); }
        if (T > tw && T < tw + 0.8 && every(dt, 12)) fx(px + rand(-22, 22), rand(-44, -4), 0, 0, 0.6, rand(0.8, 1.4), '#8cc4ea', 'twinkle');
        if (once(q - 0.45)) setFace('surprised', 1); // no brakes
        if (once(q)) crash(Math.max(S.v, 360), 120, 8);
      },
      arms: (T) => twirl > 0 ? [2.9, -2.9, 0, -0.4] : T < S.q ? [1.5, -1.5, Math.max(0, Math.sin(T * 5)) * 0.8, Math.min(0, Math.sin(T * 5)) * 0.8] : [2.2, -2.2],
      gaze: () => [1.1, 0],
    },
    // January: hat on, goggles down, and off down the piste
    ski: {
      run: true,
      back: `${[0.2, 0.36, 0.8].map((p, i) => `<g data-k="flag${i}"><path d="M0 0 V-34" stroke="#8793a3" stroke-width="1.4"/><path d="M0 -34 l13 4.5 l-13 4.5z" fill="${i % 2 ? '#4f8fd6' : '#d9434f'}"/></g>`).join('')}<path data-k="snow" fill="#eef4fb" stroke="#b9c9dc"/>`,
      hat: '<path d="M-7.6 0 Q-8 -11 0 -11.5 Q8 -11 7.6 0Z" fill="#2f7fc4" stroke="#225f94" stroke-width=".6"/><path d="M-7.4 -5 L-4.6 -7.4 L-1.8 -5 L1 -7.4 L3.8 -5 L6.8 -7" fill="none" stroke="#fdfcf8" stroke-width="1.2"/><rect x="-8.2" y="-2" width="16.4" height="3.6" rx="1.7" fill="#d9434f" stroke="#a92f3a" stroke-width=".5"/><circle cx="0" cy="-12.5" r="2.8" fill="#fdfcf8" stroke="#d5d0c4" stroke-width=".5"/>',
      wear: '<g data-k="skis"><path d="M-17 19.6 H18 Q23 19.6 24.5 15.5" fill="none" stroke="#a92f3a" stroke-width="2" stroke-linecap="round"/><path d="M-20 21.6 H15 Q20 21.6 21.5 17.5" fill="none" stroke="#e0524f" stroke-width="2.2" stroke-linecap="round"/></g><g data-k="goggles"><path d="M-7.4 0 H7.4" stroke="#23252b" stroke-width="2"/><rect x="-6.2" y="-3" width="12.4" height="6" rx="2.8" fill="#f0913a" stroke="#23252b" stroke-width="1.1"/><path d="M-3.8 -1.2 h3.4" stroke="#fff3d6" stroke-width="1.1" stroke-linecap="round"/></g>',
      hold: POLE, hold2: POLE,
      d() {
        S.q = 1.5 + trip(430, 2.6, 5.5); S.ramp = far * 0.5; S.lip = 24; S.jump = 265;
        const bump = far * 0.1, n = far > 600 ? 3 : 1;
        S.h = (s) => (s > bump && s < bump + n * 64 ? 5 * (1 - Math.cos((s - bump) / 64 * TAU)) : 0) + ramp(s);
        K.snow.setAttribute('d', land(S.h, -40, far + 60));
        return S.q + 1.6;
      },
      go(T, dt, once) {
        const q = S.q, on = ease(T, 0.2, 1) * (1 - ease(T, q + 0.9, q + 1.5));
        put(K.snow, 0, 1, 0, 1, on, Math.max(0.01, on));
        [0.2, 0.36, 0.8].forEach((p, i) => put(K['flag' + i], far * p, -S.h(far * p) * on, Math.sin(T * 6 + i) * 3, 1, on, Math.max(0.01, on)));
        put(K.skis, 0, 0, 0, dir, 1, 1);
        put(K.goggles, 0, -19 + 8.4 * ease(T, 0.6, 1));
        const px = far * Math.min(1, dash(T, 1.5, q, 0.6));
        ride(dt, px);
        pose.x = px; hopY = S.y * on; pose.r = S.tilt - (S.air ? TAU * ease(S.airP, 0.05, 0.95) : 0); // a backflip off the ramp
        if (T > 1.6 && T < q && !S.air && every(dt, 45)) fx(px - 18, -S.y - 2, rand(-110, -20), rand(-80, -20), 0.5, rand(0.7, 1.4), pick(SNOW));
        if (S.landed) { S.landed = false; squashV -= 8; burst(px, -3, 16, SNOW, 'spark', 110, 1.4); }
        if (once(q - 0.4)) setFace('surprised', 1);
        if (once(q)) { crash(Math.max(S.v, 420), 170, 9); burst(far, -8, 30, SNOW, 'spark', 200, 1.8); }
        if (once(1)) setFace('happy', q - 1.4);
      },
      arms: (T, to) => {
        if (T < 1.1) return [to.L(-6, -13), to.R(6, -13)];
        if (T > S.q + 0.2) return [2.5 + Math.sin(T * 12) * 0.25, -2.5 - Math.sin(T * 12) * 0.25];
        if (S.air) return [1.9, -1.9, 0.2, -0.2];
        const s = -0.5 + Math.sin(T * 7) * 0.65; // both poles together
        return [s, s, -0.15, -0.15];
      },
    },
    // January: the sun comes out, and there's less and less of it
    thaw: {
      d: 6.8, back: `<g data-k="sun">${rays(0, 0, 10, 17, 10, '#f6b93b')}<circle r="10" fill="#ffd34d" stroke="#f0b429"/></g>`,
      front: '<ellipse data-k="pud" cx="0" cy="0" rx="34" ry="4" fill="#a9d4f0" stroke="#84b9dd" stroke-width=".5"/>',
      go(T, dt, once) {
        put(K.sun, 34, -86 - 60 * (1 - ease(T, 0, 0.8)) - 60 * ease(T, 4, 4.6), T * 30, 1.3, 1 - ease(T, 4, 4.6));
        const m = ease(T, 1, 3.4), again = pop(T, 4.7);
        pose.s = (1 - 0.66 * m) * (1 - again) + again; // melts down to a very small snowman
        put(K.pud, 0, 0.5, 0, m * (1 - ease(T, 4.6, 5)), 0.8);
        if (T > 1 && T < 3.4 && every(dt, 9)) fx(rand(-9, 9) * pose.s, -32 * pose.s, 0, 10, 0.5, rand(0.8, 1.3), '#a9d4f0', 'drop');
        if (once(0.9)) setFace('surprised', 1.3);
        if (once(2.2)) setFace('sad', 2.5);
        if (once(4.7)) { setFace('happy', 1.8); burst(0, -20, 22, SNOW, 'spark'); }
      },
      arms: (T) => T > 1 && T < 4.7 ? [1.1, -1.1] : T > 4.7 ? [2.3, -2.3] : [0.3, -0.3],
      gaze: (T) => T < 2.2 ? [0.9, -1] : [0, 0.4],
    },

    // February: Cupid takes the long shot
    cupid: {
      back: '<g data-k="wings"><path d="M-8 -24 Q-24 -42 -31 -30 Q-27 -27 -28 -23 Q-23 -22 -23 -18 Q-15 -14 -8 -18Z M8 -24 Q24 -42 31 -30 Q27 -27 28 -23 Q23 -22 23 -18 Q15 -14 8 -18Z" fill="#fdfaf3" stroke="#cfc6b4"/></g>',
      hold: '<path d="M-3 -13 Q10 0 -3 13" fill="none" stroke="#a5703a" stroke-width="2" stroke-linecap="round"/><path data-k="string" d="M-3 -13 L-3 13" stroke="#b9b2a6" stroke-width=".7" fill="none"/>',
      front: '<g data-k="arrow"><path d="M-11 0 H9" stroke="#8a5a35" stroke-width="1.4"/><path d="M-11 0 l-3 -3 M-8 0 l-3 -3 M-11 0 l-3 3 M-8 0 l-3 3" stroke="#e8708a" stroke-width="1.1"/><path d="M15 0 l-6 -4 q-2 2 0 4 q-2 2 0 4z" fill="#d9435f"/></g>',
      d() { S.hit = 2.2 + trip(650, 0.7, 1.7); S.up = Math.min(120, tall * 0.3); return S.hit + 2.6; },
      go(T, dt, once) {
        const up = ease(T, 0.2, 1.2) * (1 - ease(T, D - 1, D - 0.2));
        hopY = up * (44 + Math.sin(T * 5) * 5);
        put(K.wings, 0, -hopY, 0, 1 - 0.3 * Math.abs(Math.sin(T * 11)) * up, 1, 1);
        const pull = T < 2.2 ? 6 * ease(T, 1.2, 2) : 0, p = span(T, 2.2, S.hit), [hx, hy] = handSpot();
        K.string.setAttribute('d', `M-3 -13 L${(-3 - pull).toFixed(1)} 0 L-3 13`);
        if (p > 0) { // a long arc to the other end
          S.from ||= [hx, hy];
          const w = far - S.from[0], ax = S.from[0] + w * p, ay = S.from[1] - 4 * S.up * p * (1 - p);
          put(K.arrow, ax, ay, Math.atan2(-4 * S.up * (1 - 2 * p), w) * 57.3, 1.2, p < 1 ? 1 : 0);
          if (p < 1 && every(dt, 60)) fx(ax - 12, ay, 0, 0, 0.8, rand(0.9, 1.5), pick(PINK), 'twinkle');
          if (once(S.hit)) { emit(...at(far, S.from[1]), 0, 0, 0.25, 8, '#f29bb0', 'flash'); burst(far, S.from[1], 34, PINK, 'heart', 130, 2.8); setFace('happy', 2.2); }
          if (T > S.hit && T < S.hit + 1.4 && every(dt, 16)) fx(far + rand(-60, 30), S.from[1] + rand(-40, 30), 0, rand(-50, -15), 1.3, rand(1.6, 3.2), pick(PINK), 'heart');
        } else put(K.arrow, hx + 2 - pull, hy, 0, 1.2);
        if (once(1.1)) setFace('wink', 1.1);
      },
      arms: (T, to) => T < 2.6 ? [to.L(6 - 5 * ease(T, 1.2, 2), -3), -HALF] : [2.2, -2.2],
      gaze: () => [1.1, -0.2],
    },
    // February: a heartbeat that gets bigger every time
    beat: {
      d: 4.4,
      go(T, dt, once) {
        let b = 0;
        for (const [s, h] of [[0.5, 0.5], [0.8, 0.4], [1.5, 0.9], [1.8, 0.7], [2.6, 1.6], [2.9, 1.3]]) { const v = T - s; if (v > 0) b += Math.exp(-7 * v) * Math.sin(Math.min(v * 13, Math.PI)) * h; }
        pose.s = 1 + b;
        [0.5, 1.5, 2.6].forEach((s, i) => { if (once(s)) burst(0, -22, 6 + i * 8, PINK, 'heart', 60 + i * 50, 2 + i * 0.5); });
        if (once(0.4)) setFace('love', 3.2);
      },
      arms: (T, to) => [to.L(-2, 1), to.R(2, 1)],
    },
    // February: reads a love letter, and faints
    swoon: {
      d: 6.4, hold: '<g data-k="letter"><rect x="-8" y="-10" width="13" height="10" rx="1" fill="#fff8ee" stroke="#d9a3ae" stroke-width=".8"/><path d="M-8 -10 l6.5 5 l6.5 -5" fill="none" stroke="#d9a3ae" stroke-width=".8"/><path d="M-1.5 -3 q-3 -2 -1.6 -3.2 q1.2 -.6 1.6 .8 q.4 -1.4 1.6 -.8 q1.4 1.2 -1.6 3.2z" fill="#d9435f"/></g>',
      go(T, dt, once) {
        if (once(1.8)) { setFace('love', 1.1); burst(10, -26, 8, PINK, 'heart', 50, 2.2); }
        const down = ease(T, 2.7, 3.3) * (1 - ease(T, 5, 5.6));
        pose.r = -HALF * down; hopY = -6 * down + hops(T, [[2.3, 0.35, 5]]);
        K.letter.setAttribute('opacity', (1 - ease(T, 2.7, 3)).toFixed(2));
        if (once(3.2)) { setFace('dizzy', 1.9); squashV -= 5; puff(...at(-14, -2), 5, '#c9c2b6'); }
        if (T > 3.3 && T < 5 && every(dt, 4)) fx(rand(-24, 6), -22, 0, -30, 1.4, rand(1.5, 2.4), pick(PINK), 'heart');
        if (once(5.2)) setFace('happy', 1.2);
      },
      arms: (T, to) => T < 2.3 ? [to.L(2, 4), to.R(7, 2)] : T < 5.2 ? [2.4, -0.4, 0.1, -0.3] : [0.4, -0.4],
      gaze: (T) => [0.5, T < 1.8 ? 0.9 + Math.sin(T * 9) * 0.2 : 0],
    },

    // March: climbs a rainbow, slides down the far side, and lands in the pot of gold
    rainbow: {
      run: true, back: ['#e0524f', '#f0913a', '#f6d55c', '#5fb56a', '#4f8fd6', '#8f5fc4'].map((c, i) => `<path data-k="r${i}" pathLength="1" stroke-dasharray="1 1.1" fill="none" stroke="${c}"/>`).join(''),
      front: '<g data-k="pot"><ellipse cx="0" cy="-17" rx="10" ry="5" fill="#ffd34d" stroke="#d9a52a"/><path d="M-11 -16 H11 Q16 -2 7 0 H-7 Q-16 -2 -11 -16Z" fill="#3a3a42" stroke="#222"/><rect x="-12.5" y="-18" width="25" height="3.4" rx="1.6" fill="#4b4b55"/></g>',
      d() {
        S.top = Math.min(tall * 0.75, far * 0.42, 320);
        const w = far > 700 ? 6 : 4.5, r = far / 2;
        for (let i = 0; i < 6; i++) {
          const n = K['r' + i], o = (i + 0.5) * w;
          n.setAttribute('d', `M${o} 2 A${r - o} ${S.top - o} 0 0 1 ${far - o} 2`); n.setAttribute('stroke-width', w + 0.4);
        }
        S.p = 1.5 + trip(260, 1.4, 2.8); S.q = S.p + trip(480, 1.1, 2); return S.q + 2.4;
      },
      go(T, dt, once) {
        const { p, q, top } = S;
        for (let i = 0; i < 6; i++) { K['r' + i].setAttribute('stroke-dashoffset', (1.02 * (1 - ease(T, 0.2, 1.5))).toFixed(3)); K['r' + i].setAttribute('opacity', (0.9 * (1 - ease(T, q + 0.6, q + 1.5))).toFixed(2)); }
        put(K.pot, far, 1, 0, 1.5 * pop(T, 1.2));
        // Along the outside of the arch, standing square to it (upright near the ends).
        const th = HALF * ease(T, 1.4, p) + HALF * span(T, p, q) ** 1.7, r = far / 2;
        let nx = -Math.cos(th) / r, ny = Math.sin(th) / top; const n = Math.hypot(nx, ny), b = Math.min(1, Math.sin(th) * 2.2);
        nx = nx / n * b; ny = ny / n * b + 1 - b;
        pose.x = r - r * Math.cos(th) + nx * 20; hopY = Math.max(0, top * Math.sin(th) + ny * 20 - 20); pose.r = Math.atan2(nx, ny);
        if (T > p && T < q && every(dt, 40)) fx(pose.x - 8, -hopY, rand(-40, 0), rand(-40, 0), 0.6, rand(1, 1.7), pick(CANDY), 'twinkle');
        if (once(p)) setFace('happy', q - p + 0.1);
        if (once(q)) { setFace('love', 2); squashV -= 8; burst(far, -24, 40, GOLD, 'drop', 170, 1.9); }
        if (T > q && T < q + 1.6) { hopY = 4 + hops(T, [[q + 0.4, 0.4, 14], [q + 0.9, 0.4, 14]]); if (every(dt, 26)) fx(far + rand(-8, 8), -26, rand(-90, 90), rand(-240, -120), 0.9, rand(1.4, 2.1), pick(GOLD), 'drop'); }
        else if (T > q) hopY = 4 * (1 - ease(T, q + 1.6, q + 2.2));
      },
      arms: (T) => { const s = Math.sin(T * 15); return T < 1.4 ? [0.4, -0.4] : T < S.p ? [0.4 + s * 0.6, -0.4 + s * 0.6, s * 0.6, -s * 0.6] : T < S.q ? [2.6, -2.6, -0.7, -0.7] : [2.5 + Math.sin(T * 16) * 0.3, -2.5 - Math.sin(T * 16) * 0.3]; },
      gaze: (T) => T < 1.5 ? [0.8, -0.9] : [1.2, 0],
    },
    // March: a jig in a leprechaun hat
    jig: {
      d: 5, hat: '<rect x="-5.6" y="-12" width="11.2" height="12" rx="1" fill="#2f8a48" stroke="#226636" stroke-width=".7"/><rect x="-5.6" y="-4.4" width="11.2" height="3" fill="#23252b"/><rect x="-2" y="-4.9" width="4" height="4" fill="none" stroke="#f6d55c" stroke-width="1.1"/><rect x="-9.5" y="-1.4" width="19" height="2.4" rx="1.1" fill="#2f8a48" stroke="#226636" stroke-width=".7"/>',
      go(T, dt, once) {
        if (once(0.2)) setFace('happy', 4.6);
        const on = span(T, 0.5, 0.7) * (1 - span(T, 4.3, 4.5));
        hopY = Math.abs(Math.sin(T * 9.5)) * 8 * on;
        pose.r = Math.sin(T * 4.75) * 0.12 * on;
        pose.x = Math.sin(span(T, 0.5, 4.5) * TAU) * ease(T, 0.5, 1.1) * Math.min(90, rear);
        for (const s of [0.7, 1.5, 2.3, 3.1, 3.9]) if (once(s)) say(pick(['♪', '♫']), rand(-24, 24), -44, '#43894b', 1.6);
      },
      arms: (T, to) => { const s = Math.sin(T * 9.5); return T > 4.4 ? [2.2, -2.2] : [to.L(-9, 9), to.R(9, 9), s > 0 ? 0.95 : 0, s < 0 ? -0.95 : 0]; },
    },
    // March: flies a kite, until the kite flies it (all the way to the other end)
    kite: {
      run: true, front: '<path data-k="line" fill="none" stroke="#9a948a" stroke-width=".8"/><g data-k="kite"><path data-k="tail" fill="none" stroke="#d9434f" stroke-width="1.4"/><path d="M0 -15 L10 -2 L0 13 L-10 -2Z" fill="#f6d55c" stroke="#b98d1d"/><path d="M0 -15 L10 -2 L0 -2Z M0 13 L-10 -2 L0 -2Z" fill="#e0524f"/><path d="M0 -15 V13 M-10 -2 H10" stroke="#b98d1d" stroke-width=".7"/></g>',
      d() {
        const h = Math.min(tall - 110, 300);
        S.path = flight([[0, 0], [0.12, 0.45], [0.32, 0.95], [0.5, 0.6], [0.7, 1], [0.9, 0.7], [1, 0.8]].map(([u, v]) => [u * far, v * h]));
        S.q = 2.2 + Math.min(7, Math.max(2.8, S.path.len / 300)); return S.q + 1.5;
      },
      go(T, dt, once) {
        const q = S.q, up = ease(T, 0.2, 1.8), [px, py] = S.path.at(Math.min(1, dash(T, 2.2, q, 0.8))), off = ease(T, q, q + 1.4);
        pose.x = px; hopY = py;
        pose.r = T > 2.2 && T < q ? Math.sin(T * 4) * 0.35 * span(T, 2.2, 2.8) : 0;
        const kx = px + 20 + 38 * up + Math.sin(T * 2.3) * 12 * up + 60 * off, ky = -py - 24 - 80 * up + Math.sin(T * 3.1) * 7 * up - 160 * off, sw = Math.sin(T * 5);
        const [hx, hy] = handSpot();
        put(K.kite, kx, ky, 24 + Math.sin(T * 2.7) * 12, 1.25, 1 - off);
        K.tail.setAttribute('d', `M0 13 q${(5 * sw).toFixed(1)} 5 0 10 t0 10 t0 10`);
        K.line.setAttribute('d', `M${hx.toFixed(1)} ${hy.toFixed(1)} Q${((hx + kx) / 2 + 6).toFixed(1)} ${((hy + ky) / 2 + (T < 2.2 ? 14 : 2)).toFixed(1)} ${kx.toFixed(1)} ${ky.toFixed(1)}`);
        K.line.setAttribute('opacity', T < q ? 1 : 0);
        if (once(0.4)) setFace('happy', 1.8);
        if (once(2.2)) setFace('surprised', 1.6);
        if (once(3.9)) setFace('happy', Math.max(0.1, q - 3.9));
        if (T > 2.4 && T < q) flail = Math.max(flail, 0.12);
        if (once(q)) crash(Math.max(S.path.len / (q - 2.6), 380), 60, 7); // the kite clears the wall
      },
      arms: (T) => T < S.q ? [0.6, -2.6] : [0.4, -2.5 + Math.sin(T * 12) * 0.35], gaze: () => [0.8, -1],
    },

    // April: it's a raindrop, and it doesn't like the rain
    umbrella: {
      d: 6.4, back: cloud('#93a0ae'),
      hold: '<g data-k="umb"><path d="M0 5 L-9 -24" stroke="#6b4a2b" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(-9 -24) rotate(-12)"><path d="M-24 2 Q-20 -18 0 -19 Q20 -18 24 2 Q18 -3 12 2 Q6 -3 0 2 Q-6 -3 -12 2 Q-18 -3 -24 2Z" fill="#e0524f" stroke="#a92f3a" stroke-width=".7"/><path d="M0 -19 Q-11 -12 -12 2 M0 -19 Q11 -12 12 2 M0 -19 V-22" stroke="#a92f3a" stroke-width=".8" fill="none"/></g></g>',
      go(T, dt, once) {
        put(K.cloud, 80 * ease(T, 5, 6.2) - 60 * (1 - ease(T, 0, 0.8)), -100);
        put(K.umb, 0, 0, 0, Math.max(0.01, pop(T, 2)));
        if (T > 0.8 && T < 5.2 && every(dt, 34)) fx(rand(-24, 24), -94, 0, 90, T > 2.1 ? rand(0.16, 0.2) : 0.42, rand(0.8, 1.2), '#5fa3dc', 'drop');
        if (once(1)) setFace('oof', 1.1);
        if (once(2.1)) setFace('happy', 2);
        if (once(4.4)) setFace('wink', 1.2);
      },
      arms: (T, to) => T < 2 ? [to.L(-3, -12), to.R(3, -12)] : [0.5, -2.7],
      gaze: () => [0, -1],
    },
    // April: sails the whole bar in a paper boat, over one very big wave
    boat: {
      run: true, back: '<g data-k="sail"><path d="M0 0 V-50" stroke="#8a5a35" stroke-width="1.6"/><path d="M1 -50 L17 -44 L1 -38Z" fill="#e0524f"/></g>',
      front: '<g data-k="boat"><path d="M-25 -15 L-14 -11 H14 L25 -15 L16 1 H-16Z" fill="#fbf8f0" stroke="#aaa294"/><path d="M-14 -11 L0 1 L14 -11" fill="none" stroke="#cfc8ba" stroke-width=".8"/></g><path data-k="water" fill="#7cb8e8" stroke="#4f8fc4" stroke-width=".8"/>',
      d() { S.q = 1 + trip(190, 3.6, 8); S.tilt = 0; return S.q + 1.7; },
      go(T, dt, once) {
        const q = S.q, on = ease(T, 0.1, 0.9) * (1 - ease(T, q + 0.8, q + 1.5)), px = far * Math.min(1, dash(T, 1, q, 0.8)), amp = Math.min(46, 20 + far * 0.04);
        const big = far * (1.35 - 1.7 * span(T, 1, q)); // the wave comes the other way
        const h = (s) => on * (5 + 2.5 * Math.sin(s / 17 - T * 3) + amp * Math.exp(-(((s - big) / 62) ** 2)));
        const lift = h(px), slope = -Math.atan((h(px + 12) - h(px - 12)) / 24);
        S.tilt += (slope - S.tilt) * Math.min(1, dt * 10);
        pose.x = px; hopY = lift; pose.r = S.tilt + Math.sin(T * 3.2) * 0.06 * on;
        const sunk = ease(T, q + 0.1, q + 1.2), list = pose.r - 0.9 * sunk; // shipwrecked
        const ox = px - Math.sin(pose.r) * 18, oy = -20 - hopY + Math.cos(pose.r) * 18 + 22 * sunk;
        put(K.boat, ox, oy, list * 57.3, 1.15 * Math.min(1, on * 1.5), on * (1 - ease(T, q + 0.7, q + 1.2))); put(K.sail, ox - Math.cos(list) * 19, oy - 8 - Math.sin(list) * 19, list * 57.3, on, on * (1 - ease(T, q + 0.7, q + 1.2)));
        K.water.setAttribute('d', land((s) => h(s) - 2, -60, far + 70, 12)); K.water.setAttribute('opacity', (0.8 * on).toFixed(2));
        if (T > 1 && T < q && every(dt, 12)) fx(px + 26, -lift - 2, rand(0, 70), rand(-110, -50), 0.45, rand(0.8, 1.4), '#7cb8e8', 'drop');
        if (once(0.8)) setFace('happy', 30);
        const close = big - px;
        if (!S.seen && close < 190) { S.seen = true; setFace('surprised', 30); }
        if (!S.over && close < -20) { S.over = true; setFace('happy', 30); burst(px + 20, -lift, 18, ['#7cb8e8', '#cfeaf7'], 'drop', 130, 1.4); }
        if (once(q)) { crash(Math.max(S.v, 320), 300, 9); burst(far + 10, -lift - 8, 34, ['#7cb8e8', '#cfeaf7'], 'drop', 190, 1.6); }
      },
      arms: (T, to) => S.seen && !S.over ? [2.5, -2.5] : T < 3 ? [0.8, to.R(6, -4)] : [0.8, -2.5 + Math.sin(T * 10) * 0.3],
      gaze: () => [1.2, 0],
    },
    // April: runs from a thundercloud that keeps missing, until it doesn't
    zap: {
      run: true, back: `<path data-k="strike" d="M4 -104 L-11 -56 H0 L-9 0 L13 -64 H3 L11 -104Z" fill="#ffd34d" stroke="#e0a020"/><path data-k="bolt" d="M4 -92 L-7 -66 H1 L-5 -40 L11 -71 H3 L10 -92Z" fill="#ffd34d" stroke="#e0a020"/>${cloud('#5d6673')}`,
      d() { S.q = 1.1 + trip(250, 2.6, 5.5); S.z = S.q + 1.3; S.bx = 0; S.cx = -90; return S.z + 2; },
      go(T, dt, once) {
        const { q, z } = S, run = (v) => far * glide(v, 1.1, q, 0.4), running = T > 1.1 && T < q, px = run(T);
        pose.x = px; pose.r = running ? 0.16 : 0;
        hopY = running ? Math.abs(Math.sin(T * 14)) * 5 : hops(T, [[0.9, 0.2, 8]]);
        let on = 0;
        for (const p of [0.22, 0.5, 0.78]) {
          const s = 1.1 + (q - 1.1) * p, v = T - s;
          if (once(s)) { S.bx = S.cx - 6; burst(S.bx, -2, 12, SPARK, 'spark', 130, 1.3); puff(...at(S.bx, -2), 4, '#8d8d8d'); emit(...at(S.bx, -6), 0, 0, 0.18, 4, '#fff7b0', 'flash'); setFace('surprised', 1.6); flail = 0.5; }
          if ((v > 0 && v < 0.1) || (v > 0.15 && v < 0.3)) on = 1;
          if (v >= 0 && v < 0.34) S.hold = T + 0.02;
        }
        // The cloud stops to throw each bolt, then hurries to catch up.
        if (T < z && !(S.hold > T)) S.cx += (px - S.cx) * Math.min(1, dt * 5.5);
        put(K.cloud, S.cx, -104 + (T < z ? Math.sin(T * 2) * 1.5 : 0) - 60 * ease(T, z + 0.8, z + 1.8), 0, 1.25, 1 - ease(T, z + 1.2, z + 1.8));
        put(K.strike, S.bx, 0, 0, 1, on);
        put(K.bolt, far, 0, 0, 1, (T > z && T < z + 0.15) || (T > z + 0.22 && T < z + 0.45) ? 1 : 0);
        if (once(0.8)) setFace('surprised', 2);
        if (once(q + 0.2)) setFace('happy', 1); // phew
        if (once(z)) {
          emit(...at(px, -38), 0, 0, 0.25, 8, '#fff7b0', 'flash'); charUntil = t + 3.4; crash(-rand(90, 200), 640, -rand(12, 17)); // blown sky high
          burst(px, -38, 18, SPARK, 'spark', 220, 1.4);
        }
        if (T > z + 0.3 && T < z + 2.1 && every(dt, 9)) puff(x + rand(-6, 6), y - 16, 1, '#6d6d6d');
      },
      arms: (T, to) => T > 1.1 && T < S.q ? panic(T) : T < S.z ? T > S.q + 0.2 ? [0.4, to.R(4, -9)] : [0.5, -0.5] : T < S.z + 0.9 ? [1.6, -1.6] : [0.35, -0.35],
      gaze: (T) => T > 1.1 && T < S.q ? [-1.1, -0.8] : T < S.z ? [0.6, 0.3] : [0, -1.2],
    },

    // May: chased down the bar by a bee who only wanted the flower
    bee: {
      run: true, front: '<g data-k="bee"><ellipse data-k="w1" cx="-1" cy="-6" rx="3" ry="4.4" fill="#e6f1fa" stroke="#9db4c6" stroke-width=".5"/><ellipse data-k="w2" cx="3" cy="-6" rx="3" ry="4.4" fill="#e6f1fa" stroke="#9db4c6" stroke-width=".5"/><ellipse rx="7" ry="4.6" fill="#f6c945" stroke="#5b431a" stroke-width=".7"/><path d="M-2.6 -4.2 V4.2 M1 -4.5 V4.5" stroke="#3b2a1e" stroke-width="1.8"/><circle cx="5" cy="-1" r=".9" fill="#2a2420"/><path d="M-7 0 l-3 .4" stroke="#3b2a1e" stroke-width="1"/></g>',
      d() { S.q = 1 + trip(280, 2.6, 5.5); return S.q + 2.4; },
      go(T, dt, once) {
        const q = S.q, mid = 1 + (q - 1) * 0.45, px = far * Math.min(1, dash(T, 1, q, 0.4)), running = T > 1 && T < q, land = ease(T, q + 0.3, q + 1.2), [tx, ty] = loose ? [(x - originX) * dir, y - base()] : [px, -20];
        const leap = hops(T, [[mid, 0.7, 62]]), dive = Math.sin(span(T, mid - 0.2, mid + 0.8) * Math.PI); // it jumps, the bee goes under
        pose.x = px; pose.r = running ? leap ? 0 : 0.16 : 0;
        hopY = leap || (running ? Math.abs(Math.sin(T * 14)) * 5 : 0);
        const behind = -54 + Math.sin(T * 2.6) * 12 + 78 * ease(T, mid, mid + 0.6) - 78 * ease(T, mid + 0.8, mid + 1.5);
        const bx = -110 * (1 - ease(T, 0, 0.9)) + px * (1 - land) + tx * land + behind * (1 - land), by = (-46 + Math.sin(T * 8) * 9) * (1 - land) + (ty - 26) * land + 34 * dive;
        K.bee.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(Math.sin(T * 8) * 8 * (1 - land)).toFixed(1)}) scale(1.15)`);
        for (const n of [K.w1, K.w2]) n.setAttribute('transform', `scale(1 ${(land < 1 ? 0.5 + 0.5 * Math.abs(Math.sin(T * 60)) : 0.8).toFixed(2)})`);
        if (running && every(dt, 9)) puff(...at(px - 8, -2), 1, '#c9c2b6');
        if (once(0.7)) setFace('surprised', q - 0.1);
        if (once(q)) crash(Math.max(S.v, 380), 140, 8); // it was looking behind it
        if (once(q + 1.4)) burst(tx, ty - 30, 9, PINK, 'heart', 40, 2.2);
      },
      arms: (T) => T > 1 && T < S.q ? panic(T) : T < S.q + 1.2 && T > 1 ? [2.4, -2.4] : [0.4, -0.4],
      gaze: (T) => T > S.q ? [0, -1.2] : [-1, -0.6],
    },
    // May: waters itself, and it works a little too well
    water: {
      d: 6.4, hold: '<g data-k="can" transform="translate(3 -13) rotate(-38)"><path d="M-6 -2 L-17 -9" stroke="#4f8fd6" stroke-width="3"/><path d="M-19.5 -6.5 l4 -6" stroke="#3a74b5" stroke-width="2.4" stroke-linecap="round"/><rect x="-7" y="-9" width="13" height="12" rx="1.6" fill="#4f8fd6" stroke="#3a74b5"/><path d="M6 -7 q7 1 1 9" fill="none" stroke="#3a74b5" stroke-width="1.6"/></g>',
      go(T, dt, once) {
        // In three spurts, then back down.
        const g = (pop(T, 2.4) + pop(T, 3) + pop(T, 3.6)) / 3 * (1 - ease(T, 5.1, 5.8));
        pose.s = 1 + 1.4 * g;
        if (T > 0.7 && T < 2.3 && every(dt, 40)) { const [hx, hy] = handSpot(); fx(hx - 17 + rand(-3, 3), hy - 9, rand(-14, 10), 30, 0.3, rand(0.8, 1.2), '#5fa3dc', 'drop'); }
        K.can.setAttribute('opacity', (1 - ease(T, 2.1, 2.35)).toFixed(2));
        if (once(0.7)) setFace('happy', 1.6);
        if (once(2.4)) setFace('surprised', 1.6);
        if (once(4)) setFace('happy', 1.6);
        if (T > 2.6 && T < 5 && every(dt, 12)) fx(rand(-34, 34) * pose.s / 1.6, rand(-46, -6) * pose.s, 0, 0, 0.7, rand(1, 2), pick(GOLD), 'twinkle');
      },
      arms: (T, to) => T < 2.4 ? [0.4, -2.55] : T < 4 ? [1.4, -1.4] : T < 5.1 ? [to.L(-8, 8), to.R(8, 8)] : [0.3, -0.3],
      gaze: (T) => T < 2.4 ? [0.4, -1] : [0, 1],
    },
    // May: loves me, loves me not… (hearts for yes, a tear for no)
    petals: {
      d: 7.8,
      go(T, dt, once) {
        pose.tuck = span(T, 0.8, 4.6) * (1 - Math.min(1, pop(T, 6.4))); // arms and legs close in on the stem
        for (let i = 0; i < 6; i++) if (once(0.8 + i * 0.75)) {
          const an = i / 6 * TAU, me = i % 2 === 0;
          bodyG.children[i + 1].style.display = 'none';
          emit(...toWorld(Math.cos(an) * 9, -3 + Math.sin(an) * 9), rand(-40, 40), -50, 1.5, 2.4, '#f3a6c8', 'leaf');
          setFace(me ? 'love' : 'sad', 0.75);
          if (me) burst(0, -40, 5, PINK, 'heart', 40, 2); else fx(6, -24, 14, -20, 0.5, 1.5, '#5fa3dc', 'drop');
        }
        if (once(5.3)) setFace('sad', 1.1);
        if (once(6.4)) { for (const n of bodyG.children) n.style.display = ''; squashV += 9; setFace('love', 1.4); burst(0, -24, 12, PINK, 'heart', 70, 2.2); }
      },
      arms: (T, to) => {
        if (T > 6.4) return [2.3, -2.3];
        if (T > 5.2 || T < 0.4) return [0.2, -0.2];
        const an = Math.min(5, Math.floor((T - 0.1) / 0.75)) / 6 * TAU, px = Math.cos(an) * 9 * dir, py = -3 + Math.sin(an) * 9;
        return px < 0 ? [to.L(px, py), -0.3] : [0.3, to.R(px, py)];
      },
    },

    // June: rides one wave from end to end
    surf: {
      run: true, back: '<path data-k="wave" d="M-62 2 Q-34 0 -18 -16 Q2 -46 34 -40 Q52 -35 48 -24 Q38 -34 28 -24 Q20 -12 42 2Z" fill="#5fb3df" stroke="#3d8fbd"/>',
      front: '<path data-k="swell" d="M-70 2 Q-40 -9 -14 -7 T26 -6 T56 2Z" fill="#8fd0ee" stroke="#5fa9d0" stroke-width=".6"/><g data-k="board"><path d="M-25 -2 Q0 4 28 -5 Q4 8 -22 2Z" fill="#f0913a" stroke="#c46a1c"/><path d="M-14 1 Q4 3 18 -1" stroke="#fff3d6" stroke-width="1.2" fill="none"/></g>',
      d() { S.q = 1.1 + trip(320, 3.2, 6); return S.q + 1.3; },
      go(T, dt, once) {
        if (once(0.1)) { shadesGoal = 1; shadesUntil = t + 18; }
        const q = S.q, mid = 1.1 + (q - 1.1) * 0.5, on = ease(T, 0.3, 1.2) , px = far * dash(T, 0.9, q, 0.8), air = span(T, mid, mid + 0.9);
        const jump = hops(T, [[mid, 0.9, 70]]);
        pose.x = px; hopY = (24 + Math.sin(T * 3.5) * 7) * on + jump;
        pose.r = (Math.sin(T * 2.6) * 0.16 - 0.1) * on + (air > 0 && air < 1 ? -TAU * ease(air, 0.05, 0.95) : 0); // a full turn off the lip
        put(K.wave, px - 34, 2, 0, 1.9 * on, 0.85 * on); put(K.swell, px, 2, 0, 1.25 * on, 0.9 * on);
        const b = span(T, q, q + 0.8); // the board flips off backwards
        if (b > 0) put(K.board, far - 90 * b, -4 - 260 * b * (1 - b), -540 * b, 1, 1 - ease(T, q + 0.7, q + 1.1));
        else put(K.board, px - Math.sin(pose.r) * 21, -20 - hopY + Math.cos(pose.r) * 21, pose.r * 57.3, on, on);
        if (on > 0.6 && every(dt, 45)) fx(px + rand(-80, 30), -10, rand(-120, 20), rand(-190, -60), 0.5, rand(0.8, 1.7), pick(['#8fd0ee', '#cfeaf7']), 'drop');
        if (once(1.2)) setFace('happy', q);
        if (once(mid + 0.9)) { squashV -= 6; burst(px, -20, 18, ['#8fd0ee', '#cfeaf7'], 'drop', 140, 1.4); }
        if (once(q)) crash(Math.max(S.v, 340), 160, 7); // the wave keeps going; it doesn't
        if (once(q + 0.06)) burst(px, -24, 44, ['#8fd0ee', '#cfeaf7', '#5fb3df'], 'drop', 190, 1.7);
      },
      arms: (T) => [1.6 + Math.sin(T * 4) * 0.35, -1.6 + Math.sin(T * 4) * 0.35, 0.35, -0.35],
    },
    // June: springs a leak, goes all over the screen, and has to pump itself back up
    leak: {
      run: true, front: '<g data-k="pump"><path d="M-9 0 H9" stroke="#4a4d55" stroke-width="2.6" stroke-linecap="round"/><path data-k="rod" stroke="#8793a3" stroke-width="1.6"/><path data-k="grip" d="M-7 0 H7" stroke="#23252b" stroke-width="2.8" stroke-linecap="round"/><rect x="-3.6" y="-20" width="7.2" height="20" rx="1.4" fill="#d9434f" stroke="#a92f3a"/><path d="M3 -3 Q14 4 24 -9" fill="none" stroke="#4a4d55" stroke-width="1.8"/></g>',
      d() {
        const h = Math.min(tall, 560);
        S.path = flight([[0, 0], [0.06, 0.4], [0.24, 0.92], [0.42, 0.6], [0.3, 0.2], [0.13, 0.5], [0.38, 1], [0.7, 0.8], [0.66, 0.3], [0.86, 0.14], [0.98, 0.6], [0.82, 0.95], [0.84, 0.4], [1, 0]].map(([u, v]) => [u * far, v * h]));
        S.q = 1 + Math.min(6, Math.max(3.4, S.path.len / 620)); S.turns = Math.round((S.q - 1) * 1.3); return S.q + 4.2;
      },
      go(T, dt, once) {
        shadesGoal = 0;
        const q = S.q, u = span(T, 1, q), [px, py] = S.path.at(u);
        pose.x = px; hopY = py + hops(T, [[q, 0.42, 34], [q + 0.42, 0.28, 12]]); pose.r = u > 0 && u < 1 ? TAU * S.turns * u : T >= q ? TAU * span(T, q, q + 0.42) : T < 1 ? Math.sin(T * 50) * 0.06 * span(T, 0.4, 1) : 0;
        const beats = [q + 1.2, q + 1.8, q + 2.4], pumps = beats.reduce((n, s) => n + pop(T, s + 0.15), 0) / 3;
        pose.s = 1 - 0.62 * u * (1 - pumps) + (T > q + 2.55 ? 0.25 * Math.exp(-4 * (T - q - 2.55)) : 0);
        const push = beats.reduce((n, s) => n + Math.sin(span(T, s - 0.15, s + 0.3) * Math.PI), 0), top = -36 + 13 * push, shown = ease(T, q + 0.5, q + 0.8) * (1 - ease(T, q + 3, q + 3.4));
        put(K.pump, far - 32, 0, 0, 1, shown);
        K.rod.setAttribute('d', `M0 -18 V${top.toFixed(1)}`); K.grip.setAttribute('d', `M-7 ${top.toFixed(1)} H7`);
        if (once(0.4)) setFace('surprised', q + 0.2);
        if (T > 0.4 && T < q) { if (T > 1) flail = Math.max(flail, 0.5); if (every(dt, 55)) puff(...toWorld(12 * pose.s, 4), 1, '#b9c6d0'); }
        if (once(q)) { squashV -= 8; puff(...at(px, -2), 6, '#c9c2b6'); dizzy = 1.1; setFace('sad', 2.4); }
        if (once(q + 2.5)) { setFace('happy', 1.5); burst(px, -22, 8, GOLD, 'twinkle', 60, 1.5); }
      },
      arms: (T) => T > S.q + 2.5 ? [2.2, -2.2] : [0.5, -0.5],
      gaze: (T) => T > S.q ? [-1, 0.2] : [0, 0],
    },
    // June: a sandcastle, for as long as the tide allows (it comes in from the far end)
    castle: {
      d: 7.6, front: '<g data-k="fort"><path d="M-22 0 V-16 h4 v3 h4 v-3 h4 v3 h4 v-14 h3 v3 h3 v-3 h3 v3 h3 v-3 h3 v14 h4 v-3 h4 v3 h4 v-3 V0Z" fill="#ecc986" stroke="#c49a52" stroke-linejoin="round"/><path d="M-3 0 V-6 Q1 -11 5 -6 V0Z" fill="#a87a3c"/><path d="M1 -24 V-39" stroke="#8a5a35" stroke-width="1.2"/><path d="M1 -39 l10 3 l-10 4z" fill="#e0524f"/></g><path data-k="tide" fill="#5fb3df" stroke="#3d8fbd"/>',
      hold: '<g data-k="spade"><path d="M0 -4 V7" stroke="#8a5a35" stroke-width="1.6"/><path d="M-3 6 H3 V11 Q0 15 -3 11Z" fill="#e0524f" stroke="#a92f3a" stroke-width=".6"/></g>',
      go(T, dt, once) {
        shadesGoal = 0; // so you can see how it feels about this
        const up = (ease(T, 0.6, 1) + ease(T, 1.3, 1.7) + ease(T, 2, 2.4)) / 3, gone = ease(T, 4.4, 5);
        put(K.fort, 46, 0, 0, 1.15, 1 - ease(T, 4.8, 5), Math.max(0.01, 1.15 * up * (1 - gone * 0.8)));
        K.spade.setAttribute('opacity', (1 - ease(T, 2.4, 2.7)).toFixed(2));
        const w = ease(T, 2.7, 4.7) * (1 - ease(T, 5, 6.8)), e = 14 + (far + 90) * (1 - w), z = far + 160; // e: the water's edge
        K.tide.setAttribute('d', `M${e.toFixed(1)} 3 Q${(e - 8).toFixed(1)} -10 ${(e + 8).toFixed(1)} -19 Q${(e + 26).toFixed(1)} -28 ${(e + 42).toFixed(1)} -15 Q${(e + 60).toFixed(1)} -6 ${(e + 90).toFixed(1)} -9 T${(e + 170).toFixed(1)} -8 ${Math.max(z, e + 200).toFixed(1)} -8 V3Z`);
        K.tide.setAttribute('opacity', T > 2.7 ? 0.88 : 0);
        if (T < 2.4 && every(dt, 16)) fx(34 + rand(-8, 16), -4, rand(-40, 40), rand(-110, -50), 0.4, rand(0.7, 1.2), '#e2b86c', 'drop');
        if (T > 2.9 && T < 4.6 && every(dt, 40)) fx(e + 8, -18, rand(-90, 10), rand(-100, -20), 0.4, rand(0.8, 1.4), '#cfeaf7', 'drop');
        if (once(2.4)) setFace('happy', 1.3);
        if (once(3.7)) setFace('surprised', 1.2);
        if (once(4.6)) burst(40, -10, 26, ['#5fb3df', '#cfeaf7', '#e2b86c'], 'drop', 150, 1.5);
        if (once(4.9)) setFace('sad', 2.2);
      },
      arms: (T) => T < 2.4 ? [0.4, -0.95 + Math.sin(T * 9) * 0.45] : T < 3.6 ? [2.4, -2.4] : T < 4.9 ? [1.4, -1.5 + Math.sin(T * 25) * 0.3] : [0.1, -0.1],
      gaze: (T) => T > 4.9 ? [0.6, 1] : [1.2, 0.5],
    },

    // July: writes in the air with a sparkler
    sparkler: {
      d: 5, hold: '<path d="M0 2 V-13" stroke="#8b8f98" stroke-width="1.1" stroke-linecap="round"/><circle cy="-14" r="2.6" fill="#fff3b0" stroke="#f1b92e" stroke-width=".5"/>',
      go(T, dt, once) {
        if (once(0.3)) setFace('happy', 4.5);
        const [hx, hy] = handSpot();
        if (T > 0.3 && T < 4.6) {
          if (every(dt, 55)) { const an = Math.random() * TAU, v = rand(40, 130); fx(hx, hy - 15, Math.cos(an) * v, Math.sin(an) * v, rand(0.15, 0.4), rand(0.6, 1.2), pick(SPARK)); }
          if (every(dt, 34)) fx(hx, hy - 15, 0, 0, 0.9, rand(1, 1.6), pick(GOLD), 'twinkle');
        }
        pose.x = Math.sin(T * 2.6) * 14 * (1 - span(T, 4.2, 4.8)); hopY = Math.abs(Math.sin(T * 5)) * 4 * (1 - span(T, 4.4, 4.8));
      },
      arms: (T) => [2.3 + Math.sin(T * 8) * 0.3, -2 + Math.sin(T * 7) * 0.85],
    },
    // July: grill duty
    burger: {
      d: 6.4, hat: '<path d="M-6.5 -1 V-6 Q-11 -8 -8 -12 Q-5 -15 -2 -13 Q1 -17 5 -13 Q10 -13 9 -8.5 Q8.5 -6.5 6.5 -6 V-1Z" fill="#fdfcf8" stroke="#bdb7aa" stroke-width=".8"/>',
      hold: '<path d="M0 4 L5 -5" stroke="#6b6f78" stroke-width="1.4"/><path d="M3 -5 l5 -5 l4 3 l-5 5z" fill="#a9afb9" stroke="#6b6f78" stroke-width=".6"/>',
      front: '<path d="M32 -10 L28 0 M50 -10 L54 0 M41 -10 V0" stroke="#4a4d55" stroke-width="1.6"/><path d="M27 -19 H55 Q54 -8 41 -8 Q28 -8 27 -19Z" fill="#c0392b" stroke="#8e261b"/><path d="M26 -19.5 H56" stroke="#4a4d55" stroke-width="1.8"/><g data-k="patty"><path d="M-7 -3 Q0 -10 7 -3Z" fill="#e2a65a" stroke="#b67a31" stroke-width=".6"/><rect x="-7.5" y="-3" width="15" height="2" rx="1" fill="#6fb35a"/><rect x="-7" y="-1.2" width="14" height="2.8" rx="1.2" fill="#6b3f24"/><rect x="-7" y="1.6" width="14" height="2.6" rx="1.2" fill="#e2a65a" stroke="#b67a31" stroke-width=".5"/></g>',
      go(T, dt, once) {
        if (T < 5.8 && every(dt, 6)) puff(...at(41 + rand(-8, 8), -22), 1, '#b5b5b5');
        const f1 = span(T, 1, 1.9), f2 = span(T, 2.3, 3.2), f3 = span(T, 3.6, 4.7);
        let px = 41, py = -24, r = 0;
        if (f1 > 0 && f1 < 1) { py -= 200 * f1 * (1 - f1); r = 360 * f1; }
        if (f2 > 0 && f2 < 1) { py -= 480 * f2 * (1 - f2); r = 720 * f2; }
        if (f3 > 0) { px = 41 * (1 - f3); py = -24 - 33 * f3 - Math.min(800, tall * 3) * f3 * (1 - f3); r = 1080 * f3; } // …onto its own head
        put(K.patty, px, py, r);
        if (once(0.2)) setFace('happy', 3.5);
        if (once(3.9)) setFace('surprised', 0.8);
        if (once(4.7)) { squashV -= 10; setFace('oof', 0.8); }
        if (once(5.5)) setFace('happy', 0.9);
      },
      arms: (T) => [0.5, [1, 2.3, 3.6].some((s) => T > s - 0.1 && T < s + 0.25) ? -2.1 : -1.15 + Math.sin(T * 5) * 0.08],
      gaze: (T) => T > 3.6 ? [0.2, -1.2] : [1.2, (T > 1 && T < 1.9) || (T > 2.3 && T < 3.2) ? -1 : 0.2],
    },
    // July: a one-firework parade, end to end, with a show overhead
    parade: {
      run: true, hold: '<path d="M0 5 V-32" stroke="#a5703a" stroke-width="1.5"/><g data-k="flag"><path d="M.7 -32 H25 V-16 H.7Z" fill="#fff" stroke="#b9b2a6" stroke-width=".5"/><path d="M.7 -30.8 H25 M.7 -26.2 H25 M.7 -21.6 H25 M.7 -17.2 H25" stroke="#d9434f" stroke-width="2.3"/><rect x=".7" y="-32" width="10" height="8.2" fill="#3a5fae"/><path d="M3 -30 h.1 M6 -30 h.1 M9 -30 h.1 M4.5 -28 h.1 M7.5 -28 h.1 M3 -26 h.1 M6 -26 h.1 M9 -26 h.1" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></g>',
      d() { S.q = 0.5 + trip(190, 3.8, 8); S.next = 0.9; S.rise = []; return S.q + 1.4; },
      go(T, dt, once) {
        if (once(0.3)) setFace('happy', D);
        const on = T > 0.5 && T < S.q;
        pose.x = far * glide(T, 0.5, S.q, 0.4);
        hopY = on ? Math.abs(Math.sin(T * 8)) * 3 : hops(T, [[S.q + 0.2, 0.45, 18], [S.q + 0.7, 0.4, 10]]);
        K.flag.setAttribute('transform', `skewY(${(Math.sin(T * 7) * 7).toFixed(1)})`);
        if (on && every(dt, 12)) fx(pose.x + rand(-60, 60), -100, rand(-10, 10), 10, 1.5, rand(0.9, 1.6), pick(['#d9434f', '#f4f1ea', '#4f7fd6']), 'confetti');
        // Rockets go up behind it, and burst.
        if (T > S.next && T < S.q + 0.3) { S.next = T + rand(0.55, 0.9); S.rise.push({ x: pose.x - rand(-30, 120), h: rand(0.45, 0.95) * Math.min(tall, 330), s: T, c: pick([['#d9434f', '#ff9a9a'], ['#4f8fd6', '#bfe0f5'], GOLD, ['#f4f1ea', '#d9434f', '#4f8fd6']]) }); }
        S.rise = S.rise.filter((r) => {
          const p = (T - r.s) / 0.5, h = r.h * (1 - (1 - p) ** 2);
          if (p < 1) { if (every(dt, 70)) fx(r.x, -h, rand(-8, 8), 30, 0.3, rand(0.7, 1.2), pick(SPARK)); return true; }
          for (let i = 0; i < 22; i++) { const an = i / 22 * TAU, v = rand(110, 150); fx(r.x, -r.h, Math.cos(an) * v, Math.sin(an) * v - 50, rand(0.7, 1.1), rand(1.2, 1.9), pick(r.c)); }
          return false;
        });
      },
      arms: (T, to) => { const s = Math.sin(T * 8); return T > 0.5 && T < S.q ? [to.L(-5, -6), -1, s > 0 ? s * 1.1 : 0, s < 0 ? s * 1.1 : 0] : [T > S.q ? 2.4 : 0.4, -1]; },
    },

    // August: eats a popsicle too fast
    freeze: {
      d: 5.8, hold: '<g data-k="ice"><path d="M0 1 V5" stroke="#d9b27a" stroke-width="2.2" stroke-linecap="round"/><g data-k="bar"><path d="M-3.6 1 V-8 Q-3.6 -12 0 -12 Q3.6 -12 3.6 -8 V1Z" fill="#e0524f" stroke="#a92f3a" stroke-width=".6"/><path d="M-3.6 -4 H3.6 V1 H-3.6Z" fill="#4f8fd6"/></g></g>',
      wear: '<path data-k="drip" d="M-9 -4 l2 7 l2 -6 l2 9 l2.4 -8.4 l2.2 8 l2 -7 l2 6 l2.4 -8.6z" fill="#c6e8fa" stroke="#7fbfe2" stroke-width=".6"/>',
      go(T, dt, once) {
        const cold = ease(T, 1.8, 2.3) * (1 - ease(T, 4.4, 5));
        put(K.drip, 0, 0, 0, 1, cold, Math.max(0.01, cold));
        K.ice.setAttribute('opacity', (1 - ease(T, 1.7, 2)).toFixed(2));
        K.bar.setAttribute('transform', `scale(1 ${(1 - 0.5 * ease(T, 0.6, 1.6)).toFixed(2)})`);
        pose.tint = cold > 0.02 ? `sepia(${(0.7 * cold).toFixed(2)}) hue-rotate(${(165 * cold).toFixed(0)}deg) saturate(${(1 + 1.8 * cold).toFixed(2)})` : '';
        pose.x = cold > 0.3 ? Math.sin(T * 75) * 1.1 : 0;
        if (once(0.3)) setFace('tongue', 1.4);
        if (once(1.8)) { setFace('oof', 2.7); }
        if (cold > 0.5 && every(dt, 7)) fx(rand(-20, 20), rand(-44, -8), 0, 0, 0.6, rand(0.9, 1.5), '#7fc4ea', 'twinkle');
        if (once(4.8)) setFace('tongue', 1); // worth it
      },
      arms: (T, to) => T < 1.7 ? [0.4, to.R(6, 1) + Math.sin(T * 12) * 0.15] : T < 4.5 ? [to.L(-6, -13), to.R(6, -13)] : [0.4, -0.4],
    },
    // August: extra sprinkles, please
    sprinkles: {
      d: 5.6, front: '<g data-k="jar"><rect x="-6" y="-9" width="12" height="15" rx="2" fill="#f7d9e6" stroke="#c98fa8"/><path d="M-6.8 -9 H6.8 V-12 Q0 -16 -6.8 -12Z" fill="#b9b2c6" stroke="#8d86a0" stroke-width=".7"/><path d="M-3 0 l2 1 M2 -3 l1.5 2 M-2 -5 l2 -.6 M1 3 l2 -1" stroke="#d9434f" stroke-width="1.2" stroke-linecap="round"/></g>',
      wear: Array.from({ length: 16 }, (_, i) => {
        const an = -Math.PI * (0.08 + 0.84 * ((i * 0.618) % 1)), d = 5.6 + (i % 4) * 0.9;
        return `<path data-k="s${i}" d="M${(Math.cos(an) * d).toFixed(1)} ${(-8 + Math.sin(an) * d).toFixed(1)} l${(Math.cos(i * 2) * 1.8).toFixed(1)} ${(Math.sin(i * 2) * 1.8).toFixed(1)}" stroke="${CANDY[i % 5]}" stroke-width="1.2" stroke-linecap="round"/>`;
      }).join(''),
      go(T, dt, once) {
        const pour = T > 0.9 && T < 3, dance = span(T, 3, 3.2) * (1 - span(T, 5, 5.3));
        put(K.jar, 2 + (pour ? Math.sin(T * 24) * 3 : 0), -86 - 50 * (1 - ease(T, 0, 0.7)) - 50 * ease(T, 3.1, 3.8), 180 * ease(T, 0.5, 0.9) - 12);
        if (pour && every(dt, 42)) fx(rand(-10, 12), -72, rand(-16, 16), 40, 0.42, rand(0.8, 1.1), pick(CANDY), 'confetti');
        for (let i = 0; i < 16; i++) K['s' + i].setAttribute('opacity', T > 1.2 + i * 0.1 ? 1 : 0);
        if (once(0.9)) setFace('tongue', 1.2);
        if (once(2.1)) setFace('happy', 3.4);
        pose.r = Math.sin(T * 8) * 0.13 * dance; hopY = Math.abs(Math.sin(T * 8)) * 5 * dance;
      },
      arms: (T) => T < 3 ? [2.3, -2.3] : [1.6 + Math.sin(T * 8) * 0.7, -1.6 + Math.sin(T * 8) * 0.7],
      gaze: (T) => T < 3 ? [0, -1.2] : [0, 0],
    },
    // August: a seagull takes the cherry, and has to be chased for it (the empty hat is so its own comes off)
    gull: {
      run: true, hat: ' ', front: '<g data-k="gull"><path data-k="wing" d="M2 -2 Q-4 -18 -17 -19 Q-11 -10 -9 -1Z" fill="#c3ccd8" stroke="#8793a3" stroke-width=".8"/><path d="M-17 3 Q-6 -8 8 -5 Q12 -10 17 -6 Q19 -3 15 -1 Q8 8 -6 5 Q-12 5 -17 3Z" fill="#fbfbf9" stroke="#8793a3" stroke-width=".8"/><path d="M17 -5 l7 2 l-7 2z" fill="#f0a23a" stroke="#c97f1f" stroke-width=".5"/><circle cx="14.5" cy="-5" r="1" fill="#2a2420"/></g><circle data-k="loot" r="2.6" fill="#d9434f" stroke="#a92f3a" stroke-width=".5"/>',
      d() { S.q = 2 + trip(270, 2.6, 5.5); return S.q + 2.4; },
      go(T, dt, once) {
        const q = S.q, cherry = bodyG.querySelector('.bd-cherry'), a1 = ease(T, 0.2, 1.5), away = ease(T, q, q + 1.4), px = far * glide(T, 2, q, 0.4), running = T > 2 && T < q;
        pose.x = px; pose.r = running ? 0.14 : 0;
        const leaps = []; for (let s = 2.5; s < q - 0.7; s += 1.1) leaps.push([s, 0.55, 34]);
        hopY = hops(T, leaps) || (running ? Math.abs(Math.sin(T * 14)) * 4 : 0);
        const lead = far * glide(T, 1.5, q - 0.1, 0.4), from = -rear - 70; // it gets a head start
        const gx = T < 1.5 ? from + (-24 - from) * a1 : -24 + lead + 24 * ease(T, 1.5, 2) + 150 * away;
        const gy = T < 1.5 ? -Math.min(tall, 230) + (Math.min(tall, 230) - 39) * a1 : -39 - 42 * ease(T, 1.5, 2.1) + Math.sin(T * 4) * 8 * ease(T, 1.5, 2.1) - 150 * away;
        put(K.gull, gx, gy, T < 1.5 ? 18 * (1 - a1) : -8 - 14 * away, 1.2, 1 - ease(T, q + 1, q + 1.4));
        K.wing.setAttribute('transform', `scale(1 ${Math.cos(T * 15).toFixed(2)})`);
        const f = span(T, q, q + 0.45); // it laughs, and drops it
        if (T >= q && !S.from) S.from = [gx + 28, gy];
        if (f > 0) put(K.loot, S.from[0] + (far - S.from[0]) * f, S.from[1] + (-40 - S.from[1]) * f * f, 0, 1, f < 1 ? 1 : 0); else put(K.loot, gx + 29, gy, 0, 1, T > 1.5 ? 1 : 0);
        if (once(1.5)) { cherry.style.display = 'none'; setFace('surprised', 1); squashV -= 5; burst(0, -44, 8, SNOW, 'leaf', 70, 1.6); }
        if (once(2.5)) setFace('oof', Math.max(0.1, q - 2.5));
        if (once(q)) setFace('surprised', 0.5);
        if (once(q + 0.45)) { cherry.style.display = ''; squashV -= 7; setFace('happy', 1.9); burst(px, -44, 12, GOLD, 'twinkle', 70, 1.7); }
      },
      arms: (T) => { const s = Math.sin(T * 14); return T < 1.5 ? [0.2, -0.2] : T < S.q ? [2.3 + s * 0.3, -2.3 + s * 0.3, s * 0.7, -s * 0.7] : [2.3, -2.3]; },
      gaze: (T) => T < 1.5 ? [-1, -0.8] : T < S.q ? [1.2, -0.8] : T < S.q + 0.5 ? [0, -1.2] : [0, 0],
    },

    // September: back to school
    study: {
      d: 6.6, sit: true,
      wear: '<g><path d="M0 9 Q-6 6 -13 8 V17 Q-6 15 0 18 Q6 15 13 17 V8 Q6 6 0 9Z" fill="#fdfaf1" stroke="#3a74b5" stroke-width="1.2" stroke-linejoin="round"/><path d="M-10.5 10.2 q4 -1 8 .6 M-10.5 12.6 q4 -1 8 .6 M2.5 10.8 q4 -1.6 8 -.6 M2.5 13.2 q4 -1.6 8 -.6" fill="none" stroke="#b4ab9b" stroke-width=".6"/><path d="M0 9 V18" stroke="#3a74b5" stroke-width=".8"/><path data-k="page" d="M0 9 Q6 5 12 7.4 V16.4 Q6 14.6 0 18Z" fill="#fffdf6" stroke="#b4ab9b" stroke-width=".5"/></g><g fill="#ffffff55" stroke="#2a2420" stroke-width=".9"><circle cx="-3" cy="-5" r="2.8"/><circle cx="3" cy="-5" r="2.8"/></g>',
      go(T, dt, once) {
        const p = ((T - 0.6) % 1.3) / 0.45, flip = T > 0.6 && T < 4.6 && p > 0 && p < 1 ? Math.cos(p * Math.PI) : 1;
        K.page.setAttribute('transform', `scale(${flip.toFixed(2)} 1)`);
        if (once(4.8)) { setFace('happy', 1.7); squashV += 6; burst(0, -38, 8, GOLD, 'spark', 70, 1.2); }
      },
      arms: (T, to) => T > 4.8 ? [to.L(-9, 12), -2.8] : [to.L(-9, 12), to.R(9, 12)],
      gaze: (T) => T > 4.8 ? [0, -0.6] : [Math.sin(T * 5) * 0.7, 1],
    },
    // September: takes a run-up and dives into a leaf pile
    pile: {
      run: 230, d: 6.6, front: `<g data-k="pile">${leafPile}</g>`,
      go(T, dt, once) {
        const hid = T > 1.95 && T < 3.9, up = pop(T, 0.1), jump = span(T, 1.2, 1.95);
        put(K.pile, far + (T > 2.2 && T < 3.8 && Math.sin(T * 5) > 0 ? Math.sin(T * 26) * 2.5 : 0), 1, 0, 1.2 * up * (T > 1.95 ? 1 + 0.12 * Math.exp(-5 * (T - 1.95)) : 1) * (1 - 0.7 * ease(T, 3.9, 4.6))); // what's left once it bursts out
        pose.x = far * (0.45 * ease(T, 0.6, 1.2) * (1 - jump) + jump);
        hopY = T > 0.6 && T < 1.2 ? Math.abs(Math.sin(T * 14)) * 4 : hops(T, [[1.2, 0.75, 92], [3.9, 0.85, 84]]);
        pose.s = hid ? 0.55 : 1;
        pose.r = jump > 0 && jump < 1 ? TAU * jump : T > 3.9 && T < 4.7 ? -TAU * 2 * ease(T, 3.9, 4.7) : 0;
        const toss = (n) => { for (let i = 0; i < n; i++) fx(far + rand(-22, 22), -18, rand(-130, 130), rand(-250, -80), rand(1.2, 2.2), rand(1.6, 2.8), pick(FALL), 'leaf'); };
        if (once(0.4)) setFace('happy', 1.6);
        if (once(1.95)) toss(26);
        if (once(3.9)) { toss(40); setFace('happy', 2.5); }
        if (once(4.75)) toss(10);
      },
      arms: (T) => { const s = Math.sin(T * 14); return T > 1.95 && T < 3.9 ? [0.2, -0.2] : T > 0.6 && T < 1.2 ? [0.4 + s * 0.6, -0.4 + s * 0.6, s * 0.7, -s * 0.7] : [2.5, -2.5]; },
    },
    // September: a field goal from the other end of the bar
    football: {
      back: '<g data-k="goal"><path d="M0 0 V-38 M-18 -84 V-38 H18 V-84" fill="none" stroke="#e8b92e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>',
      front: '<g data-k="ball"><path d="M-8 0 Q0 -8 8 0 Q0 8 -8 0Z" fill="#8a4b25" stroke="#5f3115" stroke-width=".7"/><path d="M-3 0 H3 M-1.8 -1.3 V1.3 M0 -1.3 V1.3 M1.8 -1.3 V1.3" stroke="#fdfaf1" stroke-width=".7"/></g>',
      d() { S.hit = 1.35 + trip(520, 1.2, 2.3); S.up = Math.min(tall * 0.75, 90 + far * 0.2, 300) * 4; return S.hit + 3.6; },
      go(T, dt, once) {
        const h = S.hit, p = span(T, 1.35, h);
        put(K.goal, far - 14, 0, 0, pop(T, 0.1));
        pose.x = -Math.min(30, rear) * ease(T, 0.3, 0.9) * (1 - ease(T, 1, 1.35)) + 4 * ease(T, 1, 1.35) * (1 - ease(T, h + 2, h + 3));
        put(K.ball, 15 + (far - 29) * p, -6 - 54 * p - S.up * p * (1 - p), -60 + 360 * (2 + Math.round(h)) * p, 1.15, 1 - span(T, h, h + 0.15));
        if (p > 0 && p < 1 && every(dt, 30)) fx(15 + (far - 29) * p, -6 - 54 * p - S.up * p * (1 - p), 0, 0, 0.5, rand(0.7, 1.2), '#d9a441', 'twinkle');
        if (once(1.35)) { puff(...at(15, -3), 6, '#c2b59b'); squashV += 4; setFace('surprised', h - 1.35); }
        if (once(h)) { setFace('happy', 3.3); confetti(...at(far - 14, -60), 46); confetti(...at(0, -34), 24); }
        hopY = hops(T, [[h + 0.05, 0.5, 30], [h + 0.7, 0.4, 8], [h + 1.2, 0.4, 8], [h + 1.7, 0.4, 8], [h + 2.2, 0.4, 8]]);
        pose.r = T > h + 0.7 && T < h + 2.7 ? Math.sin((T - h - 0.7) * Math.PI * 2) * 0.16 : 0;
      },
      arms: (T) => {
        if (T > S.hit) return T < S.hit + 0.7 ? [3, -3] : [1.5 + Math.sin(T * 12), -1.5 + Math.sin(T * 12)];
        return T > 1.1 && T < 1.6 ? [0.9, -0.9, 0.4, -1.4] : [0.9, -0.9];
      },
      gaze: (T) => [1.2, T > 1.35 && T < S.hit ? -0.9 : -0.2],
    },

    // October: somebody's behind you
    ghost: {
      d: 7, back: '<g data-k="ghost"><path d="M-14 -4 q-9 -6 -7 -13 M14 -4 q9 -6 7 -13" stroke="#a9a9bd" stroke-width="6.6" stroke-linecap="round" fill="none"/><path d="M-14 14 V-8 Q-14 -24 0 -24 Q14 -24 14 -8 V14 Q10 8 7 13 Q3.5 18 0 13 Q-3.5 8 -7 13 Q-10 18 -14 14Z" fill="#f7f7fb" stroke="#a9a9bd"/><path d="M-13 -4 q-9.4 -6 -8 -13 M13 -4 q9.4 -6 8 -13" stroke="#f7f7fb" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="-5" cy="-9" rx="2" ry="3" fill="#2a2420"/><ellipse cx="5" cy="-9" rx="2" ry="3" fill="#2a2420"/><ellipse data-k="mouth" cx="0" cy="0" rx="3" ry="3.6" fill="#2a2420"/></g>',
      go(T, dt, once) {
        const rise = ease(T, 0.4, 2), off = ease(T, 4.2, 6.8);
        put(K.ghost, 27 + Math.sin(T * 2) * 3 + far * 0.85 * off, -20 - 14 * rise - Math.min(tall, 320) * off + Math.sin(T * 6) * 14 * off, Math.sin(T * 3) * 4 + 14 * off, (0.8 + 0.2 * rise) * (1 + 0.5 * pop(T, 2.2)), 0.92 * rise * (1 - span(T, 6, 6.8))); // BOO, then off across the screen
        K.mouth.setAttribute('ry', T > 2.2 && T < 3 ? 4.6 : 1.6);
        if (once(2.2)) { setFace('surprised', 1.6); flail = 1; squashV -= 4; }
        hopY = hops(T, [[2.25, 0.6, 40], [2.9, 0.3, 6]]); pose.x = -18 * ease(T, 2.25, 2.8) * (1 - ease(T, 4.6, 5.4));
        if (once(3.9)) setFace('happy', 2);
      },
      arms: (T) => T > 2.2 && T < 3 ? [2.6, -2.6] : T > 4.2 ? [0.3, -2.5 + Math.sin(T * 11) * 0.35] : [0.3, -0.3],
      gaze: (T) => T < 2.2 ? [-1, 0] : [1.2, -0.6],
    },
    // October: a lap of the whole screen on a broomstick, and a landing that needs work
    broom: {
      run: true, hat: '<path d="M-6.5 -1 Q-3 -13 2 -19 Q7 -21 9 -17 Q5 -17 5 -13 Q5 -6 7 -1Z" fill="#5a4580" stroke="#31244a" stroke-width=".7"/><path d="M-6.3 -2 L-5.4 -5 L5.9 -5 L6.7 -2Z" fill="#f0913a"/><ellipse cx="0" cy="-.6" rx="12" ry="2.2" fill="#5a4580" stroke="#31244a" stroke-width=".7"/>',
      front: '<g data-k="broom"><path d="M-18 0 H32" stroke="#8a5a35" stroke-width="2.4" stroke-linecap="round"/><path d="M-17 0 Q-24 -7 -36 -7 L-34 -3 L-38 0 L-34 3 L-36 7 Q-24 7 -17 0Z" fill="#d9a441" stroke="#a5752a" stroke-width=".7"/><path d="M-19 -3 V3" stroke="#a5752a" stroke-width="1.6"/></g>',
      d() {
        S.path = flight([[0, 0.02], [0.12, 0.12], [0.5, 0.45], [0.88, 0.8], [0.97, 0.97], [0.8, 1], [0.45, 0.82], [0.12, 0.96], [0.02, 0.76], [0.14, 0.52], [0.42, 0.62], [0.7, 0.5], [0.9, 0.3], [1, 0]].map(([u, v]) => [u * far, v * tall]));
        S.q = 1 + Math.min(9, Math.max(4.6, S.path.len / 520)); S.way = 1; S.tilt = 0; return S.q + 1.9;
      },
      go(T, dt, once) {
        const q = S.q, v = span(T, 1, q), u = v < 0.15 ? v * v / 0.3 / 0.925 : (v - 0.075) / 0.925; // gets up to speed, and never slows down
        const [px, py] = S.path.at(u), [nx, ny] = S.path.at(Math.min(1, u + 0.004)), fly = T > 1 && T < q;
        if (fly && u < 0.99) {
          S.way += ((nx >= px ? 1 : -1) - S.way) * Math.min(1, dt * 9); // swings round when it turns back
          S.tilt += (-Math.atan2(ny - py, Math.abs(nx - px) + 0.5) * Math.sign(S.way) * 0.75 - S.tilt) * Math.min(1, dt * 8);
        }
        const up = 10 * ease(T, 0.5, 1);
        pose.x = px; hopY = fly || T <= 1 ? py + up : hops(T, [[q, 0.4, 22], [q + 0.4, 0.25, 8]]); pose.r = fly ? S.tilt : T > q && T < q + 0.4 ? TAU * span(T, q, q + 0.4) : 0;
        const ca = Math.cos(pose.r), sa = Math.sin(pose.r);
        if (T < q) put(K.broom, pose.x - sa * 15, -20 - hopY + ca * 15, pose.r * 57.3, Math.abs(S.way) < 0.12 ? 0.12 : S.way, ease(T, 0.2, 0.5), 1);
        else { const b = span(T, q, q + 0.9); put(K.broom, px - 90 * b, -6 - 190 * b * (1 - b), -540 * b, 1, 1 - ease(T, q + 1.1, q + 1.7)); }
        if (fly && every(dt, 70)) fx(px - 34 * S.way * ca, -5 - hopY - 34 * S.way * sa, rand(-10, 10), 0, rand(0.6, 1.4), rand(1, 1.9), pick(['#b48ae0', '#f0913a', '#ffd34d']), 'twinkle');
        if (once(0.8)) setFace('happy', S.q - 1.7);
        if (once(q - 0.8)) setFace('surprised', 0.8);
        if (once(q)) { crash(420, -820, 9); puff(...at(px, -6), 16, '#b9b2a6'); burst(px, -10, 22, ['#d9a441', '#b48ae0', '#f0913a'], 'spark', 190, 1.5); }
      },
      arms: (T, to) => T < S.q ? [to.L(-5, 13), to.R(9, 13), 0.5, 0.5] : T < S.q + 1.7 ? [1.2, -1.2] : [0.4, -2.4],
      gaze: (T) => T < S.q ? [S.way * 1.2, 0] : [0, 0],
    },
    // October: trick or treat
    candy: {
      d: 6.8, front: `${CANDY.map((c, i) => `<g data-k="c${i}"><path d="M-3.6 0 l-4 -2.6 v5.2z M3.6 0 l4 -2.6 v5.2z" fill="${c}"/><circle r="3.6" fill="${c}" stroke="#00000030"/><path d="M-1.6 -1.6 q1.6 1.6 0 3.2" stroke="#fff" stroke-width=".9" fill="none" opacity=".7"/></g>`).join('')}<g data-k="big"><path d="M-10 0 l-9 -6 v12z M10 0 l9 -6 v12z" fill="#f29bb0" stroke="#c9506b" stroke-width=".7"/><circle r="10.5" fill="#f7f1e6" stroke="#c9506b"/><path d="M-6 0 a6 6 0 1 1 6 6 a4 4 0 1 1 0 -8" fill="none" stroke="#e0524f" stroke-width="2"/></g>`,
      wear: '<path d="M-8 6 Q0 -2 8 6" fill="none" stroke="#3a3a42" stroke-width="1.2" opacity="0"/><path d="M-9 8 H9 L7 20 H-7Z" fill="#5a4580" stroke="#31244a"/><path d="M-3.8 12 l1.6 -2 l1.6 2z M.6 12 l1.6 -2 l1.6 2z M-3.6 14.6 l1.8 1.4 l1.8 -1.4 l1.8 1.4 l1.8 -1.4 q-3.6 5 -7.2 0z" fill="#ffd34d"/>',
      go(T, dt, once) {
        for (let i = 0; i < 5; i++) {
          const p = span(T, 0.9 + i * 0.45, 1.5 + i * 0.45);
          put(K['c' + i], (i % 2 ? 9 : -9) * (1 - p), -110 + 96 * p * p, 300 * p, 1, p > 0 && p < 1 ? 1 : 0);
          if (once(1.5 + i * 0.45)) squashV -= 2.5;
        }
        const b = span(T, 3.9, 4.5), off = span(T, 4.5, 4.9), roll = 24 * off + (far + 60) * span(T, 4.7, 6.6) ** 1.5; // and the king-size one, which rolls away
        put(K.big, roll, b < 1 ? -Math.min(tall, 240) + (Math.min(tall, 240) - 50) * b * b : -50 + 39 * off * off, roll / 10.5 * 57.3, 1, b > 0 ? 1 : 0);
        if (once(0.4)) { setFace('happy', 3.2); }
        if (once(3.8)) setFace('surprised', 0.7);
        if (once(4.5)) { squashV -= 12; dizzy = 0.7; }
        if (once(5.2)) setFace('love', 1);
      },
      arms: (T, to) => [to.L(-9, 10), to.R(9, 10)], gaze: (T) => T < 4.5 ? [0, -1.2] : [1.2, 0.6],
    },

    // November: nobody here but us pizzas (tiptoes off, freezing whenever it might have been seen)
    disguise: {
      run: 420, hold: '<path d="M0 6 V-12" stroke="#8a5a35" stroke-width="1.8"/><g data-k="sign"><rect x="-25" y="-36" width="50" height="25" rx="1.5" fill="#fdf6e0" stroke="#8a5a35"/><text y="-25.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="8.5" fill="#b5342a">EAT MORE</text><text y="-15.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="9.5" fill="#b5342a">PIZZA</text></g>',
      wear: '<g data-k="mask"><path d="M-6.6 -5 Q-3.2 -7 -.8 -4.8 M6.6 -5 Q3.2 -7 .8 -4.8" stroke="#2a2420" stroke-width="1.8" fill="none"/><circle cx="-3.2" cy="-2" r="3" fill="none" stroke="#2a2420"/><circle cx="3.2" cy="-2" r="3" fill="none" stroke="#2a2420"/><path d="M0 -1.6 Q3.4 2.6 0 3 Q-3.4 2.6 0 -1.6Z" fill="#f0b48a" stroke="#c9835a" stroke-width=".5"/><path d="M0 3.2 Q-3 2 -7 5.6 Q-3 7.4 0 4.8 Q3 7.4 7 5.6 Q3 2 0 3.2Z" fill="#2a2420"/></g>',
      d: 9.2,
      go(T, dt, once) {
        put(K.mask, 0, -12 * (1 - ease(T, 0.2, 0.6)));
        put(K.sign, 11, 0, 0, dir, 1, 1); // so the words read the right way round
        let u = 0; S.step = false;
        for (const s of [1.6, 3.5, 5.4]) { u += ease(T, s, s + 1.3) / 3; if (T > s && T < s + 1.3) S.step = true; }
        pose.x = far * u; hopY = S.step ? Math.abs(Math.sin(T * 8)) * 4 : 0; pose.r = S.step ? Math.sin(T * 8) * 0.07 : 0;
        if (once(2.9) || once(4.8)) { setFace('surprised', 0.6); squashV -= 3; }
        if (once(7.2)) setFace('wink', 1.6);
      },
      arms: (T) => { const s = Math.sin(T * 8); return S.step ? [0.8, -1.2, s * 0.6, -s * 0.6] : [0.4, -1.2]; },
      gaze: (T) => S.step ? [1.2, 0] : [Math.sin(T * 5) > 0 ? 1.5 : -1.5, 0],
    },
    // November: saves room for pie, then doesn't
    pie: {
      d: 7, sit: true, hold: '<g data-k="pie"><path d="M-11 -3 L6 -8 L8 0 L-11 2Z" fill="#d9822b" stroke="#a85f1a" stroke-width=".7"/><path d="M5 -9.5 Q10 -7 9.5 1 L6.5 1.4 Z" fill="#e2b071" stroke="#b98243" stroke-width=".7"/><path d="M-4 -6 q1 -5 5 -3.5 q3 -.5 2 2z" fill="#fdfaf3" stroke="#d9d0bd" stroke-width=".5"/></g>',
      go(T, dt, once) {
        let eaten = 0;
        for (const s of [0.9, 1.7, 2.5]) { if (once(s)) { setFace('tongue', 0.4); burst(10, -20, 5, ['#d9822b', '#e2b071'], 'spark', 40, 0.9); } if (T > s) eaten++; }
        put(K.pie, 0, 0, 0, [1, 0.72, 0.42, 0][eaten]);
        const full = (ease(T, 0.9, 1.2) + ease(T, 1.7, 2) + ease(T, 2.5, 2.8)) / 3 * (1 - ease(T, 4.45, 4.75));
        pose.s = 1 + 0.75 * full; // all of it gets bigger, not just the middle
        if (once(2.9)) setFace('happy', 1.1);
        if (once(4)) setFace('oof', 0.45);
        pose.x = T > 4 && T < 4.45 ? Math.sin(T * 60) * 1.2 : 0;
        hopY = hops(T, [[4.45, 0.6, 46]]); // the burp gives it some lift
        if (once(4.45)) { setFace('surprised', 0.7); puff(...at(8, -26), 22, '#cdbb9a'); }
        if (once(5.05)) squashV -= 6;
        if (once(5.4)) setFace('wink', 1.3);
      },
      arms: (T, to) => T < 2.7 ? [0.4, [0.9, 1.7, 2.5].some((s) => T > s - 0.3 && T < s + 0.15) ? to.R(8, 1) : to.R(13, 6)] : T > 4.4 && T < 5.1 ? [2.2, -2.2] : [to.L(-5, 6) + Math.sin(T * 5) * 0.12, to.R(5, 6) - Math.sin(T * 5) * 0.12],
    },
    // November: chased down the bar by the cutlery, until it's had enough
    fork: {
      run: true, front: '<g data-k="chase"><g data-k="fk"><path d="M0 0 V-20 M-5 -34 V-25 Q-5 -20 0 -20 Q5 -20 5 -25 V-34 M0 -34 V-20" fill="none" stroke="#98a1ae" stroke-width="2.4" stroke-linecap="round"/></g><g data-k="kn"><path d="M0 0 V-14" stroke="#6b4a2b" stroke-width="3.4" stroke-linecap="round"/><path d="M-2 -14 V-35 Q5 -30 3 -14Z" fill="#c3cad4" stroke="#8793a3" stroke-width=".7"/></g></g>',
      d() { S.q = 1 + trip(280, 2.6, 5.5); S.flee = S.q + 1.5; S.out = S.flee + trip(600, 0.9, 1.9); return S.out + 0.7; },
      go(T, dt, once) {
        const { q, flee, out } = S, running = T > 1 && T < q, px = far * glide(T, 1, q, 0.4), back = span(T, flee, out), s = Math.sin(T * 16), c = Math.cos(T * 16), still = T > q + 0.5 && T < flee ? 0.15 : 1;
        const cx = T < flee ? -56 - (rear + 60) * (1 - ease(T, 0, 0.9)) + far * glide(T, 1.1, q + 0.2, 0.4) + Math.sin(T * 3) * 7 * still : far - 56 - (far + rear + 30) * back ** 1.3;
        put(K.chase, cx, 0, T > flee ? -10 : 8 * still, 1.15);
        put(K.fk, -8, -Math.abs(s) * 8 * still, 8 * s * still); put(K.kn, 8, -Math.abs(c) * 8 * still, -8 * s * still);
        pose.x = px; pose.r = running ? 0.16 : 0;
        hopY = running ? hops(T, [[1 + (q - 1) * 0.5, 0.55, 40]]) || Math.abs(Math.sin(T * 14)) * 5 : hops(T, [[flee, 0.35, 14]]);
        pose.s = 1 + 0.9 * pop(T, q + 0.8) * (1 - ease(T, out - 0.2, out + 0.4)); // puffs itself up
        tailGoal = T > q + 0.7 && T < out ? 1.6 : 0;
        if (running && every(dt, 10)) puff(...at(px - 8, -2), 1, '#c9c2b6');
        if (once(0.7)) setFace('surprised', q);
        if (once(q + 0.5)) setFace('oof', out - q - 0.4);
        if (once(flee)) { puff(...at(px - 20, -20), 8, '#c9c2b6'); flail = 0.4; }
        if (once(out)) setFace('happy', 0.9);
      },
      arms: (T) => T > 1 && T < S.q ? panic(T) : T > S.q + 0.7 && T < S.out ? [2.1 + Math.sin(T * 20) * 0.15, -2.1 + Math.sin(T * 20) * 0.15] : [0.4, -0.4],
      gaze: () => [-1.2, 0],
    },

    // December: ho ho ho
    santa: {
      d: 5.4, hat: '<path d="M-7 0 Q-6 -9 4 -12 Q9 -13 11 -7.5 Q6 -9 7 0Z" fill="#d9434f" stroke="#a92f3a" stroke-width=".6"/><rect x="-7.6" y="-1.6" width="15.2" height="3.4" rx="1.7" fill="#fdfcf8" stroke="#d5d0c4" stroke-width=".4"/><circle cx="11" cy="-7" r="2.4" fill="#fdfcf8" stroke="#d5d0c4" stroke-width=".4"/>',
      wear: '<path d="M-7 4.6 Q-3 5.6 0 4.2 Q3 5.6 7 4.6 Q8.5 11 4.4 13.4 Q2 17 0 17 Q-2 17 -4.4 13.4 Q-8.5 11 -7 4.6Z M-1.6 6.6 Q0 8.4 1.6 6.6Z" fill="#fdfcf8" stroke="#cfc9bb" stroke-width=".6" fill-rule="evenodd"/>',
      go(T, dt, once) {
        for (const s of [1, 1.7, 2.4]) if (once(s)) { say('HO', (s - 1.7) * 34, -56, '#d9434f', 1.8); squashV -= 6; setFace('happy', 0.9); }
        pose.s = 1 + (T > 0.9 && T < 3.1 ? Math.abs(Math.sin(T * 13)) * 0.12 : 0);
        if (every(dt, 14)) fx(rand(-44, 44), -78, rand(-8, 8), rand(20, 40), 1.5, rand(1, 1.7), pick(SNOW), 'snow');
        if (once(3.5)) setFace('wink', 1.5);
      },
      arms: (T, to) => T < 3.3 ? [to.L(-6, 10), to.R(6, 10)] : [0.5, -2.5 + Math.sin(T * 11) * 0.35],
    },
    // December: opens one early
    gift: {
      d: 4.6, front: '<g data-k="jack"><path data-k="coil" fill="none" stroke="#8793a3" stroke-width="1.6"/><g data-k="head"><circle cy="-7" r="8" fill="#f4f6fa" stroke="#b9c6d6"/><circle cx="-2.6" cy="-8.4" r="1.1" fill="#2a2420"/><circle cx="2.6" cy="-8.4" r="1.1" fill="#2a2420"/><path d="M0 -6.8 l5 1.2 l-5 1z" fill="#f0913a"/><path d="M-3 -3.2 q3 2.2 6 0" fill="none" stroke="#2a2420" stroke-width=".9"/><path d="M-5 -14 L0 -25 L5 -14Z" fill="#4f8fd6" stroke="#3a74b5" stroke-width=".7"/><circle cy="-25" r="1.9" fill="#f6d55c"/></g></g><g data-k="box"><rect x="-13" y="-19" width="26" height="19" rx="1" fill="#d9434f" stroke="#a92f3a"/><rect x="-2.6" y="-19" width="5.2" height="19" fill="#f6d55c"/></g><g data-k="lid"><rect x="-15" y="-5" width="30" height="5.6" rx="1" fill="#e2606a" stroke="#a92f3a"/><rect x="-2.6" y="-5" width="5.2" height="5.6" fill="#f6d55c"/><path d="M0 -5 q-9 -8 -9 -2 q1 3 9 2 q9 -8 9 -2 q-1 3 -9 2z" fill="#f6d55c" stroke="#d9a52a" stroke-width=".7"/></g>',
      go(T, dt, once) {
        const drop = pop(T, 0.1), shake = T > 1 && T < 2.2 ? Math.sin(T * 40) * 2.4 * span(T, 1, 2.2) : 0, f = span(T, 2.3, 3.5);
        put(K.box, 42, 0, shake, drop);
        put(K.lid, 42 + 34 * f, -19 - 230 * f * (1 - f) + 18 * f, shake + 360 * f, drop, 1 - ease(T, 3.4, 3.9));
        const h = 26 * pop(T, 2.3) + Math.sin(T * 12) * 2 * span(T, 2.6, 3) * (1 - span(T, 3, 5.4)), sway = Math.sin(T * 5) * 7 * span(T, 2.3, 2.8);
        K.jack.setAttribute('opacity', T > 2.3 ? 1 : 0); put(K.head, 42 + sway, -16 - h, sway);
        let z = 'M42 -14';
        for (let i = 1; i <= 8; i++) z += ` L${(42 + sway * i / 8 + (i % 2 ? 5 : -5)).toFixed(1)} ${(-14 - h * i / 8).toFixed(1)}`;
        K.coil.setAttribute('d', z);
        if (once(0.9)) setFace('love', 1.3);
        if (once(2.3)) { confetti(...at(42, -22), 34); crash(-480, 430, -11); } // knocked flying
      },
      arms: (T) => [0.5, -1.4 + Math.sin(T * 14) * 0.15],
      gaze: (T) => [1.2, T > 2.3 ? -0.5 : 0.4],
    },
    // December: sleds from a hill at one end to a snowbank at the other
    sled: {
      run: true, back: '<path data-k="snow" fill="#eef4fb" stroke="#b9c9dc"/>',
      wear: '<path data-k="cap" d="M-9 0 Q-7 -6 -2 -6 Q1 -9 5 -6 Q9 -4 9 0Z" fill="#f4f6fa" stroke="#b9c6d6"/>',
      front: '<g data-k="sled"><path d="M-21 0 H17 Q26 0 25 -9" fill="none" stroke="#6b4a2b" stroke-width="2" stroke-linecap="round"/><path d="M-13 0 V-6 M10 0 V-6" stroke="#6b4a2b" stroke-width="1.8"/><rect x="-20" y="-9" width="38" height="3.6" rx="1.5" fill="#d9434f" stroke="#a92f3a" stroke-width=".7"/></g><path data-k="bank" d="M-46 3 Q-40 -10 -28 -14 Q-20 -30 -4 -25 Q12 -36 24 -20 Q40 -16 48 3Z" fill="#f4f8fd" stroke="#b9c9dc"/>',
      d() {
        S.q = 1.9 + trip(430, 2.1, 4.6); S.ramp = far * 0.62; S.lip = 28; S.jump = 290;
        const top = Math.min(110, far * 0.22, tall * 0.4), run = Math.min(460, far * 0.42), roll = (v) => v * v * (3 - 2 * v);
        S.h = (s) => (s < -70 || s > run ? 0 : s < 0 ? top * roll((s + 70) / 70) : top * (1 - roll(s / run))) + ramp(s);
        K.snow.setAttribute('d', land(S.h, -80, far + 70));
        return S.q + 1.8;
      },
      go(T, dt, once) {
        const q = S.q, on = ease(T, 0.2, 1.3) * (1 - ease(T, q + 1.1, q + 1.7)), seat = 8 * ease(T, 0.2, 0.7) * (1 - ease(T, q, q + 0.1));
        put(K.snow, 0, 1, 0, 1, on, Math.max(0.01, on));
        const go = span(T, 1.9, q), px = far * (0.45 * go * go + 0.55 * go) * (go > 0 ? Math.min(1, go * 5 + 0.1) : 0);
        ride(dt, px);
        const spin = S.air ? Math.sin(S.airP * Math.PI) * -0.5 : 0;
        pose.x = px; hopY = S.y * on + seat; pose.r = T < q ? S.tilt + spin : 0;
        if (T < q) put(K.sled, px - Math.sin(pose.r) * 28, -20 - hopY + Math.cos(pose.r) * 28, pose.r * 57.3, 1, ease(T, 0.2, 0.7));
        else { const b = span(T, q, q + 0.8); put(K.sled, far - 70 * b, -150 * b * (1 - b), -360 * b, 1, 1 - ease(T, q + 1, q + 1.5)); }
        put(K.bank, far + 6, 1, 0, T < q ? on : on * (1 + 0.15 * Math.exp(-6 * (T - q))));
        put(K.cap, 0, -15, 0, 1, T > q ? 1 : 0);
        if (go > 0.05 && T < q && !S.air && every(dt, 60)) fx(px - 20, -S.y - 3, rand(-130, -20), rand(-90, -20), 0.5, rand(0.8, 1.6), pick(SNOW));
        if (S.landed) { S.landed = false; squashV -= 8; burst(px, -4, 18, SNOW, 'spark', 120, 1.5); setFace('happy', 3); }
        if (once(1.8)) setFace('happy', 4);
        if (once(q - 0.35)) setFace('surprised', 0.5);
        if (once(q)) { burst(far, -18, 50, SNOW, 'spark', 220, 2); crash(330, 560, 12); } // the sled stops, it doesn't
      },
      arms: (T) => T > 1.9 && T < S.q ? [2.6 + Math.sin(T * 12) * 0.15, -2.6 + Math.sin(T * 12) * 0.15, -0.8, -0.8] : T > S.q + 1.5 ? [2.3, -2.3] : T > S.q ? [1.3, -1.3] : [0.9, -0.9, -0.5, -0.5],
      gaze: () => [1.2, 0],
    },
  };
  // The scenes in buddy-acts.js work with the same tools.
  const moved = new Map(); // body parts a scene has moved, and how they were
  const kit = {
    K, S, pose, TAU, HALF, SPARK, SNOW, PINK, FALL, GOLD, CANDY, PARTY, rays, cloud, leafPile,
    span, ease, pop, put, at, fx, say, burst, hops, rand, pick, every, setFace, puff, emit, confetti, boom, sparks,
    crash, panic, handSpot, trip, glide, toWorld,
    get far() { return far; }, get rear() { return rear; }, get tall() { return tall; }, get D() { return D; }, get dir() { return dir; }, get body() { return ch; },
    squish: (v) => { squashV -= v; }, daze: (secs) => { dizzy = secs; }, wobble: (v) => { flail = Math.max(flail, v); },
    char: (secs) => { charUntil = t + secs; }, fan: (v) => { tailGoal = v; }, noShades: () => { shadesGoal = 0; },
    bodyPart: (sel) => bodyG.querySelector(sel),
    /** Move one of the body's pieces (put back when the scene ends). */
    part(i, tr) { const n = bodyG.children[i]; if (!n) return; if (!moved.has(n)) moved.set(n, n.getAttribute('transform')); n.setAttribute('transform', tr); },
  };
  const ACTS = window.TallyBuddyActs ? window.TallyBuddyActs(kit) : { specials: [], ambient: {}, afk: {}, afkMonths: [] };
  ACTS.specials.forEach((set, m) => { Object.assign(TRICKS, set); CHARACTERS[m].special.push(...Object.keys(set)); SPECIALS.push(...Object.keys(set)); });
  for (const set of [ACTS.afk, ...ACTS.afkMonths]) for (const tr of Object.values(set)) tr.afk = true;
  Object.assign(TRICKS, ACTS.ambient, ACTS.afk, ...ACTS.afkMonths);

  /** Set the scene for a trick (or clear it away: no name). */
  function dress(name) {
    quitting = null;
    if (trick) for (const n of bodyG.children) n.style.display = ''; // plucked petals, a stolen cherry
    for (const [n, tr] of moved) { if (tr === null) n.removeAttribute('transform'); else n.setAttribute('transform', tr); }
    moved.clear();
    svg.style.clipPath = '';
    const had = !!trick;
    loose = false;
    trick = TRICKS[name] || null;
    resetPose();
    if (!trick && !had) return;
    const W = document.documentElement.clientWidth, EDGE = 34;
    originX = x;
    dir = trick?.way ? (targetX < x ? -1 : 1) : x <= (wall + W) / 2 ? 1 : -1;
    const end = dir > 0 ? W - EDGE : wall + EDGE;
    far = Math.max(60, (end - x) * dir); rear = Math.max(0, dir > 0 ? x - 16 - wall : W - 16 - x); tall = Math.max(90, base() - 70);
    if (trick?.run > 1) far = Math.min(far, trick.run);
    sceneBack.innerHTML = trick?.back || ''; sceneFront.innerHTML = trick?.front || '';
    wearG.innerHTML = trick?.wear || ''; trickHat.innerHTML = trick?.hat || '';
    holdG.innerHTML = trick?.hold || ''; holdG2.innerHTML = trick?.hold2 || '';
    arms[dir > 0 ? 1 : 0].append(holdG); arms[dir > 0 ? 0 : 1].append(holdG2);
    for (const o of [K, S]) for (const k of Object.keys(o)) delete o[k];
    for (const g of [sceneBack, sceneFront, wearG, holdG, holdG2]) for (const n of g.querySelectorAll('[data-k]')) K[n.dataset.k] = n;
    if (trick) D = typeof trick.d === 'function' ? trick.d() : trick.d;
  }
  /** Arms and legs for the current trick, mirrored when the scene is. */
  function trickLimbs(usual) {
    const sh = shoulderX(), sy = shoulderY();
    if (quitting) return usual;
    const want = trick.arms(actT, { L: (px, py) => aim(-sh, sy, px, py), R: (px, py) => aim(sh, sy, px, py) });
    const mine = dir > 0 ? want : [want[1], want[0], want[3], want[2]].map((v) => v === undefined ? v : -v);
    return usual.map((v, i) => mine[i] ?? v);
  }

  // ---------- Things to do ----------
  const sitFor = () => ({ do: 'sit', d: rand(25, 55) }); // mostly it just sits
  // Scenes are drawn from a pool: rarer ones come up less and rest longer before they
  // can come back, and never the same one twice in a row.
  const RARITY = { common: [4, 240], uncommon: [2, 480], rare: [1, 900] }; // weight, seconds of rest
  const rarity = (n) => RARITY[TRICKS[n]?.rarity || 'common'];
  const playedAt = {}, lastOf = {};
  function drawLot(pool, names) {
    const others = names.filter((n) => n !== lastOf[pool]), rested = others.filter((n) => !(t - playedAt[n] < rarity(n)[1]));
    const from = rested.length ? rested : others.length ? others : names;
    let k = Math.random() * from.reduce((sum, n) => sum + rarity(n)[0], 0), got = from[from.length - 1];
    for (const n of from) { k -= rarity(n)[0]; if (k < 0) { got = n; break; } }
    playedAt[got] = t; lastOf[pool] = got;
    return got;
  }
  /** One of this month's specials. */
  const special = () => drawLot('special', ch.special.filter((s) => !(s === 'shades' && shadesGoal)));
  const ONCE_WALKING = ['tripup', 'gustback'], REACTIONS = ['startle', 'caught'];
  const IDLE = Object.keys(ACTS.ambient).filter((n) => !ONCE_WALKING.includes(n) && !REACTIONS.includes(n));

  // ---------- While you're away ----------
  // Its own clock, apart from the specials: after a minute or two without you it makes
  // up its mind: doze off, find something to do, or just carry on and think again later.
  const afterAWhile = () => rand(60, 120);
  let afkAt = afterAWhile(), undecided = 0, quitting = null, startledAt = -99;
  function whileAway() {
    if (idleSecs() < afkAt) return false;
    const roll = Math.random(), nap = isNight() ? 0.7 : 0.4, busy = nap + (isNight() ? 0.2 : 0.4);
    const names = [...Object.keys(ACTS.afk), ...Object.keys(ACTS.afkMonths[month] || {}).flatMap((n) => [n, n, n])]; // the month's own more often
    plan = [];
    if (roll >= nap && roll < busy && names.length) {
      begin({ do: drawLot('afk', names) });
      plan = [sitFor()];
      afkAt = idleSecs() + actDur + afterAWhile();
    } else if (roll < nap || ++undecided > 2) begin({ do: 'sleep' });
    else { afkAt = idleSecs() + afterAWhile(); return false; }
    return true;
  }
  /** You're back: drop what it's doing (everything folds away in calmStep), and react. */
  function dropIt() {
    if (quitting) return;
    quitting = { t: 0, from: { ...pose }, hop: hopY };
    setFace('surprised', 0.9); squashV -= 5; flail = Math.max(flail, 0.35);
    puff(...at(26, -6), 5, '#c9c2b6');
  }
  function foldAway(dt) {
    quitting.t += dt;
    const { from, hop } = quitting, p = ease(quitting.t, 0, 0.4), rest = { y: 0, r: 0, s: 1, sx: 1, sy: 1, o: 1, reach: 1 };
    for (const k in rest) pose[k] = from[k] + (rest[k] - from[k]) * p;
    pose.y += 12 * Math.sin(p * Math.PI); hopY = hop * (1 - p); pose.twirl = 0; pose.top = ''; pose.glow = false;
    if (quitting.t < 0.45) return;
    plan = [{ do: pick(['caught', 'caught', 'wave', 'startle']) }, sitFor()];
    advance();
  }
  /** A little routine of a few steps, e.g. walk, pause, wave, walk, sit. */
  function routine() {
    const r = [];
    if (Math.random() < 0.3) { r.push({ do: special() }, sitFor()); return r; }
    if (IDLE.length && Math.random() < 0.16) { r.push({ do: drawLot('idle', IDLE) }, sitFor()); return r; }
    if (hasMug() && Math.random() < 0.3) { r.push({ do: 'sip' }, sitFor()); return r; }
    if (prop === 'sticky' && !propL && Math.random() < 0.3) { r.push({ do: 'scribble' }, sitFor()); return r; } // needs both hands
    if ((isNight() || isMorning()) && Math.random() < 0.15) { r.push({ do: 'yawn' }, sitFor()); return r; }
    if (Math.abs(x - homeX) > 300 && Math.random() < 0.2) { r.push({ do: 'walk', x: homeX }, sitFor()); return r; }
    const roll = Math.random();
    if (roll < 0.45) { // a stroll in one or two legs, stopping in between
      const n = Math.random() < 0.6 ? 1 : 2;
      let px = x;
      for (let i = 0; i < n; i++) {
        px = Math.random() < 0.3 ? randomFree() : strollSpot(px);
        r.push({ do: 'walk', x: px, amble: true });
        if (i < n - 1) r.push(Math.random() < 0.3 ? { do: pick(['look', 'scratch', 'stretch']) } : { do: 'pause', d: rand(0.8, 2) });
      }
    } else if (roll < 0.6) r.push({ do: 'turn' });
    else if (roll < 0.85) r.push({ do: pick(['scratch', 'look', 'look', 'stretch', 'wave']) });
    else r.push({ do: 'swing', d: rand(3, 6) });
    r.push(sitFor());
    return r;
  }
  function advance() {
    if (!plan.length) plan = routine();
    begin(plan.shift());
  }
  function begin(step) {
    // Month specials only for the character that has them.
    if (SPECIALS.includes(step.do) && !(ch.special || []).includes(step.do === 'unshades' ? 'shades' : step.do)) step = sitFor();
    // Anything that crosses the bar needs a run-up on a narrow screen: start from the nearer end.
    const W = window.innerWidth, nearEnd = x <= (wall + W) / 2 ? wall + 34 : W - 34;
    if (TRICKS[step.do]?.run === true && W - wall < 700 && !step.ready && Math.abs(nearEnd - x) > 20) {
      plan.unshift({ ...step, ready: true });
      step = { do: 'walk', x: nearEnd };
    }
    act = step.do; actT = 0; turn = 0; twirl = 0; hopY = 0; emitT = 0; mishapAt = 0;
    if (act !== 'walk') { walking = false; walkPhase = 0; }
    actDur = step.d || 2;
    dress(act);
    svg.classList.remove('bd-glow', 'bd-twinkle');
    const stand = () => { sitGoal = 0; leanGoal = 0; };
    if (trick) { actDur = D; sitGoal = trick.sit ? 1 : 0; leanGoal = 0; swingUntil = 0; if (face === 'sleep') setFace('normal'); trick.go(0, 0, () => false); return; } // (in place before anything looks at it)
    switch (act) {
      case 'sit':
        sitGoal = 1; leanGoal = (Math.random() < 0.5 ? -1 : 1) * rand(0.18, 0.26);
        break;
      case 'swing':
        sitGoal = 1; leanGoal = (Math.random() < 0.5 ? -1 : 1) * rand(0.1, 0.2);
        actDur = step.d || rand(3, 6); swingUntil = t + actDur;
        break;
      case 'walk':
        targetX = step.x; walking = true; stand();
        // Now and then something happens halfway (and then it walks on).
        if (step.amble && ACTS.ambient.tripup && Math.abs(targetX - x) > 140 && Math.random() < 0.14) mishapAt = targetX + (x - targetX) * rand(0.35, 0.65);
        break;
      case 'pause': stand(); break;
      case 'wave': stand(); actDur = 1.9; setFace('happy', 1.8); break;
      case 'scratch': leanGoal = 0; actDur = 2.4; break;
      case 'stretch': stand(); actDur = 1.8; setFace('happy', 1.6); break;
      case 'look': actDur = 2.8; break;
      case 'turn': stand(); actDur = rand(3, 4.5); break; // turn round, look up at the tasks
      case 'yawn': actDur = 2.4; setFace('yawn', 1.6); break;
      case 'sleep': sitGoal = 1; leanGoal = (Math.random() < 0.5 ? -1 : 1) * 0.3; actDur = 1e9; setFace('yawn', 1.5); break; // (puts its cap on first)
      case 'uncap': sitGoal = 1; actDur = 2.1; capFrom = capUp; break;
      case 'cheer': stand(); actDur = 2.4; setFace('happy', 2.4); confetti(...toWorld(0, -10), 40); break;
      case 'sip': actDur = 2.8; break;
      case 'scribble': actDur = 2.8; break;
      // Month specials
      case 'sneeze': actDur = 2.6; setFace('oof', 0.9); break;                         // Jan: hat pops off
      case 'hearts': actDur = 2.8; setFace('happy', 2.6); break;                       // Feb
      case 'lucky': stand(); actDur = 3; setFace('happy', 2.8); break;                 // Mar: twirl and sparkle
      case 'puddle': stand(); actDur = 3.4; setFace('happy', 3); break;                // Apr: splash in a puddle
      case 'butterfly': actDur = 7; break;                                              // May: a butterfly visits
      case 'shades': actDur = 1.3; break;                                               // Jun: sunglasses on
      case 'unshades': actDur = 1.1; break;
      case 'fuse': stand(); actDur = 3.4; setFace('surprised', 1.5); break;            // Jul: lit; pat it out
      case 'launch': stand(); actDur = 1.3; setFace('surprised'); break;               // Jul: lit; off it goes
      case 'melt': actDur = 3; setFace('surprised', 1.8); break;                       // Aug: drips
      case 'gust': actDur = 0.6; break;                                                 // Sep: blown away
      case 'glow': actDur = 4.5; svg.classList.add('bd-glow'); break;                  // Oct: jack-o'-lantern
      case 'gobble': stand(); actDur = 2.4; break;                                      // Nov: tail fans out
      case 'twinkle': actDur = 4; svg.classList.add('bd-twinkle'); setFace('happy', 3.8); break; // Dec
    }
  }
  /** After a tumble: get off any buttons (or head home now and then), then sit. */
  function settle() {
    mode = 'calm'; sit = 0; lean = 0; walking = false;
    const to = tumble ? elsewhere() : Math.abs(x - homeX) > 300 && Math.random() < 0.5 ? homeX : nearestFree(x);
    plan = Math.abs(to - x) > 2 ? [{ do: 'walk', x: to }, sitFor()] : [sitFor()];
    tumble = 0;
    advance();
  }
  function wake() {
    setFace('surprised', 0.9);
    squashV -= 7; flail = 0.2;
    plan = [{ do: 'uncap' }, { do: 'sit', d: rand(4, 8) }];
    advance();
  }

  function calmStep(dt) {
    actT += dt;
    emitT += dt;
    const once = (at) => actT >= at && actT - dt < at; // true on the step that passes time `at`
    if (trick) {
      if (quitting) { foldAway(dt); if (!trick || !quitting) return; } else trick.go(actT, dt, once);
      if (S.crash) { letGo(); return; }
      x = Math.min(Math.max(originX + dir * pose.x, wall + 16), window.innerWidth - 16);
      if (actT > actDur && !quitting) {
        if (trick.run) plan.unshift({ do: 'pause', d: rand(0.4, 1.2) }, { do: 'walk', x: elsewhere() });
        advance();
      }
    } else switch (act) {
      case 'walk':
        if (sit < 0.2) {
          const dist = Math.abs(targetX - x), speed = Math.min(170, 45 + dist * 0.35); // hurries when far away
          x += Math.sign(targetX - x) * Math.min(dist, speed * dt);
          walkPhase += dt * (8 + speed / 15);
          if (mishapAt && (targetX - mishapAt) * (targetX - x) >= 0 && Math.abs(targetX - x) <= Math.abs(targetX - mishapAt)) {
            plan.unshift({ do: 'walk', x: targetX });
            begin({ do: drawLot('walk', ONCE_WALKING) });
          } else if (Math.abs(targetX - x) < 0.5) { walking = false; walkPhase = 0; advance(); }
        }
        break;
      case 'turn':
        turn = Math.min(1, actT / 0.35) * Math.min(1, Math.max(0, (actDur - actT) / 0.35));
        if (actT > actDur) { turn = 0; advance(); }
        break;
      case 'sit': case 'swing': {
        // Now and then, swing the legs for a bit; doze off if left alone a while.
        if (act === 'sit' && t > swingUntil && swing < 0.05 && every(dt, 1 / 25)) swingUntil = t + rand(2.5, 5);
        if (whileAway()) break;
        if (actT > actDur) advance();
        break;
      }
      case 'sleep':
        if (actT > CAP_ON + 1 && emitT > 1.2) { emitT = 0; const [px, py] = toWorld(6, -16); emit(px, py, 0, -18, 2.2, rand(0.55, 0.8), 'currentColor', 'z'); }
        break;
      case 'uncap':
        if (once(1)) setFace('happy', 1);
        if (actT > actDur) advance();
        break;
      case 'cheer':
        hopY = hops(actT, [[0.05, 0.5, 14], [0.65, 0.5, 14], [1.25, 0.5, 14]]);
        if (once(0.65) || once(1.25)) confetti(...toWorld(0, -10), 18);
        if (actT > actDur) advance();
        break;
      case 'sip':
        if (actT > 0.6 && actT < 2 && every(dt, 6)) { const [px, py] = prop === 'mug' ? rightHand() : leftHand(); emit(px, py - 4, rand(-6, 6), -20, 0.9, rand(0.8, 1.3), '#c9c9c9', 'smoke'); }
        if (once(0.7)) setFace('happy', 1.4);
        if (actT > actDur) advance();
        break;
      case 'shades':
        if (actT > 0.55) { shadesGoal = 1; shadesUntil = t + rand(25, 50); }
        if (actT > actDur) advance();
        break;
      case 'unshades':
        if (actT > 0.5) shadesGoal = 0;
        if (actT > actDur) advance();
        break;
      case 'sneeze':
        if (actT < 0.9) squash = -0.15 * (actT / 0.9);                    // ah… ah…
        if (once(0.9)) { squashV += 10; hatVy = -210; hatW = rand(-9, 9); setFace('surprised', 0.8); puff(...toWorld(0, -6), 4, '#e8eef6'); } // choo!
        if (once(1.8)) setFace('happy', 0.8);
        if (actT > actDur) advance();
        break;
      case 'hearts':
        if (emitT > 0.28 && actT < 2.4) { emitT = 0; const [px, py] = toWorld(rand(-8, 8), -14); emit(px, py, 0, rand(-45, -30), 1.6, rand(1.6, 2.4), pick(['#e8708a', '#f29bb0', '#d9435f']), 'heart'); }
        if (actT > actDur) advance();
        break;
      case 'lucky':
        twirl = actT < 0.8 ? actT / 0.8 : 0;
        if (actT > 0.6 && actT < 2.6 && every(dt, 9)) { const [px, py] = toWorld(rand(-20, 20), rand(-24, 12)); emit(px, py, 0, 0, rand(0.5, 0.9), rand(0.9, 1.5), pick(['#ffd34d', '#fff3b0', '#9be39f']), 'twinkle'); }
        if (actT > actDur) advance();
        break;
      case 'puddle': {
        hopY = hops(actT, [[0.5, 0.45, 10], [1.15, 0.45, 10]]);
        if (once(0.95) || once(1.6)) splash(x, base() - 1);
        break;
      }
      case 'butterfly': break;
      case 'fuse':
        if (actT < 2.6) sparks(dt);
        if (actT < 1.3) flail = Math.max(flail, 0.45); // panic first, then pat it out
        if (once(2.6)) { puff(...toWorld(...ch.wick)); setFace('happy', 1.2); }
        if (actT > actDur) advance();
        break;
      case 'launch':
        sparks(dt);
        if (actT > actDur) { // off it goes, toward the nearer wall
          rocketDir = x > (wall + window.innerWidth) / 2 ? 1 : -1;
          mode = 'rocket'; rocketT = 0; walking = false;
          a = rocketDir * 0.12; w = rocketDir * 1.6; vx = 0; vy = -120;
          return;
        }
        break;
      case 'melt':
        if (actT < 2.2 && every(dt, 5)) { const [px, py] = toWorld(rand(-8, 8), -2); emit(px, py, 0, 20, 0.8, rand(0.9, 1.4), '#f7f0da', 'drop'); }
        if (once(2.2)) setFace('happy', 0.8);
        if (actT > actDur) advance();
        break;
      case 'gust': {
        const dir = x > (wall + window.innerWidth) / 2 ? -1 : 1; // blown away from the nearer wall
        if (every(dt, 40)) emit(dir > 0 ? wall - 10 : window.innerWidth + 10, base() - rand(5, 60), dir * rand(350, 550), rand(-40, 20), 2, rand(1.6, 2.6), pick(['#e8873a', '#c4661f', '#d9a441']), 'leaf');
        if (actT > 0.45) { mode = 'air'; vx = dir * 380; vy = -260; w = dir * 8; flail = 0.8; setFace('surprised'); return; }
        break;
      }
      case 'gobble':
        tailGoal = actT < 1.9 ? 1 : 0;
        if (actT > 0.3 && actT < 1.6) face = Math.sin(actT * 40) > 0 ? 'surprised' : 'normal'; // gobble gobble
        else if (actT >= 1.6 && face !== 'happy') setFace('happy', 0.7);
        if (actT > actDur) advance();
        break;
      case 'twinkle':
        if (every(dt, 4)) { const [px, py] = toWorld(rand(-4, 4), -23); emit(px, py, 0, 0, 0.6, rand(0.9, 1.4), '#ffe680', 'twinkle'); }
        if (actT > actDur) advance();
        break;
      default:
        if (actT > actDur) advance();
    }
    if (mode !== 'calm') return; // it just got blown away or took off
    if (act === 'puddle' && actT > actDur) advance();
    if (act === 'butterfly' && actT > actDur) advance();
    // Sunglasses come off after a while.
    if (shadesGoal && t > shadesUntil && (act === 'sit' || act === 'pause')) { plan.unshift({ do: 'unshades' }); advance(); }

    // Wave when the cursor comes by after being away a while.
    if (mouseX >= 0) {
      const near = Math.hypot(mouseX - x, mouseY - y) < 70;
      if (near && !wasNear && act === 'sit' && t - nearLeftAt > 90 && Math.random() < 0.15) {
        plan.unshift({ do: 'wave' }, sitFor());
        advance();
      }
      if (!near && wasNear) nearLeftAt = t;
      wasNear = near;
    }

    const k = 1 - Math.exp(-dt * 6);
    sit += (sitGoal - sit) * k;
    lean += (leanGoal - lean) * k;
    swing += ((t < swingUntil && (act === 'sit' || act === 'swing') && sit > 0.8 ? 1 : 0) - swing) * k;
    swingPhase += dt * 6;
    a = lean * sit + dir * pose.r;
    y = base() - 20 + 7 * sit - hopY - pose.y;
    vx = 0; vy = 0; w = 0;
  }

  const CAP_ON = 1.5; // when the cap is on its head and it can fall asleep
  /** The night cap: x, y, tilt and size, between its hands (in front of it) and its head. */
  function capPlace() {
    const [hx, hy, tilt, size] = capSpot, low = 5, over = 9 * Math.sin(capUp * Math.PI) * capUp; // up over the head, then down onto it
    return [hx * capUp, low + (hy - low) * capUp - over, tilt * capUp, size];
  }
  function stepCap(dt) {
    if (mode === 'calm' && act === 'sleep') { capShow = Math.max(capShow, ease(actT, 0, 0.4)); capUp = Math.max(0, ease(actT, 0.55, CAP_ON)); }
    else if (mode === 'calm' && act === 'uncap') { capUp = capFrom * (1 - ease(actT, 0.4, 1.15)); capShow = Math.min(capShow, 1 - ease(actT, 1.35, 1.9)); }
    else if (capShow) capShow = Math.max(0, capShow - dt / 0.4); // interrupted: fades where it is
  }

  /** Where each limb wants to point while calm (radians, 0 = straight down). */
  function calmTargets() {
    let aL = -a + 0.3, aR = -a - 0.3, lL = -a * sit, lR = -a * sit;
    const sh = ch.shoulders, sy = ch.shoulderY, [fx, fy] = ch.face;
    // Sitting and leaning: prop up on the arm it leans toward.
    if (lean < -0.04) aL += (0.85 - aL) * sit; else if (lean > 0.04) aR += (-0.85 - aR) * sit;
    if (trick) return trickLimbs([0.3 - a, -0.3 - a, -a * sit, -a * sit]); // (it puts its mug or sticky down)
    if (prop) aR = -0.35 - a; // holding something out a little
    if (propL) aL = 0.35 - a;
    if (walking && sit < 0.2) {
      const s = Math.sin(walkPhase);
      lL = s * 0.45; lR = -s * 0.45; aL = propL ? 0.4 : -s * 0.5 + 0.2; aR = prop ? -0.4 : s * 0.5 - 0.2;
    }
    if (swing > 0.01) { lL += Math.sin(swingPhase) * 0.25 * swing; lR -= Math.sin(swingPhase) * 0.25 * swing; }
    const up = 2.75;
    switch (act) {
      case 'wave': aR = -2.5 + Math.sin(t * 11) * 0.38; break;
      case 'scratch': aR = aim(sh, sy, fx + 2, fy - 9) + Math.sin(t * 17) * 0.16; break;
      case 'stretch': aL = up + Math.sin(t * 3) * 0.1; aR = -up - Math.sin(t * 3) * 0.1; break;
      case 'yawn': if (actT < 1.6) { aL = up; aR = -up; } break;
      case 'turn': aL = 0.45; aR = -0.45; break;
      case 'cheer': aL = up + Math.sin(t * 14) * 0.3; aR = -up - Math.sin(t * 14) * 0.3; break;
      case 'sleep': case 'uncap': {
        if (act === 'sleep') { aL = 0.15; aR = -0.15; lL = 0; lR = 0; }
        // Both hands on the brim, as long as the cap isn't just sitting on its head
        const grip = act === 'sleep' ? ease(actT, 0, 0.3) * (1 - ease(actT, CAP_ON, CAP_ON + 0.35)) : ease(actT, 0.05, 0.35) * (1 - ease(actT, 1.65, 2));
        const [px, py, , size] = capPlace(), half = 6 * size;
        const l = aim(-sh, sy, px - half, py), r = aim(sh, sy, px + half, py);
        aL += (l - aL) * grip; aR += (r - aR) * grip;
        pose.reach = 1 + (Math.min(1.9, Math.max(0.6, Math.hypot(px + half - sh, py - sy) / ARM)) - 1) * grip;
        break;
      }
      case 'sip':
        if (actT > 0.4 && actT < 2.1) {
          if (prop === 'mug') aR = aim(sh, sy, fx + 1.5, fy + 2); else aL = aim(-sh, sy, fx - 1.5, fy + 2);
        }
        break;
      case 'scribble': aR = aim(sh, sy, 3, 7); aL = aim(-sh, sy, 3, 6) + Math.sin(t * 34) * 0.12; break;
      case 'shades': case 'unshades':
        if (actT < 0.9) { aL = aim(-sh, sy, fx - 4, fy - 1); aR = aim(sh, sy, fx + 4, fy - 1); }
        break;
      case 'sneeze': if (actT > 0.4 && actT < 1.1) { aL = aim(-sh, sy, fx - 2, fy + 2); aR = aim(sh, sy, fx + 2, fy + 2); } break;
      case 'hearts': aL = aim(-sh, sy, fx - 7, fy); aR = aim(sh, sy, fx + 7, fy); break; // hands on cheeks
      case 'lucky': aL = 2.2; aR = -2.2; break;
      case 'puddle': aL = 1.3 + Math.sin(t * 12) * 0.3; aR = -1.3 - Math.sin(t * 12) * 0.3; break;
      case 'fuse':
        if (actT > 1.3 && actT < 2.8) aL = aim(-sh, sy, ch.wick[0], ch.wick[1]) + Math.sin(actT * 24) * 0.25; // pat, pat
        break;
      case 'launch': aL = 0.9 + Math.sin(t * 30) * 0.2; aR = -0.9 - Math.sin(t * 30) * 0.2; break;
      case 'melt': aL = aim(-sh, sy, -8, -3) + Math.sin(t * 9) * 0.2; aR = aim(sh, sy, 8, -3) - Math.sin(t * 9) * 0.2; break;
      case 'gobble': lL = Math.sin(t * 16) * 0.2; lR = -lL; break;
      case 'butterfly': if (actT > 2.2 && actT < 4.4) aR = aim(sh, sy, 3, -22); break; // offers a hand
    }
    return [aL, aR, lL, lR];
  }

  // The visiting butterfly (May): flutters in, rests on its head, flutters off.
  function drawButterfly() {
    if (!(mode === 'calm' && act === 'butterfly')) { flyEl.style.display = 'none'; return; }
    const from = x + (x > (wall + window.innerWidth) / 2 ? -260 : 260), top = toWorld(0, -19);
    let bx, by;
    if (actT < 2.4) { const p = actT / 2.4, e = 1 - (1 - p) * (1 - p); bx = from + (top[0] - from) * e; by = base() - 140 + (top[1] - 4 - (base() - 140)) * e + Math.sin(actT * 7) * 8 * (1 - p); }
    else if (actT < 4.6) { bx = top[0]; by = top[1] - 4; }
    else { const p = (actT - 4.6) / 2.4; bx = top[0] + (from - top[0]) * p * 0.8; by = top[1] - 4 - p * 220 + Math.sin(actT * 7) * 6; }
    const flap = actT > 2.4 && actT < 4.6 ? 0.55 + 0.45 * Math.abs(Math.sin(actT * 3)) : 0.25 + 0.75 * Math.abs(Math.sin(actT * 26));
    flyEl.style.display = '';
    flyEl.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)})`);
    wings[0].setAttribute('transform', `translate(-0.3 0) scale(${flap.toFixed(2)} 1) translate(0.3 0)`);
    wings[1].setAttribute('transform', `translate(0.3 0) scale(${flap.toFixed(2)} 1) translate(-0.3 0)`);
    lookX = (bx - x) / Math.max(30, Math.abs(bx - x)); lookY = Math.max(-1, Math.min(1, (by - y) / 40));
  }
  function drawPuddle() {
    const on = mode === 'calm' && act === 'puddle';
    const p = on ? Math.min(1, actT / 0.3) * Math.min(1, Math.max(0, (actDur - actT) / 0.8)) : 0;
    puddleEl.setAttribute('cx', x.toFixed(1)); puddleEl.setAttribute('cy', (base() + 0.5).toFixed(1));
    puddleEl.setAttribute('rx', (22 * p).toFixed(1)); puddleEl.setAttribute('ry', (3.2 * p).toFixed(1));
    puddleEl.setAttribute('opacity', (0.55 * p).toFixed(2));
  }

  // ---------- Physics ----------
  function step(dt) {
    t += dt;
    const pvx = vx, pvy = vy;
    if (loose && trick) { // the rest of the scene, without it
      const was = actT;
      actT += dt;
      trick.go(actT, dt, (at) => actT >= at && was < at);
      resetPose(); hopY = 0; twirl = 0;
      if (actT > actDur) dress();
    }
    if (mode === 'held') {
      // Follow the cursor smoothly (mouse events arrive unevenly), then hang from it
      // like a pendulum: gravity pulls the body, the grab point holds it. Swing
      // and spin fall out of that.
      const f = 1 - Math.exp(-dt * 40);
      grab.px += (grab.tx - grab.px) * f; grab.py += (grab.ty - grab.py) * f;
      const ox = x, oy = y, oa = a;
      x += vx * dt; y += vy * dt + G * dt * dt;
      const dx = x - grab.px, dy = y - grab.py, d = Math.hypot(dx, dy) || 1;
      x = grab.px + dx / d * grab.len; y = grab.py + dy / d * grab.len;
      const damp = Math.exp(-dt * 0.8);
      vx = (x - ox) / dt * damp; vy = (y - oy) / dt * damp;
      a = Math.atan2(grab.py - y, grab.px - x) - Math.atan2(grab.ly, grab.lx);
      w = wrap(a - oa) / dt;
      grab.spun += Math.abs(wrap(a - oa));
    } else if (mode === 'calm') {
      calmStep(dt);
    } else if (mode === 'rocket') {
      // Thrust along its own "up", tipping toward the wall, until it hits something.
      rocketT += dt;
      const ux = Math.sin(a), uy = -Math.cos(a);
      if (rocketT < 1.2) {
        vx += ux * 2300 * dt; vy += uy * 2300 * dt;
        w += (rocketDir * 2.2 - w) * dt * 3 + rand(-8, 8) * dt;
        const [px, py] = toWorld(rand(-3, 3), 15);
        for (let i = 0; i < 2; i++) emit(px, py, -ux * rand(150, 320) + rand(-40, 40), -uy * rand(150, 320) + rand(-40, 40), rand(0.15, 0.35), rand(1.2, 2.4), pick(SPARK));
        if (every(dt, 30)) puff(px, py, 1);
      }
      vy += G * 0.5 * dt;
      x += vx * dt; y += vy * dt; a += w * dt;
      const sp = Math.hypot(vx, vy);
      if (sp > 1300) { vx *= 1300 / sp; vy *= 1300 / sp; }
      const e = extents(), W = window.innerWidth;
      const hitWall = x + e.minX < wall || x + e.maxX > W || y + e.minY < 0;
      if (hitWall || rocketT > 1.7 || y + e.maxY > floor) {
        x = Math.min(Math.max(x, wall - e.minX), W - e.maxX); y = Math.min(Math.max(y, -e.minY), floor - e.maxY);
        boom(...toWorld(0, -14));
        mode = 'air';
        vx = -rocketDir * rand(120, 240); vy = rand(-220, -60); w = -rocketDir * rand(5, 9);
        flail = 1; dizzy = 2.8; charUntil = t + 3.5; squashV -= 6;
      }
    } else {
      vy += G * dt;
      x += vx * dt; y += vy * dt; a += w * dt;
      vx *= 0.9995; w *= 0.999;
      const e = extents();
      const W = tumble ? document.documentElement.clientWidth : window.innerWidth;
      const fl = base();
      let onFloor = false;
      if (y + e.maxY >= fl) {
        y = fl - e.maxY;
        onFloor = true;
        if (vy > 260) {           // bounce
          const hitV = vy;
          vy = -vy * 0.42; vx *= 0.78;
          w = w * 0.5 + vx / 30;
          squashV -= Math.min(9, hitV / 260);
          flail = 1;
          if (tumble === 1 && hitV > 380) { slam(0); w += (vx < 0 ? -1 : 1) * rand(7, 11); }
          if (hitV > 900 && face !== 'dizzy') setFace('oof', 0.8);
        } else vy = 0;
      }
      if (tumble === 1 && x + e.minX < wall) { x = wall - e.minX; slam(-1); }
      if (tumble === 1 && x + e.maxX > W) { x = W - e.maxX; slam(1); }
      if (x + e.minX < wall) { x = wall - e.minX; vx = Math.abs(vx) * 0.5; w *= -0.6; flail = Math.max(flail, 0.6); }
      if (x + e.maxX > W) { x = W - e.maxX; vx = -Math.abs(vx) * 0.5; w *= -0.6; flail = Math.max(flail, 0.6); }
      if (y + e.minY < 0) { y = -e.minY; vy = Math.abs(vy) * 0.4; }
      if (onFloor && vy === 0) {
        vx *= Math.exp(-6 * dt);
        if (mode === 'air') { mode = 'ground'; groundT = 0; }
      }
      if (mode === 'ground') {
        a = wrap(a);
        const lying = Math.abs(a) > 0.04 || Math.abs(w) > 0.4;
        groundT += dt;
        // Lie there a moment (longer if dizzy), then get back up.
        if (!lying || groundT > (dizzy > 0 ? 1.3 : 0.45)) w += (-70 * a - 11 * w) * dt;
        else w *= Math.exp(-8 * dt);
        if (!lying && Math.abs(vx) < 15 && groundT > 0.6) { a = 0; w = 0; settle(); }
      }
    }
    stepCap(dt);
    stepParts(dt);
    // Smoothed acceleration, for how the limbs swing.
    const ax = (vx - pvx) / dt, ay = (vy - pvy) / dt;
    accX += (Math.max(-6000, Math.min(6000, ax)) - accX) * 0.2;
    accY += (Math.max(-6000, Math.min(6000, ay)) - accY) * 0.2;
    if (mode === 'calm' || mode === 'ground') { accX *= 0.8; accY *= 0.8; }

    squashV += (-320 * squash - 14 * squashV) * dt;
    squash += squashV * dt;
    flail = Math.max(0, flail - dt * 0.9);
    dizzy = Math.max(0, dizzy - dt);
    shadesAmt += (shadesGoal - shadesAmt) * (1 - Math.exp(-dt * 9));
    tail += ((mode === 'calm' && (act === 'gobble' || act === 'fork') ? tailGoal : 0) - tail) * (1 - Math.exp(-dt * 8));
    // The snowman's hat: up it goes, down it comes, straightens out.
    if (hatVy || hatY) {
      hatVy += 700 * dt; hatY += hatVy * dt; hatR += hatW * dt;
      if (hatY >= 0 && hatVy > 0) { hatY = 0; hatVy = 0; hatW = 0; }
    } else hatR *= Math.exp(-dt * 10);

    // Limbs hang along "felt" gravity (gravity minus acceleration): spin it and
    // they swing outward, throw it and they trail behind. When calm, they do
    // whatever the current step asks.
    const gx = -accX, gy = G - accY;
    const down = Math.atan2(-gx, gy) - a;
    const calm = mode === 'calm' ? calmTargets() : null;
    const grounded = mode === 'ground' && Math.abs(wrap(a)) < 0.3;
    for (let i = 0; i < 4; i++) {
      const isArm = i < 2, side = i % 2 === 0 ? 1 : -1;
      let target;
      if (calm) target = calm[i];
      else if (isArm) target = wrap(down) + side * 0.3;
      else target = grounded ? 0 : Math.max(-1.3, Math.min(1.3, wrap(down))) + side * 0.15;
      if (flail > 0) target += flail * Math.sin(t * (isArm ? 23 : 19) + i * 1.7) * (isArm ? 1.5 : 0.8);
      const k = isArm ? 220 : 420, c = isArm ? 10 : 18;
      limbV[i] += (k * wrap(target - limb[i]) - c * limbV[i]) * dt;
      limb[i] += limbV[i] * dt;
    }
  }

  // ---------- Drawing ----------
  function draw() {
    let f = face;
    if (faceUntil && t > faceUntil) { face = 'normal'; faceUntil = 0; f = 'normal'; }
    if (dizzy > 0) f = 'dizzy';
    else if (mode === 'held' || mode === 'rocket' || (mode === 'air' && !faceUntil)) f = 'surprised';
    else if (mode === 'calm' && act === 'sleep' && actT > CAP_ON) f = 'sleep';
    const tw = twirl || pose.twirl, back = turn > 0.5 || (tw > 0.25 && tw < 0.75);
    if (f !== shownFace) {
      shownFace = f;
      faceG.innerHTML = FACES[f];
      faceG.setAttribute('transform', `translate(${ch.face[0]} ${ch.face[1]}) scale(${ch.face[2]})`);
    }
    faceG.style.display = extraG.style.display = back ? 'none' : '';
    shadesG.style.display = back || shadesAmt < 0.02 ? 'none' : '';
    if (shadesAmt >= 0.02) {
      shadesG.setAttribute('transform', `translate(${ch.face[0]} ${(ch.face[1] - (1 - shadesAmt) * 10).toFixed(2)}) scale(${ch.face[2]})`);
      shadesG.setAttribute('opacity', Math.min(1, shadesAmt * 1.5).toFixed(2));
    }
    capG.style.display = capShow > 0.01 && !trick?.hat ? '' : 'none';
    if (capShow > 0.01) {
      const [px, py, tilt, size] = capPlace();
      capG.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${(+tilt).toFixed(1)}) scale(${size})`);
      capG.setAttribute('opacity', capShow.toFixed(2));
    }
    const handsFull = !!trick || (mode === 'calm' && (act === 'sleep' || act === 'uncap')); // puts its mug or sticky down
    svg.classList.toggle('bd-capped', (capShow > 0.5 && capUp > 0.6) || !!trick?.hat); // the night cap replaces a hat or star
    mugG.style.display = prop === 'mug' && !handsFull ? '' : 'none';
    stickyG.style.display = prop === 'sticky' && !handsFull ? '' : 'none';
    mugLG.style.display = propL === 'mug' && !handsFull ? '' : 'none';
    // Held things stay upright whatever the arm is doing.
    propsG.setAttribute('transform', `translate(0 ${ARM + 1}) rotate(${(-(limb[1] + a) * 180 / Math.PI).toFixed(1)})`);
    if (propL) propsLG.setAttribute('transform', `translate(0 ${ARM + 1}) rotate(${(-(limb[0] + a) * 180 / Math.PI).toFixed(1)})`);
    if (ch.hat) hatG.setAttribute('transform', `translate(0 ${hatY.toFixed(1)}) rotate(${(hatR * 57.3).toFixed(1)} 0 -21)`);
    if (ch.back) backG.setAttribute('transform', `translate(0 1) scale(${(1 + tail * 0.28).toFixed(3)}) translate(0 -1)`);
    svg.classList.toggle('bd-glow', (mode === 'calm' && act === 'glow') || (!!ch.glowsAtNight && isNight()) || pose.glow);
    // Blink now and then; look at the cursor, or wherever the current step says.
    const eyes = faceG.querySelector('.bd-eyes');
    if (eyes) {
      if (t > blinkAt + 0.13) blinkAt = t + 2 + Math.random() * 4;
      const blink = t > blinkAt ? 0.12 : 1;
      let gx = 0, gy = 0;
      const close = mouseX >= 0 && Math.hypot(mouseX - x, mouseY - y) < 130; // you're right there
      if (trick) { if (trick.gaze && !quitting) { [gx, gy] = trick.gaze(actT); gx *= dir; } }
      else if (mode === 'calm' && (act === 'scratch' || act === 'stretch' || act === 'twinkle')) gy = -0.9;
      else if (mode === 'calm' && (act === 'sleep' || act === 'uncap')) gy = capUp > 0.5 ? -0.9 : 0.9; // watches the cap
      else if (mode === 'calm' && act === 'fuse') { gx = -0.8; gy = 1; }
      else if (mode === 'calm' && (act === 'scribble' || act === 'melt' || act === 'puddle')) gy = 1;
      else if (mode === 'calm' && !close && (act === 'look' || act === 'pause')) gx = Math.sin(actT * 2.2) * 1.3;
      else if (mode === 'calm' && !close && walking) gx = Math.sign(targetX - x) * 1.1;
      else if (mouseX >= 0 && mode === 'calm') {
        const dx = mouseX - x, dy = mouseY - y, d = Math.hypot(dx, dy) || 1;
        gx = dx / d; gy = dy / d * 0.8;
      }
      lookX += (gx - lookX) * 0.15; lookY += (gy - lookY) * 0.15;
      drawButterfly();
      eyes.setAttribute('transform', `translate(${lookX.toFixed(2)} ${(lookY - 1).toFixed(2)}) scale(1 ${blink}) translate(0 1)`);
    } else drawButterfly();
    drawPuddle();
    const sleeping = mode === 'calm' && act === 'sleep';
    const breathe = mode === 'calm' && !walking ? Math.sin(t * (sleeping ? 1.3 : 2.2)) * (sleeping ? 0.04 : 0.02) : 0;
    const bob = mode === 'calm' && walking && sit < 0.2 ? -Math.abs(Math.sin(walkPhase)) * 1.5
      : mode === 'calm' && act === 'gobble' && actT < 1.6 ? -Math.abs(Math.sin(t * 20)) * 1.4 : 0;
    const shake = mode === 'calm' && act === 'launch' ? Math.sin(t * 70) * 0.9 : 0;
    const spin = turn > 0 ? Math.max(0.08, Math.abs(Math.cos(turn * Math.PI)))
      : tw > 0 ? Math.max(0.08, Math.abs(Math.cos(tw * Math.PI * 2))) : 1;
    const sy = (1 + squash * 0.06 + breathe) * pose.s * pose.sy, sx = (1 - squash * 0.04 - breathe * 0.5) * spin * pose.s * pose.sx;
    svg.style.transform = `translate(${(x - 40 + shake).toFixed(1)}px, ${(y - 40 + bob).toFixed(1)}px)`;
    root.setAttribute('transform', `rotate(${(a * 180 / Math.PI).toFixed(2)}) translate(0 20) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(0 -20)`);
    bodyG.style.filter = pose.tint;
    root.style.opacity = pose.o < 1 ? pose.o.toFixed(2) : '';
    topG.setAttribute('transform', pose.top);
    if (trick?.sink) svg.style.clipPath = `inset(-400px -400px ${(40 - base() + y).toFixed(1)}px -400px)`; // underground
    if (trick) { // scenery stays put while it moves about; everything fades in and out
      const shown = Math.min(1, actT / 0.25, Math.max(0, (actDur - actT) / 0.3), quitting ? Math.max(0, 1 - quitting.t / 0.3) : 1).toFixed(2);
      const spot = `translate(${(originX - x).toFixed(1)} ${(base() - y).toFixed(1)}) scale(${dir} 1)`;
      sceneBack.setAttribute('transform', spot); sceneFront.setAttribute('transform', spot);
      holdG.setAttribute('transform', `translate(0 ${ARM}) rotate(${(-(limb[dir > 0 ? 1 : 0] + a) * 180 / Math.PI).toFixed(1)}) scale(${dir} 1)`);
      holdG2.setAttribute('transform', `translate(0 ${ARM}) rotate(${(-(limb[dir > 0 ? 0 : 1] + a) * 180 / Math.PI).toFixed(1)}) scale(${dir} 1)`);
      for (const g of [sceneBack, sceneFront, wearG, holdG, holdG2, trickHat]) g.setAttribute('opacity', shown);
    }
    const deg = (v) => (v * 180 / Math.PI).toFixed(1);
    arms[0].setAttribute('transform', `translate(${-shoulderX()} ${shoulderY()}) rotate(${deg(limb[0])}) scale(1 ${pose.reach.toFixed(3)})`);
    arms[1].setAttribute('transform', `translate(${shoulderX()} ${shoulderY()}) rotate(${deg(limb[1])}) scale(1 ${pose.reach.toFixed(3)})`);
    legs[0].setAttribute('transform', `translate(${-hipX()} ${HIP_Y}) rotate(${deg(limb[2])})`);
    legs[1].setAttribute('transform', `translate(${hipX()} ${HIP_Y}) rotate(${deg(limb[3])})`);
    // Swinging legs come toward you and back: shorten them in turn.
    for (let i = 0; i < 2; i++) {
      const s = swing > 0.01 ? 1 - 0.4 * swing * (0.5 + 0.5 * Math.sin(swingPhase + i * Math.PI)) : 1;
      legsIn[i].setAttribute('transform', `scale(1 ${s.toFixed(3)})`);
    }
    // Singed after an explosion, fading back to normal.
    const charred = Math.min(1, Math.max(0, (charUntil - t) / 3.5));
    root.style.filter = charred > 0 ? `brightness(${(1 - 0.7 * charred).toFixed(2)}) saturate(${(1 - 0.6 * charred).toFixed(2)})` : '';
    drawParts();
  }

  // ---------- Loop ----------
  let last = 0, accT = 0, running = false;
  function frame(now) {
    if (!enabled) { running = false; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    accT += dt;
    followFloor(dt);
    while (accT >= STEP) { step(STEP); accT -= STEP; }
    if (lost()) { grab = null; document.documentElement.classList.remove('buddy-held'); vx = vy = w = a = 0; goHome(); }
    draw();
    requestAnimationFrame(frame);
  }
  // Never lost: a broken number, or flung somewhere it can't come back from (a phone's screen
  // changing size mid-throw, a page switch), puts it back on its bar.
  function lost() {
    if (![x, y, a, vx, vy, w].every(Number.isFinite)) return true;
    if (mode === 'held') return false;
    const W = window.innerWidth, H = window.innerHeight;
    return x < wall - 120 || x > W + 120 || y < -300 || y > Math.max(H, floor) + 120;
  }
  function run() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }

  // ---------- Grabbing and throwing ----------
  hit.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    hit.setPointerCapture(e.pointerId);
    turn = 0; twirl = 0; walking = false; plan = []; hopY = 0;
    dress(); tumble = 0;
    svg.classList.remove('bd-glow', 'bd-twinkle');
    // Where on the body it was grabbed, in the body's own coordinates.
    const dx = e.clientX - x, dy = e.clientY - y, c = Math.cos(-a), s = Math.sin(-a);
    let lx = dx * c - dy * s, ly = dx * s + dy * c;
    let len = Math.hypot(lx, ly);
    if (len < 12) { // grabbed near the middle: hold it from just above
      if (len < 1) { lx = 0; ly = -1; len = 1; }
      lx = lx / len * 12; ly = ly / len * 12; len = 12;
    }
    grab = { lx, ly, len, px: e.clientX, py: e.clientY, tx: e.clientX, ty: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now(), moved: false, spun: 0 };
    vx = 0; vy = 0; w = 0;
    mode = 'held';
    document.documentElement.classList.add('buddy-held');
  });
  hit.addEventListener('pointermove', (e) => {
    if (!grab) return;
    grab.tx = Math.max(e.clientX, wall + (wall && 34)); grab.ty = e.clientY; // not over a sidebar
    if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 5) grab.moved = true;
  });
  function release() {
    if (!grab) return;
    const click = !grab.moved && performance.now() - grab.at < 300;
    if (grab.spun > Math.PI * 6) dizzy = 2.6; // three turns or more
    grab = null;
    document.documentElement.classList.remove('buddy-held');
    mode = 'air';
    played = true;
    if (click) { vx = 0; vy = -380; w = 0; setFace('happy', 1.2); flail = 0.5; return; }
    const sp = Math.hypot(vx, vy), max = 2800;
    if (sp > max) { vx *= max / sp; vy *= max / sp; }
    flail = Math.min(1, 0.4 + sp / 1500);
  }
  hit.addEventListener('pointerup', release);
  hit.addEventListener('pointercancel', release);
  // Phones can take the finger away without a pointerup (a scroll, a swipe home, a page switch):
  // without this it stayed hanging in the air where the finger last was.
  hit.addEventListener('lostpointercapture', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  // Anything you do counts as being around (it dozes off when you're away).
  const active = () => { lastActive = performance.now(); afkAt = afterAWhile(); undecided = 0;
    if (mode !== 'calm') return;
    if (act === 'sleep') wake(); else if (trick?.afk) dropIt();
  };
  /** The cursor whizzing right over it makes it jump (a slow one may be about to pick it up). */
  function whizz(e) {
    const ox = mouseX, oy = mouseY, secs = Math.max(0.004, (e.timeStamp - movedAt) / 1000);
    movedAt = e.timeStamp;
    if (ox < 0 || secs > 0.1 || e.pointerType === 'touch' || e.buttons || mode !== 'calm' || t - startledAt < 30 || !['sit', 'swing', 'pause', 'walk'].includes(act) || !TRICKS.startle) return;
    const dx = e.clientX - ox, dy = e.clientY - oy, len = Math.hypot(dx, dy);
    if (len < 12 || len / secs < 900) return;
    const u = Math.min(1, Math.max(0, ((x - ox) * dx + (y - oy) * dy) / (len * len))); // nearest it came on the way
    if (Math.hypot(ox + dx * u - x, oy + dy * u - y) > 20) return;
    startledAt = t;
    if (Math.random() < 0.4) return;
    plan = act === 'walk' ? [{ do: 'walk', x: targetX }, sitFor()] : [sitFor()];
    begin({ do: 'startle' });
  }
  let movedAt = 0;
  addEventListener('pointermove', (e) => { whizz(e); mouseX = e.clientX; mouseY = e.clientY; active(); }, { passive: true });
  for (const type of ['keydown', 'pointerdown', 'wheel']) addEventListener(type, active, { passive: true, capture: true });

  function goHome() {
    measure();
    mode = 'calm'; walking = false; x = homeX; sit = 1;
    plan = [{ do: 'sit', d: rand(15, 30) }];
    advance();
    leanGoal = lean = -0.22;
    y = floor - 13;
    shownFloor = floor;
  }
  // Scrolling, or a phone pulling past the end of a page, can carry the bar along for a moment. Reading it
  // then made the buddy jump: it only looks again once things are still, so it stays on the bar.
  let scrolledAt = -1e9, later = 0;
  const still = () => performance.now() - scrolledAt > 600;
  for (const type of ['scroll', 'touchmove']) addEventListener(type, () => { scrolledAt = performance.now(); }, { passive: true, capture: true });
  addEventListener('resize', function onResize() {
    if (!still()) { clearTimeout(later); later = setTimeout(onResize, 650); return; }
    measure();
    if (mode === 'calm' && act === 'sit' && Math.abs(x - homeX) < 200) { x = homeX; y = floor - 20 + 7 * sit; }
    x = Math.min(Math.max(x, wall + 16), window.innerWidth - 16);
    // The bar moved up (a phone's toolbar, the screen turned): don't leave it underneath.
    if (mode === 'air' || mode === 'ground') y = Math.min(y, floor - extents().maxY);
  });
  // A phone's keyboard moves the bar without scrolling anything: it looks again right away (and glides there),
  // instead of waiting for the next once-a-second look and then jumping.
  window.visualViewport?.addEventListener('resize', () => {
    if (!ready || mode === 'held') return;
    measure();
    if (mode === 'air' || mode === 'ground') y = Math.min(y, floor - extents().maxY);
  });

  function start() {
    if (ready) return;
    if (!measure()) { setTimeout(start, 300); return; }
    ready = true;
    if (month === -1) setMonth(new Date().getMonth());
    goHome();
    chooseProps();
    document.body.append(svg, fxLayer);
    svg.style.display = enabled ? '' : 'none';
    if (enabled) run();
  }
  function setEnabled(on) {
    on = !!on;
    if (on === enabled) return;
    enabled = on;
    svg.style.display = fxLayer.style.display = on ? '' : 'none';
    if (on && ready) { goHome(); run(); }
  }
  /** All of today's tasks done: a little celebration. */
  function celebrate() {
    if (!ready || !enabled || mode !== 'calm') return;
    // Once a day: opening the app again with everything still done is no new reason to cheer.
    const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    try { if (localStorage.getItem('tally.buddyCheered') === day) return; localStorage.setItem('tally.buddyCheered', day); } catch {}
    plan = [{ do: 'cheer' }, sitFor()];
    advance();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // Once a second: keep home in step with the bar, and pick up the time of day / page.
  setInterval(() => {
    if (!ready || !enabled) return;
    chooseProps();
    if (!still()) return;
    const ox = homeX;
    measure();
    // Somewhere it shouldn't be (over a sidebar that wasn't there, or past an edge the window used to have):
    // it walks back onto its bar.
    const W = window.innerWidth, out = x < wall + 16 || x > W - 16;
    // Already on its way somewhere the bar no longer reaches: home instead.
    if (mode === 'calm' && act === 'walk' && (targetX < wall + 16 || targetX > W - 16)) targetX = homeX;
    if (mode === 'calm' && out && act !== 'walk') {
      if (x > W + 40) x = W - 16; // off the screen: in from its edge
      plan = [{ do: 'walk', x: homeX }, sitFor()]; advance(); return;
    }
    if (mode === 'calm' && act === 'sit' && Math.abs(x - ox) < 1 && Math.abs(ox - homeX) > 0.5) { plan = [{ do: 'walk', x: homeX }, sitFor()]; advance(); }
  }, 1000);

  window.TallyBuddy = {
    setMonth, setEnabled, celebrate,
    status: () => ({ mode, act, prop, propL, cap: capShow > 0 && capUp > 0.6, next: plan.map((p) => p.do) }),
    /** For trying things out: TallyBuddy.play('wave'), play('launch')… */
    acts: () => ({ specials: [...ch.special], idle: Object.keys(ACTS.ambient), away: [...Object.keys(ACTS.afk), ...Object.keys(ACTS.afkMonths[month] || {})] }),
    play: (name, extra = {}) => { if (mode === 'calm') { plan = [sitFor()]; begin({ do: name, ...extra }); } },
    /** For trying things out: pretend it's another time (prop: 'mug' | 'sticky' | null). */
    setProp: (p) => { propOverride = p; chooseProps(); },
    /** Walk over to x (clamped to the screen) if it's free to. */
    walkTo: (tx) => {
      if (!ready || !enabled || mode !== 'calm') return false;
      plan = [{ do: 'walk', x: Math.min(Math.max(tx, wall + 24), window.innerWidth - 24) }, sitFor()];
      advance();
      return true;
    },
    /** Something to do right now, picked from its usual tricks. */
    trick: () => {
      if (!ready || !enabled || mode !== 'calm') return false;
      plan = [sitFor()];
      begin({ do: Math.random() < 0.7 ? special() : pick(['wave', 'stretch', 'scratch', 'cheer']) });
      return true;
    },
    /** Moved, thrown or poked since the page loaded? */
    played: () => played,
  };
})();
