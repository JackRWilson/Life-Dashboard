/* Tally buddy: more acts. Scenes in the same format as TRICKS in buddy.js (see the
   notes there), kept apart so it's easy to add one:
     SPECIALS[m]  this month's character only, mixed in with its other specials
     AMBIENT      small moments anyone can have, also as reactions (startle, caught)
     AFK          long ones for when you're away; AFK_MONTHS[m] for one character
   Everything a scene draws is cleared away by buddy.js when it ends or is cut short. */
window.TallyBuddyActs = (kit) => {
  'use strict';
  const { K, S, pose, TAU, HALF, SPARK, SNOW, PINK, FALL, GOLD, CANDY, PARTY, rays, cloud,
    span, ease, pop, put, at, fx, say, burst, hops, rand, pick, every, setFace, puff, confetti, boom, sparks,
    crash, panic, handSpot, toWorld, squish, daze, wobble, part } = kit;
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const R = 180 / Math.PI;
  /** How far along a list of [time, value] it is, easing from one to the next. */
  const track = (T, list) => {
    let v = list[0][1];
    for (let i = 1; i < list.length; i++) v += (list[i][1] - list[i - 1][1]) * ease(T, list[i - 1][0], list[i][0]);
    return v;
  };
  const shake = (T, p, q, size = 1.4) => (T > p && T < q ? Math.sin(T * 60) * size : 0);
  /** Flat on its back (1) or front (-1); v from 0 to 1. */
  const lie = (v, way = 1) => { pose.r = -way * HALF * v; pose.y = -6 * v; };
  const EYES = '<ellipse cx="-3.3" cy="-1" rx="1.3" ry="1.8" fill="#2a2420"/><ellipse cx="3.3" cy="-1" rx="1.3" ry="1.8" fill="#2a2420"/><path d="M-2 2.4 Q0 4.2 2 2.4" fill="none" stroke="#2a2420" stroke-linecap="round"/>';
  const zzz = (dt, px = 8, py = -34) => { if (every(dt, 0.8)) fx(px, py, 0, -18, 2.2, rand(0.55, 0.8), 'currentColor', 'z'); };
  const HEART = 'M0 4 Q-8 -1.5 -4.6 -5 Q-1.8 -6.8 0 -3 Q1.8 -6.8 4.6 -5 Q8 -1.5 0 4Z';
  const WATER = ['#7cb8e8', '#cfeaf7', '#5fa3dc'], SAND = ['#e2b86c', '#ecc986', '#c49a52'], DIRT = ['#7a5536', '#5f4129', '#96714c'];
  const MOUND = '<path d="M-27 2 Q-22 -6 -13 -5 Q-6 -10 2 -6 Q10 -10 16 -5 Q24 -5 28 2Z" fill="#7a5536" stroke="#5f4129" stroke-width=".7"/>';

  // ---------- Shared by more than one ----------
  /** Spins like a top, wobbles, falls over dizzy. */
  const spinningTop = (colors, deep = 0.5) => ({
    d: 6.4,
    go(T, dt, once) {
      const u = span(T, 0.5, 3.6), fast = Math.min(1, u * 3) * (1 - 0.65 * ease(T, 2.4, 3.6));
      S.turns = (S.turns || 0) + dt * 5.5 * fast;
      pose.twirl = T > 0.5 && T < 3.6 ? S.turns % 1 : 0;
      const w = deep * ease(T, 1.6, 3.5), fall = ease(T, 3.5, 3.8) * (1 - ease(T, 5, 5.5));
      pose.x = Math.sin(T * 2.4) * 26 * ease(T, 0.8, 1.8) * (1 - ease(T, 3, 3.6));
      lie(fall);
      if (T < 3.7) pose.r += Math.sin(T * 7) * w * (1 - fall);
      if (T > 0.9 && T < 3 && every(dt, 26)) fx(pose.x + rand(-18, 18), -2, rand(-120, 120), rand(-50, -10), 0.4, rand(0.7, 1.3), pick(colors));
      if (once(0.3)) setFace('happy', 1.6);
      if (once(2)) setFace('surprised', 1.6);
      if (once(3.8)) { squish(7); daze(1.5); puff(...at(pose.x - 12, -2), 6, '#c9c2b6'); }
      if (once(5.4)) setFace('tongue', 0.9);
    },
    arms: (T) => T < 3.6 ? [0.5 + 1.1 * ease(T, 0.6, 1.4), -0.5 - 1.1 * ease(T, 0.6, 1.4)] : T < 5 ? [1.6, -1.6, 0.4, -0.4] : [0.4, -0.4],
    gaze: () => [0, 0],
  });

  /** February's two halves: an eye, half a mouth and a leg each. */
  function HALVES() {
    const leg = (px) => `<path d="M${px} 11 V19" stroke="#5a4a3c" stroke-width="2" stroke-linecap="round"/><ellipse cx="${px}" cy="19.4" rx="2.2" ry="1.3" fill="#5a4a3c"/>`;
    const half = (side, d) => `<g data-k="h${side < 0 ? 'l' : 'r'}">${leg(side * 5)}<path d="${d}" fill="#e8708a" stroke="#c9506b" stroke-linejoin="round"/><ellipse cx="${side * 6}" cy="-5" rx="1.3" ry="1.8" fill="#2a2420"/><path d="M${side * 3.4} 0.5 q${side * 1.6} -1.6 ${side * 3.4} -.2" fill="none" stroke="#2a2420" stroke-linecap="round"/></g>`;
    return half(-1, 'M0 14 C-5 9 -16 2 -16 -6 C-16 -13 -9 -16 -4 -14 C-2 -13 -1 -12 0 -10 L-2.5 -5 L2 -1 L-2 4 L1.5 9Z') + half(1, 'M0 14 C5 9 16 2 16 -6 C16 -13 9 -16 4 -14 C2 -13 1 -12 0 -10 L-2.5 -5 L2 -1 L-2 4 L1.5 9Z');
  }
  /** Show the halves (instead of the whole) at lx and rx, tilted, `low` px down, stepping. */
  function halves(on, lx, rx, ldeg, rdeg, low = 0, step = 0) {
    pose.o = on ? 0 : 1;
    put(K.hl, lx, -20 + low - step, ldeg, 1, on ? 1 : 0); put(K.hr, rx, -20 + low - (step ? 4 - step : 0), rdeg, 1, on ? 1 : 0);
  }
  /** Points along some shapes, for July. */
  const OUTLINE = {
    heart: range(34).map((i) => { const t = i / 34 * TAU; return [2.6 * 16 * Math.sin(t) ** 3 * 0.9, -2.4 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }),
    star: range(35).map((i) => { const k = Math.floor(i / 3.5), u = i / 3.5 - k, p = (n) => { const t = n * Math.PI / 5 - HALF, r = n % 2 ? 16 : 40; return [Math.cos(t) * r, Math.sin(t) * r]; }, [p1, p2] = [p(k), p(k + 1)]; return [p1[0] + (p2[0] - p1[0]) * u, p1[1] + (p2[1] - p1[1]) * u]; }),
    smile: [...range(24).map((i) => [Math.cos(i / 24 * TAU) * 36, Math.sin(i / 24 * TAU) * 36]), [-12, -11], [-12, -7], [12, -11], [12, -7], ...range(8).map((i) => { const t = 0.35 + i / 7 * (Math.PI - 0.7); return [Math.cos(t) * 20, Math.sin(t) * 18 + 2]; })],
  };

  const SPECIALS = [
    { // ---------- January: snowman ----------
      // Minding its own business
      snowface: {
        d: 4.8, front: '<circle data-k="ball" r="5" fill="#f4f6fa" stroke="#b9c6d6"/>',
        wear: '<path data-k="splat" d="M-7 -1 Q-9 -6 -4 -6.5 Q-1 -10 3 -6.5 Q9 -7 7.5 -1 Q10 4 5 4.5 Q4 9 1.5 5.5 Q-1 8 -3 5 Q-9 6 -7 -1Z" fill="#fff" stroke="#b9c6d6"/>',
        go(T, dt, once) {
          const p = span(T, 0.8, 1.35), from = Math.min(kit.far, 480);
          put(K.ball, from * (1 - p) + 6 * p, -30 - 280 * p * (1 - p), T * 500, 1.1, p > 0 && p < 1 ? 1 : 0);
          const hit = T - 1.35, knock = hit > 0 ? Math.exp(-2.6 * hit) : 0;
          pose.x = -Math.min(16, kit.rear) * ease(T, 1.35, 1.6) + shake(T, 3.1, 3.6, 2);
          pose.r = -0.6 * knock * Math.cos(hit * 9) * (hit > 0 ? 1 : 0);
          const slide = ease(T, 2, 3.1);
          put(K.splat, 0, -10 + 7 * slide, 0, hit > 0 ? 1.05 : 0, hit > 0 && T < 3.6 ? 1 : 0, 1.05 + 0.5 * slide);
          if (once(1.35)) { squish(12); wobble(0.6); burst(4, -30, 22, SNOW, 'spark', 150, 1.6); }
          if (once(3.6)) { burst(0, -28, 18, SNOW, 'spark', 120, 1.4); daze(0); setFace('oof', 1); }
        },
        arms: (T) => T < 1.35 ? [0.3, -0.3] : T < 3 ? [1.2, -1.2] : T < 3.7 ? [1.4 + Math.sin(T * 40) * 0.3, -1.4 + Math.sin(T * 40) * 0.3] : [0.7, -0.7],
        gaze: (T) => T > 3.6 ? [1.4, 0] : [-0.4, -0.4],
      },
      // Its head slides off and goes for a roll
      headoff: {
        d: 6.8, rarity: 'uncommon',
        go(T, dt, once) {
          const roll = track(T, [[1.3, 0], [2.6, 1], [3.1, 1], [4.4, 0]]), off = ease(T, 1, 1.35) * (1 - ease(T, 4.4, 4.9)), reach = Math.min(90, kit.far - 10);
          const px = 17 * off + (reach - 17) * roll, py = 22.5 * off ** 2 - hops(T, [[1.35, 0.3, 7], [4.4, 0.5, 30]]), deg = px / 7.5 * R;
          pose.top = `translate(${(px * kit.dir).toFixed(1)} ${py.toFixed(1)}) rotate(${(deg * kit.dir).toFixed(0)} 0 -10)`;
          part(1, pose.top);
          pose.r = T < 1 ? Math.sin(T * 14) * 0.07 * ease(T, 0.2, 1) : 0;
          if (once(0.4)) setFace('surprised', 1);
          if (once(1.35)) { puff(...at(18, -3), 4, '#dfe8f3'); setFace('oof', 2.2); }
          if (once(4.9)) { squish(8); setFace('dizzy', 0.9); burst(0, -38, 8, SNOW, 'spark', 70, 1.1); }
          if (once(5.8)) setFace('tongue', 0.9);
        },
        // The rest of it feels around for what's missing
        arms: (T, to) => T > 1.3 && T < 4.3 ? [to.L(-4 + Math.sin(T * 9) * 5, -10), to.R(4 + Math.sin(T * 7) * 5, -10)] : T > 4.8 ? [to.L(-7, -9), to.R(7, -9)] : [0.4, -0.4],
        gaze: () => [0.6, 0],
      },
      // Rolls a snowball until the snowball has other ideas
      giantball: {
        run: 260, d: 7.4, rarity: 'rare',
        front: '<g data-k="ball"><circle r="10" fill="#f4f6fa" stroke="#b9c6d6" stroke-width=".5"/><path d="M-6 -3 q3 -4 7 -3 M-2 5 q4 1 7 -3 M-7 2 q1 2 3 3" fill="none" stroke="#c9d8ea" stroke-width=".8" stroke-linecap="round"/></g>',
        go(T, dt, once) {
          const p = ease(T, 0.5, 3.2), back = span(T, 3.9, 5.2) ** 1.6, r = 5 + 35 * p, px = (kit.far - 70) * p;
          pose.x = px;
          const bx = px + 12 + r - (90 + 2 * r + Math.min(kit.rear, 60)) * back;
          const gone = ease(T, 5.1, 5.5);
          put(K.ball, bx, -r, bx / r * R * 0.8, r / 10, 1 - gone);
          const over = Math.max(0, 1 - Math.abs(bx - px) / (r * 0.8)); // it's on top of it
          if (over > 0) S.flat = Math.max(S.flat || 0, over);
          const flat = (S.flat || 0) * (1 - pop(T, 5.7));
          pose.sy = 1 - 0.8 * flat; pose.sx = 1 + 0.75 * flat;
          pose.r = T < 3.8 ? 0.24 * p : 0;
          if (T > 0.6 && T < 3.1 && every(dt, 22)) fx(px + 14 + r, -2, rand(-60, 60), rand(-70, -20), 0.4, rand(0.8, 1.5), pick(SNOW));
          if (once(0.6)) setFace('happy', 2);
          if (once(2.7)) setFace('oof', 1.1);
          if (once(3.8)) setFace('surprised', 1);
          if (once(4.5)) { daze(1.5); burst(px, -10, 16, SNOW, 'spark', 140, 1.6); }
          if (once(5.2)) burst(Math.max(-kit.rear + 20, bx), -24, 26, SNOW, 'spark', 170, 2);
          if (once(6)) setFace('sad', 1.4);
        },
        arms: (T) => { const s = Math.sin(T * 9) * 0.5; return T < 3.2 ? [-1.5, -1.5, s, -s] : T < 4 ? [-1.9, -1.9, 0.3, 0.5] : [1.3, -1.3]; },
        gaze: () => [1.1, -0.3],
      },
    },
    { // ---------- February: heart ----------
      rejected: {
        d: 7.4, rarity: 'uncommon', hold: '<g data-k="rose"><path d="M0 4 V-9" stroke="#4f8a46" stroke-width="1.3"/><path d="M0 -3 q4 0 4 -3.4 q-4 0 -4 3.4z" fill="#62a857"/><g data-k="bloom"><circle cy="-12" r="3.6" fill="#d9434f" stroke="#a92f3a" stroke-width=".6"/><path d="M-1.6 -12.6 q1.6 -2 3 0 q-.6 2 -2.2 1.2" fill="none" stroke="#a92f3a" stroke-width=".7"/></g></g>',
        front: HALVES(),
        go(T, dt, once) {
          const broke = T > 3.1 && T < 5.5, gap = ease(T, 3.1, 3.5) * (1 - ease(T, 5, 5.5)), fall = ease(T, 3.3, 3.8) * (1 - ease(T, 4.8, 5.4));
          halves(broke, -3 - 13 * gap, 3 + 13 * gap, -62 * fall, 62 * fall, 5 * fall);
          K.bloom.setAttribute('transform', `rotate(${(110 * ease(T, 1.7, 2.3)).toFixed(0)} 0 -8)`); // it wilts
          K.rose.setAttribute('opacity', T > 3 ? 0 : 1);
          pose.x = broke ? 0 : shake(T, 2.5, 3.1, 1.2);
          pose.r = 0.16 * ease(T, 0.3, 0.8) * (1 - ease(T, 1.5, 1.8));
          if (once(0.3)) setFace('love', 1.3);
          if (once(1.6)) { setFace('surprised', 0.9); squish(4); }
          if (once(2.3)) setFace('sad', 0.9);
          if (once(3.1)) burst(0, -20, 12, PINK, 'heart', 90, 1.6);
          if (once(5.5)) { squish(-7); setFace('oof', 0.7); burst(0, -24, 8, GOLD, 'twinkle', 60, 1.6); }
          if (once(6.2)) setFace('wink', 1.2);
        },
        arms: (T) => T < 1.6 ? [0.5, -1.7] : T < 3.1 ? [0.2, -0.9] : [0.9, -0.9],
        gaze: (T) => T < 2.2 ? [1.2, 0] : [0.4, 1],
      },
      // So full of love that there isn't room
      inflate: {
        d: 7, rarity: 'uncommon',
        go(T, dt, once) {
          const steps = [0.6, 1.3, 2, 2.6], size = 1 + steps.reduce((n, s, i) => n + pop(T, s) * (0.35 + i * 0.16), 0);
          pose.s = T < 3.4 ? size : T < 4 ? 0.001 : 0.3 + 0.7 * pop(T, 5.5);
          pose.o = T > 3.4 && T < 4 ? 0 : 1;
          pose.x = shake(T, 2.8, 3.4, 1.6);
          pose.y = hops(T, [[4, 0.35, 16], [4.5, 0.3, 10], [4.9, 0.25, 8]]);
          steps.forEach((s, i) => { if (once(s)) burst(0, -26 * size, 5 + 2 * i, PINK, 'heart', 70 + 20 * i, 2 + i * 0.3); });
          if (once(0.3)) setFace('love', 2.4);
          if (once(2.8)) setFace('surprised', 0.6);
          if (once(3.4)) { burst(0, -44, 46, PINK, 'heart', 210, 2.6); puff(...at(0, -40), 12, '#f29bb0'); }
          if (once(4)) setFace('surprised', 1.4);
          if (once(5.5)) setFace('happy', 1.4);
        },
        arms: (T, to) => T < 2.8 ? [to.L(-3, 2), to.R(3, 2)] : T < 3.4 ? [1.9, -1.9] : [1.2 + Math.sin(T * 12) * 0.3, -1.2 - Math.sin(T * 12) * 0.3],
        gaze: () => [0, 0],
      },
      // Both halves go for a walk and meet again
      twohalves: {
        d: 7.4, rarity: 'rare', front: HALVES(),
        go(T, dt, once) {
          const out = T > 1 && T < 5.6, l = Math.min(54, kit.rear), step = Math.abs(Math.sin(T * 9)) * 4;
          const lx = track(T, [[1, -2], [1.5, -10], [2.9, -l], [3.4, -l], [4.9, -9], [5.2, -13], [5.6, -2]]), rx = track(T, [[1, 2], [1.5, 10], [3, 86], [3.5, 86], [4.9, 9], [5.2, 13], [5.6, 2]]);
          halves(out, lx, rx, Math.sin(T * 9) * 7, -Math.sin(T * 9 + 1) * 7, 0, step);
          pose.x = shake(T, 0.5, 1, 1.6);
          if (once(0.4)) setFace('surprised', 0.7);
          if (once(1)) puff(...at(0, -20), 6, '#f29bb0');
          if (once(4.9)) burst(0, -30, 6, GOLD, 'twinkle', 50, 1.5); // bonk
          if (once(5.6)) { squish(-8); setFace('love', 1.6); burst(0, -26, 14, PINK, 'heart', 100, 2.2); }
        },
        arms: (T, to) => T > 5.5 ? [to.L(6, 4), to.R(-6, 4)] : [0.6, -0.6],
      },
    },
    { // ---------- March: four-leaf clover ----------
      // One whole cent
      penny: {
        d: 6, front: `<g data-k="cent">${rays(0, 0, 9, 15, 10, '#ffe680')}<circle r="5" fill="#c9793a" stroke="#8f4f1f"/><path d="M1.8 -1.8 Q-2 -3 -2 0 Q-2 3 1.8 1.8 M0 -3.4 V3.4" fill="none" stroke="#8f4f1f" stroke-width=".9"/></g>`,
        go(T, dt, once) {
          const up = ease(T, 1.4, 1.9), [hx, hy] = handSpot(), lean = ease(T, 0.9, 1.3) * (1 - up);
          put(K.cent, 28 + (hx - 28) * up, -5 + (hy - 6 + 5) * up, T * 40 * up, 1);
          [...K.cent.children].slice(0, 10).forEach((n) => n.setAttribute('opacity', up));
          pose.r = 0.45 * lean; pose.x = 8 * lean;
          pose.y = hops(T, [[2, 0.5, 34], [2.6, 0.45, 26], [3.2, 0.45, 26], [4.2, 0.4, 12]]);
          pose.twirl = T > 2.6 && T < 3.05 ? span(T, 2.6, 3.05) % 1 : T > 3.2 && T < 3.65 ? span(T, 3.2, 3.65) % 1 : 0;
          if (once(0.4)) setFace('surprised', 1.1);
          if (once(1.8)) setFace('happy', 2.4);
          if (once(2) || once(2.6) || once(3.2)) { confetti(...at(0, -46), 20); squish(5); }
          if (T > 2 && T < 4.6 && every(dt, 12)) fx(hx + rand(-12, 12), hy + rand(-16, 8), 0, 0, 0.6, rand(1, 1.6), pick(GOLD), 'twinkle');
          if (once(4.6)) { setFace('love', 1.3); }
        },
        arms: (T, to) => T < 0.9 ? [0.4, -0.4] : T < 1.5 ? [0.6, -0.5] : T > 4.5 ? [to.L(9, -4), to.R(13, -9)] : [2.5 + Math.sin(T * 15) * 0.3, -2.75],
        gaze: (T) => T < 1.5 ? [1, 1] : [0.9, -1],
      },
      // Spins faster and faster until the floor lets go
      pinwheel: {
        d: 4.6, rarity: 'uncommon',
        go(T, dt, once) {
          const u = span(T, 0.4, 4.3);
          pose.r = TAU * 9 * u ** 2.4;
          pose.y = Math.min(kit.tall * 0.6, 190) * ease(T, 2, 4) + Math.sin(T * 9) * 3 * span(T, 2, 3);
          pose.x = Math.min(kit.far * 0.4, 110) * ease(T, 2, 4.3);
          if (T > 1.4 && every(dt, 34)) { const n = Math.random() * TAU; fx(pose.x + Math.cos(n) * 18, -20 - pose.y + Math.sin(n) * 18, Math.cos(n + 1.5) * 120, Math.sin(n + 1.5) * 120, 0.5, rand(0.8, 1.5), pick(['#62b06a', '#9be39f', '#43894b']), 'leaf'); }
          if (once(0.3)) setFace('happy', 1.9);
          if (once(2.2)) setFace('surprised', 2.4);
          if (once(4.35)) crash(190, 60, 14);
        },
        arms: () => [1.6, -1.6, 0.5, -0.5],
      },
      // Four was plenty
      extraleaves: {
        d: 6.6, back: range(14).map((i) => { const t = i * 2.4, d = 13 + (i % 3) * 5; return `<g data-k="l${i}"><circle cx="${(Math.cos(t) * d).toFixed(1)}" cy="${(Math.sin(t) * d).toFixed(1)}" r="7" fill="${['#62b06a', '#57a460', '#74bf7b'][i % 3]}" stroke="#43894b"/></g>`; }).join(''),
        go(T, dt, once) {
          const off = T > 4.3;
          range(14).forEach((i) => {
            const s = 0.5 + 0.2 * i - 0.004 * i * i;
            put(K['l' + i], pose.x, -24, Math.sin(T * 3 + i) * 4, off ? 0.01 : Math.max(0.01, 1.15 * pop(T, s)), off ? 0 : 1);
            if (!off && once(s)) squish(2);
          });
          pose.x = shake(T, 3.5, 4.3, 3);
          pose.r = Math.sin(T * 5) * 0.12 * ease(T, 1.5, 3) * (1 - ease(T, 3.4, 3.6));
          if (once(0.5)) setFace('happy', 1.1);
          if (once(1.7)) setFace('surprised', 1.5);
          if (once(3.2)) setFace('oof', 1.2);
          if (once(4.3)) { for (let i = 0; i < 34; i++) { const n = Math.random() * TAU; fx(Math.cos(n) * 16, -24 + Math.sin(n) * 16, Math.cos(n) * rand(60, 200), Math.sin(n) * 120 - 70, rand(0.9, 1.7), rand(2.2, 3.6), pick(['#62b06a', '#43894b', '#74bf7b']), 'leaf'); } setFace('happy', 2); pose.x = 0; }
        },
        arms: (T) => T > 4.3 ? [2, -2] : T > 3.5 ? [1.5 + Math.sin(T * 50) * 0.5, -1.5 + Math.sin(T * 50) * 0.5] : [1 + 0.6 * span(T, 1, 3), -1 - 0.6 * span(T, 1, 3)],
        gaze: (T) => T > 1 && T < 3.4 ? [Math.sin(T * 5) * 1.3, -0.8] : [0, 0],
      },
    },
    { // ---------- April: raindrop ----------
      sponge: {
        d: 6.6, rarity: 'uncommon', front: `<g data-k="sponge"><rect x="-19" y="-28" width="38" height="28" rx="5" fill="#f3d25a" stroke="#c9a432"/><rect data-k="wet" x="-19" y="-28" width="38" height="28" rx="5" fill="#5fa3dc"/><g fill="#00000022"><circle cx="-12" cy="-22" r="2.4"/><circle cx="11" cy="-23" r="1.8"/><circle cx="14" cy="-9" r="2.6"/><circle cx="-13" cy="-7" r="2"/><circle cx="2" cy="-4.5" r="1.6"/></g><g data-k="eyes" transform="translate(0 -14)">${EYES}</g></g>`,
        go(T, dt, once) {
          const drop = span(T, 0.5, 1), soaked = ease(T, 1.1, 1.9) * (1 - ease(T, 3.2, 4.3)), q = T > 3 && T < 4.4 ? Math.abs(Math.sin((T - 3) * 6.7)) : 0, off = ease(T, 5.2, 6);
          const fat = 1 + 0.22 * soaked;
          put(K.sponge, 90 * off, -(Math.min(kit.tall, 260)) * (1 - drop * drop), 20 * off, fat * (1 - 0.35 * q), drop > 0 ? 1 - off : 0, fat * (1 + 0.16 * q));
          K.wet.setAttribute('opacity', (0.55 * soaked).toFixed(2));
          K.eyes.setAttribute('opacity', T > 1.5 && T < 4.2 ? 1 : 0);
          pose.o = T > 1 && T < 4.4 ? 0 : 1;
          pose.s = T > 4.4 ? Math.max(0.01, pop(T, 4.4)) : 1;
          pose.x = -24 * ease(T, 4.4, 4.8);
          if (once(0.5)) setFace('surprised', 1);
          if (once(1)) { burst(0, -6, 14, WATER, 'drop', 130, 1.3); }
          if (q > 0.4 && every(dt, 70)) fx(rand(-16, 16), rand(-24, -4), rand(-170, 170), rand(-130, 0), 0.5, rand(0.9, 1.7), pick(WATER), 'drop');
          if (once(4.4)) { setFace('dizzy', 0.9); burst(-14, -14, 16, WATER, 'drop', 140, 1.5); }
          if (once(5.3)) setFace('oof', 1.2);
        },
        arms: (T) => T < 1 ? [2.2, -2.2] : [0.7, -0.7],
        gaze: (T) => T < 1 ? [0, -1.3] : [1.2, 0.2],
      },
      // Goes up as vapour, comes down as weather
      raincloud: {
        d: 8, rarity: 'rare', front: `<g data-k="sky">${cloud('#b9c6d4')}<g transform="translate(0 -2)">${EYES}</g></g>`,
        go(T, dt, once) {
          const up = Math.min(kit.tall * 0.5, 110), rise = ease(T, 0.6, 2.2), isCloud = T > 2.2 && T < 6.2, rain = T > 4 && T < 5.9;
          pose.y = T < 2.3 ? up * rise : 0;
          pose.s = T < 2.3 ? 1 - 0.3 * rise : T < 4.3 ? 0.01 : 0.05 + 0.95 * ease(T, 4.4, 6);
          pose.o = T > 2.3 && T < 4.4 ? 0 : 1 - 0.5 * rise * (T < 2.3 ? 1 : 0);
          const drift = Math.sin((T - 2.2) * 1.6) * 12 * span(T, 2.2, 2.8) * (1 - ease(T, 3.6, 4.2));
          put(K.sky, drift + shake(T, 3.7, 4.1, 1.5), -20 - up, 0, (T > 2.2 ? pop(T, 2.2) : 0) * 1.15 * (1 - 0.8 * ease(T, 4.2, 6)), isCloud ? 1 : 0);
          if (T > 0.6 && T < 2.2 && every(dt, 14)) puff(...at(rand(-8, 8), -10 - pose.y), 1, '#cfeaf7');
          if (rain && every(dt, 60)) fx(drift + rand(-20, 20), -16 - up, 0, 110, up > 80 ? 0.38 : 0.3, rand(0.9, 1.4), pick(WATER), 'drop');
          if (once(0.5)) setFace('surprised', 1.7);
          if (once(4.4)) setFace('happy', 3.4);
          if (once(6.1)) { squish(6); puff(...at(0, -20 - up), 5, '#b9c6d4'); }
        },
        arms: (T) => T < 2.3 ? [1.5 + Math.sin(T * 10) * 0.4, -1.5 - Math.sin(T * 10) * 0.4] : [2.2, -2.2],
        gaze: () => [0, 0.8],
      },
      // Falls to bits, and the bits have a lovely time
      droplets: {
        d: 6.4, front: range(5).map((i) => `<g data-k="d${i}"><path d="M0 -20 C5 -11 13 -6 13 1 A13 13 0 0 1 -13 1 C-13 -6 -5 -11 0 -20Z" fill="#7cb8e8" stroke="#4f8fc4" stroke-width="1.6"/><g transform="scale(1.3)">${EYES}</g></g>`).join(''),
        go(T, dt, once) {
          const out = T > 1 && T < 4.8;
          pose.o = out ? 0 : 1;
          const spread = ease(T, 1, 1.5) * (1 - ease(T, 4.1, 4.8)), w = Math.min(26, (kit.rear + 10) / 2);
          range(5).forEach((i) => {
            const b = (T * (1.5 + i * 0.13) + i * 0.37) % 1, high = 18 + (i * 13) % 26;
            put(K['d' + i], (i - 2) * w * spread, -5 - 4 * high * b * (1 - b) * ease(T, 1, 1.4), Math.sin(T * 6 + i) * 10, 0.34 + (i % 2) * 0.07, out ? 1 : 0);
          });
          pose.x = shake(T, 0.5, 1, 1.5);
          pose.s = T > 4.8 ? Math.max(0.1, pop(T, 4.8)) : 1;
          if (once(0.5)) setFace('surprised', 0.6);
          if (once(1) || once(4.8)) burst(0, -16, 18, WATER, 'drop', 130, 1.3);
          if (once(4.8)) setFace('happy', 1.5);
        },
        arms: () => [1.4, -1.4],
      },
    },
    { // ---------- May: flower ----------
      pollen: {
        d: 5,
        go(T, dt, once) {
          const ah = span(T, 0.5, 1.6), steps = Math.floor(ah * 3) / 3, boom1 = T > 1.75;
          pose.s = boom1 ? 1 : 1 + 0.28 * (steps + ease(ah * 3 % 1, 0, 1) / 3);
          if (!boom1) pose.r = -0.3 * ah;
          else { pose.x = -Math.min(26, kit.rear) * ease(T, 1.75, 2); pose.r = 0.45 * Math.exp(-4 * (T - 1.75)); }
          if (once(0.5)) setFace('oof', 1.2);
          if (once(1.75)) {
            squish(12); wobble(0.6); setFace('surprised', 1.8);
            for (let i = 0; i < 46; i++) fx(8, -24, rand(40, 420), rand(-150, 60), rand(0.8, 1.8), rand(1.4, 3.4), pick(['#f6d55c', '#ffe680', '#e8b92e']), 'smoke');
            burst(10, -24, 20, GOLD, 'spark', 200, 1.4);
          }
          if (once(3.6)) setFace('tongue', 1.2);
        },
        arms: (T, to) => T < 1.7 ? [to.L(-2, 2), to.R(2, 2)] : T < 3.4 ? [1.3, -1.3] : [0.3, to.R(2, 2)],
        gaze: (T) => T > 1.75 ? [Math.sin(T * 4) * 1.3, 0] : [0, 0],
      },
      // Tiny bud, then THE BIGGEST FLOWER
      bloomup: {
        d: 7, rarity: 'uncommon', back: `<g data-k="sun">${rays(0, 0, 30, 62, 14, '#ffe680')}</g>`,
        go(T, dt, once) {
          const bud = ease(T, 0.4, 1.4), big = pop(T, 2.5), back = ease(T, 5.2, 6);
          pose.s = T < 2.5 ? 1 - 0.7 * bud : 0.3 + 2.1 * big * (1 - back) + 0.7 * back;
          pose.x = shake(T, 1.7, 2.5, 1.4);
          const glow = ease(T, 2.5, 2.9) * (1 - back);
          put(K.sun, 0, -22 * pose.s, T * 25, 1.15, 0.75 * glow);
          pose.r = T > 2.9 && T < 5.2 ? Math.sin((T - 2.9) * 3) * 0.1 : 0;
          if (once(0.4)) setFace('oof', 2);
          if (once(2.5)) { setFace('happy', 1.4); for (let i = 0; i < 34; i++) fx(0, -44, rand(-230, 230), rand(-230, 20), rand(1, 1.9), rand(2, 3.6), pick(['#f3a6c8', '#f7c6dc', '#d77fa6']), 'leaf'); }
          if (once(3.9)) setFace('wink', 1.3);
        },
        arms: (T, to) => T < 2.5 ? [to.L(-3, 2), to.R(3, 2)] : T < 3.9 ? [2.4, -2.4] : T < 5.2 ? [to.L(-12, 9), -2.6] : [0.5, -0.5],
        gaze: () => [0, 0],
      },
      // Up like a beanstalk, and no plan for getting down
      beanstalk: {
        d: 7, back: '<path data-k="stalk" fill="none" stroke="#4f8a46" stroke-width="4.5" stroke-linecap="round"/><g data-k="leaves" fill="#62a857" stroke="#4f8a46" stroke-width=".8"></g>',
        go(T, dt, once) {
          const top = Math.min(kit.tall * 0.65, 250), g = track(T, [[0.5, 0], [1.2, 0.18], [1.5, 0.18], [2.3, 0.5], [2.6, 0.5], [3.6, 1]]) * (1 - ease(T, 5, 5.35)), h = top * g;
          const sway = Math.sin(T * 2.2) * 16 * g;
          pose.y = h; pose.x = sway; pose.r = Math.cos(T * 2.2) * 0.14 * g;
          K.stalk.setAttribute('d', `M0 0 Q${(-sway * 0.8).toFixed(1)} ${(-h * 0.5).toFixed(1)} ${sway.toFixed(1)} ${(-h - 8).toFixed(1)}`);
          K.stalk.setAttribute('opacity', g > 0.01 ? 1 : 0);
          let z = '';
          for (let k = 26, i = 0; k < h - 12; k += 30, i++) { const u = k / (h + 8), px = 2 * u * (1 - u) * -sway * 0.8 + u * u * sway, side = i % 2 ? 1 : -1; z += `<path d="M${px.toFixed(1)} ${-k} q${side * 11} -1 ${side * 14} -11 q${side * -12} -1 ${side * -14} 11z"/>`; }
          K.leaves.innerHTML = z;
          if (once(0.4)) setFace('happy', 1.9);
          if (once(2.4)) setFace('surprised', 3);
          if (once(5.35)) { squish(13); puff(...at(0, -2), 8, '#c9c2b6'); setFace('dizzy', 0.9); }
          if (once(6.2)) setFace('tongue', 0.8);
        },
        arms: (T) => T < 2.4 ? [2.5, -2.5] : T < 5.3 ? [1.5 + Math.sin(T * 14) * 0.4, -1.5 + Math.sin(T * 14) * 0.4] : [0.6, -0.6],
        gaze: (T) => T > 2.4 && T < 5.3 ? [0.4, 1.3] : [0, -0.8],
      },
    },
    { // ---------- June: beach ball ----------
      // Every bounce is higher than the last
      bouncy: {
        rarity: 'uncommon',
        d() {
          S.list = []; let s = 0.5; const top = kit.tall;
          for (const h of [12, 30, 70, 150].filter((v) => v < top * 0.7)) { const d = 2 * Math.sqrt(2 * h / 1500); S.list.push([s, d, h]); s += d; }
          S.q = s; S.hit = s + 0.42; S.top = top + 20; return S.hit + 0.6;
        },
        go(T, dt, once) {
          const last = span(T, S.q, S.hit);
          pose.y = last > 0 ? S.top * (1 - (1 - last) ** 1.5) : hops(T, S.list);
          pose.x = Math.min(kit.far * 0.5, 130) * span(T, 0.5, S.hit);
          pose.r = pose.x / 13.5 * 0.5;
          for (const [s] of S.list) if (once(s)) squish(5);
          if (once(0.3)) setFace('happy', Math.max(0.5, S.q - 0.9));
          if (once(S.q - 0.5)) setFace('surprised', 1.6);
          if (once(S.q)) { squish(12); puff(...at(pose.x, -2), 8, '#c9c2b6'); }
          if (once(S.hit)) { const [px, py] = at(pose.x, -38 - pose.y); puff(px, Math.max(8, py), 8, '#b9b2a6'); squish(12); crash(150, -260, 8); }
        },
        arms: (T) => T < S.q ? [1.4 + Math.sin(T * 16) * 0.5, -1.4 - Math.sin(T * 16) * 0.5] : [2.7, -2.7],
      },
      // Flat as a pancake
      pancake: {
        d: 5.4,
        go(T, dt, once) {
          const jump = hops(T, [[0.6, 0.6, 40]]), flat = ease(T, 1.15, 1.22) * (1 - ease(T, 3.2, 3.3));
          const up = span(T, 3.25, 4.15), spring = T > 3.25 ? Math.exp(-3 * (T - 3.25)) * Math.cos((T - 3.25) * 14) : 0;
          pose.y = jump + 4 * 120 * up * (1 - up) + hops(T, [[4.15, 0.4, 22]]);
          const try1 = Math.abs(Math.sin(span(T, 2, 2.35) * Math.PI)) + Math.abs(Math.sin(span(T, 2.6, 2.95) * Math.PI)); // can't… quite…
          pose.sy = 1 - flat * (0.84 - 0.16 * try1) + 0.4 * spring * (1 - flat);
          pose.sx = 1 + flat * (0.95 - 0.2 * try1) - 0.25 * spring * (1 - flat);
          pose.x = flat ? shake(T, 2.95, 3.2, 1.4) : 0;
          if (once(0.5)) setFace('happy', 0.65);
          if (once(1.2)) { setFace('surprised', 2); burst(0, -4, 12, SAND, 'drop', 130, 1.2); puff(...at(-18, -2), 4, '#c9c2b6'); puff(...at(18, -2), 4, '#c9c2b6'); }
          if (once(3.25)) setFace('happy', 2);
          if (once(4.15)) squish(9); if (once(4.55)) squish(5);
        },
        arms: (T) => T > 1.2 && T < 3.2 ? [1.5, -1.5] : T > 3.2 ? [2.5, -2.5] : [0.6, -0.6],
        gaze: (T) => T > 1.2 && T < 3.2 ? [Math.sin(T * 4) * 1.4, 0] : [0, 0],
      },
      topspin: spinningTop(SAND, 0.45),
    },
    { // ---------- July: firework ----------
      // Three, two,
      countdown: {
        d: 6.2, rarity: 'uncommon',
        go(T, dt, once) {
          if (T > 0.3 && T < 2.3) sparks(dt);
          if (once(0.5)) { say('3', 0, -52, '#d9434f', 2); squish(3); }
          if (once(1.4)) { say('2', 0, -52, '#d9434f', 2); squish(3); }
          if (once(0.2)) setFace('happy', 2);
          const fall = span(T, 3.2, 3.8), gone = T > 2.1 && T < 3.2;
          pose.o = gone ? 0 : 1;
          pose.y = T < 3.2 ? 0 : 170 * (1 - fall * fall);
          pose.r = T >= 3.2 ? TAU * (1 - fall) : 0;
          if (once(2.1)) { boom(...at(0, -24)); } // that was early
          if (once(3.2)) { kit.char(3.4); setFace('surprised', 0.6); }
          if (once(3.8)) { squish(11); puff(...at(0, -2), 9, '#777'); daze(1); }
          if (T > 3.8 && T < 5 && every(dt, 5)) puff(...at(rand(-5, 5), -42), 1, '#777');
          if (once(4.8)) { say('1?', 0, -50, '#d9434f', 1.5); setFace('oof', 1.3); }
        },
        arms: (T) => T < 2.1 ? [0.5, -2.6 + (T % 0.9) * 0.4] : T < 3.8 ? [2.2, -2.2] : [0.4, -0.4],
        gaze: (T) => T > 4.6 ? [1.3, -0.4] : [0, -0.6],
      },
      // All that, for this
      dud: {
        d: 7,
        go(T, dt, once) {
          if (T > 0.4 && T < 2.5) sparks(dt);
          const brace = ease(T, 0.5, 0.9) * (1 - ease(T, 3.7, 4));
          pose.sy = 1 - 0.18 * brace; pose.sx = 1 + 0.08 * brace; pose.x = shake(T, 1.2, 2.5, 0.8);
          if (once(0.4)) setFace('oof', 3);
          if (once(2.5)) puff(...at(-12, -4), 3, '#9a9a9a'); // pff
          if (once(3.4)) setFace('wink', 0.8);
          if (once(4.2)) setFace('normal');
          if (once(5) || once(5.35)) { squish(3); } // taps itself: is this thing on?
          if (once(5.7)) { fx(0, -44, 25, -90, 0.6, 1.2, SPARK[0]); setFace('surprised', 0.4); }
          if (once(6.1)) setFace('sad', 1);
        },
        arms: (T, to) => T > 0.6 && T < 3.6 ? [to.L(-7, -4), to.R(7, -4)] : T > 4.9 && T < 5.6 ? [0.3, to.R(1, 4) + Math.sin(T * 18) * 0.3] : T > 6 ? [1.1, -1.1] : [0.3, -0.3],
        gaze: (T) => T > 3.4 && T < 5 ? [Math.sin(T * 4.2) * 1.5, 0] : [0, 0.3],
      },
      // Writes its name in hearts, stars and smiles
      shapes: {
        d: 7.6, rarity: 'rare',
        go(T, dt, once) {
          const up = Math.min(kit.tall * 0.75, 270), rise = span(T, 0.9, 1.5), down = ease(T, 4.7, 6.2), away = T > 1.5 && T < 4.6;
          if (T > 0.2 && T < 1.5) sparks(dt);
          pose.x = shake(T, 0.4, 0.9, 1.3) + (T > 4.6 ? Math.sin(T * 3) * 14 * (1 - down) : 0);
          pose.y = up * (T < 2 ? rise * rise : 1 - down); pose.o = away ? 0 : 1;
          pose.r = T > 4.6 ? Math.sin(T * 3) * 0.3 * (1 - down) : 0;
          if (T > 0.9 && T < 1.5 && every(dt, 60)) fx(rand(-3, 3), 4 - pose.y, rand(-50, 50), 160, 0.4, rand(1, 2), pick(SPARK));
          if (T > 4.6 && T < 6.2 && every(dt, 6)) puff(...at(pose.x, -40 - pose.y), 1, '#9a9a9a');
          // Each grows out from its middle, sparkling along the outline.
          const draw = (s, cx, cy, shape, colors, size = 1) => {
            if (once(s)) fx(cx, cy, 0, 0, 0.25, 5, '#fff7d6', 'flash');
            for (const [w, g] of [[0.02, 0.45], [0.12, 0.75], [0.24, 1]]) if (once(s + w)) for (const [px, py] of shape) fx(cx + px * g * size, cy + py * g * size, 0, 0, g === 1 ? 1.15 : 0.3, rand(1.5, 2.3), pick(colors), 'twinkle');
          };
          const side = Math.min(88, Math.max(0, kit.rear - 40));
          draw(1.5, 0, -20 - up, OUTLINE.heart, PINK); draw(2.4, 74, -50 - up * 0.8, OUTLINE.star, GOLD); draw(3.3, -side, -40 - up * 0.8, OUTLINE.smile, ['#ffd34d', '#ff9a3c', '#7dff8a']);
          if (once(0.3)) setFace('surprised', 1.3);
          if (once(4.6)) { setFace('happy', 3); kit.char(2); }
          if (once(6.2)) squish(7);
        },
        arms: (T) => T > 4.6 && T < 6.2 ? [2.6, -2.6] : T > 6.2 ? [2.3, -2.3] : [0.7, -0.7],
        gaze: () => [0, -0.6],
      },
    },
    { // ---------- August: ice cream ----------
      conehat: {
        d: 7.6, rarity: 'uncommon',
        go(T, dt, once) {
          const slide = ease(T, 0.6, 1.4), fall = ease(T, 1.3, 1.6), reach = Math.min(86, kit.far - 12), roll = track(T, [[1.5, 0], [2.6, 1], [3, 1], [4.1, 0]]), fixed = T > 6.4;
          const home = ease(T, 3.3, 4.1), px = fixed ? 0 : (12 * slide + 8 * fall) * (1 - home) + (reach - 20) * roll, py = fixed ? 0 : 2 * slide + 13 * fall;
          pose.top = `translate(${(px * kit.dir).toFixed(1)} ${py.toFixed(1)}) rotate(${(kit.dir * px / 9.5 * R).toFixed(0)} 0 -8)`;
          for (let i = 2; i < 8; i++) part(i, pose.top);
          // The cone hops up, flips over, and lands on top
          const c = span(T, 4.2, 4.9), flip = fixed ? 0 : c, cy = fixed ? 0 : -14 * c - 4 * 34 * c * (1 - c);
          for (const i of [0, 1]) part(i, `translate(0 ${cy.toFixed(1)}) rotate(${(180 * flip * kit.dir).toFixed(0)} 0 6)`);
          const cherry = kit.bodyPart('.bd-cherry'); if (cherry) cherry.style.display = T > 4.6 && !fixed ? 'none' : '';
          if (T < 1.2) pose.r = Math.sin(T * 5) * 0.06;
          if (once(0.5)) setFace('surprised', 1.1);
          if (once(1.6)) { squish(5); setFace('oof', 2.3); burst(22, -4, 8, ['#f7f0da', '#e8dcb4'], 'drop', 70, 1.2); }
          if (once(4.9)) { squish(8); setFace('surprised', 0.5); }
          if (once(5.4)) { setFace('happy', 2.2); burst(0, -40, 8, GOLD, 'twinkle', 60, 1.6); }
          if (once(6.4)) { squish(6); puff(...at(0, -22), 8, '#f7f0da'); }
        },
        arms: (T) => T > 1.5 && T < 4.2 ? [0.9 + Math.sin(T * 10) * 0.3, -0.9 + Math.sin(T * 10) * 0.3] : T > 5.3 && T < 6.4 ? [2, -2] : [0.5, -0.5],
        gaze: () => [0, -0.5],
      },
      // One more. One more. One more.
      scoops: {
        d: 7.2, front: ['#f2a1c8', '#8a5a35', '#9fd8b4', '#f3c25a', '#b48ae0'].map((c, i) => `<g data-k="s${i}"><circle r="8.6" fill="${c}" stroke="#00000030"/><path d="M-8.4 2.6 Q-6 6.4 -3.8 4 Q-1.6 7.2 1 4.4 Q4 7.6 5.6 4 Q7.4 5.6 8.4 2.6" fill="${c}" stroke="#00000030" stroke-width=".7"/><ellipse cx="-3" cy="-4" rx="2" ry="1.2" fill="#fff" opacity=".4"/></g>`).join(''),
        go(T, dt, once) {
          const tip = ease(T, 4, 4.7), wob = Math.sin(T * 4.6) * ease(T, 1.5, 3.8) * 0.085 + 0.1 * ease(T, 3.7, 4);
          pose.r = wob * 0.8 * (1 - tip);
          const cherry = kit.bodyPart('.bd-cherry'); if (cherry) cherry.style.display = T > 0.9 && T < 5.9 ? 'none' : '';
          range(5).forEach((i) => {
            const land = 0.95 + i * 0.6, p = span(T, land - 0.4, land), h = 45 + i * 12.5;
            let px = wob * (h - 20) * (1 + i * 0.22), py = -h, deg = wob * R * 1.5, o = p > 0 ? 1 : 0;
            py -= Math.min(kit.tall * 0.6, 200) * (1 - p * p);
            const f = T - 4.1 - (4 - i) * 0.09;
            if (f > 0) { const b = Math.max(0, py + 30 * f * f * 10); px += (34 + 26 * i) * Math.min(f, 1.2) * 1.4; py = Math.min(-8, py + 420 * f * f); deg += 260 * f; o = 1 - ease(f, 1, 1.5); if (!S['hit' + i] && py === -8) { S['hit' + i] = 1; burst(px, -5, 7, ['#f7f0da', '#f2a1c8', '#9fd8b4'], 'drop', 90, 1.4); } }
            put(K['s' + i], px, py, deg, 1, o);
            if (once(land)) squish(4 + i);
          });
          if (once(0.4)) setFace('tongue', 2.2);
          if (once(2.7)) setFace('surprised', 1.8);
          if (once(4.6)) setFace('sad', 1.5);
          if (once(5.9)) { squish(4); setFace('tongue', 1.2); }
        },
        arms: (T) => T < 3.6 ? [1.2 + Math.sin(T * 5) * 0.4, -1.2 + Math.sin(T * 5) * 0.4] : T < 4.8 ? [2.6, -2.6] : [0.3, -0.3],
        gaze: (T) => T < 4.2 ? [0, -1.3] : T < 5.8 ? [1.2, 0.9] : [0, 0],
      },
      conespin: spinningTop(['#f7f0da', '#f2a1c8', '#e8dcb4'], 0.5),
    },
    { // ---------- September: maple leaf ----------
      graded: {
        d: 6.8, front: '<g data-k="test"><path d="M-12 -32 H9 L13 -28 V0 H-12Z" fill="#fdfcf6" stroke="#b4ab9b"/><path d="M9 -32 V-28 H13" fill="none" stroke="#b4ab9b"/><path d="M-9 -4 H9 M-9 -7.5 H5" stroke="#c9c2b6" stroke-width=".9"/><path d="M-3.5 -10.5 V-27 H5.5 M-3.5 -19 H3.5" fill="none" stroke="#d9303c" stroke-width="3" stroke-linecap="round"/><circle cx="1" cy="-18.5" r="11" fill="none" stroke="#d9303c" stroke-width=".9"/></g>',
        go(T, dt, once) {
          const p = span(T, 0.2, 1.7), cover = ease(T, 3.5, 4.5), faint = ease(T, 2.7, 3) * (1 - ease(T, 5.5, 5.9));
          const px = 34 - 42 * cover + Math.sin(p * 9) * 16 * (1 - p) + Math.sin(cover * 8) * 6 * (1 - cover), away = ease(T, 5.6, 6.3);
          put(K.test, px + 90 * away, -(1 - p) * Math.min(kit.tall, 190) - 12 * cover * 1.6 - 40 * Math.sin(away * Math.PI), Math.sin(p * 9) * 22 * (1 - p) - 74 * cover + 200 * away, kit.dir * 1.1, 1 - ease(T, 6, 6.3), 1.1);
          lie(faint);
          if (once(1.2)) setFace('normal');
          if (once(1.9)) { setFace('surprised', 0.8); squish(5); }
          if (T > 1.9 && T < 2.7) pose.x = shake(T, 2, 2.7, 1);
          if (once(3)) { daze(2.4); squish(6); puff(...at(-14, -2), 6, '#c9c2b6'); }
          if (once(5.9)) setFace('sad', 1);
        },
        arms: (T) => T > 1.9 && T < 2.7 ? [2.3, -2.3] : T >= 2.7 && T < 5.5 ? [1.9, -1.9, 0.3, -0.3] : [0.3, -0.3],
        gaze: () => [1.2, 0.2],
      },
      // Scrunched up like a bad idea
      crumple: {
        d: 6, front: '<g data-k="wad"><path d="M-10 -2 L-7 -9 L-1 -11 L6 -9 L11 -3 L9 5 L3 10 L-5 9 L-11 4Z" fill="#e8692f" stroke="#b94a1a" stroke-linejoin="round"/><path d="M-7 -9 L-2 -2 L6 -9 M-2 -2 L-11 4 M-2 -2 L3 10 M-2 -2 L11 -3 M3 10 L4 2" fill="none" stroke="#b94a1a" stroke-width=".8"/></g>',
        go(T, dt, once) {
          const fold = ease(T, 0.4, 1.3), wad = T > 1.3 && T < 4, roll = track(T, [[1.5, 0], [2.4, 44], [3.5, 0]]);
          const creak = T < 1.3 ? Math.sin(T * 40) * 0.12 * fold : 0;
          pose.o = wad ? 0 : 1;
          pose.sx = T < 1.3 ? 1 - 0.6 * fold + creak : 0.4 + 0.6 * pop(T, 4); pose.sy = T < 1.3 ? 1 - 0.5 * fold - creak : 0.5 + 0.5 * pop(T, 4.05);
          const by = hops(T, [[1.3, 0.35, 16], [1.7, 0.25, 6], [2.45, 0.25, 8], [3.5, 0.2, 5], [3.75, 0.25, 12]]);
          put(K.wad, roll + shake(T, 3.2, 4, 1.2), -10 - by, roll * 6, T < 1.4 ? 1.1 : 1, wad ? 1 : 0);
          pose.x = shake(T, 4.5, 5.1, 2);
          if (once(0.3)) setFace('oof', 1);
          if (once(4)) { setFace('surprised', 0.9); for (let i = 0; i < 8; i++) fx(0, -18, rand(-120, 120), rand(-160, -40), 1.2, rand(1.4, 2.2), pick(FALL), 'leaf'); }
          if (once(5.1)) setFace('happy', 0.9);
        },
        arms: (T, to) => T < 1.3 ? [to.L(6, 4), to.R(-6, 4), -0.4, 0.4] : T < 5.1 ? [1.6 + Math.sin(T * 40) * 0.3, -1.6 + Math.sin(T * 40) * 0.3] : [0.4, -0.4],
      },
      // Dodges four. There were five
      dodgeball: {
        d: 7.4, rarity: 'uncommon', front: range(5).map((i) => `<g data-k="n${i}"><path d="M-4 -1 Q-4 6 0 8 Q4 6 4 -1Z" fill="#b5793a" stroke="#7d4f20" stroke-width=".7"/><path d="M-5 0 Q-5 -5 0 -5 Q5 -5 5 0Z" fill="#7d5a33" stroke="#5a3d1e" stroke-width=".7"/><path d="M0 -5 V-7.5" stroke="#5a3d1e" stroke-width="1.4"/></g>`).join(''),
        go(T, dt, once) {
          const hit = [1.2, 2.1, 3, 3.9, 5.2], high = [-30, -8, -32, -24, -30], from = Math.min(kit.far, 420), l = -Math.min(110, kit.rear + 20);
          hit.forEach((h, i) => {
            const last = i === 4, u = span(T, h - 0.6, h + (last ? 0 : 0.3)), px = last ? from * (1 - u) + 8 * u : from + (l - from) * u, b = T - h;
            if (last && b > 0) put(K.n4, 8 + 40 * b, Math.min(-6, -32 - 130 * b + 420 * b * b), 500 * b, 1.1, 1 - ease(b, 0.7, 1.1));
            else put(K['n' + i], px, high[i] - 60 * u * (1 - u), -T * 600, 1.1, u > 0 && u < 1 ? 1 : 0);
          });
          const duck = (h) => Math.sin(span(T, h - 0.25, h + 0.3) * Math.PI);
          pose.sy = 1 - 0.5 * duck(1.2); pose.sx = 1 + 0.25 * duck(1.2);
          pose.y = hops(T, [[1.8, 0.55, 36], [4.35, 0.3, 10]]);
          pose.r = -1 * duck(3) * 0.9; pose.twirl = span(T, 3.6, 4.1) % 1;
          const knocked = ease(T, 5.2, 5.5) * (1 - ease(T, 6.7, 7.1)); if (knocked > 0) lie(knocked);
          if (once(0.4)) setFace('surprised', 1);
          if (once(1.6)) setFace('oof', 2.4);
          if (once(4.3)) { setFace('happy', 0.9); }
          if (once(5.2)) { daze(1.7); squish(8); wobble(0.5); burst(6, -32, 8, GOLD, 'spark', 110, 1.3); }
        },
        arms: (T) => T > 4.3 && T < 5.2 ? [2.5 + Math.sin(T * 16) * 0.3, -2.5 - Math.sin(T * 16) * 0.3] : T > 5.2 ? [1.7, -1.7] : [1.1, -1.1],
        gaze: (T) => T > 4.3 && T < 5.2 ? [0, 0] : [1.3, -0.2],
      },
    },
    { // ---------- October: pumpkin ----------
      // The scariest thing on the bar, until something smaller turns up
      spider: {
        d: 7.4, front: '<g data-k="spider"><path data-k="thread" d="M0 0 V-400" stroke="#9a948a" stroke-width=".6"/><g data-k="legs" stroke="#2a2420" stroke-width="1" fill="none" stroke-linecap="round"><path d="M-3 0 q-5 -5 -7 0 M-3 1 q-6 -1 -7 4 M3 0 q5 -5 7 0 M3 1 q6 -1 7 4"/></g><circle r="4.4" fill="#3a3a42"/><circle cx="-1.6" cy="-.6" r="1.2" fill="#fff"/><circle cx="1.6" cy="-.6" r="1.2" fill="#fff"/><circle cx="-1.8" cy="-.4" r=".6"/><circle cx="1.4" cy="-.4" r=".6"/></g>',
        go(T, dt, once) {
          const scary = T > 0.4 && T < 2.9, down = ease(T, 1.9, 2.9), up = ease(T, 5.8, 6.8), far = Math.min(kit.tall, 260);
          pose.glow = scary;
          put(K.spider, 25, -32 - far * (1 - down + up) + Math.sin(T * 3) * 2, Math.sin(T * 2) * 5, 1.1);
          K.legs.setAttribute('transform', T > 4.2 && T < 5.4 ? `rotate(${(Math.sin(T * 18) * 14).toFixed(0)})` : '');
          pose.s = 1 + 0.3 * ease(T, 0.4, 0.9) * (1 - ease(T, 2.9, 3.05));
          pose.r = scary ? Math.sin(T * 3) * 0.1 : 0;
          pose.y = hops(T, [[3.05, 0.6, 58], [3.7, 0.3, 8]]);
          pose.x = -Math.min(36, kit.rear) * ease(T, 3.05, 3.7) + shake(T, 3.9, 5.2, 1.1);
          if (once(0.4)) setFace('oof', 2.4);
          if (once(2.9)) { setFace('surprised', 2.2); }
          if (once(3.05)) { squish(7); wobble(0.7); }
          if (once(5.2)) setFace('normal');
          if (once(6.2)) setFace('happy', 1.1);
        },
        arms: (T, to) => T < 2.9 ? [2.2 + Math.sin(T * 6) * 0.25, -2.2 - Math.sin(T * 6) * 0.25] : T < 5.2 ? [to.L(-5, -2), to.R(5, -2)] : [0.3, -2.4 + Math.sin(T * 11) * 0.35],
        gaze: (T) => T < 2.6 ? [0, 0] : [1.3, T > 5.8 ? -1 : -0.5],
      },
      // A perfect disguise
      sheetghost: {
        d: 7, wear: '<g data-k="sheet"><path d="M-17 17 Q-19 -8 -8 -10 Q-2 -12 -2.4 -17 Q0 -20.5 3 -17.5 Q2 -12 8 -10 Q19 -8 17 17 Q14 13 11 17 Q8 20.5 5.4 17 Q2.7 13.4 0 17 Q-2.7 20.5 -5.4 17 Q-8 13.4 -11 17 Q-14 20.5 -17 17Z" fill="#f7f7fb" stroke="#a9a9bd"/><path d="M-9 -7 Q-13 2 -11 12 M9 -7 Q13 2 11 12 M0 5 V13" fill="none" stroke="#d5d5e2" stroke-width=".9"/><ellipse cx="-4" cy="0" rx="2" ry="2.9" fill="#2a2420"/><ellipse cx="4" cy="0" rx="2" ry="2.9" fill="#2a2420"/></g>',
        go(T, dt, once) {
          const on = ease(T, 0.5, 1.1), off = ease(T, 5.2, 5.7), boo = T > 1.3 && T < 4.6;
          put(K.sheet, 34 * kit.dir * off, -46 * (1 - on) - 26 * Math.sin(off * Math.PI), 60 * kit.dir * off, 1, on * (1 - off));
          pose.x = boo ? Math.sin((T - 1.3) * 2.3) * Math.min(38, kit.rear) : 0;
          pose.y = boo ? 5 + Math.sin(T * 6) * 4 : 0;
          pose.r = boo ? Math.cos((T - 1.3) * 2.3) * 0.12 : 0;
          if (once(0.3)) setFace('happy', 1);
          if (once(4.6)) squish(5);
          if (once(5.7)) setFace('tongue', 1.2);
        },
        arms: (T) => T > 0.4 && T < 1.1 ? [2.7, -2.7] : T < 4.6 && T > 1.2 ? [2 + Math.sin(T * 5) * 0.3, -2 + Math.sin(T * 5) * 0.3] : [0.5, -0.9],
        gaze: () => [0, 0],
      },
      possessed: {
        d: 6.6, rarity: 'rare', back: '<ellipse data-k="aura" rx="26" ry="28" fill="#8f5fc4"/>',
        go(T, dt, once) {
          const up = 54 * ease(T, 0.9, 2.2), drop = span(T, 4, 4.22), on = T > 0.6 && T < 4;
          pose.y = T < 4 ? up + Math.sin(T * 3) * 4 * ease(T, 1.5, 2.2) : up * (1 - drop * drop);
          pose.glow = on;
          const mad = ease(T, 2, 3.6);
          pose.x = on ? Math.sin(T * 55) * 3.4 * mad : 0; pose.r = on ? Math.sin(T * 47) * 0.22 * mad : 0;
          pose.twirl = T > 1.3 && T < 2 ? span(T, 1.3, 2) % 1 : T > 3 && T < 3.9 ? (span(T, 3, 3.9) * 3) % 1 : 0;
          put(K.aura, pose.x, -20 - pose.y, 0, 1 + Math.sin(T * 12) * 0.06, on ? 0.28 * ease(T, 0.6, 1.5) : 0);
          if (on && every(dt, 24)) fx(rand(-26, 26), rand(-10, 0) - pose.y, rand(-12, 12), rand(-70, -30), rand(0.6, 1.1), rand(0.9, 1.6), pick(['#b48ae0', '#8f5fc4', '#ffcf5a']), 'twinkle');
          if (once(0.6)) setFace('oof', 3.4);
          if (once(4.22)) { squish(13); puff(...at(0, -2), 9, '#c9c2b6'); setFace('surprised', 1.6); }
        },
        arms: (T) => T < 4 ? [1.5 + Math.sin(T * 31) * 0.3 * span(T, 2, 3), -1.5 + Math.sin(T * 33) * 0.3 * span(T, 2, 3), 0.15, -0.15] : T < 5.8 ? [0.2, -0.2] : [1.1, -1.1],
        gaze: (T) => T > 4.2 ? [Math.sin((T - 4.2) * 3.4) * 1.5, 0] : [0, -0.4],
      },
    },
    { // ---------- November: turkey ----------
      playdead: {
        d: 7.2,
        go(T, dt, once) {
          lie(ease(T, 0.5, 0.7) * (1 - ease(T, 6.1, 6.5)));
          if (once(0.15)) { setFace('surprised', 0.4); squish(4); }
          if (once(0.7)) { squish(7); puff(...at(-12, -2), 5, '#c9c2b6'); setFace('dizzy', 2.8); }
          if (once(3.5)) setFace('wink', 1); // is it working?
          if (once(4.5)) setFace('dizzy', 1.3);
          if (once(6)) setFace('happy', 1.2);
        },
        arms: (T) => T > 0.6 && T < 6 ? [1.5, -1.5, 0.12, -0.12] : [0.4, -0.4],
        gaze: (T) => T > 3.4 && T < 4.5 ? [0, -1.3] : [0, 0],
      },
      // Whoever blinks first
      staring: {
        d: 7.6, rarity: 'uncommon',
        go(T, dt, once) {
          const near = ease(T, 0.4, 1.4) * (1 - ease(T, 4.4, 4.6)), strain = ease(T, 2, 4.3) * (T < 4.4 ? 1 : 0);
          pose.s = 1 + 0.95 * near;
          pose.x = strain * Math.sin(T * 55) * 1.3;
          if (once(0.4)) setFace('surprised', 4);
          if (T > 2.6 && T < 4.3 && every(dt, 3)) fx(pick([-18, 18]), -50, rand(-20, 20), -20, 0.7, 1.7, '#7cb8e8', 'drop');
          if (once(4.4)) { setFace('sleep', 0.45); squish(6); } // blinked
          if (once(4.85)) { setFace('sad', 2.7); }
          const down = ease(T, 5, 5.3) * (1 - ease(T, 6.8, 7.2));
          lie(down, -1); // beats the floor with its fists
          if (T > 5.4 && T < 6.7) { const b = Math.floor((T - 5.4) / 0.32); if (b !== S.b) { S.b = b; squish(2); puff(...at(16, -2), 2, '#c9c2b6'); } }
        },
        arms: (T) => T > 5.3 && T < 6.8 ? [1.9 + Math.sin(T * 19.6) * 0.6, -1.9 + Math.sin(T * 19.6) * 0.6] : T > 4.4 && T < 5.3 ? [2.5, -2.5] : [0.25, -0.25],
        gaze: () => [0, 0],
      },
      // The others make it look easy
      flysouth: {
        run: true, rarity: 'uncommon',
        wear: '<g><path d="M-8 -3 H8" stroke="#5a3d1e" stroke-width="1.6"/><circle cx="-3.4" cy="-3" r="3.2" fill="#cfeaf780" stroke="#8a5a35" stroke-width="1.2"/><circle cx="3.4" cy="-3" r="3.2" fill="#cfeaf780" stroke="#8a5a35" stroke-width="1.2"/></g>',
        d() { S.reach = Math.min(0.75 * kit.far, 420); S.q = 1.2 + Math.max(2.2, S.reach / 150); return S.q + 1.4; },
        go(T, dt, once) {
          const p = span(T, 1.2, S.q), lift = span(T, 1.2 + (S.q - 1.2) * 0.45, S.q);
          pose.x = S.reach * (0.4 * p * p + 0.6 * p) - 10 * ease(T, 0.6, 1.1) * (1 - span(T, 1.2, 1.5));
          pose.y = lift > 0 ? 34 * Math.sin(lift * HALF) + Math.abs(Math.sin(T * 16)) * 7 : p > 0 ? Math.abs(Math.sin(T * 15)) * 5 : 0;
          pose.r = 0.2 + 0.35 * lift;
          if (T > 1.3 && every(dt, 9)) fx(pose.x - 10, -20 - pose.y, rand(-70, 10), rand(-40, 20), rand(0.8, 1.4), rand(1.6, 2.6), pick(['#c0392b', '#e67e22', '#f1c40f', '#a0522d']), 'leaf');
          if (once(0.3)) setFace('happy', S.q - 1);
          if (once(S.q - 0.5)) setFace('surprised', 1);
          if (once(S.q)) crash(250, 340, 6);
        },
        arms: (T) => { const f = Math.sin(T * 24) * 0.9, s = Math.sin(T * 15) * 0.7; return T < 1.2 ? [1.5, -1.5] : [1.5 + f, -1.5 - f, s, -s]; },
        gaze: () => [1.1, -0.5],
      },
    },
    { // ---------- December: Christmas tree ----------
      ninjastar: {
        d: 5.8, front: '<g data-k="star"><path d="M0 -7 l2.2 4.6 5 .6 -3.8 3.4 1.1 5 -4.5 -2.5 -4.5 2.5 1.1 -5 -3.8 -3.4 5 -.6z" fill="#f6d55c" stroke="#d9b43a" stroke-width=".8"/></g>',
        go(T, dt, once) {
          const own = kit.bodyPart('.bd-star'); if (own) own.style.display = T > 0.6 && T < 4.7 ? 'none' : '';
          const [hx, hy] = handSpot(), reach = Math.min(kit.far - 14, 360), p = span(T, 1.5, 3.5), back = ease(T, 4.3, 4.7);
          if (T >= 1.5 && !S.from) S.from = [hx, hy];
          let sx = hx, sy = hy;
          if (T < 0.9) { const u = ease(T, 0.6, 0.9); sx = hx * u; sy = -40 + (hy + 40) * u; }
          else if (p > 0 && p < 1) { sx = S.from[0] + reach * Math.sin(p * Math.PI); sy = S.from[1] - 70 * Math.sin(p * TAU) - 12 * p; }
          if (back > 0) { sx = hx * (1 - back); sy = hy + (-40 - hy) * back - hops(T, [[4.3, 0.4, 14]]); }
          put(K.star, sx, sy, p > 0 && p < 1 ? T * 1400 : 0, 1.1, T > 0.6 && T < 4.7 ? 1 : 0);
          if (p > 0 && p < 1 && every(dt, 50)) fx(sx, sy, 0, 0, 0.5, rand(0.9, 1.5), pick(GOLD), 'twinkle');
          pose.twirl = T > 1.2 && T < 1.5 ? span(T, 1.2, 1.5) % 1 : 0;
          pose.y = hops(T, [[1.2, 0.35, 12], [3.25, 0.45, 18]]);
          pose.r = 0.2 * ease(T, 1.5, 1.6) * (1 - ease(T, 2, 2.6));
          if (once(0.3)) setFace('oof', 2.2);
          if (once(3.5)) { squish(5); setFace('happy', 0.9); burst(hx, hy, 8, GOLD, 'twinkle', 50, 1.4); }
          if (once(4.7)) { setFace('wink', 1); squish(4); }
        },
        arms: (T) => T < 0.6 ? [0.4, -0.4 - 4 * span(T, 0.2, 0.6)] : T < 1.2 ? [0.9, -2.6] : T < 2.4 ? [1.6, -1.6, 0.4, -0.5] : T < 4.3 ? [0.8, -2] : T < 4.7 ? [0.5, -2.9] : [1.2, -1.2],
        gaze: (T) => T > 1.4 && T < 3.5 ? [1.3, -0.3] : [0, 0],
      },
      // It only wanted a few lights
      tangled: {
        d: 7.4, rarity: 'uncommon', back: '<circle data-k="glow" r="34" fill="#ffe680"/>',
        wear: range(7).map((i) => { const py = 14 - i * 4.6, w = 16 - i * 1.8; return `<g data-k="w${i}"><path d="M${-w} ${py} Q0 ${py + 6} ${w} ${py - 3}" fill="none" stroke="#2e5a3a" stroke-width="1"/>${[-0.7, -0.25, 0.25, 0.7].map((u, j) => `<circle class="bd-bulb" cx="${(w * u).toFixed(1)}" cy="${(py + 2.6 - u * 2).toFixed(1)}" r="1.9" fill="${CANDY[(i + j) % 5]}" stroke="#ffffff90" stroke-width=".4"/>`).join('')}</g>`; }).join(''),
        go(T, dt, once) {
          const off = T > 5.7;
          range(7).forEach((i) => {
            const s = 0.7 + i * 0.36, show = !off && T > s;
            K['w' + i].setAttribute('opacity', show ? 1 : 0);
            if (once(s)) squish(2);
            [...K['w' + i].children].forEach((n, j) => { if (j) n.setAttribute('opacity', T < 3.8 ? 0.55 : Math.sin(T * 9 + i * 2 + j * 1.7) > -0.2 ? 1 : 0.35); });
          });
          pose.twirl = T > 0.6 && T < 3.2 ? ((T - 0.6) * 1.4) % 1 : 0;
          const lit = T > 3.8 && !off ? 1 : 0;
          put(K.glow, pose.x, -20, 0, 1 + Math.sin(T * 8) * 0.07, 0.4 * lit * ease(T, 3.8, 4.1));
          pose.r = T > 3.4 && !off ? Math.sin(T * 4) * 0.16 : 0; pose.x = shake(T, 5.1, 5.7, 2.4);
          if (lit && every(dt, 16)) { const n = Math.random() * TAU; fx(Math.cos(n) * 26, -20 + Math.sin(n) * 26, 0, 0, 0.5, rand(1, 1.7), pick(CANDY), 'twinkle'); }
          if (once(0.5)) setFace('happy', 2.2);
          if (once(2.9)) setFace('surprised', 1);
          if (once(3.9)) setFace('love', 1.2);
          if (once(5.1)) setFace('oof', 0.6);
          if (once(5.7)) { burst(0, -22, 30, CANDY, 'spark', 190, 2); setFace('happy', 1.6); }
        },
        arms: (T, to) => T < 0.6 ? [1.2, -1.2] : T < 5.7 ? [to.L(-6, 14), to.R(6, 14)] : [2.3, -2.3],
        gaze: (T) => T > 2.9 && T < 5.1 ? [Math.sin(T * 4) * 0.9, 0.9] : [0, 0],
      },
      // Strike
      bowling: {
        d: 5.8, front: `${range(4).map((i) => `<g data-k="p${i}"><path d="M-3.4 0 Q-5 -8 -1.8 -12.6 Q-3.2 -18 0 -18.4 Q3.2 -18 1.8 -12.6 Q5 -8 3.4 0Z" fill="#fdfcf8" stroke="#b9b2a6" stroke-width=".7"/><path d="M-1.9 -13.6 H1.9 M-1.8 -12 H1.8" stroke="#d9434f"/></g>`).join('')}<g data-k="ball"><circle r="7" fill="#d9434f" stroke="#a92f3a"/><rect x="-2" y="-9.6" width="4" height="3.2" rx=".8" fill="#f6d55c" stroke="#d9a52a" stroke-width=".5"/><ellipse cx="-2.6" cy="-2.6" rx="1.8" ry="1.2" fill="#fff" opacity=".5"/></g>`,
        go(T, dt, once) {
          const lane = Math.min(kit.far - 50, 300), hit = 3, p = span(T, 1.4, hit), [hx, hy] = handSpot(), b = T - hit;
          if (T < 1.4) put(K.ball, hx, hy + 5, 0, ease(T, 0.2, 0.5)); else { const px = 18 + (lane - 10) * p + 130 * Math.max(0, b); put(K.ball, px, -7, px / 7 * R, 1, 1 - ease(b, 0.2, 0.5)); }
          range(4).forEach((i) => {
            const px = lane + 14 + (i % 2) * 9 + (i > 1 ? 12 : 0), d = b - i * 0.05;
            if (d > 0) put(K['p' + i], px + (30 + i * 24) * d, Math.min(0, -(210 + i * 40) * d + 520 * d * d), (i % 2 ? -1 : 1) * 560 * Math.min(d, 0.6 + i * 0.06), 1, 1 - ease(d, 1, 1.5));
            else put(K['p' + i], px, 0, 0, pop(T, 0.2 + i * 0.1), 1);
          });
          pose.r = track(T, [[0.6, 0], [1.1, -0.2], [1.4, 0.4], [2, 0.1]]) + (T > 2 && T < hit ? 0.25 * Math.sin(T * 5) : 0) * (1 - ease(T, 2.9, 3.1)) - 0.1 * ease(T, 2.6, 3);
          if (T > hit) pose.r = 0;
          pose.x = 8 * ease(T, 1, 1.4) * (1 - ease(T, 3, 3.6));
          pose.y = hops(T, [[3.15, 0.45, 26], [3.7, 0.4, 18], [4.2, 0.4, 14]]);
          pose.twirl = T > 3.7 && T < 4.1 ? span(T, 3.7, 4.1) % 1 : 0;
          if (once(1.4)) setFace('surprised', 1.55);
          if (once(hit)) { setFace('happy', 2.4); burst(lane + 20, -10, 16, GOLD, 'spark', 170, 1.6); confetti(...at(lane + 20, -20), 26); }
        },
        arms: (T) => T < 0.6 ? [0.4, -0.6] : T < 1.1 ? [0.8, 1] : T < 1.7 ? [0.9, -1.9, 0.5, -0.3] : T < 3 ? [1.2, -2.2] : [2.5 + Math.sin(T * 15) * 0.3, -2.5 - Math.sin(T * 15) * 0.3],
        gaze: () => [1.2, 0.3],
      },
    },
  ];

  // ---------- Small moments, for any of them ----------
  const AMBIENT = {
    // Over its own feet. Did anyone see?
    tripup: {
      way: true, d: 4.2,
      go(T, dt, once) {
        const down = ease(T, 0.12, 0.4) * (1 - ease(T, 1.4, 1.8));
        lie(down, -1); pose.x = 24 * ease(T, 0, 0.45); pose.y += hops(T, [[0.05, 0.3, 8]]);
        if (once(0.05)) setFace('surprised', 0.4);
        if (once(0.42)) { squish(8); setFace('oof', 1); puff(...at(36, -2), 6, '#c9c2b6'); }
        if (once(1.5)) setFace('normal');
        if (once(3.5)) { say('♪', 12, -44, 'currentColor', 1.3); setFace('happy', 0.7); }
      },
      arms: (T) => T < 1.4 ? [2.4, -2.4, 0.3, -0.3] : T > 1.9 && T < 2.4 ? [0.2 + Math.sin(T * 30) * 0.2, -0.2 + Math.sin(T * 30) * 0.2] : [0.15, -0.15],
      gaze: (T) => T > 1.8 && T < 3.4 ? [Math.sin((T - 1.8) * 4) * 1.6, 0] : T >= 3.4 ? [0.8, -1] : [0, 0],
    },
    gustback: {
      way: true, d: 3.4, back: '<path data-k="w0"/><path data-k="w1"/><path data-k="w2"/>',
      go(T, dt, once) {
        const blow = ease(T, 0.2, 0.7) * (1 - ease(T, 2, 2.5)), side = Math.max(-(kit.rear + 60), -220);
        [0, 1, 2].forEach((i) => {
          const px = 130 - ((T * 420 + i * 130) % 360);
          K['w' + i].setAttribute('d', `M${(px + 46).toFixed(0)} ${-14 - i * 13} q-20 -5 -32 0 t-28 0`);
          K['w' + i].setAttribute('style', 'fill:none;stroke:#9fb0c0;stroke-width:1.4;stroke-linecap:round');
          K['w' + i].setAttribute('opacity', (0.7 * blow * span(px, side, side + 60)).toFixed(2));
        });
        pose.x = -Math.min(54, kit.rear) * ease(T, 0.5, 2.2);
        pose.r = 0.42 * blow + Math.sin(T * 30) * 0.03 * blow;
        if (once(0.2)) setFace('oof', 2.2);
        if (blow > 0.5 && every(dt, 9)) puff(...at(pose.x + 8, -1), 1, '#c9c2b6');
        if (once(2.6)) setFace('surprised', 0.6);
      },
      arms: (T) => { const s = Math.sin(T * 13) * 0.5; return T < 2.3 ? [0.9 + s * 0.3, 0.6 + s * 0.3, s, -s] : [0.3, -0.3]; },
      gaze: () => [1, 0],
    },
    // Something small is going somewhere
    inspect: {
      d: 5, front: '<g data-k="ant" fill="#4a3428"><circle cx="-2.6" r="1.5"/><circle r="1.1"/><circle cx="2.4" cy="-.3" r="1.3"/><path d="M-2 1 l-1 1.6 M0 1 v1.7 M2 1 l1 1.6 M3 -1.4 l1.4 -1.6" stroke="#4a3428" stroke-width=".5"/></g>',
      go(T, dt, once) {
        const bend = ease(T, 0.3, 0.9) * (1 - ease(T, 3.7, 4.2));
        pose.r = 0.5 * bend; pose.sy = 1 - 0.1 * bend;
        S.px = 14 + 30 * span(T, 0.4, 4.6) + Math.sin(T * 3) * 2;
        put(K.ant, S.px, -2.6 - Math.abs(Math.sin(T * 16)) * 0.6, 0, 1, ease(T, 0.3, 0.7) * (1 - ease(T, 4.4, 4.9)));
        if (once(1.7)) { setFace('surprised', 0.8); squish(3); }
        if (once(2.6)) setFace('happy', 1.4);
      },
      arms: (T, to) => T > 2.7 && T < 3.7 ? [0.5, -1 + Math.sin(T * 13) * 0.35] : [0.2, -0.2],
      gaze: () => [0.9, 1.1],
    },
    boogie: {
      d: 3.8,
      go(T, dt, once) {
        const on = span(T, 0.2, 0.4) * (1 - span(T, 3.2, 3.4));
        pose.y = Math.abs(Math.sin(T * 8)) * 6 * on; pose.r = Math.sin(T * 8) * 0.2 * on; pose.x = Math.sin(T * 4) * 8 * on;
        pose.twirl = T > 1.8 && T < 2.3 ? span(T, 1.8, 2.3) % 1 : 0;
        if (once(0.2)) setFace('happy', 3.2);
        if (once(0.6) || once(1.5) || once(2.6)) say(pick(['♪', '♫']), rand(-22, 22), -44, 'currentColor', 1.3);
        if (once(3.3)) squish(4);
      },
      arms: (T) => { const s = Math.sin(T * 8); return T > 3.2 ? [2.4, -0.9] : [1.4 + s * 1.2, -1.4 + s * 1.2, s * 0.4, s * 0.4]; },
    },
    // A really good stretch. Too good
    overstretch: {
      d: 4.4,
      go(T, dt, once) {
        const up = ease(T, 0.2, 1.1) * (1 - ease(T, 1.8, 2.1)), over = ease(T, 1.85, 2.2) * (1 - ease(T, 3.2, 3.6));
        lie(over); pose.sy = 1 + 0.22 * up; pose.sx = 1 - 0.1 * up;
        if (over === 0) pose.r = -Math.sin(span(T, 1, 1.85) * Math.PI * 2.5) * 0.2;
        if (once(0.2)) setFace('yawn', 1.1);
        if (once(1.4)) { setFace('surprised', 0.8); wobble(0.5); }
        if (once(2.2)) { squish(8); setFace('oof', 1.1); puff(...at(-14, -2), 5, '#c9c2b6'); }
        if (once(3.6)) setFace('tongue', 0.7);
      },
      arms: (T) => T < 1.4 ? [2.8, -2.8] : T < 2.2 ? [1.6 + Math.sin(T * 25) * 0.8, -1.6 + Math.sin(T * 25) * 0.8] : T < 3.2 ? [1.7, -1.7] : [0.3, -0.3],
      gaze: () => [0, -0.7],
    },
    watch: {
      d: 4, hold: '<g><path d="M0 1 q3 4 0 8" fill="none" stroke="#b98d1d" stroke-width=".8"/><circle cy="-4" r="4.6" fill="#fdfcf6" stroke="#d9a52a" stroke-width="1.4"/><rect x="-1" y="-10.4" width="2" height="1.8" fill="#d9a52a"/><path data-k="hand" d="M0 -4 V-7" stroke="#2a2420" stroke-width=".8" stroke-linecap="round"/><path d="M0 -4 L1.8 -3" stroke="#2a2420" stroke-width=".8" stroke-linecap="round"/></g>',
      go(T, dt, once) {
        K.hand.setAttribute('transform', `rotate(${(T * 120).toFixed(0)} 0 -4)`);
        if (T > 1 && T < 2 && Math.sin(T * 12) > 0.96 && every(dt, 30)) squish(0.6); // taps its foot
        if (once(2.2)) { setFace('surprised', 0.8); squish(3); }
        if (once(3)) setFace('normal');
      },
      arms: (T, to) => [T > 2.9 ? 1 : 0.4, T < 3.2 ? to.R(17, 0) : -0.5, 0, T > 0.8 && T < 2.1 ? -0.15 - Math.max(0, Math.sin(T * 12)) * 0.3 : 0],
      gaze: (T) => T < 3 ? [1.1, 0.4] : [0, 0],
    },
    // ---------- Reactions ----------
    startle: {
      d: 1.7,
      go(T, dt, once) {
        pose.y = hops(T, [[0.02, 0.42, 22], [0.46, 0.18, 4]]); pose.x = -9 * ease(T, 0.02, 0.4);
        pose.sy = 1 + 0.2 * Math.sin(span(T, 0, 0.35) * Math.PI);
        if (once(0.02)) { setFace('surprised', 1.1); wobble(0.6); }
        if (once(0.44)) squish(5);
        if (once(1.15)) setFace('happy', 0.6);
      },
      arms: (T) => T < 0.7 ? [2.5, -2.5] : [0.4, -0.4],
    },
    // Hands behind its back: what? No. Nothing
    caught: {
      d: 2.6,
      go(T, dt, once) {
        if (once(0.02)) setFace('surprised', 0.7);
        if (once(1.1)) { say('♪', 12, -44, 'currentColor', 1.3); setFace('happy', 0.8); }
        pose.r = Math.sin(T * 7) * 0.05 * span(T, 1, 1.3);
      },
      arms: () => [-0.5, 0.5],
      gaze: (T) => [Math.sin(T * 6) * 1.5, T > 1 ? -0.9 : 0],
    },
  };

  // ---------- While you're away: anyone ----------
  const BOOK = '<g><path d="M0 8 Q-6 5 -13 7 V17 Q-6 15 0 18 Q6 15 13 17 V7 Q6 5 0 8Z" fill="#fdfaf1" stroke="#a5434b" stroke-width="1.3" stroke-linejoin="round"/><path d="M-10.5 9.6 q4 -1 8 .8 M-10.5 12 q4 -1 8 .8 M2.5 10.4 q4 -1.8 8 -.8 M2.5 12.8 q4 -1.8 8 -.8" fill="none" stroke="#b4ab9b" stroke-width=".7"/><path data-k="page" d="M0 8 Q6 4 12 6.6 V16.2 Q6 14.4 0 18Z" fill="#fffdf6" stroke="#b4ab9b" stroke-width=".5"/></g>';
  /** Turns a page every so often. */
  const turnPages = (T, gap, until = 1e9) => { const p = (T % gap) / 0.6; K.page.setAttribute('transform', `scale(${(T > gap && T < until && p < 1 ? Math.cos(p * Math.PI) : 1).toFixed(2)} 1)`); };
  const STRETCH = { bends: [[3.6, 1], [6, -1], [8.4, 1], [10.8, -1]], toes: [14.2, 15.5, 16.8], arms: [[18.8, 1], [22.2, -1]], lunges: [[26, 1], [29, -1]] };
  const AFK = {
    // A proper stretching routine: reach up, side bends, toes, arms across, lunges, shake it out
    stretching: {
      d: 37,
      go(T, dt, once) {
        const hold = (p, len) => ease(T, p, p + 0.7) * (1 - ease(T, p + len - 0.6, p + len));
        const tall = hold(0.6, 2.6);
        S.tall = tall;
        S.bend = STRETCH.bends.reduce((v, [p, way]) => v + way * hold(p, 2.3), 0);
        S.bent = hold(13.4, 4.8); S.toe = Math.max(0, ...STRETCH.toes.map((p) => Math.sin(span(T, p, p + 1) * Math.PI)));
        S.across = STRETCH.arms.reduce((v, [p, way]) => v + way * hold(p, 3.2), 0);
        S.lunge = STRETCH.lunges.reduce((v, [p, way]) => v + way * hold(p, 2.8), 0);
        S.loose = ease(T, 32, 32.4) * (1 - ease(T, 34, 34.4));
        const deep = Math.abs(S.lunge), pulse = Math.sin(T * 5) * 0.03;
        pose.r = S.bend * (0.42 + pulse) + 0.1 * S.lunge;
        pose.x = 12 * Math.sin(S.bend * 0.42) + 9 * S.lunge + Math.sin(T * 40) * S.loose; // tips over at the hips, feet stay put
        pose.y = 1.5 * tall - 2 * deep + Math.abs(Math.sin(T * 14)) * 2.5 * S.loose;
        pose.sy = 1 + 0.12 * tall - S.bent * (0.12 + 0.1 * S.toe); pose.sx = 1 - 0.05 * tall + S.bent * (0.05 + 0.04 * S.toe);
        pose.reach = 1 + 0.25 * tall + 0.3 * Math.abs(S.bend) + 0.35 * S.bent * S.toe + 0.15 * Math.abs(S.across);
        if (once(0.6)) setFace('yawn', 1.8);
        for (const [p] of STRETCH.bends) if (once(p + 0.3)) setFace('happy', 1.7);
        STRETCH.toes.forEach((p, i) => { if (once(p + 0.3)) setFace(i < 2 ? 'oof' : 'happy', 0.9); });
        if (once(16.8 + 0.5)) burst(0, -4, 6, GOLD, 'twinkle', 45, 1.3); // got there
        for (const [p] of STRETCH.lunges) if (once(p + 0.6)) { setFace('oof', 0.9); squish(2); }
        if (once(32)) setFace('tongue', 1.8);
        if (once(34.8)) { setFace('happy', 2); squish(-4); }
      },
      arms(T, to) {
        const mix = (from, want, v) => from + (want - from) * v, b = Math.abs(S.bend), c = Math.abs(S.across), k = Math.abs(S.lunge);
        const shaking = Math.sin(T * 34) * 0.5 * S.loose;
        let l = 0.35 + shaking, r = -0.35 - shaking;
        l = mix(l, 2.95, S.tall); r = mix(r, -2.95, S.tall);
        // Bending right: the left arm goes over the top, the right one on the hip
        l = mix(l, S.bend > 0 ? 3.35 : 0.75, b); r = mix(r, S.bend < 0 ? -3.35 : -0.75, b);
        l = mix(l, to.L(-6, 19), S.bent); r = mix(r, to.R(6, 19), S.bent);
        // One arm straight across, the other hooks it
        l = mix(l, S.across > 0 ? -1.45 : to.L(3, 3), c); r = mix(r, S.across > 0 ? to.R(-3, 3) : 1.45, c);
        l = mix(l, 0.8, k); r = mix(r, -0.8, k);
        const leg = -pose.r;
        return [l, r, leg + (S.lunge > 0 ? 1.05 : 0.7) * k, leg - (S.lunge > 0 ? 0.7 : 1.05) * k];
      },
      gaze: () => [S.bend * 0.9 + S.across * 0.8, S.tall > 0.3 ? -1 : S.bent > 0.3 ? 1.1 : 0],
    },
    reading: {
      d: 38, sit: true, wear: BOOK,
      go(T, dt, once) {
        turnPages(T, 5.5);
        if (once(8)) { setFace('happy', 2); squish(2); } // a good bit
        if (once(17)) { setFace('surprised', 2.6); squish(4); }
        if (once(25)) setFace('sad', 3.4);
        if (T > 26 && T < 28 && every(dt, 2)) fx(rand(-5, 5), -18, rand(-14, 14), -20, 0.8, 1.2, '#7cb8e8', 'drop');
        if (once(32)) { setFace('love', 3); burst(0, -38, 5, PINK, 'heart', 40, 1.8); }
      },
      arms: (T, to) => [to.L(-11, 11), T % 5.5 < 0.5 && T > 5 ? to.R(5, 8) : to.R(11, 11)],
      gaze: (T) => [Math.sin(T * 2.6) * 0.8, 1.1],
    },
    fishing: {
      d: 40, sit: true, back: '<ellipse data-k="pond" cy="1" rx="30" ry="4.4" fill="#7cb8e8" stroke="#4f8fc4" stroke-width=".7"/>',
      front: '<path data-k="rod" d="M-3 5 Q12 -14 32 -24" fill="none" stroke="#8a5a35" stroke-width="1.6" stroke-linecap="round"/><path data-k="line" fill="none" stroke="#9a948a" stroke-width=".7"/><g data-k="bob"><circle r="2.5" fill="#fdfcf8" stroke="#a92f3a" stroke-width=".5"/><path d="M-2.5 0 A2.5 2.5 0 0 1 2.5 0Z" fill="#d9434f"/></g><g data-k="fish"><path d="M-6 0 Q0 -5 6 0 Q0 5 -6 0Z M-5 0 l-5 -3.4 v6.8z" fill="#f0913a" stroke="#b5622a" stroke-width=".7"/><circle cx="3" cy="-.8" r=".8" fill="#2a2420"/></g>',
      go(T, dt, once) {
        const bite = (T > 12 && T < 13.4) || (T > 29 && T < 30.6), pull = ease(T, 13.4, 13.8) * (1 - ease(T, 15.5, 16.5)) + ease(T, 30.6, 31) * (1 - ease(T, 36, 37)), won = T > 30.8;
        put(K.pond, 66, 0, 0, ease(T, 0, 1.2));
        const [hx, hy] = handSpot(), tilt = -0.5 * pull + (bite ? 0.1 + Math.sin(T * 30) * 0.05 : 0), c = Math.cos(tilt), s = Math.sin(tilt), tx = hx + 32 * c + 24 * s, ty = hy + 32 * s - 24 * c;
        put(K.rod, hx, hy, tilt * R);
        const bx = 66 + Math.sin(T * 0.9) * 2 + (tx - 66) * pull, by = -1 + (bite ? Math.abs(Math.sin(T * 15)) * 3.5 : Math.sin(T * 2) * 0.7) + (ty + 25) * pull;
        put(K.bob, bx, by); K.line.setAttribute('d', `M${tx.toFixed(1)} ${ty.toFixed(1)} Q${((tx + bx) / 2).toFixed(1)} ${((ty + by) / 2 + 8 * (1 - pull)).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
        put(K.fish, bx, by + 8, 90 + Math.sin(T * 22) * 24, -0.8, won ? 1 - ease(T, 36, 37) : 0);
        if (bite && every(dt, 9)) fx(66 + rand(-5, 5), -2, rand(-30, 30), rand(-70, -30), 0.4, rand(0.7, 1.1), pick(WATER), 'drop');
        if (once(12) || once(29)) setFace('surprised', 1.6);
        if (once(13.8) || once(31)) burst(66, -3, 14, WATER, 'drop', 110, 1.3);
        if (once(14)) setFace('sad', 3); // the one that got away
        if (T > 21 && T < 27) { if (once(21 + dt)) setFace('sleep', 6); zzz(dt); }
        if (once(31)) setFace('happy', 6);
      },
      arms: (T, to) => [to.L(-6, 10), T > 13.4 && T < 15.5 || T > 30.6 && T < 36 ? -1.9 : -1.15],
      gaze: (T) => T > 31 ? [1.2, -0.6] : [1.2, 0.8],
    },
    keepy: { // a beanbag, kept up with its feet
      d: 31, front: '<g data-k="bag"><path d="M-4.6 -1 Q-4.2 -4.4 0 -4.4 Q4.2 -4.4 4.6 -1 Q5.2 3.6 0 3.8 Q-5.2 3.6 -4.6 -1Z" fill="#d9574f" stroke="#8f332f" stroke-width=".8"/><path d="M-1.6 -4.3 Q-2.6 0 -1.8 3.7 H1.8 Q2.6 0 1.6 -4.3Z" fill="#f3c64b" stroke="#8f332f" stroke-width=".5"/><path d="M-4.7 .4 Q0 1.8 4.7 .4" fill="none" stroke="#8f332f" stroke-width=".5" stroke-dasharray="1 .8"/></g>',
      go(T, dt, once) {
        const foot = kit.body.hips + 7.5, hand = handSpot();
        S.lx ??= 0;
        // Kicked at these times by the right (1) or left (-1) foot, until the last one lands
        const runs = [
          [[1.6, 1], [2.35, 1], [3.1, 1], [4.3, -1], [5.05, -1], [5.8, -1], [7, 1], [7.7, 1], [8.9, -1], [10.1, 1]],
          [[12, 1], [12.7, 1], [13.85, -1], [15, 1], [17.1, 1], [18.25, -1]],
          [[23.2, 1], [23.95, 1], [25.1, -1], [26.25, 1]]];
        const tosses = [0.8, 12, 22.4], ends = [[10.1, foot, -8], [19.8, 27, -4], [27.6, 0, 0]]; // a catch on the foot, one that gets away, a catch in the hand
        let px = hand[0], py = hand[1] - 2, deg = 0, flat = 0;
        S.leg = [0, 0];
        runs.forEach((run, r) => {
          const pts = [[tosses[r], ...(r === 1 ? [foot, -8] : [S['hx' + r] ?? hand[0], S['hy' + r] ?? hand[1] - 2])], ...run.filter(([s]) => s > tosses[r]).map(([s, side]) => [s, side * foot + pose.x, -8.5])];
          if (T >= tosses[r] && S['hx' + r] === undefined) { S['hx' + r] = hand[0]; S['hy' + r] = hand[1] - 2; }
          const [te, ex, ey] = ends[r], last = pts[pts.length - 1];
          if (te > last[0]) pts.push([te, r === 2 ? hand[0] : ex, r === 2 ? hand[1] - 2 : ey]);
          for (let i = 0; i < pts.length - 1; i++) {
            const [t0, x0, y0] = pts[i], [t1, x1, y1] = pts[i + 1];
            if (T < t0 || T >= t1) continue;
            const u = (T - t0) / (t1 - t0), cross = x0 * x1 < 0, high = Math.min(kit.tall - 10, 38 * (t1 - t0) ** 2); // longer in the air, higher up: from foot to foot it clears the head
            px = x0 + (x1 - x0) * u + (cross || i === pts.length - 2 ? 0 : Math.sign(x1) * 9 * Math.sin(u * Math.PI)); py = y0 + (y1 - y0) * u - 4 * high * u * (1 - u); deg = u * 360 * (i % 2 ? -1 : 1);
          }
          for (const [s, side] of run) { // swing that leg up to meet it
            const k = Math.max(0, 1 - Math.abs(T - s + 0.03) / 0.2); if (k) S.leg[side > 0 ? 1 : 0] = Math.max(S.leg[side > 0 ? 1 : 0], k);
            const hit = T - s; if (hit > 0 && hit < 0.14) flat = 1 - hit / 0.14;
            if (once(s)) squish(1.5);
          }
        });
        const stall = T >= 10.1 && T < 12, down = T >= 19.8 && T < 21.6;
        if (stall) { S.leg[1] = 1; px = foot + Math.sin(T * 9) * 0.6; py = -8; pose.r = Math.sin(T * 5) * 0.05; } else pose.r = 0;
        pose.twirl = span(T, 15.5, 16.5); // a spin while it's up there
        if (down) { px = 27; py = -3.6; flat = 0.45 + 0.5 * Math.max(0, 1 - (T - 19.8) / 0.2); }
        pose.x = 11 * ease(T, 20.6, 21.1) * (1 - ease(T, 21.9, 22.4));
        const bend = ease(T, 21.1, 21.5) * (1 - ease(T, 21.7, 22.1)); if (bend) pose.r = 0.55 * bend;
        put(K.bag, px, py, deg, 1 + 0.25 * flat, 1, 1 - 0.35 * flat);
        pose.y = hops(T, [[28, 0.4, 12], [28.5, 0.4, 12]]);
        if (once(1.6)) setFace('happy', 8);
        if (once(10.3)) setFace('tongue', 1.6);
        if (once(12.2)) setFace('happy', 6);
        if (once(19.8)) { squish(2); setFace('surprised', 1.2); puff(...at(27, -2), 3, '#c9c2b6'); }
        if (once(22.4)) setFace('happy', 8);
      },
      arms: (T, to) => {
        const [l, r] = S.leg, hold = T < 0.8 || (T > 21.6 && T < 22.4) || T > 27.4;
        const sway = Math.sin(T * 4) * 0.15;
        return [T > 28 && T < 29 ? 2.4 : 0.9 + sway, T > 20.9 && T < 21.7 ? -0.5 : T > 28 && T < 29 ? -2.4 : hold ? -1.1 : -0.9 + sway, 1.25 * l, -1.25 * r];
      },
      gaze: (T) => T > 10.1 && T < 12 ? [0.9, 1] : T > 15 && T < 17 ? [0.3, -1.3] : T > 19.5 && T < 22 ? [1.2, 1] : [Math.sin(T * 4) * 0.7, 0.3],
    },
    stargazing: {
      d: 38, back: '<g data-k="moon"><path d="M4 -9 A10 10 0 1 0 9 5 A8.4 8.4 0 0 1 4 -9Z" fill="#ffe9a8" stroke="#e0bf5a" stroke-width=".7"/></g>',
      front: '<g data-k="legs"><path d="M0 -24 L-8 0 M0 -24 L8 0 M0 -24 V-2" stroke="#6b4a2b" stroke-width="1.6" stroke-linecap="round"/></g><g data-k="scope"><rect x="-10" y="-2.4" width="14" height="4.8" rx="1" fill="#4a5a7a" stroke="#2f3b54" stroke-width=".7"/><rect x="3" y="-3.6" width="15" height="7.2" rx="1" fill="#5d719a" stroke="#2f3b54" stroke-width=".7"/><rect x="17" y="-4.2" width="2.6" height="8.4" rx=".8" fill="#e0bf5a"/></g>',
      go(T, dt, once) {
        const tilt = track(T, [[0, -35], [9, -35], [10.5, -55], [19, -55], [20, -28], [30, -28], [31, -45]]), high = Math.min(kit.tall, 120);
        put(K.legs, 28, 0, 0, pop(T, 0.2)); put(K.scope, 28, -26, tilt, pop(T, 0.6));
        put(K.moon, 96, -high + 4 * Math.sin(T * 0.3), 0, 1, ease(T, 1, 3));
        if (T > 1 && every(dt, 2.6)) fx(rand(20, 130), -high + rand(-26, 40), 0, 0, rand(1.4, 2.6), rand(1, 1.9), pick(['#ffe9a8', '#fff3b0', '#cfe0ff']), 'twinkle');
        const look = ease(T, 1.2, 1.8) * (1 - ease(T, 22, 22.4) + ease(T, 26, 26.5));
        pose.x = 5 * look; pose.r = 0.16 * look;
        if (T > 22 && T < 23.2) { const u = span(T, 22, 23.1); for (let i = 0; i < 2; i++) if (every(dt, 70)) fx(130 - 130 * u, -high - 20 + 46 * u, 0, 0, 0.7, rand(1, 2), pick(GOLD), 'twinkle'); }
        if (once(22)) { setFace('surprised', 1.5); squish(5); }
        if (once(23.5)) setFace('love', 2.4); // made a wish
      },
      arms: (T, to) => T > 22 && T < 23.4 ? [0.4, -2.3] : T > 23.4 && T < 26 ? [to.L(3, 4), to.R(-3, 4)] : [0.4, to.R(18, -4)],
      gaze: (T) => T > 22 && T < 23.4 ? [0.8 - span(T, 22, 23.2), -1.2] : [1.2, -0.9],
    },
    workout: { // jumping jacks, the treadmill, the barbell
      d: 37,
      back: '<g data-k="mill"><path d="M31 -3 L36 -38" stroke="#6b7280" stroke-width="2.6" stroke-linecap="round"/><path d="M34.4 -27 L25 -28.5" stroke="#4b5563" stroke-width="2.2" stroke-linecap="round"/><rect x="29" y="-46" width="13" height="9" rx="1.8" transform="rotate(9 35 -41)" fill="#374151" stroke="#1f2937" stroke-width=".8"/><path data-k="pulse" d="M31.5 -41.5 h2 l1.2 -2 l1.4 4 l1 -2 h2" transform="rotate(9 35 -41)" fill="none" stroke="#7dff8a" stroke-width=".8"/><rect x="-37" y="-7" width="74" height="7" rx="3.5" fill="#4b5563" stroke="#1f2937" stroke-width=".8"/><path data-k="belt" d="M-34 -6.6 H33" stroke="#cbd5e1" stroke-width="1.3" stroke-dasharray="7 5"/><circle cx="-33" cy="-3.5" r="1.8" fill="#9ca3af"/><circle cx="33" cy="-3.5" r="1.8" fill="#9ca3af"/></g>',
      front: '<g data-k="bar"><path d="M-35 0 H35" stroke="#8793a3" stroke-width="2"/><g fill="#3a3a42" stroke="#1f1f25" stroke-width=".6"><rect x="-30.5" y="-9" width="4" height="18" rx="1.4"/><rect x="26.5" y="-9" width="4" height="18" rx="1.4"/></g><g fill="#d9574f" stroke="#8f332f" stroke-width=".6"><rect x="-33.6" y="-6.5" width="3" height="13" rx="1.2"/><rect x="30.6" y="-6.5" width="3" height="13" rx="1.2"/></g><g data-k="fists"><circle data-k="fl" r="2.1"/><circle data-k="fr" r="2.1"/></g></g>',
      go(T, dt, once) {
        const GRIP = 6, { shoulders, shoulderY, limb, face } = kit.body;
        const j = T > 0.6 && T < 8.1 ? Math.abs(Math.sin((T - 0.6) * Math.PI / 0.75)) : 0; // ten jacks
        S.j = j;
        // The treadmill: a jog, then faster than it bargained for, then it catches up
        const on = ease(T, 9.3, 9.7) * (1 - ease(T, 20, 20.4)), v = track(T, [[9.9, 0], [10.8, 0.5], [13.4, 0.5], [14.2, 1], [17.6, 1], [19.6, 0]]);
        S.v = v; S.ph = (S.ph || 0) + dt * (4 + 13 * v) * (v > 0.02 ? 1 : 0); S.belt = (S.belt || 0) + dt * 150 * v;
        put(K.mill, 0, 0, 0, T < 20.4 ? pop(T, 8.6) : 1, T > 8.6 ? 1 - ease(T, 20.5, 20.9) : 0);
        K.belt.setAttribute('stroke-dashoffset', (S.belt % 12).toFixed(1));
        pose.x = track(T, [[13.6, 0], [14.7, -15], [15.2, -15], [16.6, 4], [17.6, 0]]);
        if (v > 0.5 && every(dt, 5)) fx(pose.x - 14, rand(-30, -12), -90, 0, 0.3, 0.9, '#c9c2b6');
        if (v > 0.8 && every(dt, 3)) fx(pose.x - 8, -36, rand(-70, -20), rand(-60, -20), 0.6, 1.1, '#7cb8e8', 'drop');
        // The barbell: its hands are put where the bar should be, and the bar goes where the hands are
        const LOW = -10, CHEST = -20 + Math.max(shoulderY + 4, face[1] + 9), TOP = -43, lifts = [23.4, 25.5, 27.6, 29.7];
        const squat = Math.max(ease(T, 21.2, 21.8) * (1 - ease(T, 22.2, 22.7)), ease(T, 32.1, 32.6) * (1 - ease(T, 33, 33.4)), ...lifts.map((s) => 0.6 * ease(T, s - 0.35, s - 0.1) * (1 - ease(T, s - 0.1, s + 0.15))));
        const want = track(T, [[22, LOW], [22.7, CHEST], ...lifts.flatMap((s, i) => [[s, CHEST], [s + 0.45, TOP], [s + 1.1, TOP], [s + (i < 3 ? 1.65 : 1.7), CHEST]]), [32.1, CHEST], [32.8, LOW]]);
        S.squat = squat;
        pose.y = j * 9 + 7 * on + (v > 0 ? Math.abs(Math.sin(S.ph)) * 3.2 * Math.min(1, v * 2) : 0) + hops(T, [[9.25, 0.4, 7], [20, 0.4, 5]]) - 3 * squat;
        pose.r = 0.13 * v;
        const grab = ease(T, 21.2, 21.9) * (1 - ease(T, 32.9, 33.3)), held = T > 22 && T < 32.8, dy = want + 20 - shoulderY + pose.y;
        S.grab = grab; S.aim = Math.atan2(GRIP, dy); pose.reach = 1 + (Math.hypot(GRIP, dy) / 10 - 1) * grab;
        const [rx, ry] = handSpot(), [lx, ly] = handSpot(true);
        const mid = held ? (ly + ry) / 2 : LOW, tip = held ? Math.atan2(ry - ly, rx - lx) * R : 0;
        put(K.bar, 0, mid, tip, 1, ease(T, 20.6, 21.1) * (1 - ease(T, 33.8, 34.4)));
        K.fists.style.fill = limb || 'var(--buddy-limb)'; K.fists.setAttribute('opacity', held ? 1 : 0);
        K.fl.setAttribute('cx', (-shoulders - GRIP).toFixed(1)); K.fr.setAttribute('cx', (shoulders + GRIP).toFixed(1));
        if (once(0.6)) setFace('happy', 7);
        if (once(10)) setFace('happy', 3.6); if (once(14)) setFace('surprised', 1.6); if (once(15.8)) setFace('happy', 4);
        for (const s of lifts) { if (once(s - 0.1)) setFace('oof', 0.6); if (once(s + 0.5)) { setFace('happy', 1.1); squish(2); } }
        if (once(32.8)) { squish(3); puff(...at(-28, -2), 3, '#c9c2b6'); puff(...at(28, -2), 3, '#c9c2b6'); }
        if (once(34)) { setFace('happy', 3); burst(0, -42, 8, GOLD, 'twinkle', 60, 1.5); }
      },
      arms: (T) => {
        const s = Math.sin(S.ph), n = Math.min(1, S.v * 2.2);
        if (T < 9) return [0.4 + 2.3 * S.j, -0.4 - 2.3 * S.j, 0.55 * S.j, -0.55 * S.j];
        if (T < 20.6) return [0.35 - 0.8 * s * n, -0.35 - 0.8 * s * n, 0.85 * s * n, -0.85 * s * n];
        if (T > 34) { const f = Math.sin(T * 7) * 0.18; return [2.1 + f, -2.1 - f]; } // look at those
        return [0.35 + (S.aim - 0.35) * S.grab, -0.35 - (S.aim - 0.35) * S.grab, 0.2 + 0.6 * S.squat, -0.2 - 0.6 * S.squat];
      },
      gaze: (T) => T > 9 && T < 20 ? [0.9, 0] : T > 20.8 && T < 22 ? [0, 1.2] : [0, 0],
    },
    picnic: {
      d: 36, sit: true,
      back: '<g data-k="rug"><path d="M-34 2 L-26 -5 H58 L66 2Z" fill="#fdfcf8" stroke="#a92f3a" stroke-width=".8"/><path d="M-22 -5 L-28 2 H-16 L-11 -5Z M0 -5 L-4 2 H8 L11 -5Z M22 -5 L20 2 H32 L33 -5Z M44 -5 L44 2 H56 L54 -5Z M-31 -1.4 H62 L61 -2.6 H-30Z" fill="#d9434f" opacity=".7"/></g>',
      front: '<g data-k="basket"><path d="M-8 -11 Q0 -27 8 -11" fill="none" stroke="#8a5a35" stroke-width="1.8"/><path d="M-12 -12 H12 L9 0 H-9Z" fill="#c98f4e" stroke="#8a5a35"/><path d="M-11 -8 H11 M-10 -4 H10 M-5 -12 V0 M0 -12 V0 M5 -12 V0" stroke="#8a5a35" stroke-width=".7"/></g><g data-k="apple"><circle r="3.6" fill="#d9434f" stroke="#a92f3a" stroke-width=".6"/><path d="M0 -3.4 q.4 -2 1.6 -2.6" stroke="#5c8a3a" fill="none"/></g>',
      hold: '<g data-k="food"><path d="M-6 0 L6 -6 V2 L-6 4Z" fill="#f1d9a7" stroke="#b98243" stroke-width=".7"/><path d="M-6 1.6 L6 -3 V-1 L-6 3Z" fill="#62a857"/></g>',
      go(T, dt, once) {
        put(K.rug, 0, 0, 0, ease(T, 0, 0.8)); put(K.basket, 46, 0, 0, pop(T, 0.9));
        const bites = [5, 10, 15, 20], eaten = bites.filter((b) => T > b).length;
        put(K.food, 2, -1, 0, T > 2 ? [1, 0.82, 0.62, 0.4, 0][eaten] : 0);
        bites.forEach((b) => { if (once(b)) { setFace('tongue', 0.7); burst(8, -22, 4, ['#f1d9a7', '#62a857'], 'spark', 35, 0.9); } if (once(b + 0.8)) setFace('happy', 1.6); });
        // The apple makes a run for it
        const go = span(T, 23, 27); put(K.apple, 28 + (kit.far + 20) * go ** 1.8, -4, 400 * go ** 1.8, pop(T, 1.4), 1);
        if (once(23.6)) setFace('surprised', 2.5);
        if (once(27)) setFace('sad', 2);
        if (once(30)) setFace('happy', 5);
        pose.s = 1 + 0.1 * ease(T, 20, 21);
      },
      arms: (T, to) => T > 2 && T < 20.4 ? [0.5, [5, 10, 15, 20].some((b) => T > b - 0.5 && T < b + 0.2) ? to.R(7, 1) : to.R(14, 5)] : T > 23.4 && T < 27 ? [0.5, -1.6] : T > 29 ? [to.L(-5, 7) + Math.sin(T * 5) * 0.12, to.R(5, 7) - Math.sin(T * 5) * 0.12] : [0.6, -0.6],
      gaze: (T) => T > 23 && T < 28 ? [1.3, 0.5] : [0.7, 0.6],
    },
    netting: { // up and down the bar after a butterfly
      run: 560,
      d() {
        // Chases: off at `go`, there and swinging at `hit`, from one spot to the next
        S.runs = []; let when = 2, from = 0;
        for (const f of [0.5, 0.95, 0.4, 0.8, 0.12, 1]) {
          const to = kit.far * f, hit = when + Math.max(0.9, Math.abs(to - from) / 185);
          S.runs.push({ go: when, hit, from, to, side: Math.sign(to - from) }); when = hit + 1; from = to;
        }
        S.got = from = S.runs[5].hit + 0.2;
        return from + 10.5;
      },
      front: '<g data-k="fly"><g data-k="wl"><path d="M0 0 Q-9 -10 -10 -2 Q-9 4 0 1Z" fill="#8fb4f0" stroke="#4f6fb0" stroke-width=".7"/></g><g data-k="wr"><path d="M0 0 Q9 -10 10 -2 Q9 4 0 1Z" fill="#8fb4f0" stroke="#4f6fb0" stroke-width=".7"/></g><ellipse rx="1" ry="4" fill="#3a3a42"/></g>',
      hold: '<g data-k="net"><path d="M0 6 V-18" stroke="#8a5a35" stroke-width="1.7" stroke-linecap="round"/><path d="M0 -36 Q-9 -38 -16 -29 Q-10 -18 0 -18Z" fill="#ffffffb0" stroke="#a9b4c0" stroke-width=".7"/><path d="M-4 -36.4 Q-7 -27 -4 -18.4 M-9 -35 Q-11 -27 -8.5 -20.6 M-1 -31 L-14.8 -30.6 M-1 -24 L-12.6 -24.6" fill="none" stroke="#a9b4c0" stroke-width=".6"/><ellipse cy="-27" rx="2.8" ry="9.2" fill="none" stroke="#8a5a35" stroke-width="1.5"/></g>',
      hold2: '<g data-k="net2"><path d="M0 6 V-18" stroke="#8a5a35" stroke-width="1.7" stroke-linecap="round"/><path d="M0 -36 Q-9 -38 -16 -29 Q-10 -18 0 -18Z" fill="#ffffffb0" stroke="#a9b4c0" stroke-width=".7"/><path d="M-4 -36.4 Q-7 -27 -4 -18.4 M-9 -35 Q-11 -27 -8.5 -20.6 M-1 -31 L-14.8 -30.6 M-1 -24 L-12.6 -24.6" fill="none" stroke="#a9b4c0" stroke-width=".6"/><ellipse cy="-27" rx="2.8" ry="9.2" fill="none" stroke="#8a5a35" stroke-width="1.5"/></g>',
      go(T, dt, once) {
        const { runs, got } = S, n = Math.max(0, runs.findLastIndex((r) => T >= r.hit - 0.001) + 1), cur = runs[Math.min(n, 5)], prev = runs[n - 1];
        // It: running, jumping, swinging
        const u = ease(T, cur.go, cur.hit), px = n > 5 ? cur.to : cur.from + (cur.to - cur.from) * u, moving = n < 6 && T > cur.go && T < cur.hit;
        const speed = moving ? Math.min(1, 6 * u * (1 - u) + 0.15) : 0;
        S.ph = (S.ph || 0) + dt * 15 * speed; S.run = speed;
        const turning = prev && n < 6 && prev.side !== cur.side, tw = turning ? span(T, prev.hit + 0.55, prev.hit + 0.9) : 0;
        pose.twirl = tw < 1 ? tw / 2 : 0; // turns round, and the net with it
        const side = S.side = prev && (n > 5 || tw < 0.5) ? prev.side : cur.side;
        const near = runs.reduce((m, r) => Math.abs(T - r.hit) < Math.abs(T - m.hit) ? r : m), k = T - near.hit, last = near === runs[5];
        const wind = ease(k, -0.35, -0.1), swish = span(k, -0.06, 0.16), back = last ? ease(T, got + 1.7, got + 2.3) : ease(k, 0.4, 0.75);
        const jump = runs.indexOf(near) % 2 ? 20 : 0;
        S.wind = wind * (1 - back); S.swish = swish * (1 - back); S.last = last;
        const tilt = last ? 112 : 100, deg = 12 - 62 * wind * (1 - swish) * (1 - back) + (tilt - 12) * S.swish;
        const away = 1 - ease(T, got + 3, got + 3.5);
        K.net.setAttribute('transform', `rotate(${deg.toFixed(1)})`); K.net2.setAttribute('transform', `scale(-1 1) rotate(${deg.toFixed(1)})`);
        K.net.setAttribute('opacity', side > 0 ? away.toFixed(2) : 0); K.net2.setAttribute('opacity', side > 0 ? 0 : away.toFixed(2));
        pose.x = px; pose.r = side * (0.17 * speed + 0.22 * S.swish * (jump ? 0.5 : 1));
        pose.y = Math.abs(Math.sin(S.ph)) * 4 * speed + jump * Math.sin(span(k, -0.2, 0.4) * Math.PI) + hops(T, [[got + 0.4, 0.35, 8]]);
        if (speed > 0.6 && every(dt, 7)) puff(...at(px - side * 10, -2), 1, '#c9c2b6');
        // The butterfly: just ahead, then up and over its head and off again
        let bx, by;
        if (n < 6) {
          const after = prev ? T - prev.hit : 9;
          const slip = prev ? ease(after, 0.02, 0.85) : 1, p0 = prev ? prev.side * 42 : 130;
          const lead = cur.side * (74 - 32 * ease(T, cur.go + 0.3, cur.hit));
          const enter = prev ? 0 : 150 * (1 - ease(T, 0, 1.8));
          const low = ease(T, cur.hit - 0.5, cur.hit), lift = runs.indexOf(cur) % 2 ? 22 : 0;
          bx = px + (prev ? p0 + (lead - p0) * slip : lead) + enter + Math.sin(T * 5) * 3 * (1 - low);
          const y0 = prev ? -26 - (n % 2 ? 0 : 22) : -54, y1 = -54 + Math.sin(T * 6) * 6;
          by = (y0 + (y1 - y0) * slip) - (prev ? 34 * Math.sin(slip * Math.PI) : 0); by += (-26 - lift - by) * low;
        } else {
          // Got it! Until the net comes up again: it goes and sits on its head
          const out = ease(T, got + 1.8, got + 3.6), off = ease(T, got + 8.4, got + 10.4), buzz = T < got + 1.8 ? 1 : 0;
          const sx = px + 42 + Math.sin(T * 23) * 2.5 * buzz, sy = -9 + Math.sin(T * 31) * 2 * buzz;
          bx = sx + (px - sx) * out - 130 * off; by = sy + (-46 - sy) * out - 30 * Math.sin(out * Math.PI) - 70 * off;
          S.sat = out > 0.97 && off < 0.02;
        }
        const flap = S.sat ? 0.65 + 0.35 * Math.sin(T * 3) : 0.3 + 0.7 * Math.abs(Math.sin(T * 17));
        put(K.fly, bx, by, 12 * Math.sin(T * 2), 0.95, ease(T, 0, 0.6) * (1 - ease(T, got + 9.6, got + 10.4)));
        for (const w of ['wl', 'wr']) K[w].setAttribute('transform', `scale(${flap.toFixed(2)} 1)`);
        S.fly = [(bx - px) / 40, (by + 30) / 30];
        if (once(1)) setFace('surprised', 1);
        runs.forEach((r, i) => {
          if (once(r.go)) setFace('happy', r.hit - r.go);
          if (once(r.hit + 0.2)) { squish(4); if (i < 5) { puff(...at(r.to + r.side * 44, -2), 3, '#c9c2b6'); setFace(i % 2 ? 'oof' : 'surprised', 0.8); } }
        });
        if (once(got + 0.3)) { setFace('happy', 1.5); burst(px + 40, -14, 8, GOLD, 'twinkle', 60, 1.5); }
        if (once(got + 1.9)) setFace('surprised', 1.5); // where did it go?
        if (once(got + 3.6)) setFace('love', 4.6); // oh
        if (once(got + 8.5)) setFace('happy', 2);
      },
      arms(T) {
        const s = Math.sin(S.ph) * S.run, got = S.got;
        if (T > got + 8.4) return [0.4, -2.4 + Math.sin(T * 11) * 0.35]; // bye
        if (T > got + 3) return [0.3, -0.3];
        const net = 1.5 + 1.1 * S.wind * (1 - S.swish) - (S.last ? 0.85 : 0.3) * S.swish, free = 0.5 + 0.7 * s + 0.6 * S.swish;
        return [S.side > 0 ? free : net, S.side > 0 ? -net : -free, 0.85 * s, -0.85 * s];
      },
      gaze: () => S.sat ? [0, -1.4] : [Math.max(-1.3, Math.min(1.3, S.fly[0])), Math.max(-1.3, Math.min(1, S.fly[1]))],
    },
  };

  // ---------- While you're away: one of each for the months ----------
  // The igloo: rows of blocks cut to the dome's outline, so they close up with no gaps.
  // w: half its width at that height; cuts: where one block ends and the next begins.
  const ROWS = [
    { y: 0, w: [38, 37], cuts: [[-1, -0.64, -0.27], [0.27, 0.64, 1]] }, { y: 9, w: [37, 33.6], cuts: [[-1, -0.5, -0.27], [0.27, 0.5, 1]] },
    { y: 18, w: [33.6, 27.6], cuts: [[-1, -0.5, 0, 0.5, 1]] }, { y: 27, w: [27.6, 17.4], cuts: [[-1, -0.34, 0.34, 1]] }];
  const BLOCKS = ROWS.flatMap(({ y, w: [w0, w1], cuts }) => cuts.flatMap((c) => c.slice(1).map((v, i) => [c[i], v])).map(([p, q]) => {
    const cx = (p + q) / 2 * (w0 + w1) / 2, f = (n) => (n - cx).toFixed(1), out = (n) => (Math.abs(n) === 1 ? `Q${f(n * ((w0 + w1) / 2 + 1))} 0 ` : 'L');
    return { x: cx, y: -y - 4.5, d: `M${f(p * w0)} 4.5 L${f(q * w0)} 4.5 ${out(q)}${f(q * w1)} -4.5 L${f(p * w1)} -4.5 ${out(p)}${f(p * w0)} 4.5Z` };
  }).sort((p, q) => Math.abs(q.x) - Math.abs(p.x)));
  BLOCKS.push({ x: 0, y: -39, d: 'M-17.4 3 Q0 -11 17.4 3Z' });
  const AFK_MONTHS = [
    { igloo: { // January, one block at a time
      d: 46, back: BLOCKS.map(({ d }, i) => `<g data-k="b${i}"><path d="${d}" fill="${['#eef4fb', '#e2ecf6', '#f6f9fd'][i % 3]}" stroke="#a9bdd2" stroke-width=".8" stroke-linejoin="round"/></g>`).join('')
        + '<g data-k="door"><path d="M-14 0 V-8 Q-14 -22 0 -22 Q14 -22 14 -8 V0Z" fill="#eef4fb" stroke="#a9bdd2" stroke-width=".8"/><path d="M-13.6 -11 L-8.6 -9.4 M-9.4 -18.4 L-6 -13.6 M0 -22 V-16 M9.4 -18.4 L6 -13.6 M13.6 -11 L8.6 -9.4" stroke="#a9bdd2" stroke-width=".8"/><path d="M-8.8 0 V-7.6 Q-8.8 -16 0 -16 Q8.8 -16 8.8 -7.6 V0Z" fill="#62799a" stroke="#a9bdd2" stroke-width=".8"/></g>',
      go(T, dt, once) {
        const gap = 2.2, cx = 72, all = BLOCKS.length;
        S.busy = false;
        range(all + 1).forEach((i) => { // the doorway goes on last
          const { x: bx, y: by } = BLOCKS[i] || { x: 0, y: 0 }, s = 1 + i * gap, u = span(T, s + 0.9, s + 1.5), tx = cx + bx, hy = i < all ? -24 : -16;
          put(K[i < all ? 'b' + i : 'door'], 16 + (tx - 16) * u, hy + (by - hy) * u - 4 * 24 * u * (1 - u), 0, T > s ? Math.min(1.1, pop(T, s)) : 0);
          if (T > s && T < s + 0.9) S.busy = true;
          if (once(s + 0.9)) squish(-3);
          if (once(s + 1.5)) burst(tx, by - 2, 4, SNOW, 'spark', 45, 1);
        });
        if (once(20)) setFace('oof', 1.4); if (once(1)) setFace('happy', 3);
        const done = 1 + all * gap + 2;
        if (once(done)) { setFace('happy', 5); burst(cx, -46, 14, GOLD, 'twinkle', 60, 1.7); }
        S.done = T > done;
        pose.y = hops(T, [[done + 0.2, 0.45, 14], [done + 0.8, 0.45, 14]]);
      },
      arms: (T, to) => S.done ? [2.3, -2.3] : S.busy ? [to.L(8, -1), to.R(15, -2)] : [0.5, -1.9],
      gaze: (T) => S.busy ? [0.9, 0.2] : [1.2, 0],
    } },
    { loveletter: { // February
      d: 34, sit: true, back: range(9).map((i) => `<g data-k="h${i}"><path d="${HEART}" fill="none" stroke="${PINK[i % 3]}" stroke-width="1.5" stroke-linejoin="round"/></g>`).join(''),
      wear: '<g data-k="page"><rect x="-9" y="7" width="18" height="12" rx="1" fill="#fff8ee" stroke="#d9a3ae" stroke-width=".8"/><path data-k="ink" d="M-6.5 10 h13 M-6.5 12.6 h13 M-6.5 15.2 h8" stroke="#b86a7c" stroke-width=".9" stroke-dasharray="36"/></g>',
      front: `<g data-k="mail"><rect x="-9" y="-6" width="18" height="12" rx="1" fill="#fff8ee" stroke="#d9a3ae"/><path d="M-9 -6 L0 1 L9 -6" fill="none" stroke="#d9a3ae"/><path d="${HEART}" transform="translate(0 1) scale(.6)" fill="#d9435f"/></g>`,
      go(T, dt, once) {
        K.ink.setAttribute('stroke-dashoffset', (36 * (1 - span(T, 1, 22))).toFixed(1));
        range(9).forEach((i) => { const a1 = Math.PI * (1 + (i + 0.5) / 9), s = 3 + i * 2.1; put(K['h' + i], Math.cos(a1) * 46, -10 + Math.sin(a1) * 40 + Math.sin(T * 2 + i) * 2, Math.sin(T * 1.5 + i) * 12, pop(T, s) * 1.1, 1 - ease(T, 30, 32)); });
        K.page.setAttribute('opacity', T < 24 ? 1 : 0);
        const go = ease(T, 25.5, 30); put(K.mail, 8 + (kit.far * 0.7) * go, -18 - 130 * go + Math.sin(T * 5) * 8 * go, -10 + Math.sin(T * 4) * 8, pop(T, 24), T < 24 ? 0 : 1 - ease(T, 29, 30));
        if (go > 0 && go < 1 && every(dt, 7)) fx(8 + kit.far * 0.7 * go, -18 - 130 * go, 0, -10, 1, rand(1.2, 2), pick(PINK), 'heart');
        if (once(6)) setFace('love', 3); if (once(13)) setFace('oof', 1.6); if (once(15)) setFace('happy', 3);
        if (once(24)) { setFace('love', 3); squish(-3); } if (once(28)) setFace('happy', 4);
      },
      arms: (T, to) => T < 23.5 ? [to.L(-7, 12), T > 13 && T < 14.6 ? to.R(8, -6) : to.R(4 + Math.sin(T * 14) * 2.4, 11)] : T < 25.5 ? [to.L(0, 0), to.R(8, 0)] : [0.4, -2.4 + Math.sin(T * 11) * 0.3],
      gaze: (T) => T < 23.5 ? [Math.sin(T * 3) * 0.6, 1.2] : [1.1, -0.8],
    } },
    { cloverhunt: { // March: looking for family
      d: 36, front: range(5).map((i) => `<g data-k="c${i}"><path d="M0 0 V-9" stroke="#43894b" stroke-width="1.3"/>${(i === 4 ? [[-3, -11.5], [3, -11.5], [-3, -6.8], [3, -6.8]] : [[-3.2, -9], [3.2, -9], [0, -13]]).map(([a1, b1]) => `<circle cx="${a1}" cy="${b1}" r="3.1" fill="#62b06a" stroke="#43894b" stroke-width=".8"/>`).join('')}</g>`).join(''),
      hold: '<g><circle cy="-6" r="5.4" fill="#cfeaf770" stroke="#8a5a35" stroke-width="1.5"/><path d="M0 -.6 V6" stroke="#8a5a35" stroke-width="2" stroke-linecap="round"/></g>',
      go(T, dt, once) {
        const w = Math.min(46, (kit.far - 30) / 5), stops = range(5).map((i) => i * w), leg = 6;
        const i = Math.min(4, Math.floor(T / leg)), u = T - i * leg;
        const px = i ? stops[i - 1] + (stops[i] - stops[i - 1]) * ease(u, 0, 1.3) : 0;
        S.walk = i > 0 && u < 1.3 && T < 30; S.look = !S.walk && u > 1.5 && u < 5 && T < 28;
        pose.x = px; pose.y = S.walk ? Math.abs(Math.sin(T * 9)) * 3 : hops(T, [[28.6, 0.45, 26], [29.2, 0.45, 26], [30, 0.4, 12]]);
        pose.r = S.look ? 0.4 * ease(u, 1.5, 2) * (1 - ease(u, 4.5, 5)) : 0;
        stops.forEach((s, n) => { const got = n === 4 ? ease(T, 28, 28.5) : 0; put(K['c' + n], s + 24 - 24 * got, 1 - 52 * got - (got ? pose.y : 0), Math.sin(T * 2 + n) * 5, pop(T, 0.3 + n * 0.15) * (1 + 0.5 * got)); });
        if (i < 4 && once(i * leg + 4.8)) setFace('sad', 1.4);
        if (once(26.5)) setFace('surprised', 2);
        if (once(28.5)) { setFace('happy', 6.5); confetti(...at(px, -50), 26); }
        if (T > 28.5 && every(dt, 8)) fx(px + rand(-14, 14), rand(-64, -44), 0, 0, 0.7, rand(1, 1.6), pick(GOLD), 'twinkle');
      },
      arms: (T, to) => { const s = Math.sin(T * 9) * 0.5; return T > 28 ? [2.7, -2.7] : S.walk ? [0.3 + s * 0.5, -0.8, s, -s] : S.look ? [0.3, to.R(19, 6)] : [0.3, -0.7]; },
      gaze: (T) => T > 28 ? [0, -1.3] : S.look ? [1.1, 1] : [1, 0],
    } },
    { paperboat: { // April: the puddle keeps growing
      d: 38, back: cloud('#a9b6c4'),
      front: '<ellipse data-k="pud" rx="62" ry="9" fill="#7cb8e8" stroke="#4f8fc4" stroke-width=".7"/><g data-k="boat"><path d="M-25 -15 L-14 -11 H14 L25 -15 L16 1 H-16Z" fill="#fbf8f0" stroke="#aaa294"/><path d="M-14 -11 L0 1 L14 -11" fill="none" stroke="#cfc8ba" stroke-width=".8"/></g><g data-k="duck"><path d="M-7 0 Q-9 -6 -4 -5 Q1 -5 2 -8 Q2 -12 6 -12 Q10 -11 9 -7 Q10 0 3 1 H-4 Q-7 1 -7 0Z" fill="#f6d55c" stroke="#c9a432" stroke-width=".7"/><path d="M9.4 -9.4 l4 1 l-4 1.2z" fill="#f0913a"/><circle cx="6.6" cy="-9.4" r=".8" fill="#2a2420"/></g>',
      go(T, dt, once) {
        const grow = span(T, 1, 14), on = ease(T, 11, 13), rain = T > 1 && T < 15;
        put(K.cloud, -10 + 80 * ease(T, 15, 20), -96, 0, 1, ease(T, 0, 1.5) * (1 - ease(T, 16, 20)));
        if (rain && every(dt, 16)) fx(rand(-28, 8), -88, 0, 60, 0.5, rand(0.8, 1.2), '#5fa3dc', 'drop');
        put(K.pud, 0, 0, 0, Math.max(0.01, grow), 0.8, Math.max(0.01, grow) * (1 - 0.3 * Math.sin(T) * 0.1));
        const bob = Math.sin(T * 1.8) * 1.6;
        pose.y = on * (6 + bob); pose.x = Math.sin((T - 13) * 0.45) * 22 * ease(T, 13, 16) * (1 - ease(T, 34, 37)); pose.r = Math.sin(T * 1.8 + 1) * 0.06 * on;
        put(K.boat, pose.x, 1 - on * (2 + bob), pose.r * R, 1.1, on * 1);
        const dk = ease(T, 21, 25); put(K.duck, pose.x + 120 - 82 * dk, -1 + Math.sin(T * 2.2), Math.sin(T * 2) * 5, 1, dk * (1 - ease(T, 36, 38)));
        if (once(1)) setFace('oof', 3); if (once(6)) setFace('surprised', 2); if (once(12)) setFace('happy', 6); if (once(25)) setFace('love', 2.6); if (once(29)) setFace('happy', 5);
        if (T > 2 && T < 11 && Math.abs(Math.sin(T * 3)) > 0.97 && every(dt, 20)) burst(0, -2, 3, WATER, 'drop', 50, 1);
      },
      arms: (T, to) => T < 4 ? [to.L(-4, -10), to.R(4, -10)] : T < 11 ? [1 + Math.sin(T * 6) * 0.3, -1 - Math.sin(T * 6) * 0.3, 0.5 * Math.max(0, Math.sin(T * 3)), -0.5 * Math.max(0, -Math.sin(T * 3))] : T > 25 && T < 28 ? [0.6, -2.3 + Math.sin(T * 11) * 0.3] : [1.1, -1.1],
      gaze: (T) => T < 4 ? [0, -1.2] : T < 11 ? [0, 1.2] : [1, 0.2],
    } },
    { rooted: { // May: puts down roots, a little further than planned
      d: 38, sink: true, back: range(6).map((i) => { const s = i % 2 ? 1 : -1, l = 30 + i * 9; return `<path data-k="r${i}" pathLength="1" stroke-dasharray="1 1.1" d="M${s * 4} -2 q${s * l * 0.3} ${-5 - i} ${s * l * 0.55} 1 t${s * l * 0.5} 0" fill="none" stroke="#7a5536" stroke-width="${(3 - i * 0.3).toFixed(1)}" stroke-linecap="round"/>`; }).join(''),
      front: `<g data-k="mound">${MOUND}</g>${[-34, 33, 52].map((px, i) => `<g data-k="s${i}"><path d="M0 0 V-8 M0 -5 q-6 0 -6 -5 q6 0 6 5 M0 -7 q6 0 6 -5 q-6 0 -6 5" fill="#62a857" stroke="#4f8a46" stroke-width=".9"/></g>`).join('')}`,
      go(T, dt, once) {
        const sinks = [4, 8, 12, 16, 20], sunk = sinks.reduce((n, s) => n + ease(T, s, s + 0.7), 0) / 5, out = span(T, 33.2, 33.8);
        pose.y = T < 33.2 ? -15 * sunk : hops(T, [[33.2, 0.7, 58], [33.95, 0.3, 8]]) - 15 * (1 - out);
        range(6).forEach((i) => { K['r' + i].setAttribute('stroke-dashoffset', (1.05 * (1 - ease(T, 2 + i * 3, 9 + i * 3.4) * (1 - ease(T, 33.2, 34)))).toFixed(3)); });
        put(K.mound, 0, 1, 0, Math.max(0.01, (0.25 + 0.75 * sunk) * ease(T, 2, 3)), 1 - ease(T, 35, 36));
        [-34, 33, 52].forEach((px, i) => put(K['s' + i], px, 0, Math.sin(T * 2 + i) * 5, pop(T, 16 + i * 3.5), 1 - ease(T, 34, 35)));
        pose.x = shake(T, 30.4, 33.2, 1.2);
        sinks.forEach((s) => { if (once(s)) { burst(0, -4, 8, DIRT, 'spark', 70, 1.3); squish(3); } });
        if (once(1)) setFace('happy', 6); if (once(8)) setFace('normal'); if (once(12)) setFace('surprised', 2); if (once(16)) setFace('oof', 2); if (once(20)) setFace('sleep', 9); if (T > 21 && T < 28) zzz(dt, 8, -26);
        if (once(30)) setFace('oof', 3.2); if (once(33.2)) { setFace('happy', 4); burst(0, -6, 26, DIRT, 'spark', 170, 1.7); }
      },
      arms: (T) => T > 30.4 && T < 33.2 ? [2.4 + Math.sin(T * 24) * 0.3, -2.4 + Math.sin(T * 24) * 0.3] : T > 33.2 ? [2.3, -2.3] : [1 + Math.sin(T * 1.5) * 0.2, -1 + Math.sin(T * 1.5) * 0.2],
      gaze: (T) => T > 7 && T < 20 ? [0, 1.2] : [0, -0.4],
    } },
    { sandcastle: { // June: no tide this time
      d: 40, front: `<g data-k="p0"><rect x="-24" y="-15" width="48" height="15" fill="#ecc986" stroke="#c49a52"/><path d="M-5 0 V-6 Q0 -12 5 -6 V0Z" fill="#a87a3c"/></g>${[[-22, 26], [22, 26], [0, 38]].map(([px, h], i) => `<g data-k="p${i + 1}"><path d="M${px - 7} ${i === 2 ? -15 : 0} V${-h} h3.4 v3 h2.2 v-3 h3 v3 h2.2 v-3 h3.2 V${i === 2 ? -15 : 0}Z" fill="#ecc986" stroke="#c49a52" stroke-linejoin="round"/></g>`).join('')}
        <g data-k="p4"><circle cx="-22" cy="-13" r="2.6" fill="#f29bb0" stroke="#c9506b" stroke-width=".5"/><path d="M-22 -10.6 V-15.4 M-24 -11.6 L-22 -14 L-20 -11.6" stroke="#c9506b" stroke-width=".5" fill="none"/></g><g data-k="p5"><path d="M22 -17 l1.3 2.6 2.9 .4 -2.1 2 .5 2.9 -2.6 -1.4 -2.6 1.4 .5 -2.9 -2.1 -2 2.9 -.4z" fill="#f0913a" stroke="#b5622a" stroke-width=".5"/></g><g data-k="p6"><circle cx="0" cy="-25" r="2.4" fill="#8fd0e8" stroke="#3d8fbd" stroke-width=".5"/></g>
        <g data-k="p7"><path d="M0 -38 V-53" stroke="#8a5a35" stroke-width="1.2"/><path d="M0 -53 l11 3.4 l-11 4z" fill="#e0524f"/></g>`,
      hold: '<g data-k="spade"><path d="M0 -4 V7" stroke="#8a5a35" stroke-width="1.6"/><path d="M-3 6 H3 V11 Q0 15 -3 11Z" fill="#4f8fd6" stroke="#3a74b5" stroke-width=".6"/></g>',
      go(T, dt, once) {
        const when = [3, 8, 12.5, 17, 22, 25, 28, 32];
        kit.noShades();
        when.forEach((s, i) => {
          const g = i < 4 ? ease(T, s, s + 2.6) : 1;
          put(K['p' + i], 62, 0, 0, i < 4 ? 1 : pop(T, s), i < 4 && T < s ? 0 : 1, i < 4 ? Math.max(0.01, g) : Math.max(0.01, pop(T, s)));
          if (i < 4 && T > s && T < s + 2.6 && every(dt, 14)) fx(50 + rand(-18, 30), -6 - 20 * g, rand(-40, 40), rand(-100, -40), 0.45, rand(0.7, 1.3), pick(SAND), 'drop');
          if (once(s + (i < 4 ? 2.6 : 0))) squish(2.5);
        });
        S.dig = when.slice(0, 4).some((s) => T > s - 1 && T < s + 2.6);
        K.spade.setAttribute('opacity', T < 20.5 ? 1 : 0);
        pose.x = 12 * ease(T, 1, 2); pose.r = S.dig ? 0.12 + Math.sin(T * 8) * 0.08 : 0;
        if (once(3)) setFace('happy', 4); if (once(13)) setFace('oof', 2); if (once(22)) setFace('happy', 3); if (once(32)) { setFace('love', 6); burst(62, -44, 14, GOLD, 'twinkle', 70, 1.8); }
        pose.y = hops(T, [[32.4, 0.4, 12], [33, 0.4, 12]]);
      },
      arms: (T) => S.dig ? [0.4, -1 + Math.sin(T * 8) * 0.5] : T > 32 ? [2.3, -2.3] : T > 21 ? [0.6, -1.7] : [0.4, -0.6],
      gaze: () => [1.2, 0.3],
    } },
    { fireshow: { // July: a very small public display
      d: 40, front: `<g data-k="rack"><path d="M-34 -5 H34 M-30 -5 V0 M30 -5 V0 M0 -5 V0" stroke="#8a5a35" stroke-width="2.2" stroke-linecap="round"/></g>${range(5).map((i) => `<g data-k="f${i}"><path d="M0 0 V-5" stroke="#8a5a35" stroke-width="1"/><rect x="-3" y="-15" width="6" height="11" rx=".8" fill="${CANDY[i]}" stroke="#00000040" stroke-width=".6"/><path d="M-3.8 -15 L0 -21 L3.8 -15Z" fill="#f6d55c" stroke="#d9a52a" stroke-width=".5"/></g>`).join('')}`,
      go(T, dt, once) {
        put(K.rack, 66, 0, 0, pop(T, 0.8)); S.busy = false;
        const sky = Math.min(kit.tall * 0.7, 150);
        range(5).forEach((i) => {
          const s = 3 + i * 4, u = ease(T, s, s + 1.6), off = 26 + i * 1.5, p = span(T, off, off + 0.8), hx = 14, tx = 66 - 28 + i * 14, boomY = -sky * (0.7 + (i % 3) * 0.2);
          if (T > s - 1 && T < s + 1.4) S.busy = true;
          const px = hx + (tx - hx) * u, py = -18 + 13 * u - 60 * u * (1 - u);
          put(K['f' + i], px, py + (boomY - py) * p * p, 0, T > s - 1 ? pop(T, s - 1) : 0, p < 1 ? 1 : 0);
          if (p > 0 && p < 1 && every(dt, 50)) fx(px, py + (boomY - py) * p * p + 2, rand(-25, 25), 60, 0.35, rand(0.7, 1.3), pick(SPARK));
          if (once(off + 0.8)) { fx(tx, boomY - 12, 0, 0, 0.2, 2, '#fff7d6', 'flash'); range(26).forEach((n) => { const a1 = n / 26 * TAU; fx(tx, boomY - 12, Math.cos(a1) * rand(70, 110), Math.sin(a1) * rand(70, 110) - 20, rand(0.6, 1), rand(1, 1.8), pick([CANDY[i], PARTY[i], '#ffffff'])); }); }
          if (once(s + 1.6)) squish(1.5);
        });
        if (once(2)) setFace('happy', 4); if (once(11)) setFace('oof', 2); if (once(24)) setFace('wink', 1.6); if (once(26)) setFace('surprised', 2); if (once(28)) setFace('happy', 9);
        pose.y = T > 34.5 ? hops(T, [[34.6, 0.4, 12], [35.2, 0.4, 12]]) : 0;
      },
      arms: (T, to) => S.busy ? [to.L(6, 2), to.R(14, 0)] : T > 23.5 && T < 26 ? [0.4, -1.4] : T > 33.6 ? [2.4 + Math.sin(T * 14) * 0.3, -2.4 - Math.sin(T * 14) * 0.3] : T > 26 ? [1.2, -1.2] : [0.5, -1.5],
      gaze: (T) => T > 26 ? [1.1, -1.1] : [1.2, 0.2],
    } },
    { shade: { // August: best in the shade
      d: 36, sit: true, back: `<g data-k="sun">${rays(0, 0, 9, 15, 10, '#f6b93b')}<circle r="9" fill="#ffd34d" stroke="#f0b429"/></g><g data-k="brolly"><path d="M0 0 L-7 -82" stroke="#c9c2b6" stroke-width="2"/><g transform="translate(-7 -82) rotate(-5)"><path d="M-44 14 Q-36 -12 0 -14 Q36 -12 44 14 Q33 8 22 14 Q11 8 0 14 Q-11 8 -22 14 Q-33 8 -44 14Z" fill="#fdfcf8" stroke="#a92f3a" stroke-width=".8"/><path d="M-22 14 Q-17 -10 0 -14 Q-32 -12 -44 14 Q-33 8 -22 14Z M0 14 Q-11 8 0 14 Q11 8 22 14 Q17 -10 0 -14Z" fill="#e0524f"/></g></g>`,
      hold: '<g><path d="M0 4 V-4" stroke="#8a5a35" stroke-width="1.6"/><path d="M0 -3 L-10 -11 Q0 -20 10 -11Z" fill="#8fd0e8" stroke="#3d8fbd" stroke-width=".8"/><path d="M0 -3 L-5 -14 M0 -3 V-15.4 M0 -3 L5 -14" stroke="#3d8fbd" stroke-width=".6"/></g>',
      go(T, dt, once) {
        put(K.brolly, 24, 0, 18 * (1 - ease(T, 0.3, 1.2)) + Math.sin(T) * 1.2, pop(T, 0.2)); put(K.sun, 84, -Math.min(kit.tall, 128), T * 14, 1, ease(T, 0, 1.5));
        if (T < 7 && every(dt, 2.5)) fx(rand(-9, 9), -16, 0, 15, 0.6, rand(0.9, 1.4), '#f7f0da', 'drop');
        if (once(0.5)) setFace('oof', 4);
        for (const s of [7, 14, 21, 28]) { if (once(s)) { setFace('tongue', 2); squish(2); } if (once(s + 2.1)) setFace('happy', 2.4); }
        if (once(17.5)) setFace('sleep', 3.2); if (T > 18 && T < 20.5) zzz(dt, 8, -36);
        if (every(dt, 2)) fx(10, -26, rand(-60, -30), rand(-6, 6), 0.7, rand(0.8, 1.2), '#cfeaf7', 'smoke');
      },
      arms: (T) => [0.75, T > 17.5 && T < 20.6 ? -0.7 : -1.7 + Math.sin(T * 8) * 0.28],
      gaze: () => [0.5, 0.2],
    } },
    { cramming: { // September: the book is winning
      d: 38, sit: true, wear: BOOK, front: '<g data-k="pile"><rect x="-13" y="-5" width="26" height="5" rx="1" fill="#4f8fd6" stroke="#3a74b5" stroke-width=".7"/><rect x="-11" y="-10" width="24" height="5" rx="1" fill="#4fa65a" stroke="#2e7a44" stroke-width=".7"/><rect x="-12" y="-15.4" width="22" height="5.4" rx="1" fill="#d9a441" stroke="#a5752a" stroke-width=".7"/><circle cx="-1" cy="-19" r="3.6" fill="#d9434f" stroke="#a92f3a" stroke-width=".6"/><path d="M-1 -22 q.4 -2 1.6 -2.6" stroke="#5c8a3a" fill="none"/></g>',
      go(T, dt, once) {
        put(K.pile, 40, 0, 0, pop(T, 0.3));
        turnPages(T, 4, 31);
        const naps = [[8, 12], [17, 22.5], [30, 99]], nod = naps.reduce((n, [p, q]) => n + ease(T, p, p + 1.8) * (1 - ease(T, q, q + 0.15)), 0);
        S.nod = nod; pose.r = 0.38 * nod + (nod > 0.2 && nod < 0.95 ? Math.sin(T * 7) * 0.04 : 0); pose.y = -2 * nod;
        naps.forEach(([p, q]) => { if (once(p)) setFace('yawn', 1.2); if (once(p + 1.2)) setFace('sleep', Math.min(8, q - p - 1.2)); if (T > p + 2 && T < q) zzz(dt, 14, -34); if (once(q)) { setFace('surprised', 1.4); squish(8); wobble(0.6); } });
      },
      arms: (T, to) => S.nod > 0.5 ? [to.L(-9, 13), to.R(9, 13)] : [to.L(-11, 11), to.R(11, 11)],
      gaze: (T) => [Math.sin(T * 4) * 0.8, 1.1],
    } },
    { burrow: { // October: back to the patch
      d: 38, sink: true, front: `<g data-k="mound">${MOUND}</g><g data-k="vine"><path d="M0 0 q8 -10 18 -5 q6 3 3 7 q-4 2 -3 -2" fill="none" stroke="#5f8a3a" stroke-width="1.6" stroke-linecap="round"/><path d="M8 -6 q1 -8 8 -7 q0 7 -8 7z" fill="#74a34a" stroke="#5f8a3a" stroke-width=".6"/></g>`,
      hold: '<g data-k="spade"><path d="M0 -10 V7 M-3 -10 H3" stroke="#8a5a35" stroke-width="1.7" stroke-linecap="round"/><path d="M-3.4 6 H3.4 V12 Q0 16 -3.4 12Z" fill="#9aa5b3" stroke="#6b7686" stroke-width=".6"/></g>',
      go(T, dt, once) {
        const deep = span(T, 2, 20), steps = Math.floor(deep * 9) / 9 + ease((deep * 9) % 1, 0.4, 1) / 9, peek = ease(T, 24, 24.6) * (1 - ease(T, 27, 27.4)), out = span(T, 33.6, 34.2);
        S.dig = T > 1.6 && T < 20;
        pose.y = T < 33.6 ? -28 * Math.min(1, steps) + 17 * peek : hops(T, [[33.6, 0.7, 60], [34.35, 0.3, 8]]) - 28 * (1 - out);
        put(K.mound, 0, 1, 0, Math.max(0.01, 0.2 + 0.95 * steps), 1 - ease(T, 35.6, 36.8));
        put(K.vine, 20, -1, 0, pop(T, 28), 1 - ease(T, 33.5, 34));
        K.spade.setAttribute('opacity', (1 - ease(T, 20, 20.6)).toFixed(2));
        pose.r = S.dig ? Math.sin(T * 7) * 0.08 : 0;
        if (S.dig && Math.sin(T * 7) > 0.2 && every(dt, 26)) fx(rand(-8, 14), -6, rand(-150, 150), rand(-210, -90), 0.6, rand(1, 1.9), pick(DIRT));
        if (once(1.5)) setFace('happy', 4); if (once(9)) setFace('oof', 3); if (once(15)) setFace('happy', 5.2);
        if (once(24)) setFace('surprised', 3);
        if (once(33.6)) { setFace('happy', 4); burst(0, -6, 30, DIRT, 'spark', 180, 1.8); }
      },
      arms: (T) => S.dig ? [0.3 + Math.sin(T * 7) * 0.3, -1 + Math.sin(T * 7) * 0.5] : T > 33.6 ? [2.4, -2.4] : [0.2, -0.2],
      gaze: (T) => T > 23.5 && T < 28 ? [Math.sin(T * 4) * 1.5, 0] : [0.4, 1],
    } },
    { nesting: { // November
      d: 40, sit: true, back: '<path data-k="rim" d="M-25 -4 Q0 -16 25 -4 Q0 2 -25 -4Z" fill="#7d5a33" stroke="#5a3d1e" stroke-width=".7"/>',
      front: `<g data-k="nest"><path d="M-28 -9 Q0 3 28 -9 Q25 3 14 4 H-14 Q-25 3 -28 -9Z" fill="#a5783f" stroke="#6b4a2b" stroke-width=".8"/>${range(16).map((i) => { const px = -23 + i * 3; return `<path d="M${px} ${-6 + (i * 5) % 7} l${8 - (i * 7) % 17} ${4 - (i * 3) % 9}" stroke="${['#6b4a2b', '#c99a5a', '#8a5f33'][i % 3]}" stroke-width="1.2" stroke-linecap="round"/>`; }).join('')}</g><g data-k="egg"><ellipse rx="4.4" ry="5.6" fill="#f7ecd6" stroke="#c9b48a" stroke-width=".7"/><circle cx="-1.2" cy="-1" r=".7" fill="#b98f5a"/><circle cx="1.6" cy="1" r=".8" fill="#b98f5a"/></g>${range(9).map((i) => `<g data-k="t${i}"><path d="M-6 1 L6 -2 M1 -1 l3 -4" stroke="#8a5f33" stroke-width="1.5" stroke-linecap="round" fill="none"/></g>`).join('')}`,
      go(T, dt, once) {
        let built = 0; S.busy = false;
        range(9).forEach((i) => {
          const s = 1.5 + i * 2.3, u = span(T, s + 0.9, s + 1.4), side = i % 2 ? 1 : -1;
          built += ease(T, s + 1.3, s + 1.8) / 9; if (T > s && T < s + 0.9) S.busy = true;
          put(K['t' + i], 17 + (side * 18 - 17) * u, -22 + 18 * u - 40 * u * (1 - u), 160 * u, T > s && u < 1 ? pop(T, s) : 0);
          if (once(s + 1.4)) burst(side * 18, -5, 3, ['#8a5f33', '#c99a5a'], 'spark', 40, 0.9);
        });
        put(K.nest, 0, 1, 0, Math.max(0.01, built ? 0.6 + 0.4 * built : 0), built ? 1 : 0, Math.max(0.01, built));
        put(K.rim, 0, 1, 0, Math.max(0.01, built), built ? 1 : 0);
        pose.y = 3 * built + hops(T, [[33.5, 0.4, 14]]);
        pose.r = T > 23 && T < 26 ? Math.sin(T * 9) * 0.12 : 0; // gets comfortable
        kit.fan(T > 23 && T < 26 ? 0.8 : 0);
        put(K.egg, 24, -13, 8 + (T > 37 ? Math.sin(T * 20) * 8 : 0), pop(T, 34));
        if (once(2)) setFace('happy', 4); if (once(12)) setFace('oof', 1.6); if (once(23)) setFace('happy', 3.4);
        if (once(27)) setFace('sleep', 6); if (T > 27.6 && T < 33) zzz(dt);
        if (once(33.5)) { setFace('surprised', 2.6); squish(5); } if (once(36.2)) setFace('love', 3.6);
      },
      arms: (T, to) => S.busy ? [to.L(4, 0), to.R(15, -1)] : T < 22.5 ? [0.5, -0.8] : [0.35, -0.35],
      gaze: (T) => T > 33.5 ? [1.2, 0.5] : S.busy ? [0.9, 0.3] : [0, 0.9],
    } },
    { decorate: { // December: does itself up
      d: 40, wear: (() => {
        const balls = [[-8, 6], [8, 4], [-2, 8], [-5, -2], [5, -7], [0, -12], [12, 10], [-13, 10]];
        return `${[[-13, 2.5, 13], [-15, 11, 15], [-10, -5, 10]].map(([p, q, r], i) => `<path data-k="g${i}" pathLength="1" stroke-dasharray="1 1.1" d="M${p} ${q} Q0 ${q + 5} ${r} ${q}" fill="none" stroke="#f6d55c" stroke-width="1.5"/>`).join('')}${balls.map(([p, q], i) => `<g data-k="o${i}"><circle cx="${p}" cy="${q}" r="2.1" fill="${CANDY[i % 5]}" stroke="#ffffff90" stroke-width=".5"/></g>`).join('')}`;
      })(),
      front: '<g data-k="box"><path d="M-13 -13 H13 V0 H-13Z" fill="#c98f4e" stroke="#8a5a35"/><path d="M-13 -13 L-19 -18 M13 -13 L19 -18" stroke="#8a5a35" stroke-width="2"/><circle cx="-6" cy="-14" r="4" fill="#d9434f"/><circle cx="2" cy="-15" r="4" fill="#4f8fd6"/><circle cx="8" cy="-13.6" r="3.4" fill="#f6d55c"/></g>',
      back: '<circle data-k="glow" r="32" fill="#ffe680"/>',
      go(T, dt, once) {
        put(K.box, 44, 0, 0, pop(T, 0.5)); S.reach = null;
        const spots = [[-8, 6], [8, 4], [-2, 8], [-5, -2], [5, -7], [0, -12], [12, 10], [-13, 10]];
        spots.forEach((p, i) => { const s = 4 + i * 2.5, on = T > s; K['o' + i].setAttribute('opacity', on ? (T > 33 ? (Math.sin(T * 7 + i * 2) > 0 ? 1 : 0.45) : 1) : 0); if (T > s - 0.7 && T < s + 0.3) S.reach = p; if (once(s)) { squish(2); fx(p[0] * kit.dir, -20 + p[1], 0, 0, 0.7, 1.8, '#fff3b0', 'twinkle'); } });
        S.box = !S.reach && T > 1.5 && T < 22;
        [0, 1, 2].forEach((i) => K['g' + i].setAttribute('stroke-dashoffset', (1.05 * (1 - ease(T, 24 + i * 2.4, 26.2 + i * 2.4))).toFixed(3)));
        pose.twirl = T > 24 && T < 31 ? ((T - 24) / 2.4) % 1 : 0;
        const lit = ease(T, 33, 33.6); put(K.glow, 0, -20, 0, 1 + Math.sin(T * 5) * 0.06, 0.34 * lit);
        if (lit && every(dt, 9)) fx(rand(-24, 24), rand(-46, -4), 0, 0, 0.8, rand(1, 1.7), pick([...CANDY, '#fff3b0']), 'twinkle');
        if (once(3)) setFace('happy', 5); if (once(14)) setFace('oof', 1.8); if (once(24)) setFace('happy', 6.5); if (once(33)) { setFace('love', 6); squish(6); }
      },
      arms: (T, to) => S.reach ? (S.reach[0] * kit.dir < 0 ? [to.L(S.reach[0] * kit.dir, S.reach[1]), -0.4] : [0.4, to.R(S.reach[0] * kit.dir, S.reach[1])]) : S.box ? [0.4, -1.15] : T > 33 ? [2.2, -2.2] : [1.3, -1.3],
      gaze: (T) => S.reach ? [0, 1] : S.box ? [1.2, 0.6] : [0, 0],
    } },
  ];

  return { specials: SPECIALS, ambient: AMBIENT, afk: AFK, afkMonths: AFK_MONTHS };
};
