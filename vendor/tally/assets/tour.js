/* Tally tour: a short guided walk through the main features. The page dims,
   one thing at a time is lit up, and a card next to it says what it does.
   Used by the PC page and the phone page, each with its own steps:

   TallyTour.start([{ el, title, text }, ...], { onEnd(finished) })
     text: one line, or a list of short lines.
     el: a selector, a list of selectors (lit up together), a function that
     returns an element, or nothing for a card in the middle of the screen. */
(() => {
  'use strict';
  const CSS = `
.tour { position: fixed; inset: 0; z-index: 10000; }
.tour-block { position: absolute; inset: 0; }
.tour.no-spot .tour-block { background: rgba(0, 0, 0, .55); }
.tour-spot {
  position: fixed; border-radius: 12px; pointer-events: none;
  box-shadow: 0 0 0 3px var(--accent, #5b6fd0), 0 0 0 9999px rgba(0, 0, 0, .55);
  transition: top .25s ease, left .25s ease, width .25s ease, height .25s ease;
}
.tour.no-spot .tour-spot { display: none; }
.tour-card {
  position: fixed; width: min(340px, calc(100vw - 24px)); box-sizing: border-box; padding: 16px 18px 14px;
  border-radius: 16px; background: var(--card, var(--surface, #fff)); color: var(--text, #202124);
  box-shadow: 0 10px 40px rgba(0, 0, 0, .35); font: inherit; line-height: 1.45;
  transition: top .25s ease, left .25s ease;
}
.tour-card h3 { margin: 0 24px 6px 0; font-size: 17px; }
.tour-card p { margin: 0; font-size: 14.5px; color: var(--text, #202124); opacity: .85; }
.tour-card p + p { margin-top: 6px; }
.tour-foot { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
.tour-count { font-size: 12.5px; color: var(--dim, var(--text-dim, #777)); margin-right: auto; }
.tour-card button { font: inherit; cursor: pointer; border: 0; border-radius: 10px; padding: 8px 14px; font-size: 14px; font-weight: 600; }
.tour-back { background: transparent; color: var(--dim, var(--text-dim, #777)); }
.tour-next { background: var(--accent, #5b6fd0); color: var(--bg, var(--surface, #fff)); }
.tour-skip {
  position: absolute; top: 8px; right: 8px; width: 30px; height: 30px; padding: 0 !important;
  background: transparent; color: var(--dim, var(--text-dim, #777)); font-size: 20px !important; line-height: 1;
}
@media (prefers-reduced-motion: reduce) { .tour-spot, .tour-card { transition: none; } }`;

  let current = null;

  function start(steps, opts = {}) {
    if (current) current.end(false);
    if (!document.getElementById('tour-css')) {
      const s = document.createElement('style');
      s.id = 'tour-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    const root = document.createElement('div');
    root.className = 'tour';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML = `<div class="tour-block"></div><div class="tour-spot"></div>
      <div class="tour-card" aria-live="polite"><button type="button" class="tour-skip" aria-label="Skip the tour">&times;</button>
        <h3></h3><div class="tour-text"></div>
        <div class="tour-foot"><span class="tour-count"></span>
          <button type="button" class="tour-back">Back</button><button type="button" class="tour-next">Next</button></div></div>`;
    document.body.append(root);
    const q = (s) => root.querySelector(s);
    const spot = q('.tour-spot'), card = q('.tour-card');
    let i = 0;

    function targets(step) {
      let els = [];
      if (typeof step.el === 'function') els = [step.el()];
      else if (Array.isArray(step.el)) els = step.el.map((s) => document.querySelector(s));
      else if (step.el) els = [document.querySelector(step.el)];
      return els.filter((n) => n && n.getClientRects().length && n.getBoundingClientRect().width > 0);
    }

    function place() {
      const step = steps[i], els = targets(step);
      const W = window.innerWidth, H = window.innerHeight, M = 12;
      card.style.visibility = 'hidden';
      card.style.left = '0px'; card.style.top = '0px';
      const cw = card.offsetWidth, chh = card.offsetHeight;
      if (!els.length) {
        root.classList.add('no-spot');
        card.style.left = `${(W - cw) / 2}px`;
        card.style.top = `${Math.max(M, (H - chh) / 2)}px`;
      } else {
        root.classList.remove('no-spot');
        const rs = els.map((n) => n.getBoundingClientRect()), pad = 6;
        let l = Math.min(...rs.map((r) => r.left)) - pad, t = Math.min(...rs.map((r) => r.top)) - pad;
        let r = Math.max(...rs.map((x) => x.right)) + pad, b = Math.max(...rs.map((x) => x.bottom)) + pad;
        l = Math.max(2, l); t = Math.max(2, t); r = Math.min(W - 2, r); b = Math.min(H - 2, b);
        Object.assign(spot.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
        // The card goes below the lit-up part if it fits, else above, else over the middle.
        const x = Math.min(Math.max(M, (l + r) / 2 - cw / 2), W - cw - M);
        let y;
        if (b + M + chh <= H - M) y = b + M;
        else if (t - M - chh >= M) y = t - M - chh;
        else y = Math.max(M, (H - chh) / 2);
        card.style.left = `${x}px`;
        card.style.top = `${y}px`;
      }
      card.style.visibility = '';
    }

    function show() {
      const step = steps[i];
      q('h3').textContent = step.title;
      const text = q('.tour-text');
      text.replaceChildren(...[].concat(step.text).map((t) => { const p = document.createElement('p'); p.textContent = t; return p; }));
      q('.tour-count').textContent = `${i + 1} of ${steps.length}`;
      q('.tour-back').hidden = i === 0;
      q('.tour-next').textContent = i === steps.length - 1 ? (opts.doneLabel || 'Done') : 'Next';
      if (step.before) step.before();
      const els = targets(step);
      if (els[0]) els[0].scrollIntoView({ block: 'nearest' });
      place();
      q('.tour-next').focus({ preventScroll: true });
    }
    const go = (n) => { if (n >= steps.length) return end(true); i = Math.max(0, n); show(); };

    function onKey(e) {
      // While the tour is up, keys belong to it (the page's shortcuts wait).
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { e.preventDefault(); end(false); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); go(i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
      else if (e.key !== 'Tab') e.preventDefault();
    }
    const onResize = () => place();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    q('.tour-next').addEventListener('click', () => go(i + 1));
    q('.tour-back').addEventListener('click', () => go(i - 1));
    q('.tour-skip').addEventListener('click', () => end(false));

    function end(finished) {
      if (current !== api) return;
      current = null;
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      root.remove();
      if (opts.onEnd) opts.onEnd(finished);
    }
    const api = { end };
    current = api;
    show();
    return api;
  }

  window.TallyTour = { start, active: () => !!current };
})();
