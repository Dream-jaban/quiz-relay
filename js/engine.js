// 게임 규칙. 선생님 화면(TV)에서만 돌고, 정답도 이 안에만 있다. 화면이나 인터넷과는 상관없다
//   - 시간은 모두 '게임 시계'(ms)로 잰다. 멈추면 잠금과 교대 시간도 함께 멈춘다
//   - 문제는 자리를 누를 때 모둠마다 따로 정한다. 옆 모둠의 답을 듣고 쓸 수 없다
//   - 틀린 문제는 세 문제쯤 뒤에 같은 모둠에게 한 번 더 나온다
(function (root) {
  const Quiz = root.Quiz || require('./quiz.js').Quiz;
  const LOCK = 15000, BLOCK = 10000, COUNT = 4000, RETRY = 3, CITY = [4, 1], CAP = [8, 2]; // 봉수대는 본부와 이어져 있을 때만 하나에 1점. 고을과 도성은 [이었을 때, 끊겼을 때]. fx.js의 PT와 같아야 한다
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spread = v => Math.max(...v) - Math.min(...v), cut = (s, n) => [...String(s ?? '').trim()].slice(0, n).join('');

  // ----- 땅 차지하기: 육각형 섬, 모둠마다 본부 하나, 보물 땅 몇 개 -----
  const hexDist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  const landCount = (teams, per) => Math.min(91, Math.max(13, teams * per)) | 1; // 홀수라야 섬이 대칭. 91칸이 넘으면 번호가 너무 작다
  function makeLand(teams, n, R) {
    const all = []; for (let r = -9; r <= 9; r++) for (let q = -16; q <= 16; q++) { const x = Math.sqrt(3) * (q + r / 2), y = 1.5 * r; all.push({ q, r, d: Math.round((x * x / 4.2 + y * y) * 1e6) }); }
    const T = all.sort((a, b) => a.d - b.d || a.r - b.r || a.q - b.q).slice(0, n).sort((a, b) => a.r - b.r || a.q - b.q).map((c, i) => ({ q: c.q, r: c.r, no: i + 1, look: Math.floor(R() * 5) })), at = {};
    T.forEach((t, i) => at[t.q + ',' + t.r] = i); T.forEach(t => t.near = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([a, b]) => at[(t.q + a) + ',' + (t.r + b)]).filter(i => i !== undefined));
    const coast = T.map((_, i) => i).filter(i => T[i].near.length < 6), any = a => a[Math.floor(R() * a.length)]; let base, best = -Infinity;
    for (let k = 0; k < 300; k++) { // 본부: 바닷가에서 서로 고르게 먼 곳
      const p = [any(coast)]; while (p.length < teams) { let top = -1, c = []; for (const i of coast) { const m = Math.min(...p.map(j => hexDist(T[i], T[j]))); if (m > top) { top = m; c = [i]; } else if (m === top) c.push(i); } p.push(any(c)); }
      const gap = p.map((a, i) => Math.min(...p.filter((_, j) => j !== i).map(b => hexDist(T[a], T[b])))), s = Math.min(...gap) * 10 - spread(gap) * 3 - spread(p.map(a => T[a].near.length)) * 2; if (s > best) { best = s; base = p; }
    }
    shuffle(base, R).forEach((i, t) => { T[i].base = true; T[i].team = t; });
    const free = T.map((_, i) => i).filter(i => base.every(b => hexDist(T[i], T[b]) >= 2)), g = Math.min(free.length, Math.max(2, Math.floor(n / 9))); let gold = [], low = Infinity;
    for (let k = 0; k < 400 && g; k++) { // 보물: 어느 모둠에게도 특별히 가깝지 않게
      const p = shuffle(free, R).slice(0, g), near = base.map(b => Math.min(...p.map(i => hexDist(T[b], T[i])))), sum = base.map(b => p.reduce((s, i) => s + 1 / hexDist(T[b], T[i]), 0));
      let s = spread(near) * 3 + spread(sum) * 4; p.forEach((a, i) => p.slice(0, i).forEach(b => { if (hexDist(T[a], T[b]) < 2) s++; })); if (s < low) { low = s; gold = p; }
    }
    gold.forEach(i => T[i].gold = true); return T;
  }

  // ----- 봉수대 잇기: 한 모둠 몫의 자리를 만들고 모둠 수만큼 돌려 놓는다. 어느 모둠이나 고을까지 가는 길이 똑같다 -----
  const NAMES = ['솔고을', '달고을', '샘고을', '밤고을', '갯고을', '돌고을', '들고을', '별고을', '꽃고을', '학고을'];
  // 지도는 두 크기. per: 한 모둠 몫의 봉수대(본부까지), cities: 고을 자리 [본부에서 돌아간 만큼(한 모둠 몫이 1), 가운데에서 먼 정도]
  // 큰 지도의 고을은 8~10개(7모둠만 7개). 6모둠의 .5는 두 모둠이 함께 쓰는 자리라 3개만 생긴다
  const rad = a => 1 + .045 * Math.sin(3 * a + 1) + .035 * Math.sin(5 * a + 2.2) + .02 * Math.sin(9 * a), one = [[.5, .6]], two = [[.25, .56], [.75, .56]]; // 바닷가 모양과 sea는 지도 그림(fire.js)과 같아야 한다
  const MAPS = {
    small: { sea: [628, 500, 548, 352], gap: 72, base: .85, near: .05, wide: .72, per: { 2: 12, 3: 9, 4: 8, 5: 6, 6: 6, 7: 5, 8: 4 }, cities: { 2: two, 3: two, 4: one, 5: one, 6: one, 7: one, 8: one } },
    big: { sea: [628, 502, 570, 370], gap: 66, base: .87, near: .04, wide: .78, mirror: 6, per: { 2: 18, 3: 13, 4: 11, 5: 9, 6: 8, 7: 7, 8: 6 }, cities: { 2: [[.25, .72], [.75, .72], [0, .4], [.5, .44]], 3: [[.5, .74], [.25, .46], [.75, .46]], 4: [[.5, .76], [.12, .45]], 5: [[.5, .76], [.1, .46]], 6: [[.5, .68], [-.24, .47]], 7: one, 8: one } }
  };
  const fireCount = (teams, size) => { const m = MAPS[size]; return { cities: m.cities[teams].reduce((s, [a]) => s + (m.mirror === teams && a === .5 ? teams / 2 : teams), 0), towers: teams * (m.per[teams] - 1) }; };
  const place = ([cx, cy, rx, ry]) => s => { const k = s.r * (1 + (rad(s.a) - 1) * s.r); return [cx + Math.cos(s.a) * rx * k, cy + Math.sin(s.a) * ry * k]; }, flat = s => [Math.cos(s.a) * s.r, Math.sin(s.a) * s.r];
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  function makeFire(teams, R, size = 'big') {
    const M = MAPS[size];
    for (let gap = M.gap; ; gap -= 3) { let out, best = -Infinity; for (let k = 0; k < 24; k++) { const [t, s] = tryFire(teams, M, gap, R); if (t && s > best) { out = t; best = s; } } if (out) return out; }
  }
  function tryFire(teams, M, gap, R) {
    const per = M.per[teams], px = place(M.sea), mirror = M.mirror === teams;
    const step = 2 * Math.PI / teams, from = R() * step, turns = s => Array.from({ length: teams }, (_, k) => ({ a: from + step * k + (mirror && k % 2 ? -1 : 1) * s.a, r: s.r })) /* 큰 지도의 6모둠은 이웃끼리 거울처럼 마주 보게 놓는다. 그래야 고을이 9개여도 공평하다 */, os = [], put = [];
    const add = (s, city) => { const half = city && mirror && s.a === step / 2; os.push({ s, city, half }); turns(s).filter((_, k) => !half || !(k % 2)).forEach(x => put.push([px(x), city ? 14 : 0])); };
    add({ a: 0, r: M.base }); M.cities[teams].forEach(([a, r]) => add({ a: step * a, r }, true));
    let low = 999; const mid = px({ a: 0, r: 0 });
    for (let i = 1; i < per; i++) {
      let top, wide = 0; for (let k = 0; k < 120; k++) {
        const s = { a: (R() - .5) * step, r: Math.sqrt(M.near + R() * M.wide) }, me = turns(s).map(px); let m = 999;
        for (let j = 0; j < teams && m > wide; j++) { m = Math.min(m, far(me[j], mid) - 24); for (const [p, w] of put) m = Math.min(m, far(me[j], p) - w); for (let n = 0; n < j; n++) m = Math.min(m, far(me[j], me[n])); } if (m > wide) { wide = m; top = s; }
      } low = Math.min(low, wide); if (low < gap) return [null, 0]; add(top);
    }
    const ps = [{ a: 0, r: 0 }], T = [{ city: '도성', cap: true, near: [] }]; let n = 0;
    os.forEach((o, i) => turns(o.s).forEach((s, k) => { if (o.half && k % 2) return; ps.push(s); T.push({ near: [], ...(o.city ? { city: NAMES[n++ % 10] } : i === 0 ? { base: true, team: k } : {}) }); }));
    const F = ps.map(flat); // 길은 찌그러지지 않은 원 위에서 재서 모둠마다 같다
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { if (T[i].city && T[j].city || T[i].base && T[j].base) continue; const c = [(F[i][0] + F[j][0]) / 2, (F[i][1] + F[j][1]) / 2], r = far(F[i], F[j]) / 2; if (F.every((p, k) => k === i || k === j || far(p, c) > r * .97)) { T[i].near.push(j); T[j].near.push(i); } }
    T.forEach((t, i) => { const [x, y] = px(ps[i]); t.x = Math.round(x); t.y = Math.round(y); t.no = i; if (!t.city && !t.base && t.near.some(j => T[j].cap)) t.gold = true; }); // 도성 옆 봉수대에는 어려운 문제가 나온다
    const d = steps(T, 1); let s = low / 10; for (let i = 0; i < T.length; i++) { if (T[i].near.length < 2 || d[i] < 0 || T[i].city && d[i] < 2) return [null, 0]; if (T[i].city && !T[i].cap && d[i] === 2) s--; } if (T[1].near.length > 2) s += 2; return [T, s];
  }
  function steps(T, from) { const d = T.map(() => -1), q = [from]; d[from] = 0; for (const i of q) if (!T[i].city) for (const j of T[i].near) if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); } return d; } // 고을은 지나갈 수 없다

  // ----- 설정과 문제 묶음 다듬기 -----
  const oneOf = (v, def, list) => list.includes(v) ? v : def;
  function fixOpt(o = {}) {
    const teams = oneOf(o.teams, 6, [2, 3, 4, 5, 6, 7, 8]), gens = Quiz.pickGens(o.gens);
    return { mode: o.mode === 'fire' ? 'fire' : 'land', teams, names: Array.from({ length: teams }, (_, i) => cut(o.names?.[i], 8) || `${i + 1}모둠`), sizes: Array.from({ length: teams }, (_, i) => oneOf(o.sizes?.[i], 4, [1, 2, 3, 4, 5, 6, 7, 8])), mins: oneOf(o.mins, 8, [4, 6, 8, 10, 12, 15]), turn: oneOf(o.turn, 60, [30, 60, 90, 120]), size: oneOf(o.size, 9, [6, 9, 12]), map: oneOf(o.map, 'big', ['small', 'big']), free: !!o.free, source: o.source === 'set' ? 'set' : 'gen', gens: gens.length ? gens : ['reduce', 'compare', 'add'], set: String(o.set || '') };
  }
  function fixSet(s) { return { id: String(s.id || ''), name: cut(s.name, 40) || '이름 없는 묶음', frac: s.frac !== false, items: (s.items || []).map(x => ({ q: cut(x.q, 400), a: cut(x.a, 100), opts: (x.opts || []).map(o => cut(o, 100)).filter(Boolean).slice(0, 5), note: cut(x.note, 300), hard: !!x.hard })).filter(x => x.q && x.a).slice(0, 300) }; }
  const playable = s => s.items.filter(x => !x.opts.length || x.opts.includes(x.a)).map(x => ({ ...x, frac: s.frac })); // 정답이 보기에 없으면 아무도 맞힐 수 없으니 내지 않는다

  class Game {
    constructor(opt, items, seed, now = Date.now) {
      this.now = now; this.R = rng(seed); if (!opt) return; const o = this.opt = fixOpt(opt); this.items = items || []; // 나온 문제는 pool에 모으고 번호로 가리킨다 (그대로 저장했다가 되살릴 수 있게)
      this.pool = []; this.phase = 'lobby'; this.paused = false; this.base = 0; this.from = 0; this.stat = {}; this.news = ''; this.newsNo = 0;
      this.fire = o.mode === 'fire'; this.tiles = this.fire ? makeFire(o.teams, this.R, o.map) : makeLand(o.teams, landCount(o.teams, o.size), this.R);
      this.own = this.tiles.map(t => t.base ? t.team : -1); this.lock = this.tiles.map(() => 0);
      this.teams = o.names.map((name, i) => ({ name, size: o.sizes[i], open: -1, hold: {}, block: {}, retry: [], deck: [], n: 0, right: 0, wrong: 0, misses: [], lost: 0, cities: [], got: [] })); if (this.fire) this.relink();
    }
    save() { const { now, R, ...x } = this; return JSON.stringify({ ...x, base: this.el(), seed: Math.floor(R() * 2 ** 31) }); }
    // 되살리면 멈춘 채로 시작한다. 선생님이 '다시 시작'을 눌러야 시계가 간다
    static load(s, now = Date.now) { const j = JSON.parse(s), g = new Game(null, null, j.seed, now); delete j.seed; Object.assign(g, j); if (g.phase === 'run') g.paused = true; return g; }
    r(a, b) { return a + Math.floor(this.R() * (b - a + 1)); }
    el() { return this.phase !== 'run' || this.paused ? this.base : this.base + this.now() - this.from; } // 시작 전 셋을 세는 동안은 음수
    dur() { return this.opt.mins * 60000; }
    start() { if (this.phase === 'lobby') { this.phase = 'run'; this.base = -COUNT; this.from = this.now(); } }
    pause(on) { if (this.phase === 'run' && on !== this.paused) { this.base = this.el(); this.paused = on; this.from = this.now(); } }
    tick() { if (this.phase === 'run' && this.el() >= this.dur()) this.finish(); }
    finish() { if (this.phase === 'over') return; this.base = Math.min(this.el(), this.dur()); this.phase = 'over'; this.paused = false; this.teams.forEach(t => t.open = -1); }
    live() { return this.phase === 'over' ? '게임이 끝났어요' : this.phase !== 'run' || this.el() < 0 ? '아직 시작하지 않았어요' : this.paused ? '선생님이 잠깐 멈췄어요' : ''; }
    say(land, fire) { return this.fire ? fire : land; }
    score(t) { if (!this.fire) return this.tiles.reduce((s, x, i) => s + (this.own[i] === t ? x.gold ? 2 : 1 : 0), 0); const m = this.teams[t]; return m.got.reduce((s, i) => s + (this.tiles[i].cap ? CAP : CITY)[m.cities.includes(i) ? 0 : 1], this.towers(t)); }
    towers(t) { return this.tiles.reduce((s, x, i) => s + (this.own[i] === t && this.lives[i] && !x.base ? 1 : 0), 0); } // 본부와 이어진 봉수대만
    touch(t, i) { return this.tiles[i].near.some(j => this.own[j] === t); }
    // 자기 본부 바로 옆의 불은 빼앗기지 않는다. 한 곳을 잃어 모든 길이 한꺼번에 끊기는 일을 막는다
    safe(i) { const o = this.own[i]; return this.fire && o >= 0 && !this.tiles[i].base && this.tiles[i].near.some(j => this.tiles[j].base && this.own[j] === o); }
    // 이 모둠이 지금 누를 수 있는 자리인지. 안 되면 까닭
    can(t, i) {
      const x = this.tiles[i], now = this.el(); if (!x) return '없는 자리예요';
      if (x.city) return '고을에는 옆 봉수대에서 불길이 닿아요'; if (this.own[i] === t) return this.say('이미 우리 모둠 땅이에요', '이미 우리 불이 붙어 있어요'); if (x.base) return '다른 모둠의 본부는 차지할 수 없어요'; if (this.safe(i) && this.free1(t, true)) return '본부 바로 옆 불은 빼앗을 수 없어요';
      if (this.lock[i] > now) return this.say('방금 차지한 땅이라 잠겨 있어요', '방금 불을 붙인 봉수대라 잠겨 있어요'); if (this.teams[t].block[i] > now) return this.say('틀린 땅은 조금 뒤에 다시 누를 수 있어요', '틀린 봉수대는 조금 뒤에 다시 누를 수 있어요');
      if (this.opt.free && !this.fire || this.touch(t, i)) return '';
      // 붙은 자리가 모두 잠겼거나 막혔으면 어디든 고를 수 있다
      return this.free1(t, false) ? this.say('우리 모둠 땅과 붙은 땅만 고를 수 있어요', '우리 불과 길로 이어진 봉수대만 고를 수 있어요') : '';
    }
    // 지금 고를 수 있는 자리가 하나라도 있는지. any: 붙어 있지 않은 자리까지
    free1(t, any) { const now = this.el(); return this.tiles.some((y, j) => this.own[j] !== t && !y.base && !y.city && !this.safe(j) && this.lock[j] <= now && !(this.teams[t].block[j] > now) && (any || this.touch(t, j))); }
    draw(m, hard) {
      m.n++; const k = m.retry.findIndex(a => a.due <= m.n); if (k >= 0) return m.retry.splice(k, 1)[0];
      if (this.opt.source === 'gen') { const g = this.opt.gens; const past = m.past ||= []; let x; // 이 모둠에 이미 낸 문제는 다시 내지 않는다. 남은 것이 거의 없을 때만 다시 나온다
        for (let i = 0; i < 40; i++) { x = Quiz.gen(g[this.r(0, g.length - 1)], (a, b) => this.r(a, b), hard && i < 25); if (!past.some(j => Quiz.text(this.pool[j]) === Quiz.text(x) && String(this.pool[j].opts) === String(x.opts))) break; }
        past.push(this.pool.push(x) - 1); return { it: this.pool.length - 1, tries: 0 }; }
      if (!m.deck.length) m.deck = shuffle(this.items.map((_, i) => i), this.R); const i = m.deck.splice(Math.max(0, m.deck.findIndex(d => !!this.items[d].hard === !!hard)), 1)[0]; // 보물 땅에는 어려운 문제를 먼저
      let p = this.pool.findIndex(x => x.src === i); if (p < 0) { this.pool.push({ ...this.items[i], src: i }); p = this.pool.length - 1; } return { it: p, tries: 0 };
    }
    open(t, i) { const e = this.live() || this.can(t, i); if (e) return e; const m = this.teams[t]; m.hold[i] ??= this.draw(m, !!this.tiles[i].gold); m.open = i; return ''; }
    close(t) { this.teams[t].open = -1; }
    answer(t, text) {
      const e = this.live(); if (e) return { msg: e }; const m = this.teams[t], i = m.open; if (i < 0) return { msg: this.say('먼저 땅을 고르세요', '먼저 봉수대를 고르세요') };
      const a = m.hold[i], it = this.pool[a.it], ok = Quiz.check(it, text);
      if (!ok && !a.near && Quiz.near(it, text)) { a.near = true; return { msg: '거의 맞았어요! 글자를 다시 살펴보세요.' }; } // 문제마다 한 번만 봐준다
      const key = it.kind || '=' + it.q, s = this.stat[key] ??= { it: a.it, try: 0, wrong: 0 }; s.try++; if (!ok) s.wrong++;
      delete m.hold[i]; m.open = -1; const v = { ok, tile: i };
      if (ok) {
        m.right++; m.misses.forEach(x => { if (x.it === a.it) x.fixed = true; }); const was = this.own[i]; this.own[i] = t; this.lock[i] = this.el() + LOCK;
        if (this.fire) this.lit(t, i, was, v); else v.points = this.tiles[i].gold ? 2 : 1;
        this.teams.forEach((o, k) => { if (k !== t && o.open === i) { o.open = -1; o.lost++; } }); return v; // 같은 자리를 풀던 모둠은 닫힌다. 풀던 문제는 남는다
      }
      m.wrong++; m.block[i] = this.el() + BLOCK;
      if (!a.tries) { if (!m.misses.some(x => x.it === a.it)) m.misses.push({ it: a.it }); m.retry.push({ it: a.it, tries: 1, due: m.n + RETRY + 1 }); v.again = true; } else Object.assign(v, { answer: it.a, note: it.note, q: Quiz.text(it), frac: it.frac });
      return v;
    }
    // 본부에서 이어진 불과 불길이 닿은 고을을 다시 센다
    relink() { this.lives = this.tiles.map(() => false); this.teams.forEach((m, t) => { const q = [this.tiles.findIndex(x => x.base && x.team === t)], seen = new Set(q); m.cities = []; for (const i of q) { this.lives[i] = true; for (const j of this.tiles[i].near) if (!seen.has(j) && (this.tiles[j].city || this.own[j] === t)) { seen.add(j); if (this.tiles[j].city) { m.cities.push(j); if (!m.got.includes(j)) m.got.push(j); } else q.push(j); } } }); }
    lit(t, i, was, v) { // own[i]를 이미 바꾼 뒤에 부른다. points는 방금 얻은 봉수대와 다시 이어진 곳까지 더한 점수
      const before = this.teams.map(m => m.cities), pt = this.score(t) - (this.lives[i] ? 1 : 0); this.relink(); v.points = this.score(t) - pt; v.off = !this.lives[i]; const c = this.teams[t].cities.find(x => !before[t].includes(x)), tell = s => { this.newsNo++; this.news = s; };
      if (c !== undefined) { v.city = this.tiles[c].city; tell(`${this.teams[t].name} 불길이 ${v.city}에 닿았어요!`); } else if (was >= 0) { const l = before[was].find(x => !this.teams[was].cities.includes(x)); if (l !== undefined) tell(`${this.teams[was].name}에서 ${this.tiles[l].city} 가는 불길이 끊겼어요`); }
    }
    // ----- 화면에 보낼 모습 -----
    map() { return { mode: this.opt.mode, size: this.opt.map || 'small', dur: this.dur(), turnSec: this.opt.turn, tiles: this.tiles.map(({ near, team, ...t }) => t), roads: this.fire ? this.tiles.flatMap((t, i) => t.near.filter(j => i < j).map(j => [i, j])) : [] }; }
    view(on = () => true) {
      const e = this.el(), run = this.phase === 'run', v = { phase: this.paused ? 'pause' : this.phase, own: this.own, lock: this.lock.map(x => run && x > e ? 1 : 0), teams: this.teams.map((m, i) => ({ name: m.name, size: m.size, score: this.score(i), right: m.right, open: m.open, on: !!on(i), towers: this.fire ? this.towers(i) : 0, cities: m.cities, got: m.got })) };
      if (this.fire) Object.assign(v, { live: this.lives.map(Number), news: this.news, newsNo: this.newsNo });
      if (this.phase === 'over') v.review = Object.values(this.stat).filter(s => s.wrong).sort((a, b) => b.wrong / b.try - a.wrong / a.try).slice(0, 8).map(s => { const it = this.pool[s.it]; return { try: s.try, wrong: s.wrong, ...(it.kind ? { kind: it.kind } : { q: it.q, a: it.a, frac: it.frac }) }; }); // 어느 모둠이 틀렸는지는 넣지 않는다
      return v;
    }
    mine(t) {
      const m = this.teams[t], e = this.el(), v = { team: t, lost: m.lost, block: Object.fromEntries(Object.entries(m.block).filter(([, u]) => u > e).map(([i]) => [i, 1])), can: this.live() ? [] : this.tiles.map((_, i) => i).filter(i => !this.can(t, i)) };
      if (m.open >= 0) { const a = m.hold[m.open], it = this.pool[a.it], [mode, unit] = Quiz.mode(it); v.ask = { tile: m.open, n: m.n, q: it.q, opts: it.opts, tap: it.tap, L: it.L, B: it.B, mode, unit, frac: !!it.frac, retry: a.tries > 0 }; }
      if (this.phase === 'over') { v.right = m.right; v.misses = m.misses.map(x => { const it = this.pool[x.it]; return { q: Quiz.text(it), a: it.a, note: it.note, frac: !!it.frac, fixed: !!x.fixed }; }); } return v;
    }
  }
  root.Engine = { Game, fixOpt, fixSet, playable, makeLand, makeFire, landCount, steps, hexDist, rng, MAPS, rad, fireCount, LOCK, COUNT };
})(typeof window === 'undefined' ? module.exports : window);
