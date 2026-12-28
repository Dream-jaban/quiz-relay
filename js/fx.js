// 지도에서 일어나는 일을 움직임으로 보여 준다: 땅 뒤집기, 불길이 번지고 꺼지는 모습
//   지도는 소식이 올 때마다 통째로 다시 그리므로, 하던 움직임을 적어 두었다가 새 지도에 이어서 건다
const FX = (() => {
  const PT = x => x.cap ? [8, 2] : [4, 1]; // [이었을 때, 끊겼을 때] 점수. engine.js의 CITY, CAP과 같아야 한다
  let last = null, list = []; const now = () => performance.now();
  // at, dur는 밀리초. sel은 지도에 있는 것, html은 잠깐 나왔다 사라지는 것. pre: 제 차례가 되기 전에도 보인다(사라질 것들)
  const move = (sel, at, dur, kf, easing = 'ease-out') => list.push({ t0: now(), sel, at, dur, kf, easing }), ghost = (html, at, dur, kf, easing = 'ease-out', x = 0, y = 0, pre = false) => list.push({ t0: now(), html, at, dur, kf, easing, x, y, pre });
  const word = (x, y, s, color, at, size = 40) => ghost(`<text y="0" font-size="${size}" fill="${color}" stroke="#fffaf0" stroke-width="${size * .22}" stroke-linejoin="round" paint-order="stroke">${s}</text>`, at, 1300, [{ transform: 'translateY(10px) scale(.4)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.15)', opacity: 1, offset: .16 }, { transform: 'translateY(-20px)', opacity: 1, offset: .7 }, { transform: 'translateY(-46px)', opacity: 0 }], 'linear', x, y);
  const bump = (t, at) => move(`[data-pt="${t}"]`, at, 500, [{ transform: 'none' }, { transform: 'scale(1.45)', offset: .35 }, { transform: 'none' }]);

  // 지도를 새로 그리기 바로 전에 부른다. 새로 이은 고을이 있으면 'city', 바뀐 곳이 있으면 'own'을 돌려준다
  function change(v) {
    const was = last; last = { gid: v.gid, own: v.own.slice(), live: v.live?.slice(), teams: v.teams.map(t => ({ score: t.score, cities: [...t.cities || []], got: [...t.got || []] })) };
    if (!was || was.gid !== v.gid || was.own.length !== v.own.length) { list = []; return ''; } const diff = v.own.map((o, i) => o !== was.own[i] ? i : -1).filter(i => i >= 0); if (!diff.length) return ''; if (still.matches) return v.mode === 'fire' && v.teams.some((m, t) => m.cities.some(c => !was.teams[t].cities.includes(c))) ? 'city' : 'own';
    return v.mode === 'fire' ? fire(v, was, diff) : land(v, was, diff);
  }
  function land(v, was, diff) {
    for (const i of diff) {
      const old = document.querySelector(`[data-l="${i}"]`), t = v.own[i], up = 'translateY(-20px)'; if (!old) continue; const [x, y] = old.parentNode.getAttribute('transform').match(/[\d.-]+/g).map(Number), s = +old.dataset.s, hex = old.querySelector('.top').getAttribute('points');
      ghost(`<g class="flip">${old.innerHTML}</g>`, 0, 230, [{ transform: 'none' }, { transform: `${up} scaleY(.03)` }], 'ease-in', x, y); move(`[data-l="${i}"]`, 0, 520, [{ transform: up + ' scaleY(0)', opacity: 0 }, { transform: up + ' scaleY(0)', opacity: 0, offset: .43 }, { transform: up + ' scaleY(.03)', opacity: 1, offset: .44, easing: 'ease-out' }, { transform: 'translateY(-12px) scaleY(1.06)', offset: .8 }, { transform: 'none', opacity: 1 }], 'linear');
      ghost(`<polygon points="${hex}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>`, 430, 520, [{ transform: 'scale(1)', opacity: .95 }, { transform: 'scale(1.55)', opacity: 0 }], 'ease-out', x, y);
      move(`[data-l="${i}"] .lk`, 560, 260, [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: .7 }, { transform: 'none' }]); word(x, y - s * .5, v.tiles[i].gold ? '+2점' : '+1점', '#3d2418', 430); bump(t, 430);
    } return 'own';
  }
  // ----- 봉수대 -----
  const lit = (v, own, live, [a, b]) => { const A = v.tiles[a], B = v.tiles[b], t = A.city ? own[b] : B.city ? own[a] : own[a] === own[b] ? own[a] : -1; return t >= 0 && (A.city || live[a]) && (B.city || live[b]) ? t : -1; };
  function fire(v, was, diff) {
    const T = v.tiles, near = T.map(() => []); v.roads.forEach(([a, b]) => { near[a].push(b); near[b].push(a); }); let out = 'own';
    const walk = (from, ok) => { const d = T.map(() => -1), q = [...from]; q.forEach(i => d[i] = 0); for (const i of q) for (const j of near[i]) if (d[j] < 0 && ok(j)) { d[j] = d[i] + 1; q.push(j); } return d; };
    v.teams.forEach((m, t) => {
      const on = i => v.own[i] === t && v.live[i], had = i => was.own[i] === t && was.live[i], C = FIRE.color(t);
      // 번지는 불: 이미 타던 곳에서 가까운 차례대로
      const d = walk(T.map((_, i) => i).filter(i => on(i) && had(i)), on), far = Math.max(0, ...T.map((_, i) => on(i) && !had(i) ? d[i] : 0)), S = Math.min(360, 1500 / (far + 1));
      T.forEach((x, i) => { if (!on(i) || had(i)) return; const at = d[i] * S; move(`[data-f="${i}"]`, at, 480, [{ transform: 'scale(0)' }, { transform: 'scale(1.7,1.9)', offset: .4 }, { transform: 'scale(.9)', offset: .75 }, { transform: 'none' }]); flash(x, at, 34); if (was.own[i] !== t) move(`[data-k="${i}"]`, at, 300, [{ transform: 'scale(0)' }, { transform: 'none' }]); });
      T.forEach((x, i) => { if (!on(i) || had(i) || x.base) return; const at = Math.max(0, d[i]) * S; word(x.x + 30, x.y - 22, '+1', C, at, 22); bump(t, at); }); // 새로 얻은 곳과 다시 이어진 곳
      const hit = {}; for (const r of v.roads) {
        if (lit(v, v.own, v.live, r) !== t || lit(v, was.own, was.live, r) === t) continue; let [a, b] = r; const D = i => T[i].city ? 999 : d[i]; if (D(a) > D(b)) [a, b] = [b, a]; const at = d[a] * S, key = r.join('-');
        move(`[data-r="${key}"] .ln`, at, S, [{ strokeDasharray: '1 1', strokeDashoffset: a === r[0] ? 1 : -1, opacity: 0 }, { opacity: 1, offset: .02 }, { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 }], 'linear'); move(`[data-r="${key}"] .flow`, at + S, 400, [{ opacity: 0 }, { opacity: 1 }]);
        const pts = FIRE.curve(v, r, 8); if (a !== r[0]) pts.reverse(); ghost('<circle r="20" fill="url(#glow)"/><circle r="6.500" fill="#fff6cf"/>', at, S, pts.map(p => ({ transform: `translate(${p[0]}px,${p[1]}px)`, opacity: 1 })), 'linear'); if (T[b].city) hit[b] = Math.min(hit[b] ?? 1e9, at + S);
      }
      for (const c of m.cities) if (!was.teams[t].cities.includes(c)) {
        const x = T[c], at = hit[c] ?? 0; out = 'city'; if (!was.teams.some(o => o.cities.includes(c))) move(`[data-c="${c}"] .cg`, at, 400, [{ opacity: 0 }, { opacity: 1 }]); flash(x, at, x.cap ? 90 : 72); move(`[data-c="${c}"]`, at, 620, [{ transform: 'none' }, { transform: 'scale(1.28)', offset: .3 }, { transform: 'scale(.96)', offset: .65 }, { transform: 'none' }]); move(`[data-w="${c}-${t}"]`, at, 380, [{ transform: 'scale(0)' }, { transform: 'scale(1.6)', offset: .6 }, { transform: 'none' }]);
        ghost(`<circle r="${x.cap ? 46 : 36}" fill="none" stroke="${C}" stroke-width="7"/>`, at, 750, [{ transform: 'none', opacity: 1 }, { transform: 'scale(2.1)', opacity: 0 }], 'ease-out', x.x, x.y); word(x.x, x.y - (x.cap ? 58 : 48), `+${PT(x)[0] - (was.teams[t].got.includes(c) ? PT(x)[1] : 0)}점`, C, at); bump(t, at);
      }
      // 꺼지는 불: 빼앗긴 곳에서 가까운 차례대로
      const gone = i => had(i) && !on(i); if (!T.some((_, i) => gone(i))) return; const e = walk(diff.filter(i => gone(i)), gone), Q = Math.min(230, 1100 / Math.max(1, ...e)), end = i => Math.max(0, e[i]) * Q;
      T.forEach((x, i) => { if (!gone(i)) return; word(x.x - 30, x.y - 22, '-1', '#5b5048', end(i), 22); ghost(FIRE.flame(C, 1), end(i), 380, [{ transform: 'translateY(-5px)', opacity: 1 }, { transform: 'translateY(-5px) scale(1.15,.6)', offset: .5, opacity: 1 }, { transform: 'translateY(0) scale(.2,0)', opacity: 0 }], 'ease-in', x.x, x.y, true); if (v.own[i] === t) move(`[data-m="${i}"]`, end(i), 900, [{ transform: 'translateY(14px) scale(.6)', opacity: 0 }, { opacity: 0, transform: 'translateY(14px) scale(.6)', offset: .3 }, { transform: 'none', opacity: .6 }]); });
      for (const r of v.roads) if (lit(v, was.own, was.live, r) === t && lit(v, v.own, v.live, r) !== t) { const [a, b] = r, at = Math.min(...[a, b].filter(i => gone(i)).map(end)); ghost(FIRE.line(v, r, C), at, 420, [{ opacity: 1 }, { opacity: 0 }], 'linear', 0, 0, true); move(`[data-r="${r.join('-')}"].cut`, at, 420, [{ opacity: 0 }, { opacity: 1 }]); }
      for (const c of was.teams[t].cities) if (!m.cities.includes(c)) { const x = T[c], at = Math.min(...near[c].filter(gone).map(end)) + 200; ghost(FIRE.chip(t), at, 700, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(34px) rotate(25deg)', opacity: 0 }], 'ease-in', x.x, x.y + (x.cap ? 50 : 40), true); word(x.x, x.y - (x.cap ? 58 : 48), `-${PT(x)[0] - PT(x)[1]}점`, '#5b5048', at); }
    }); return out;
  }
  const flash = (x, at, r) => ghost(`<circle r="${r}" fill="url(#glow)"/>`, at, 620, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 1, offset: .3 }, { transform: 'scale(1.9)', opacity: 0 }], 'ease-out', x.x, x.y);

  // 지도를 새로 그린 바로 뒤에 부른다
  function apply() {
    const t = now(); list = list.filter(f => t - f.t0 < f.at + f.dur); const layer = document.querySelector('svg.map .fxl'); if (!list.length || !layer) return;
    for (const f of list) {
      const opt = { delay: f.at - (t - f.t0), duration: Math.max(1, f.dur), easing: f.easing, fill: 'backwards' };
      if (!f.html) { document.querySelectorAll(f.sel).forEach(e => e.animate(f.kf, opt)); continue; }
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('transform', `translate(${f.x} ${f.y})`); g.innerHTML = `<g>${f.html}</g>`; layer.append(g);
      const a = g.firstChild.animate(f.kf, { ...opt, fill: 'both' }); a.onfinish = () => g.remove(); if (!f.pre && opt.delay > 0) { g.style.visibility = 'hidden'; setTimeout(() => g.style.visibility = '', opt.delay); }
    }
  }
  return { change, apply };
})();
