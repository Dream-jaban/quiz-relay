// 화면들이 함께 쓰는 것: 글자·분수, 섬 그림, 소리, QR
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const two = n => String(n).padStart(2, '0'), clockText = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${two(s % 60)}`; };
const NUM = '①②③④⑤';
// '2 1/3', '□/20'을 세로 분수로
// 문제 글 끝의 [[그림{…}]]을 그림으로. p 색칠한 도형, b 하얀 도형, o 선, d 점선, r 빨간 선, l 옅은 선, g 모눈, c 빨간 점, a 각, t 글자, m 길이를 잰 곳. 크기를 em으로 정해서 글자와 함께 줄어든다
const FIG = /\n?\[\[그림(\{.*\})\]\]$/;
// 그림의 글자가 선이나 다른 글자와 겹치면 가장 가까운 빈자리로 비켜 놓는다. 선을 건너가지는 않아서 어느 변, 어느 각의 글자인지는 그대로다. 빈자리가 없으면 조금 작게 쓴다(t[3]). h 글자 높이의 절반, g 띄울 틈, hw 글자 너비의 절반
function setText(T, lines, hw, h, g) {
  const S = []; for (const a of lines) for (let i = 0; i + 3 < a.length; i += 2) S.push([a[i], a[i + 1], a[i + 2], a[i + 3]]);
  const side = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a), cross = (s, x, y, X, Y) => side(...s, x, y) * side(...s, X, Y) < 0 && side(x, y, X, Y, s[0], s[1]) * side(x, y, X, Y, s[2], s[3]) < 0;
  const hit = ([a, b, c, d], x, y, w, h) => { let t0 = 0, t1 = 1; for (const [p, q] of [[a - c, a - x + w], [c - a, x + w - a], [b - d, b - y + h + g], [d - b, y + h + g - b]]) { if (!p) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); } return t0 <= t1; };
  const out = T.map(t => [...t]); if (T.filter(t => /^\d+$/.test(t[2])).length > 11) return out.map(t => [t[0], t[1], t[2], .85]); // 시계의 숫자는 제자리에 둔다
  out.forEach((t, n) => { const [x, y] = t;
    for (const [z, e] of [[1, 1], [.8, 1], [.66, 1], [.66, .4]]) { const w = hw(t[2]) * z + g * e, H = h * z, free = (X, Y) => !S.some(s => hit(s, X, Y, w, H + g * e - g)) && !out.some((o, m) => m !== n && Math.abs(o[0] - X) < hw(o[2]) * (o[3] || 1) + w && Math.abs(o[1] - Y) < h * (o[3] || 1) + H + g * e);
      for (let d = 0; d < h * 5; d += h * .15) for (let i = 0; i < (d ? 32 : 1); i++) { const a = Math.PI * i / 16, X = x + d * Math.cos(a), Y = y + d * Math.sin(a); if (free(X, Y) && !S.some(s => cross(s, x, y, X, Y))) { t[0] = X; t[1] = Y; if (z < 1) t[3] = z; return; } } } });
  return out;
}
// 길이를 잰 곳을 점선 곡선으로 잇고 가운데에 글자를 둔다. m: [x1, y1, x2, y2, 글, 볼록한 쪽(1이면 가는 방향의 오른쪽), 글자 배율]
function bow(M, hw, h, g) {
  const T = [], C = [], O = []; for (const [a, b, c, d, w, e = 1, z = 1] of M) {
    const L = Math.hypot(c - a, d - b) || 1, X = -(d - b) / L * e, Y = (c - a) / L * e, W = hw(String(w)) * z, H = h * z, D = Math.abs(X) * W + Math.abs(Y) * H + g * 2.2, x = (a + c) / 2 + X * D, y = (b + d) / 2 + Y * D; let P = [];
    for (let i = 0; i <= 80; i++) { const t = i / 80, q = D * (4 * t * (1 - t)) ** .65, u = a + (c - a) * t + X * q, v = b + (d - b) * t + Y * q; if (Math.abs(u - x) < W + g * .8 && Math.abs(v - y) < H + g * .8) { if (P.length > 2) C.push(P); P = []; } else P.push(u, v); }
    if (P.length > 2) C.push(P); T.push([x, y, String(w), z]); O.push([x - W, y - H, x + W, y - H, x + W, y + H, x - W, y + H, x - W, y - H]); }
  return { T, C, O };
}
// 각의 크기를 적는 곳에 호를 그린다. a: [꼭짓점 x, y, 한 변 위의 점 x, y, 다른 변 위의 점 x, y, 글]. 글이 90°이면 직각 표시(∟이면 직각 표시만). 글은 호 바깥에 두고, 각이 좁으면 변에서 멀어질 때까지 민다. 자리가 없으면 꼭짓점 바깥쪽에 둔다. 한 점에 각이 여러 개이거나 꼭짓점에 이름이 있으면 안쪽에만 두고, 이웃한 호의 크기를 다르게 한다
const boxHit = ([a, b, c, d], x, y, w, h) => { let t0 = 0, t1 = 1; for (const [p, q] of [[a - c, a - x + w], [c - a, x + w - a], [b - d, b - y + h], [d - b, y + h - b]]) { if (!p) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); } return t0 <= t1; };
function wedge(M, lines, hw, h, g, names = []) {
  const S = [], T = [], C = [], O = []; for (const a of lines) for (let i = 0; i + 3 < a.length; i += 2) S.push([a[i], a[i + 1], a[i + 2], a[i + 3]]);
  for (const [n, [x, y, a, b, c, d, w]] of M.entries()) {
    const s = Math.atan2(b - y, a - x), v = ((Math.atan2(d - y, c - x) - s) * 180 / Math.PI + 540) % 360 - 180, D = v * Math.PI / 180, L = Math.min(Math.hypot(a - x, b - y), Math.hypot(c - x, d - y)), near = M.filter(q => Math.hypot(q[0] - x, q[1] - y) < 1e-6), r = Math.min(h * (Math.abs(v) < 40 ? 2.6 : 1.9) * (w && near.indexOf(M[n]) % 2 ? 1.4 : 1), L * .4), at = (t, l) => [x + l * Math.cos(t), y + l * Math.sin(t)], m = s + D / 2;
    if (w === '90°' || w === '∟') { const e = r * .62; C.push([...at(s, e), ...at(m, e * Math.SQRT2), ...at(s + D, e)]); } else C.push(Array.from({ length: 19 }, (_, i) => at(s + D * i / 18, r)).flat());
    if (!w || w === '∟') continue; let P = null;
    const G = g * .7, ok = (p, W, H, e) => !S.some(q => boxHit(q, p[0], p[1], W + e, H + e)) && !O.some(q => Math.abs((q[0] + q[2]) / 2 - p[0]) < W + (q[2] - q[0]) / 2 + G && Math.abs((q[1] + q[5]) / 2 - p[1]) < H + (q[5] - q[1]) / 2 + G);
    const inside = (z, far) => { const W = hw(w) * z, H = h * z, l0 = r + Math.abs(Math.cos(m)) * W + Math.abs(Math.sin(m)) * H + G; for (let l = l0; l < l0 + far; l += h * .1) if (ok(at(m, l), W, H, G)) return [...at(m, l), w, z]; };
    const outside = () => { for (let k = 0; k < 24; k++) { const t = m + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .13, W = hw(w), p = at(t, Math.abs(Math.cos(t)) * W + Math.abs(Math.sin(t)) * h + g * 1.4); if (ok(p, W, h, g * .5)) return [...p, w, 1]; } };
    P = inside(1, h * 1.6) || inside(.85, h * 1.6) || (near.length > 1 || names.some(q => Math.hypot(q[0] - x, q[1] - y) < h * 4) ? inside(1, L) : inside(.72, h * 1.6) || outside()) || inside(.72, L) || [...at(m, r + hw(w)), w, .72]; T.push(P); const W = hw(w) * P[3], H = h * P[3]; O.push([P[0] - W, P[1] - H, P[0] + W, P[1] - H, P[0] + W, P[1] + H, P[0] - W, P[1] + H, P[0] - W, P[1] - H]); }
  return { T, C, O };
}
function figure(s) {
  let f; try { f = JSON.parse(s); } catch (e) { return ''; } const list = k => (Array.isArray(f[k]) ? f[k] : []).map(p => p.map(Number)), n = v => +(+v).toFixed(2);
  const [gx, gy, gX, gY] = (f.g || []).map(Number), grid = f.g ? [...Array.from({ length: gX - gx + 1 }, (_, i) => [gx + i, gy, gx + i, gY]), ...Array.from({ length: gY - gy + 1 }, (_, i) => [gx, gy + i, gX, gy + i])] : [];
  const L = { l: [...grid, ...list('l')], p: list('p'), b: list('b'), o: list('o'), d: list('d'), r: list('r') }, dot = list('c'), T0 = (f.t || []).map(([x, y, w]) => [+x, +y, String(w)]), P = [...Object.values(L), dot].flat(2); if (!P.length) return '';
  const xs = [], ys = []; for (const p of [...Object.values(L), dot].flat()) p.forEach((v, i) => (i % 2 ? ys : xs).push(v));
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = 1, fs = 1;
  const fit = () => Math.min(12 / (x1 - x0), 5.6 / (y1 - y0), 1.7), len = w => [...w].reduce((a, c) => a + (c.charCodeAt() > 255 ? 1 : c === 'm' ? .84 : c === ' ' ? .3 : .58), 0) / 2; k = fit(); fs = .74 / k;
const B = [x0, x1, y0, y1], edge = [...[...L.p, ...L.b].map(p => [...p, p[0], p[1]]), ...L.o, ...L.d, ...L.r]; let T = T0, C = [], G = []; const as = Array.isArray(f.a) ? f.a : [], ms = Array.isArray(f.m) ? f.m : [];
  for (let i = 0; i < 6; i++) { const hw = w => len(w) * fs, B2 = bow(ms, hw, fs * .46, .13 / k); C = B2.C; const A2 = wedge(as, [...edge, ...C, ...B2.O], hw, fs * .46, .13 / k, T0); G = A2.C; T = [...setText(T0, [...edge, ...C, ...B2.O, ...G, ...A2.O], hw, fs * .46, .13 / k), ...B2.T, ...A2.T]; [x0, x1, y0, y1] = B; for (const [x, y, w] of T) { x0 = Math.min(x0, x - len(w) * fs); x1 = Math.max(x1, x + len(w) * fs); y0 = Math.min(y0, y - fs * .6); y1 = Math.max(y1, y + fs * .6); } for (const p of C) p.forEach((v, i) => { if (i % 2) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); } else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } }); k = fit(); fs = .74 / k; }
  const u = .045 / k, m = u * 1.5; x0 -= m; y0 -= m; x1 += m; y1 += m;
  const poly = (k2, a) => L[k2].map(p => `<polygon points="${p.map(n).join(' ')}" ${a}/>`).join(''), line = (k2, a) => L[k2].map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" ${a}/>`).join('');
  return `<svg class="fig" viewBox="${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)}" style="width:${n((x1 - x0) * k)}em;height:${n((y1 - y0) * k)}em" stroke-width="${u.toFixed(3)}" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="문제의 그림">${line('l', 'stroke="#d8c6a8"')}${poly('p', 'fill="#ffd97a" stroke="#3d2418"')}${poly('b', 'fill="#fff"')}${line('o', 'stroke="#3d2418"')}${line('d', `stroke="#3d2418" stroke-dasharray="${(u * 4).toFixed(3)} ${(u * 3.4).toFixed(3)}"`)}${C.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#3d2418" stroke-width="${(u * .8).toFixed(3)}" stroke-dasharray="${(u * 3).toFixed(3)} ${(u * 2.6).toFixed(3)}"/>`).join('')}${G.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#3d2418" stroke-width="${(u * .75).toFixed(3)}"/>`).join('')}${L.r.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#cf3a2c" stroke-width="${(u * 1.9).toFixed(3)}"/>`).join('')}${dot.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${(u * 2.4).toFixed(3)}" fill="#cf3a2c"/>`).join('')}${T.map(([x, y, w, z = 1]) => `<text x="${n(x)}" y="${n(y)}" font-size="${(fs * z).toFixed(3)}" text-anchor="middle" dominant-baseline="central" fill="#3d2418" stroke="none">${esc(w)}</text>`).join('')}</svg>`;
}
const rich = (s, frac = true) => { s = String(s ?? ''); const pic = FIG.exec(s); let h = esc(pic ? s.slice(0, pic.index) : s).replace(/(\d) (?=(?:[cmk]?m|m?L|k?g|t)(?![a-z]))/g, '$1\u00a0'); if (frac) h = h.replace(/(?<![\d/.])(\d{1,3} )?(\d{1,4}|□)\/(\d{1,4}|□)(?![\d/])/g, (_, w, a, b) => `<span class="fr">${w ? `<i>${w.trim()}</i>` : ''}<span><b>${a}</b><b>${b}</b></span></span>`); return tableRows(h).replace(/\n/g, '<br>') + (pic ? figure(pic[1]) : ''); };
// 칸을 |로 나눈 줄이 이어지면 표로 보여 준다. <p>와 <small> 안에도 들어가서 span으로 만든다
const tableRows = h => h.replace(/(?:^|\n)([^\n]*\|[^\n]*(?:\n[^\n]*\|[^\n]*)+)(?:\n|$)/g, (_, t) => { const R = t.split('\n').filter(l => !/^[\s|:-]+$/.test(l)).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim())), n = Math.max(...R.map(r => r.length)); return `<span class="tb" style="grid-template-columns:repeat(${n},auto)">${R.map((r, y) => Array.from({ length: n }, (_, x) => `<span class="${y && x ? '' : 'th'}">${r[x] ?? ''}</span>`).join('')).join('')}</span>`; });
const PAINT = { land: ['#cf4538', '#2f6cc0', '#f4c021', '#2e8b57', '#7a52b3', '#ea7a2a', '#e0699c', '#3d4a63'], fire: ['#b5301f', '#1f5796', '#b87908', '#2c7044', '#74418c', '#2f2a2a', '#b34f7c', '#2f7f8a'] };
let COLORS = PAINT.land, isFire = false; const fg = t => t === 2 && !isFire ? '#3d2418' : '#fff';
// 땅 차지하기와 봉수대 잇기는 색, 글꼴, 말이 다르다
function setMode(v) { isFire = v.mode === 'fire'; if (isFire) Sound.load(...Object.keys(BEEP).map(k => 'f_' + k)); COLORS = PAINT[isFire ? 'fire' : 'land']; document.body.classList.toggle('fire', isFire); }
const W = (land, fire) => isFire ? fire : land, drawMap = (v, o) => isFire ? FIRE.map(v, o) : mapSVG(v, o);
const MARK = ['<circle cx="20" cy="20" r="14"/>', '<path d="M20 5 36 34H4z"/>', '<rect x="7" y="7" width="26" height="26" rx="3"/>', '<path d="M20 35C4 23 4 8 13 7c4 0 6 3 7 5 1-2 3-5 7-5 9 1 9 16-7 28z"/>', '<path d="M20 3 35 20 20 37 5 20z"/>', '<path d="M14 5h12v9h9v12h-9v9H14v-9H5V14h9z"/>', '<path d="M27 5A16 16 0 1 0 35 27 13 13 0 0 1 27 5z"/>', '<path d="M20 3c9 11 12 16 12 21a12 12 0 0 1-24 0c0-5 3-10 12-21z"/>'];
const mark = (t, s = 26) => `<svg viewBox="0 0 40 40" width="${s}" height="${s}" fill="${fg(t)}" aria-hidden="true">${MARK[t]}</svg>`;

const LAND = ['#efdfaf', '#e8d8a2', '#dfe0a6', '#d3da9d', '#eadba8'];
const LOOK = ['', '<path d="M-24 27l9-14 7 10 6-8 10 12z" fill="#b9a878"/>', '<path d="M-17 27c-6 0-7-8-1-9 0-7 10-7 10 0 6 1 5 9-1 9zM9 28c-5 0-6-7-1-8 0-6 8-6 8 0 5 1 4 8-1 8z" fill="#86a866"/>', '<path d="M-20 28v-11M-14 28v-15M-8 28v-10M8 28v-11M14 28v-14" stroke="#8fae6a" stroke-width="3" stroke-linecap="round"/>', '<path d="M-20 24q6-5 12 0t12 0 12 0" fill="none" stroke="#c9b583" stroke-width="3" stroke-linecap="round"/>'];
const chest = (y, k) => `<g transform="translate(0 ${y}) scale(${k})" stroke="#3d2418" stroke-width="2.5" stroke-linejoin="round"><path d="M-17 0v13h34V0z" fill="#b8692e"/><path d="M-17 0c0-17 34-17 34 0z" fill="#d98a3f"/><path d="M-17 0h34" fill="none"/><rect x="-4.500" y="-4" width="9" height="10" rx="2" fill="#ffd34f"/></g>`;
const padlock = c => `<g transform="translate(37 -19) scale(.8)"><g class="lk"><circle r="14" fill="#fff" stroke="#3d2418" stroke-width="2.5"/><path d="M-4 -1v-3a4 4 0 0 1 8 0v3" fill="none" stroke="#3d2418" stroke-width="2.500"/><rect x="-6" y="-1" width="12" height="8" rx="2" fill="${c}"/></g></g>`;
// v: 지금 모습, me: 내 모둠(없으면 -1), can: 누를 수 있는 땅, fresh: 방금 바뀐 땅
function mapSVG(v, { W = 1600, H = 680, top = 60, me = -1, can = null, block = {} } = {}) {
  const T = v.tiles, P = T.map(t => ({ x: Math.sqrt(3) * (t.q + t.r / 2), y: 1.5 * t.r })), X = P.map(p => p.x), Y = P.map(p => p.y), x0 = Math.min(...X) - .87, x1 = Math.max(...X) + .87, y0 = Math.min(...Y) - 1, y1 = Math.max(...Y) + 1;
  const s = Math.min((W - 60) / (x1 - x0), (H - 62) / (y1 - y0), 92), cx = W / 2 - (x0 + x1) / 2 * s, cy = H / 2 - 4 - (y0 + y1) / 2 * s, k = s / 60;
  const hex = r => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + Math.PI / 6; return (Math.cos(a) * r).toFixed(1) + ',' + (Math.sin(a) * r).toFixed(1); }).join(' ');
  const at = P.map(p => `translate(${(p.x * s + cx).toFixed(1)} ${(p.y * s + cy).toFixed(1)})`), full = hex(s), tp = hex(s - 1.5), inn = hex(s * .87);
  const under = (w, c, dy = 0) => T.map((t, i) => `<polygon points="${full}" transform="${at[i]} translate(0 ${dy})" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`).join('');
  return `<svg class="map ${can ? 'picking' : ''}" style="left:0;top:${top}px;width:${W}px;height:${H}px" viewBox="0 0 ${W} ${H}" role="group" aria-label="섬 지도">${under(46 * k, '#8fcdd7')}${under(22 * k, '#aedde2')}${under(2, '#a07b4c', 15 * k)}${T.map((t, i) => {
    const o = v.own[i], ok = can && can.includes(i), f = o >= 0 ? fg(o) : '#3d2418', wait = block[i], busy = v.teams.map((x, n) => x.open === i && n !== me ? n : -1).filter(n => n >= 0);
    const body = `<g transform="scale(${k})">${t.base ? `<path d="M-19 20V-8l19-15 19 15v28z" fill="${f}"/><path d="M-6 20V5H6v15z" fill="${COLORS[o]}"/>` : `${o >= 0 ? `<g fill="${f}" transform="translate(-16 ${t.gold ? -34 : -30}) scale(.8)">${MARK[o]}</g>` : ''}${t.gold ? chest(o >= 0 ? 26 : 24, o >= 0 ? .8 : 1.05) : o < 0 ? LOOK[t.look] : ''}<text y="${o >= 0 ? (t.gold ? 13 : 24) : t.gold ? -5 : 3}" font-size="${o >= 0 ? 19 : 31}" fill="${f}">${t.no}</text>`}${v.lock[i] > 0 ? padlock(COLORS[o] || '#888') : ''}${wait ? '<path d="M-15 -15 15 15M15 -15-15 15" stroke="#b3382c" stroke-width="8" stroke-linecap="round" opacity=".75"/>' : ''}${busy.map((n, j) => `<g transform="translate(-37 ${-19 + j * 17})"><circle r="9" fill="${COLORS[n]}" stroke="#fff" stroke-width="2.500"/></g>`).join('')}</g>`;
    return `<g transform="${at[i]}"><g class="tile ${ok ? 'can' : can && o !== me ? 'no' : ''}" data-l="${i}" data-s="${s.toFixed(1)}" ${ok ? `data-tile="${i}" role="button" tabindex="0" aria-label="${t.no}번 땅${t.gold ? ', 보물' : ''}"` : ''}><polygon class="top" points="${tp}" fill="${o >= 0 ? COLORS[o] : LAND[t.look]}" stroke="#3d2418" stroke-opacity="${o >= 0 ? .9 : .35}" stroke-width="2.500"/>${body}${ok ? `<polygon points="${inn}" fill="none" stroke="${me >= 0 ? COLORS[me] : '#fff'}" stroke-width="${7 * k}" stroke-linejoin="round"/>` : ''}</g></g>`;
  }).join('')}<g class="fxl" pointer-events="none"></g></svg>`;
}
const mapKey = (v, extra = '') => v.mode + v.own.join() + '|' + (v.live ? v.live.map(Number).join('') : '') + '|' + v.lock.map(x => x > 0 ? 1 : 0).join('') + '|' + v.teams.map(t => t.open).join() + '|' + extra;

// 움직임 줄이기. 기기 설정은 보지 않고 선생님 화면에서 정한 것만 따른다(game-still, 두 게임이 함께 씀). 학생 기기에는 TV가 방에 적어 보낸다
const still = {
  matches: false, saved() { try { return localStorage.getItem('game-still') === '1'; } catch (e) { return false; } },
  save(x) { try { localStorage.setItem('game-still', x ? '1' : '0'); } catch (e) { } }, use(x) { this.matches = !!x; document.documentElement.classList.toggle('still', this.matches); }
};
let ac;
function tone(list) { if (!Sound.vol) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); list.forEach(([f, at, len = .16, v = .16]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(Sound.sink()); o.start(t); o.stop(t + len + .02); }); } catch (e) { } }
const BEEP = { land: () => tone([[392, 0], [587, .09, .25]]), gold: () => tone([[523, 0], [659, .09], [784, .18], [1047, .27, .4]]), no: () => tone([[262, 0, .2], [208, .16, .35]]), tick: () => tone([[880, 0, .06, .08]]), swap: () => tone([[784, 0], [784, .2], [1047, .4, .5, .22]]), start: () => tone([[523, 0], [784, .15, .5]]), end: () => tone([[523, 0], [523, .15], [659, .3], [784, .45], [1047, .6, .8]]) };
// 봉수대 잇기는 소리 파일을 튼다. 땅 차지하기는 짧은 소리 그대로다
const SND = Object.fromEntries(Object.keys(BEEP).map(k => [k, () => { if (!isFire || !Sound.play('f_' + k)) BEEP[k](); }]));
// 학생에게 나눌 주소를 복사한다. 누르면 방 번호를 쓰지 않고 바로 들어온다
async function copyLink(url) {
  let ok = true; try { await navigator.clipboard.writeText(url); } catch (e) { const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
  say(ok ? '학생에게 보낼 링크를 복사했어요.' : '복사하지 못했어요. 방 번호를 알려 주세요.');
}
let sayT; function say(m) { const e = $('#say'); e.textContent = m; e.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => e.hidden = true, 3000); }

// QR 코드 그림 (lib/qrcode.js)
function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 4} ${n + 4}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="들어오는 QR 코드"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path d="${d}"/></svg>`; }
function fitStage() { const s = Math.min(innerWidth / 1600, innerHeight / 900); $('#stage').style.transform = `scale(${s}) translate(-50%,-50%)`; }
// 눌러서 답하는 문제. s는 누른 자리의 번호이고 box에서는 차례로 고른 상자의 번호다 (두 게임이 같다)
const TAP = {
  toggle: (a, s, i) => a.tap === 'box' ? s.length < a.L.length ? [...s, i] : s : s.includes(i) ? s.filter(x => x !== i) : [...s, i],
  left: (a, s) => a.tap === 'all' ? s.length ? '' : '알맞은 것을 모두 눌러 주세요.' : s.length < TAP.count(a) ? { box: '남은 것도 상자에 넣어 주세요.', op: '남은 기호도 차례로 눌러 주세요.', seq: '남은 것도 차례로 눌러 주세요.' }[a.tap] : '',
  count: a => a.tap === 'op' ? a.L.filter(x => '+-×÷'.includes(x)).length : a.L.length,
  html(a, s) {
    const pic = a.L[0].startsWith('[[그림'), JA = '㉠㉡㉢㉣㉤㉥', no = i => s.includes(i) ? `<i>${a.tap === 'all' ? '✓' : s.indexOf(i) + 1}</i>` : '', on = i => `class="tp ${s.includes(i) ? 'on' : ''}" data-tap="${i}" aria-pressed="${s.includes(i)}"`, face = i => `${pic || a.tap === 'box' ? `<em>${JA[i]}</em>` : ''}${rich(a.L[i])}`;
    if (a.tap === 'op') { let n = 0; return `<div class="ex">${a.L.map(x => '+-×÷'.includes(x) ? (i => `<button ${on(i)}>${x}${no(i)}</button>`)(n++) : `<span>${esc(x)}</span>`).join('')}</div>`; }
    if (a.tap === 'box') return `<div class="now">${s.length < a.L.length ? `<div class="tp">${face(s.length)}</div>` : ''}</div><div class="bx">${a.B.map((b, j) => `<button class="${s.length < a.L.length ? 'w' : ''}" data-tap="${j}"><b>${esc(b)}</b><span>${s.map((x, i) => x === j ? `<span class="tp">${face(i)}</span>` : '').join('')}</span></button>`).join('')}</div>`;
    return `<div class="g n${a.L.length} ${pic ? 'pic' : ''}">${a.L.map((_, i) => `<button ${on(i)}>${face(i)}${no(i)}</button>`).join('')}</div>`;
  }
};
function fitText(box, max, min = 22) { let s = max; box.style.fontSize = s + 'px'; while (s > min && (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1)) box.style.fontSize = (s -= 2) + 'px'; }
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { });
