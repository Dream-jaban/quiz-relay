// 문제: 선생님이 넣은 문제 묶음과, 숫자를 바꿔 가며 만드는 수학 문제. 답 확인도 여기서 한다
(function (root) {
  const NUM_RE = /^(-?\d+(?:\.\d+)?)\s*([^\d\s,./]{0,6}[²³]?)$/, FRAC_RE = /^(?:(\d+) )?(\d+)\/(\d+)$/;
  const one = s => String(s).trim().split(/\s+/).join(' '), squeeze = s => { const t = String(s).normalize('NFKC').replace(/\s+/g, '').replace(/(?<!\d),|,(?!\d)|→/g, '').toLowerCase(); return t.replace(/[·ㆍ'"“”‘’()]/g, '').replace(/[.!?]+$/, '') || t; }; // 띄어쓰기, 따옴표, 괄호, 끝의 마침표, 글자 사이의 쉼표는 보지 않고, ㉯는 자판으로 쓴 '나'와 같게 본다
  // 답을 넣는 방법: opts(보기 고르기) · num(숫자판, 단위) · frac(분수판) · text(글자) · tap(누르기, units.js의 taps)
  function mode(it) { if (it.tap) return ['tap', '']; if (it.opts.length) return ['opts', '']; if (it.same || it.red || it.frac && FRAC_RE.test(it.a)) return ['frac', '']; const m = NUM_RE.exec(it.a); return m ? ['num', m[2]] : ['text', '']; }
  function parseFrac(s) { s = one(s); const m = FRAC_RE.exec(s); if (m) { const w = +(m[1] || 0), n = +m[2], d = +m[3]; return d > 0 && d < 1e6 && n < 1e6 && w < 1e6 ? [w * d + n, d] : null; } return /^\d{1,6}$/.test(s) ? [+s, 1] : null; }
  // 학생 답을 읽는 방법: 그대로, 그리고 사람 이름 뒤의 호칭을 뗀 것 (이순신 장군 → 이순신)
  const forms = s => { const t = squeeze(s), u = t.replace(/(장군|대왕|임금|선생)님?$/, ''); return u && u !== t ? [t, u] : [t]; };
  function check(it, ans) {
    ans = String(ans ?? '').trim(); if (!ans || ans.length > 100) return false; const [m, unit] = mode(it);
    if (m === 'opts') return ans === it.a;
    if (m === 'tap') { const l = ans.split(','); return (it.tap === 'all' ? l.sort((a, b) => a - b) : l).join() === it.k; }
    if (m === 'num') { const b = unit && ans.endsWith(unit) ? ans.slice(0, -unit.length).trim() : ans; return /^-?(\d+\.?\d*|\.\d+)$/.test(b) && Math.abs(+NUM_RE.exec(it.a)[1] - +b) < 1e-9; }
    if (m === 'frac') { if (!it.same && !it.red) return one(ans) === it.a; const f = FRAC_RE.exec(one(ans)); if (it.red && f && gcd(+f[2], +f[3]) > 1) return false; const x = parseFrac(ans), y = parseFrac(it.a); return !!x && !!y && x[0] * y[1] === y[0] * x[1]; }
    const keys = it.a.split(' 또는 ').map(squeeze), mine = forms(ans);
    return keys.some((a, i) => mine.includes(a) || keys.some((b, j) => i !== j && mine[0] === a + b)); // 맞는 이름 둘을 이어 써도 맞다 (태조 이성계)
  }
  // 글자로 쓰는 답이 자음·모음 하나만 다른지 (맞춤법 실수). 짧은 답과 숫자가 든 답은 다른 답일 수 있어 보지 않는다
  function near(it, ans) {
    if (mode(it)[0] !== 'text') return false; const bs = forms(ans).map(s => s.normalize('NFD'));
    return it.a.split(' 또는 ').some(x => bs.some(b => {
      const a = squeeze(x).normalize('NFD'); if (a.length < 7 || /\d/.test(a) || Math.abs(a.length - b.length) > 1) return false;
      let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j === 1;
    }));
  }
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; }, lcm = (a, b) => a / gcd(a, b) * b;
  const open = n => '2459'.includes(String(n).slice(-1)), wa = n => open(n) ? '와' : '과', eul = n => open(n) ? '를' : '을', ro = n => open(n) || '178'.includes(String(n).slice(-1)) ? '로' : '으로'; // 숫자를 읽었을 때의 받침
  const fracStr = (n, d) => { const g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : n > d ? `${Math.floor(n / d)} ${n % d}/${d}` : `${n}/${d}`; };
  const dec = m => String(m / 1000); // 1000배 한 자연수로 계산해서 소수 오차가 없다
  const calc = q => `계산하세요.\n${q} = □`;
  // r(a, b): a부터 b까지 가운데 하나. h: 어려운 문제인지
  const proper = (r, lo, hi) => { for (; ;) { const d = r(lo, hi), n = r(1, d - 1); if (gcd(n, d) === 1) return [n, d]; } };
  const GENS = [
    ['mix', '자연수의 혼합 계산', '12 + 6 × 3', (r, h) => {
      const a = r(2, 9), b = r(2, 9), c = r(2, 9), d = r(2, 9); let q, v;
      if (!h) switch (r(0, 3)) { case 0: { const e = r(5, 40); q = `${e} + ${a} × ${b}`; v = e + a * b; break; } case 1: { const e = a * b + r(3, 30); q = `${e} - ${a} × ${b}`; v = e - a * b; break; } case 2: { const e = r(5, 40); q = `${e} + ${a * b} ÷ ${a}`; v = e + b; break; } default: q = `(${a} + ${b}) × ${c}`; v = (a + b) * c; }
      else switch (r(0, 2)) { case 0: { const e = (a + b) * c + r(3, 30); q = `${e} - (${a} + ${b}) × ${c}`; v = e - (a + b) * c; break; } case 1: q = `${a + 10} + ${b} × ${c} - ${d * c} ÷ ${d}`; v = a + 10 + b * c - c; break; default: q = `${a} × (${b + c} - ${c}) + ${d}`; v = a * b + d; }
      return { q: calc(q), a: String(v) };
    }],
    ['gcd', '최대공약수', '12와 18의 최대공약수', (r, h) => { for (; ;) { const g = r(2, h ? 15 : 8), x = r(1, h ? 7 : 5), y = r(1, h ? 7 : 5); if (x !== y && gcd(x, y) === 1 && (x > 1 && y > 1 || r(0, 3) === 0)) return { q: `${g * x}${wa(g * x)} ${g * y}의 최대공약수를 구하세요.`, a: String(g) }; } }],
    ['lcm', '최소공배수', '4와 6의 최소공배수', (r, h) => { for (; ;) { const a = r(2, h ? 20 : 10), b = r(3, h ? 24 : 12), l = lcm(a, b); if (a !== b && l <= (h ? 120 : 60) && (!h || l > 40)) return { q: `${a}${wa(a)} ${b}의 최소공배수를 구하세요.`, a: String(l) }; } }],
    ['reduce', '기약분수로 나타내기', '12/18 → 2/3', (r, h) => { const [n, d] = proper(r, 2, h ? 12 : 7), k = r(h ? 4 : 2, h ? 9 : 6); return { q: `${n * k}/${d * k}${eul(n * k)} 기약분수로 나타내세요.`, a: `${n}/${d}`, note: `분모와 분자를 최대공약수 ${k}${ro(k)} 나누어요.` }; }],
    ['compare', '분수의 크기 비교', '5/8 ○ 7/12', (r, h) => {
      for (; ;) {
        const [a, b] = proper(r, 2, h ? 15 : 8); let [c, d] = proper(r, 2, h ? 15 : 8); if (r(0, 5) === 0) { const k = r(2, 4); c = a * k; d = b * k; }
        const l = lcm(b, d); if (b === d || l > (h ? 120 : 60) || h && Math.abs(a / b - c / d) > .2) continue;
        return { q: `○ 안에 알맞은 것을 고르세요.\n${a}/${b} ○ ${c}/${d}`, a: a * d > c * b ? '>' : a * d < c * b ? '<' : '=', opts: ['>', '=', '<'], note: `통분하면 ${a * l / b}/${l}, ${c * l / d}/${l}` };
      }
    }],
    ['add', '분수의 덧셈과 뺄셈', '1/4 + 1/6', (r, h) => {
      for (; ;) {
        const [a, b] = proper(r, 2, h ? 10 : 8), [c, d] = proper(r, 2, h ? 10 : 8), l = lcm(b, d); if (b === d || l > (h ? 60 : 24)) continue;
        const i = h ? r(2, 5) : 0, j = h ? r(1, 2) : 0, x = a * l / b + i * l, y = c * l / d + j * l, minus = r(0, 1) === 0, v = minus ? x - y : x + y; if (v <= 0 || v % l === 0 || !h && v > l) continue;
        return { q: calc(`${i ? i + ' ' : ''}${a}/${b} ${minus ? '-' : '+'} ${j ? j + ' ' : ''}${c}/${d}`), a: fracStr(v, l), same: true, note: `분모를 ${l}${ro(l)} 통분해요.` };
      }
    }],
    ['fmul', '분수의 곱셈', '3/4 × 6', (r, h) => { const [a, b] = proper(r, 2, 9); if (!h) { const k = r(2, 9); return { q: calc(`${a}/${b} × ${k}`), a: fracStr(a * k, b), same: true }; } const [c, d] = proper(r, 2, 9); return { q: calc(`${a}/${b} × ${c}/${d}`), a: fracStr(a * c, b * d), same: true }; }],
    ['dmul', '소수의 곱셈', '0.7 × 6', (r, h) => { let a = r(2, 9), b = r(2, 9); if (!h) { if (r(0, 1)) { a = r(11, 25); if (a % 10 === 0) a++; } return { q: calc(`${dec(a * 100)} × ${b}`), a: dec(a * b * 100) }; } if (r(0, 1)) a += 10; return { q: calc(`${dec(a * 100)} × ${dec(b * 100)}`), a: dec(a * b * 10) }; }],
    ['area', '다각형의 넓이', '밑변 6 cm, 높이 5 cm인 삼각형', (r, h) => {
      let a = r(3, 12), b = r(3, 12), c = r(3, 12), q, v;
      if (h) { if (r(0, 1)) { if (c === a) c++; if ((a + c) * b % 2) b++; q = `윗변 ${a} cm, 아랫변 ${c} cm, 높이 ${b} cm인 사다리꼴`; v = (a + c) * b / 2; } else { a *= 2; q = `두 대각선이 ${a} cm, ${b} cm인 마름모`; v = a * b / 2; } }
      else switch (r(0, 2)) { case 0: q = `가로 ${a} cm, 세로 ${b} cm인 직사각형`; v = a * b; break; case 1: q = `밑변 ${a} cm, 높이 ${b} cm인 평행사변형`; v = a * b; break; default: if (a * b % 2) a++; q = `밑변 ${a} cm, 높이 ${b} cm인 삼각형`; v = a * b / 2; }
      return { q: q + '의 넓이는 몇 cm²인가요?', a: v + ' cm²' };
    }],
    ['avg', '평균 구하기', '7, 9, 6, 10의 평균', (r, h) => { const n = h ? 5 : 3, m = r(6, h ? 60 : 15); for (; ;) { const v = Array.from({ length: n - 1 }, () => m + r(-2, 2)), last = m * n - v.reduce((s, x) => s + x, 0); v.push(last); if (last >= 0 && v.some(x => x !== m)) return { q: v.join(', ') + '의 평균을 구하세요.', a: String(m) }; } }]
  ].map(([id, name, eg, make]) => ({ id, name, eg, make, pick: id === 'compare' })); // pick: 늘 보기에서 고르는 유형
  // 단원마다 유형을 모은다. 단원 안에 글자만 있으면 위에 있는 유형이다
  const RAW = (root.Units || require('./units.js').Units)({ gcd, lcm, fracStr, proper, calc, wa, eul, ro }), TAPS = RAW.taps || {}, UNITS = RAW.map(u => ({ key: u.key, name: u.name, gens: u.types.map(t => { if (typeof t === 'string') return t; const [id, name, eg, make, pick] = t; GENS.push({ id, name, eg, make, pick: !!pick }); return id; }) }));
  // 어려운 문제는 units.js의 '어려움'에서 낸다. 유형의 예전 어려운 문제는 '남길 것'에 맞으면 어려움에, 나머지는 기본에 섞는다
  for (const g of GENS) { const H = (RAW.hard || {})[g.id], base = g.make; if (!H) continue; const old = (r, keep) => { for (let i = 0; i < 60; i++) { const x = base(r, true); if (H.keep.test(x.q) === keep) return x; } }, kept = H.keep.source !== '^$'; g.make = (r, h) => { if (!h) return r(0, 3) === 0 && old(r, false) || base(r, false); if (kept && (!H.make.length || r(0, H.make.length) === 0)) { const x = old(r, true); if (x) return x; } return H.make[r(0, H.make.length - 1)](r); }; }
  // 달밤 문방구의 문제(bank.js, t가 유형 id)를 그 유형에 섞어 낸다. 숫자가 바뀌지 않으니 문제가 적은 유형일수록 드물게 나온다.
  const BANK = root.Bank || (typeof require === 'function' ? require('./bank.js').Bank : {}), ALL = Object.values(BANK).flat(); // 브라우저에 옛 화면이 남아 bank.js가 없어도 열린다
  for (const g of GENS) { const B = ALL.filter(x => x.t === g.id), base = g.make; if (!B.length) continue; g.make = (r, h) => { const L = B.filter(x => x.h === !!h); if (r(0, L.length + 9) >= L.length) return base(r, h); const { h: _, t, ...x } = L[r(0, L.length - 1)]; return x; }; }
  // 저장해 둔 옛 유형 '단원 종합 문제'(z523 식)는 그 단원의 유형 모두로 바꾼다
  const pickGens = L => { const S = new Set((L || []).flatMap(id => /^z\d{3}$/.test(id) ? UNITS.find(u => 'z' + u.key.replace(/-/g, '') === id)?.gens || [] : [id])); return GENS.map(g => g.id).filter(id => S.has(id)); };
  // 누르는 문제가 있는 유형은 세 문제에 하나쯤 그것으로 낸다. noTap이면 내지 않는다(팔도 유람의 도장 문제)
  function gen(id, r, hard, noTap) { const l = pickGens([id]), k = l[r(0, l.length - 1)], g = GENS.find(x => x.id === k); return { opts: [], note: '', ...(TAPS[k] && !noTap && r(0, 2) === 0 ? TAPS[k] : g.make)(r, hard), hard, frac: true, kind: g.name }; }
  const text = it => it.full || it.q; // 다시 볼 때 보여 줄 문제. 누르는 문제는 고를 것까지 들어 있다
  root.Quiz = { TAPS, text, mode, check, near, parseFrac, GENS, UNITS, gen, pickGens };
})(typeof window === 'undefined' ? module.exports : window);
