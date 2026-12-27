// 소리 파일(snd/)을 트는 곳. quiz-relay와 yuram의 것이 같아야 한다. ac와 soundOn은 common.js에 있다
const Sound = (() => {
  const LOOP = { yuram: 65.28, fire: 54.72, land: 36.92306122448979 }, SIZE = [0, .5, 1, 1.8], NAME = ['꺼짐', '작게', '보통', '크게'], bufs = {}, asked = {}; let level = 2, now = null;
  try { level = +(localStorage.getItem('game-music') ?? 2); if (!(level in SIZE)) level = 2; } catch (e) { }
  const ctx = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => { }); } catch (e) { } return ac; };
  // 브라우저는 화면을 한 번 누른 뒤에만 소리를 낸다
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, ctx, true);
  function load(...l) { for (const k of l) { if (asked[k]) continue; asked[k] = true; fetch(`snd/${k}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => { if (!ctx()) no(); else ac.decodeAudioData(a, ok, no); })).then(b => bufs[k] = b).catch(() => { setTimeout(() => asked[k] = false, 10000); }); } }
  // 틀었거나 틀 필요가 없으면 true. 아직 못 받은 소리면 false를 돌려주어 짧은 소리로 대신하게 한다
  function play(k) {
    if (!soundOn) return true; if (!bufs[k]) { load(k); return false; } const t = performance.now(), go = () => { const s = ac.createBufferSource(); s.buffer = bufs[k]; s.connect(ac.destination); s.start(); };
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
  return { load, play, music, turn, label: () => '배경음악 ' + NAME[level], get playing() { return now?.name || ''; }, get ready() { return Object.keys(bufs); } };
})();
