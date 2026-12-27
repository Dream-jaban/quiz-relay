// 모둠 기기가 하는 일: 방의 모습을 받아 합치고, 누른 것을 TV 화면에 보낸다. 정답은 받지 않는다
const Guest = (() => {
  const code = (new URLSearchParams(location.search).get('room') || '').replace(/\D/g, '').slice(0, 5), root = 'rooms/' + code; let map = null, view = null, mine = null, wait = null, last = 0, cb, soon, prev = null;
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  function whole() { if (!map || !view || map.gid !== view.gid) return null; const c = view.clock, me = mine && mine.gid === view.gid ? mine.me : null; if (view.phase === 'over' && me && !me.misses) return prev; /* 끝난 소식이 내 소식보다 먼저 온 때 */ return prev = { ...map, ...view, el: c.el + (view.phase === 'run' ? Net.now() - c.at : 0), me: me || undefined }; }
  let told = ''; const note = () => { const s = mine?.note || '', x = s !== told ? s : ''; told = s; return x; };
  // 지도, 모습, 내 소식이 따로 도착해도 한 번만 그린다
  function change() { clearTimeout(soon); soon = setTimeout(() => { if (wait && mine && mine.n >= wait.n) { const w = wait, v = whole(); wait = null; clearTimeout(w.t); w.r(mine.taken ? { taken: true } : v ? { ...v, msg: mine.msg, verdict: mine.verdict } : { phase: 'none', wait: true }); return; } const v = whole(); cb(v ? { ...v, msg: note() } : { phase: 'none', wait: !!map }); }, 0); }
  function send(act, x = {}) {
    return new Promise(r => {
      const n = last = Math.max(last + 1, Date.now()), m = { n, do: act }; if (act === 'join') { m.a = String(x.team); if (x.force) m.force = 1; } if (x.tile !== undefined) m.tile = x.tile; if (x.a !== undefined) m.a = x.a;
      wait = { n, r, t: setTimeout(() => { wait = null; r({ error: '교실 TV 화면이 대답하지 않아요. 잠시 뒤 다시 눌러 주세요.' }); }, 6000) };
      Net.update(root + '/act', { [Net.uid]: JSON.stringify(m) }).catch(() => { if (wait?.n === n) { clearTimeout(wait.t); wait = null; r({ error: '보내지 못했어요. 방 번호를 다시 확인해 주세요.' }); } });
    });
  }
  async function start(f, say) {
    cb = f; cb({ phase: 'none', wait: true }); if (code.length < 5) return cb({ phase: 'none' });
    try { await Net.init(); } catch (e) { console.error(e); return say('인터넷에 연결하지 못했어요. 와이파이를 확인하고 새로 고쳐 주세요.'); }
    let was = true; Net.linked(ok => { if (!ok && was === 'on') say('인터넷 연결이 끊겼어요. 다시 잇는 중이에요.'); if (ok) was = 'on'; });
    Net.on(root + '/pub/map', s => { map = parse(s); if (map && !['land', 'fire'].includes(map.mode)) map = null; /* 같은 Firebase를 쓰는 팔도 유람의 방 */ change(); if (map && !start.in) { start.in = true; Net.here(root + '/here', Net.uid); } if (!map) start.in = false; }); Net.on(root + '/pub/view', s => { view = parse(s); change(); }); Net.on(root + '/to/' + Net.uid, s => { mine = parse(s); change(); });
  }
  return { start, send };
})();
