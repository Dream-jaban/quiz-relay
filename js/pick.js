// 선생님 화면의 자동 수학 문제 고르기: 학년 → 단원 → 유형. 두 게임이 같은 파일을 쓴다
const Pick = (() => {
  const U = Quiz.UNITS, G = Object.fromEntries(Quiz.GENS.map(g => [g.id, g])), of = k => U.find(u => u.key === k); let year = 0;
  const has = (u, o) => u.gens.filter(id => o.gens.includes(id)).length;
  function html(o) {
    year ||= +(U.find(u => has(u, o)) || of('5-1-1')).key[0]; const got = U.filter(u => has(u, o));
    return `<div class="seg" role="group" aria-label="학년" style="margin-top:12px">${[1, 2, 3, 4, 5, 6].map(y => `<button data-year="${y}" aria-pressed="${y === year}">${y}학년</button>`).join('')}</div>
    <div class="got">${got.length ? `<b>고른 유형 ${o.gens.length}가지</b> ${got.map(u => `<span>${u.key} ${esc(u.name)} ${has(u, o)}</span>`).join('')}<button class="btn" data-clear="1">모두 지우기</button>` : '<b>단원이나 유형을 골라 주세요.</b>'}</div>
    ${[1, 2].map(t => `<h3>${year}학년 ${t}학기</h3><div class="un">${U.filter(u => u.key.startsWith(`${year}-${t}-`)).map(u => { const n = has(u, o); return `<fieldset class="${n ? 'on' : ''}"><label class="all"><input type="checkbox" data-unit="${u.key}" ${n === u.gens.length ? 'checked' : ''}> ${u.key.slice(4)}. ${esc(u.name)}</label>${u.gens.map(id => `<label><input type="checkbox" data-g="${id}" ${o.gens.includes(id) ? 'checked' : ''}> ${esc(G[id].name)}<small>${rich(G[id].eg)}</small></label>`).join('')}</fieldset>`; }).join('')}</div>`).join('')}`;
  }
  // 고른 것을 바꾸면 true. 다른 학년에서 고른 것은 그대로 둔다
  function change(d, t, o) {
    const ids = d.unit ? of(d.unit).gens : d.g ? [d.g] : null; if (!ids) return false;
    const s = new Set(o.gens); ids.forEach(id => t.checked ? s.add(id) : s.delete(id)); o.gens = Quiz.GENS.map(g => g.id).filter(id => s.has(id)); return true;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-year],[data-clear]'); if (!b) return; if (b.dataset.year) year = +b.dataset.year; else o.gens = []; draw(); });
  return { html, change, empty: o => { if (o.source !== 'gen' || o.gens.length) return false; say('문제로 낼 단원이나 유형을 골라 주세요.'); return true; } };
})();
