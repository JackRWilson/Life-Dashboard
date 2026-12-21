/* Runs before tally.html is drawn. */
// Phones get the phone page (add ?desktop to stay on this one).
try {
  if (/[?&]desktop\b/.test(location.search)) localStorage.setItem('tally.desktopOnPhone', '1');
  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
    && !localStorage.getItem('tally.desktopOnPhone')) location.replace('mobile.html' + location.search + location.hash);
} catch (e) { }
// Set the theme before first paint so dark mode doesn't flash white.
try {
  var s = JSON.parse(localStorage.getItem('todoCalendar.v1') || '{}').settings || {};
  var t = s.theme && s.theme !== 'system' ? s.theme
    : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  // "seasonal-dark" is the dark base plus the seasonal tint.
  document.documentElement.dataset.theme = /dark$/.test(t) ? 'dark' : 'light';
  if (/^seasonal/.test(t)) document.documentElement.dataset.seasonal = '';
} catch (e) { }
