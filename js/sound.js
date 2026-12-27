// 소리 파일(snd/)을 트는 곳. quiz-relay와 yuram의 것이 같아야 한다. ac는 common.js에 있다
const Sound = (() => {
  const LOOP = { yuram: 65.28, fire: 54.72, land: 36.92306122448979 }, SIZE = [0, .5, 1, 1.8], NAME = ['꺼짐', '작게', '보통', '크게'], bufs = {}, asked = {}; let level = 2, now = null;
  try { level = +(localStorage.getItem('game-music') ?? 2); if (!(level in SIZE)) level = 2; } catch (e) { }
  // 효과음 크기 0~100. 50이 원래 크기. 선생님 화면에서 정해 이 브라우저에 두고(game-vol), 학생 기기 것은 TV가 방에 적어 보낸다
  let vol = 50, out = null, saved = { tv: 50, kid: 50 }; const fit = x => Number.isFinite(+x) ? Math.max(0, Math.min(100, Math.round(+x))) : 50;
  const gain = () => vol <= 50 ? (vol / 50) ** 2 : vol / 50, read = () => { try { const j = JSON.parse(localStorage.getItem('game-vol')); if (j) saved = { tv: fit(j.tv), kid: fit(j.kid), was: j.was }; } catch (e) { } return saved; };
  function save(k, x) { read(); if (k === 'tv' && saved.tv) saved.was = saved.tv; saved[k] = fit(x); try { localStorage.setItem('game-vol', JSON.stringify(saved)); } catch (e) { } }
  // 효과음이 지나가는 곳. 크게 키워도 찢어지지 않게 눌러 준다
  function sink() { if (!out) { out = ac.createGain(); const c = ac.createDynamicsCompressor(), z = ac.createGain(); c.threshold.value = -3; c.knee.value = 0; c.ratio.value = 20; c.attack.value = .002; c.release.value = .1; z.gain.value = .82; /* 누르개가 저절로 키우는 만큼 되돌린다 */ out.connect(c).connect(z).connect(ac.destination); } out.gain.value = gain(); return out; }
  const ctx = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => { }); } catch (e) { } return ac; };
  // 브라우저는 화면을 한 번 누른 뒤에만 소리를 낸다
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, ctx, true);
  function load(...l) { for (const k of l) { if (asked[k]) continue; asked[k] = true; fetch(`snd/${k}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => { if (!ctx()) no(); else ac.decodeAudioData(a, ok, no); })).then(b => bufs[k] = b).catch(() => { setTimeout(() => asked[k] = false, 10000); }); } }
  // 틀었거나 틀 필요가 없으면 true. 아직 못 받은 소리면 false를 돌려주어 짧은 소리로 대신하게 한다
  function play(k) {
    if (!vol) return true; if (!bufs[k]) { load(k); return false; } const t = performance.now(), go = () => { const s = ac.createBufferSource(); s.buffer = bufs[k]; s.connect(sink()); s.start(); };
    if (ac.state === 'running') go(); else ac.resume().then(() => performance.now() - t < 400 && go()).catch(() => { }); return true; // 막혀 있던 소리가 나중에 한꺼번에 나지 않게 한다
  }
  // 배경음악. TV가 0.2초마다 부른다. name이 없으면 멈춘다. 파일 앞뒤가 조금 겹쳐 있어 가운데만 되풀이한다
  function music(name, vol = 1) {
    const v = SIZE[level] * vol; if (!v) name = null; if (now && now.name !== name) { const o = now; now = null; o.g.gain.setTargetAtTime(0, ac.currentTime, .25); o.s.stop(ac.currentTime + 1.5); }
    if (!name) return; if (!bufs['bgm_' + name]) return load('bgm_' + name); if (ac.state !== 'running') return;
    if (!now) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bufs['bgm_' + name]; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + LOOP[name]; g.gain.value = 0; s.connect(g).connect(ac.destination); s.start(0, .1); now = { name, s, g }; }
    if (now.v !== v) { now.v = v; now.g.gain.setTargetAtTime(v, ac.currentTime, .3); }
  }
  function turn() { level = (level + 1) % 4; try { localStorage.setItem('game-music', level); } catch (e) { } }
  return { sink, saved: read, save, set vol(x) { vol = fit(x); if (out) out.gain.value = gain(); }, get vol() { return vol; }, mute() { read(); save('tv', saved.tv ? 0 : saved.was || 50); vol = saved.tv; }, load, play, music, turn, label: () => '배경음악 ' + NAME[level], get playing() { return now?.name || ''; }, get ready() { return Object.keys(bufs); } };
})();
