// 교실 TV 화면이 하는 일: 방을 만들고, 모둠 기기가 보낸 일을 처리하고, 바뀐 모습만 돌려준다
// 정답은 이 창에만 있다. 창을 새로 고쳐도 이어진다 (relay-host)
const Host = (() => {
  const TTL = 12 * 3600e3; let g = null, code = '', gid = '', seats = [], seen = {}, here = {}, sent = {}, box = {}, cb, clock = null, ck = '', offs = [], quiet = false;
  const root = () => 'rooms/' + code, base = () => location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), demo = () => Net.mode === 'demo' ? '&demo=1' : '';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const keep = () => { try { g ? localStorage.setItem('relay-host', JSON.stringify({ code, gid, seats, seen, at: Date.now(), game: g.save() })) : localStorage.removeItem('relay-host'); } catch (e) { } };
  const status = off => { const v = g && g.view(t => here[seats[t]]); try { localStorage.setItem('relay-status', JSON.stringify({ at: off ? 0 : Date.now(), code, phase: v ? v.phase : 'none', teams: v?.teams.map(t => ({ name: t.name, on: t.on })) })); } catch (e) { } };
  function shape() { // 화면에 그릴 모습. 시계는 멈추거나 다시 갈 때만 새로 적는다
    const v = g.view(t => here[seats[t]]), k = gid + v.phase; if (k !== ck) { ck = k; clock = { el: g.el(), at: Net.now() }; } return { gid, code, ...v, clock, vol: Sound.saved().kid, still: still.saved() };
  }
  function push() {
    if (!g || quiet) return; const u = {}, v = shape(), put = (k, x) => { x = JSON.stringify(x); if (sent[k] !== x) { sent[k] = x; u[k] = x; } };
    put('pub/map', { gid, ...g.map() }); put('pub/view', v); seats.forEach((id, t) => { if (id && t < g.teams.length) put('to/' + id, { gid, ...box[id], me: g.mine(t) }); });
    for (const id in box) if (!seats.includes(id)) put('to/' + id, { gid, ...box[id], me: null });
    if (Object.keys(u).length) Net.update(root(), u).catch(() => { for (const k in u) delete sent[k]; }); show(v);
  }
  function show(v = shape()) { const m = g.map(); cb({ ...m, ...v, el: g.el(), teams: v.teams.map(t => ({ ...t, runner: Math.floor(Math.max(0, Math.min(g.el(), m.dur - 1)) / m.turnSec / 1000) % t.size + 1 })) }); }
  function act(id, a) {
    if (!g || !(a.n > (seen[id] || 0))) return; seen[id] = a.n; const t = seats.indexOf(id), r = { n: a.n }, x = a.a ? String(a.a) : ''; g.tick();
    if (a.do === 'join') { const k = +x; if (!(k >= 0 && k < g.teams.length)) r.msg = '없는 모둠이에요'; else if (seats[k] && seats[k] !== id && here[seats[k]] && !a.force) r.taken = true; else { if (t >= 0) seats[t] = null; const was = seats[k]; if (was && was !== id) box[was] = { note: '다른 기기가 우리 모둠으로 들어왔어요' }; seats[k] = id; } }
    else if (t < 0) r.msg = '모둠을 먼저 골라 주세요'; else if (a.do === 'leave') seats[t] = null; else if (a.do === 'open') r.msg = g.open(t, +a.tile); else if (a.do === 'close') g.close(t);
    else if (a.do === 'answer') { if (g.teams[t].open !== +a.tile) r.msg = g.say('다른 땅을 골라 주세요', '다른 봉수대를 골라 주세요'); else { const z = g.answer(t, x); z.msg ? r.msg = z.msg : r.verdict = z; } }
    if (!r.msg) delete r.msg; box[id] = r; keep(); push();
  }
  function listen() { offs.forEach(f => f()); offs = [Net.on(root() + '/act', v => { for (const id in v || {}) { let a; try { a = JSON.parse(v[id]); } catch (e) { continue; } if (a && typeof a === 'object') act(id, a); } }), Net.on(root() + '/here', v => { here = v || {}; push(); status(); })]; }
  async function room() { // 새 방. 이 컴퓨터가 만들고 닫지 않은 방은 이때 치운다
    for (const c of read('relay-rooms') || []) await Net.update('rooms', { [c]: null }).catch(() => { });
    for (let k = 0; k < 20; k++) {
      const c = String(10000 + Math.floor(Math.random() * 90000)), m = await Net.get('rooms/' + c + '/meta'); if (m) { if (!(m.createdAt < Net.now() - TTL - 60000)) continue; await Net.update('rooms', { [c]: null }); } // 주인 없이 12시간이 지난 방은 누구나 치울 수 있다
      await Net.update('rooms/' + c, { 'meta/hostUid': Net.uid, 'meta/createdAt': Net.now() }); code = c; localStorage.setItem('relay-rooms', JSON.stringify([c])); return;
    }
    throw Error('방을 만들지 못했어요');
  }
  // 새 게임을 기다리는 화면으로. 들어와 있던 모둠은 그대로 남는다. 끝난 뒤 '처음으로'를 누르면 같은 설정으로 부른다
  function fresh(opt, items, id) { g = new Engine.Game(opt, items, Math.floor(Math.random() * 2 ** 31)); gid = String(id); seats = seats.slice(0, g.teams.length); box = {}; sent = {}; ck = ''; keep(); push(); status(); }
  let making = false;
  async function next() { // 선생님 화면에서 준비한 게임을 시작한다. 방이 이미 있으면 그 방에서 이어 해서 모둠이 다시 들어오지 않아도 된다
    const n = read('relay-next'); if (!n || making) return !!n; making = true; try { if (!code) { await room(); listen(); } localStorage.removeItem('relay-next'); fresh(n.opt, n.items, n.id); } finally { making = false; } return true;
  }
  async function shut() { const c = code; offs.forEach(f => f()); offs = []; g = null; code = ''; seats = []; seen = {}; sent = {}; box = {}; here = {}; keep(); status(); cb({ phase: 'none' }); if (c) await Net.update('rooms', { [c]: null }); }
  const fail = e => { console.error(e); cb({ phase: 'none', msg: '방을 만들지 못했어요. 인터넷 연결과 Firebase 설정을 확인해 주세요.' }); };
  async function start(f) {
    cb = f; cb({ phase: 'none', msg: '연결하는 중이에요.' });
    // TV 화면을 두 창에서 열면 같은 일을 두 번 처리하게 되므로 한 창만 쓴다
    if (navigator.locks) { const ok = await new Promise(r => navigator.locks.request('relay-tv', { ifAvailable: true }, l => { r(!!l); return l && new Promise(() => { }); })); if (!ok) return cb({ phase: 'none', msg: '교실 TV 화면이 다른 창에 이미 열려 있어요. 그 창을 써 주세요.' }); }
    try {
      await Net.init(); const s = read('relay-host'); if (s && Date.now() - s.at < TTL && await Net.get('rooms/' + s.code + '/meta/hostUid') === Net.uid) { code = s.code; gid = s.gid; seats = s.seats; seen = s.seen; g = Engine.Game.load(s.game); listen(); }
      if (!await next()) g ? push() : cb({ phase: 'none' });
    } catch (e) { return fail(e); }
    addEventListener('storage', e => { if (e.key === 'relay-next' && e.newValue) next().catch(fail); if (e.key === 'game-vol') { Sound.vol = Sound.saved().tv; if (g) push(); } if (e.key === 'game-still') { still.use(still.saved()); if (g) push(); } if (e.key === 'relay-cmd' && e.newValue) shut(); });
    addEventListener('pagehide', () => { keep(); status(true); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    let k = 0; status(); setInterval(() => { if (g) { g.tick(); push(); } if (++k % 8 === 0) { status(); if (g?.phase === 'run') keep(); } }, 250);
    Net.linked(ok => { if (ok) sent = {}; else if (g) say('인터넷 연결이 끊겼어요. 다시 잇는 중이에요.'); });
  }
  return { start, url: () => `${base()}play.html?room=${code}${demo()}`, site: () => base().replace(/^https?:\/\//, '').replace(/\/$/, ''), ctl(d) { if (!g) return; if (d === 'start') g.start(); else if (d === 'pause') g.pause(true); else if (d === 'go') g.pause(false); else if (d === 'end') g.finish(); else if (d === 'home' && g.phase === 'over') return fresh(g.opt, g.items, Date.now()); keep(); push(); status(); }, get code() { return code; } };
})();
