/* Tally cloud: Google sign-in and syncing through Supabase, so the same tasks
   show up on every device someone signs in on. Each person's tasks are one row
   in public.tally_data that only they can read or write (row level security).
   The sign-in is remembered on the device until they sign out. */
(() => {
  const URL = 'https://vyckrfabtcdlgjzxynpq.supabase.co';
  // The publishable (anon) key is meant to be public: what protects the data is
  // the table's row level security, not this key.
  const KEY = 'sb_publishable_ronigwqrt3Mlmn56K3KIwg_3GzYi1Gd';
  const LAST_USER = 'tally.cloudUser';
  const SYNC_KEY = 'tally.cloud';

  const available = !!window.supabase && !KEY.startsWith('PASTE') && location.protocol !== 'file:';
  const client = available ? window.supabase.createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'tally.auth',
      // Only a sign-in started in this browser can be finished here. Without this, a link
      // carrying someone else's sign-in could put this person's tasks in that account.
      flowType: 'pkce' },
  }) : null;

  let user = null;
  const listeners = [];

  /** Reads the remembered sign-in (and finishes a Google sign-in coming back). */
  async function init() {
    if (!client) return null;
    try {
      const { data } = await client.auth.getSession();
      user = data.session ? data.session.user : null;
    } catch (e) { user = null; }
    const changed = (session) => {
      const next = session ? session.user : null;
      if ((next && next.id) === (user && user.id)) { user = next; return; }
      user = next;
      // Let supabase finish its own work before anyone reacts.
      setTimeout(() => listeners.forEach((fn) => fn(user)), 0);
    };
    client.auth.onAuthStateChange((event, session) => changed(session));
    // Signed in or out in another window of this browser.
    window.addEventListener('storage', (e) => {
      if (e.key === 'tally.auth') setTimeout(() => client.auth.getSession().then(({ data }) => changed(data.session)).catch(() => {}), 50);
    });
    // Tidy the address bar after coming back from Google.
    const q = new URLSearchParams(location.search), left = ['code', 'error', 'error_code', 'error_description', 'state'].filter((k) => q.has(k));
    left.forEach((k) => q.delete(k));
    const hash = /access_token=|error_description=/.test(location.hash) ? '' : location.hash;
    if (left.length || hash !== location.hash) history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + hash);
    return user;
  }

  function signInWithGoogle() {
    return client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
    });
  }

  /** The same in a small window of its own, so the page asking stays as it is.
      False if the browser wouldn't open one. The page it comes back to closes itself (signInReturn). */
  async function signInInPopup() {
    const w = window.open('', '_blank', 'popup,width=520,height=680');
    if (!w) return false;
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' }, skipBrowserRedirect: true },
    });
    if (error || !data.url) { w.close(); throw error || new Error('no sign-in address'); }
    localStorage.setItem(POPUP, String(Date.now()));
    w.location.href = data.url;
    return true;
  }
  const POPUP = 'tally.signinPopup';
  /** Is this page the end of a sign-in started by signInInPopup? (Ask before init.) */
  function signInReturn() {
    const back = /access_token=|error_description=/.test(location.hash) || /[?&](code|error)=/.test(location.search);
    const at = Number(localStorage.getItem(POPUP) || 0);
    if (!back || Date.now() - at > 15 * 60000) return false;
    localStorage.removeItem(POPUP);
    return true;
  }

  async function signOut() {
    if (client) await client.auth.signOut({ scope: 'local' });
    user = null;
    listeners.forEach((fn) => fn(null));
  }

  /** Forget what this device kept of the account (after signing out on a shared computer). */
  function forgetDevice() {
    for (const k of [`${SYNC_KEY}.syncBase`, `${SYNC_KEY}.syncVersion`, LAST_USER]) localStorage.removeItem(k);
  }

  /** The shared copy for TallySync: one row per person, with a version number
      so two devices saving at once can't overwrite each other. */
  function transport(uid) {
    const table = () => client.from('tally_data');
    const fail = (error) => { const e = new Error(`cloud: ${error.message || error.code}`); e.cause = error; throw e; };
    return async (method, body) => {
      if (method === 'VERSION') {
        const { data, error } = await table().select('version').eq('user_id', uid).maybeSingle();
        if (error) fail(error);
        return { version: data ? Number(data.version) : 0 };
      }
      if (method === 'GET') {
        const { data, error } = await table().select('data, version').eq('user_id', uid).maybeSingle();
        if (error) fail(error);
        return data ? { version: Number(data.version), state: data.data } : { version: 0, state: null };
      }
      const v = Number(body.version) || 0;
      if (!v) {
        const { error } = await table().insert({ user_id: uid, data: body.state, version: 1 });
        if (error && error.code === '23505') return { conflict: true }; // another device got there first
        if (error) fail(error);
        return { version: 1 };
      }
      const { data, error } = await table()
        .update({ data: body.state, version: v + 1, updated_at: new Date().toISOString() })
        .eq('user_id', uid).eq('version', v).select('version');
      if (error) fail(error);
      if (!data || !data.length) return { conflict: true }; // someone saved in between
      return { version: v + 1 };
    };
  }

  /** Starts syncing for the signed-in person. If someone else used this
      device's copy last, theirs is put aside and this person's tasks come down
      instead (onSwitch(blank) is asked to swap in a blank state first). */
  function startSync(opts) {
    if (!user || !window.TallySync) return null;
    const last = localStorage.getItem(LAST_USER);
    if (last && last !== user.id) {
      localStorage.removeItem(`${SYNC_KEY}.syncBase`);
      localStorage.removeItem(`${SYNC_KEY}.syncVersion`);
      if (opts.onSwitch) opts.onSwitch();
    }
    localStorage.setItem(LAST_USER, user.id);
    const sync = TallySync.create({ ...opts, key: SYNC_KEY, transport: transport(user.id) });
    sync.schedule(100);
    return sync;
  }

  /** Notes' photos and videos (media.js), in the person's own folder of the 'tally-media' bucket. */
  const BUCKET = 'tally-media';
  const media = {
    async upload(id, blob) {
      if (!client || !user) return false;
      const { error } = await client.storage.from(BUCKET).upload(`${user.id}/${id}`, blob, { upsert: true, contentType: blob.type || undefined });
      return !error;
    },
    async download(id) {
      if (!client || !user) return null;
      const { data, error } = await client.storage.from(BUCKET).download(`${user.id}/${id}`);
      return error ? null : data;
    },
  };

  window.TallyCloud = {
    available,
    media,
    init,
    user: () => user,
    onChange: (fn) => listeners.push(fn),
    signInWithGoogle,
    signInInPopup,
    signInReturn,
    signOut,
    forgetDevice,
    startSync,
    // For automated tests only (password accounts made in the Supabase dashboard).
    _signInWithPassword: (email, password) => client.auth.signInWithPassword({ email, password }),
  };
})();
