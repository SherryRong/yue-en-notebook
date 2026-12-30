{
/* 學習日報：每天自動整理。查字由生詞本推算，複習和跟讀看每日記錄 */
const A = self.App, { $, esc, toast, local, book, days, dayKey, midnight, DAY, MIN } = A, TN = { 1: '高平', 2: '高升', 3: '中平', 4: '低降', 5: '低升', 6: '低平' };
let at = 0; // 由今日往前數第幾日
const dayOf = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return +d };
function data(t) {
  const k = dayKey(t), a = midnight(t), z = a + DAY, d = days[k] || {}, look = [...book.values()].map(e => ({ e, n: e.seen.filter(s => s >= a && s < z).length })).filter(x => x.n).sort((x, y) => y.e.seen.at(-1) - x.e.seen.at(-1));
  const fresh = look.filter(x => x.e.added >= a && x.e.added < z), rev = d.rev || [0, 0, 0], rn = rev[0] + rev[1] + rev[2], say = d.say || [0, 0, 0, 0], st = d.stress || [0, 0];
  const miss = Object.entries(d.miss || {}).map(([id, n]) => ({ e: book.get(id), n })).filter(x => x.e).sort((x, y) => y.n - x.n), again = look.filter(x => x.e.n > 2 || (x.e.n > 1 && x.e.added < a));
  const tone = Object.entries(d.tone || {}).map(([k, [n, b]]) => { const as = Object.entries(d.as || {}).filter(([q]) => q[0] === k).sort((x, y) => y[1] - x[1])[0]; return { t: +k, n, b, as: as && as[1] > b / 2 && +as[0][1] } }).filter(x => x.b >= 2 && x.b / x.n >= .3).sort((x, y) => y.b / y.n - x.b / x.n);
  const said = Object.values(d.said || {}).reduce((x, y) => x + y, 0); return { t, look, fresh, rev, rn, say, st, said, miss, again, tone, any: look.length + rn + said > 0 };
}
const active = t => { const d = data(t); return d.any };
function streak() { let n = 0, i = active(dayOf(0)) ? 0 : 1; while (i < 400 && active(dayOf(i))) { n++; i++ } return n }
const head = (r, d) => !r.any ? `${d}還沒有練習` : `${d}${[r.look.length && `查了 ${r.look.length} 個字詞`, r.rn && `複習 ${r.rn} 次`, r.said && `跟讀 ${r.said} 次`].filter(Boolean).join('，')}`;
const name = n => n === 0 ? '今日' : n === 1 ? '昨日' : new Date(dayOf(n)).toLocaleDateString('zh-HK', { month: 'long', day: 'numeric' });
const plan = () => { const z = midnight(Date.now() + DAY) + DAY; return [...book.values()].filter(e => e.due < z).sort((a, b) => b.n - a.n || a.due - b.due) };
const chips = (l, sub) => `<div class="chips">${l.map(x => `<button data-peek="${esc(x.e.id)}">${esc(x.e.text)}<small>${esc(sub(x))}</small></button>`).join('')}</div>`;
function draw() {
  const r = data(dayOf(at)), n = name(at), s = streak(), rate = (a, b) => b ? Math.round(a / b * 100) + '%' : '';
  const wk = Math.floor(at / 7) * 7, D = '日一二三四五六';
  $('v-report').innerHTML = `<div class="week">${wk ? '<button data-act="rday" data-n="' + (wk - 7) + '" aria-label="後一週">›</button>' : '<span></span>'}${[0, 1, 2, 3, 4, 5, 6].map(i => wk + i).map(i => { const t = new Date(dayOf(i)); return `<button data-act="rday" data-n="${i}" aria-pressed="${i === at}" class="${active(+t) ? 'has' : ''}" aria-label="${esc(name(i))}${active(+t) ? '，有練習' : ''}">${D[t.getDay()]}<b>${t.getDate()}</b></button>` }).join('')}<button data-act="rday" data-n="${wk + 7}" aria-label="前一週">‹</button></div>
  <div class="plate"><p class="mute">${new Date(r.t).toLocaleDateString('zh-HK', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</p><h2 class="ver">${esc(head(r, n))}</h2>${r.any ? `<div class="nums">${[[r.fresh.length, '個新字詞'], r.rn && [rate(r.rev[2] + r.rev[1] * .5, r.rn), '複習記得'], r.say[0] && [rate(r.say[1] + r.say[2], r.say[0]), '聲調讀得準'], r.st[0] && [rate(r.st[0] - r.st[1], r.st[0]), '重音放對'], s > 1 && at < 2 && [s, '日連續練習']].filter(Boolean).map(([a, b]) => `<p><b>${a}</b>${b}</p>`).join('')}</div>` : at === 0 ? '<p>查一個字、複習一輪或者跟讀一次，這裏就會有內容。</p>' : ''}</div>`;
  let h = ''; const weak = [...r.tone.map(x => ({ k: x.t, t: `第 ${x.t} 聲（${TN[x.t]}）讀了 ${x.n} 次，${x.b} 次要改${x.as ? `，多數讀成第 ${x.as} 聲` : ''}`, w: [...book.values()].filter(e => e.lang === 'yue' && e.jp.split(' ').some(j => +j.slice(-1) === x.t) && [...e.text].length <= 6).slice(0, 5) })), r.st[1] >= 2 && { k: 'en', t: `英文重音 ${r.st[0]} 次有 ${r.st[1]} 次放錯位置`, w: [...book.values()].filter(e => e.lang === 'en' && e.jp.split('.').length > 1).slice(0, 5) }].filter(Boolean);
  if (weak.length) h += `<section class="sec"><h2>發音要留意</h2>${weak.map(x => `<p>${esc(x.t)}。${x.w.length ? '去糾音台練這些：' : ''}</p>${x.w.length ? `<div class="chips" style="margin:8px 0 14px">${x.w.map(e => `<button data-act="cpick" data-t="${esc(e.text)}">${esc(e.text)}<small>${esc(e.jp)}</small></button>`).join('')}</div>` : ''}`).join('')}</section>`;
  if (r.miss.length || r.again.length) { const m = new Map([...r.again.map(x => [x.e.id, { e: x.e, s: `查過 ${x.e.n} 次` }]), ...r.miss.map(x => [x.e.id, { e: x.e, s: `複習忘了 ${x.n} 次` }])]); h += `<section class="sec"><h2>還沒記牢的</h2>${chips([...m.values()].slice(0, 20), x => x.s)}</section>` }
  if (r.look.length) h += `<section class="sec"><h2>${n}查過的字詞</h2>${chips(r.look.slice(0, 60), x => x.e.jp)}</section>`;
  if (at === 0) { const p = plan(); h += `<section class="sec"><h2>明日計劃</h2><p>${p.length ? `到明日為止有 ${p.length} 個要複習${p.length > 3 ? '，最容易忘的是：' : '：'}` : '明日沒有要複習的字詞，可以查些新的。'}</p>${p.length ? `<div style="margin-top:8px">${chips(p.slice(0, 6).map(e => ({ e })), x => x.e.jp)}</div>` : ''}</section>` }
  if (r.any) h += `<p><button data-act="rshare">${matchMedia('(pointer:coarse)').matches && navigator.share ? '分享日報' : '複製日報文字'}</button></p>`;
  $('d-report').innerHTML = h;
}
function text() { const r = data(dayOf(at)), l = [`粵英讀音簿日報　${new Date(r.t).toLocaleDateString('zh-HK')}`, head(r, name(at))]; if (r.look.length) l.push('', '查過：', ...r.look.map(x => `・${x.e.text}　${x.e.jp}${x.e.def ? `　${x.e.def.slice(0, 40)}` : ''}`)); if (r.miss.length) l.push('', '複習忘了：' + r.miss.map(x => x.e.text).join('、')); for (const x of r.tone) l.push('', `要留意第 ${x.t} 聲（${TN[x.t]}）：${x.n} 次有 ${x.b} 次要改`); if (at === 0) l.push('', `到明日為止要複習：${plan().length} 個`); return l.join('\n') }
/* 每天第一次打開，提示昨日的日報 */
function news() { const el = $('news'), k = dayKey(Date.now()); if (!el) return; const r = data(dayOf(1)); el.hidden = A.tab !== 'lookup' || local.get('ybk.news', '') === k || !r.any; if (!el.hidden) el.innerHTML = `<p><b>昨日日報</b>　${esc(head(r, ''))}${r.tone[0] ? `，第 ${r.tone[0].t} 聲要多練` : ''}</p><button data-act="rnews">看日報</button><button class="link" data-act="rnews0">知道了</button>` }
const seen = () => { local.set('ybk.news', dayKey(Date.now())); news() };
Object.assign(A.act, { rday: b => { at = Math.max(0, +b.dataset.n); draw() }, rnews: () => { seen(); at = 1; location.hash = '#report' }, rnews0: seen,
  rshare: async () => { const t = text(); try { if (matchMedia('(pointer:coarse)').matches && navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('已複製') } } catch (e) { if (e.name !== 'AbortError') toast('分享沒有成功') } } });
let last = ''; A.onroute.push(t => { if (t === 'report') draw(); else if (last === 'report') at = 0; last = t; news() });
}
