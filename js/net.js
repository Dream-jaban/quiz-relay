// 기기끼리 잇기: Firebase 실시간 데이터베이스, 또는 연습 모드(같은 브라우저의 탭끼리, localStorage)
// 값은 모두 글자·숫자로만 넣는다. 배열을 그대로 넣으면 Firebase가 빈칸을 지운다
const Net = (() => {
  let mode = null, uid = null, offset = 0, db = null; const KEY = 'relay-demo/', subs = new Set();
  const tree = () => { const t = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(KEY)) t[k.slice(KEY.length)] = JSON.parse(localStorage.getItem(k)); } return t; }; // 자리마다 따로 저장해야 여러 탭이 함께 써도 서로 지우지 않는다
  const under = (t, p) => { if (p in t) return t[p]; const o = {}; for (const k in t) if (k.startsWith(p + '/')) o[k.slice(p.length + 1).split('/')[0]] = k.split('/').length === p.split('/').length + 1 ? t[k] : true; return Object.keys(o).length ? o : null; };
  const fire = () => { const t = tree(); subs.forEach(s => { const x = JSON.stringify(under(t, s.path)); if (x !== s.last) { s.last = x; s.cb(JSON.parse(x)); } }); };
  async function init() {
    const cfg = window.FIREBASE_CONFIG || {};
    if (!new URLSearchParams(location.search).has('demo') && cfg.apiKey && cfg.databaseURL) {
      firebase.initializeApp(cfg); await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL); uid = (await firebase.auth().signInAnonymously()).user.uid;
      db = firebase.database(); db.ref('.info/serverTimeOffset').on('value', s => offset = s.val() || 0); mode = 'firebase';
    } else {
      try { uid = sessionStorage.getItem('relay-demo-uid') || 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('relay-demo-uid', uid); } catch (e) { uid = 'u' + Math.random().toString(36).slice(2, 10); }
      addEventListener('storage', e => { if (!e.key || e.key.startsWith(KEY)) fire(); }); mode = 'demo';
    }
  }
  // 여러 곳을 한꺼번에 쓴다. 값이 null이면 지운다 (연습 모드에서는 그 아래까지)
  async function update(path, u) {
    if (mode === 'firebase') return db.ref(path).update(u);
    for (const [k, v] of Object.entries(u)) { const p = path + '/' + k; if (v === null) { for (const x in tree()) if (x === p || x.startsWith(p + '/')) localStorage.removeItem(KEY + x); } else localStorage.setItem(KEY + p, JSON.stringify(v)); } setTimeout(fire, 0);
  }
  const get = async path => mode === 'firebase' ? (await db.ref(path).get()).val() : under(tree(), path);
  function on(path, cb, fail) { if (mode === 'firebase') { const r = db.ref(path), h = r.on('value', s => cb(s.val()), e => fail && fail(e)); return () => r.off('value', h); } const s = { path, cb }; subs.add(s); setTimeout(fire, 0); return () => subs.delete(s); }
  // 이 기기가 켜져 있다는 표시. 연결이 끊기면 서버가 지운다
  function here(path, key) {
    if (mode === 'firebase') db.ref('.info/connected').on('value', async s => { if (!s.val()) return; const r = db.ref(path + '/' + key); try { await r.onDisconnect().remove(); await r.set(true); } catch (e) { } });
    else { update(path, { [key]: true }); addEventListener('pagehide', () => update(path, { [key]: null })); }
  }
  const linked = cb => { if (mode === 'firebase') db.ref('.info/connected').on('value', s => cb(!!s.val())); };
  return { init, update, get, on, here, linked, now: () => Date.now() + offset, get uid() { return uid; }, get mode() { return mode; } };
})();
