{
/* 糾音台：把你的聲調、重音和標準畫在一起，說明哪裏不同、怎樣改 */
const A = self.App, { $, esc, toast, local, book, idOf, isHan } = A, V = self.Voice;
const TN = { 1: '高平', 2: '高升', 3: '中平', 4: '低降', 5: '低升', 6: '低平' }, TAG = { good: '準', near: '接近', bad: '要改', none: '聽不清' };
const WEAK = new Set('a an the of to in on at for and or but is are am was were be been do does did have has had can could will would shall should may might must i you he she it we they me him her us them my your his its our their this that as if than from with by not'.split(' '));
const CAL = [['詩', 'si1', 1, '最高的平調'], ['試', 'si3', 3, '中間的平調'], ['時', 'si4', 4, '最低，往下沉']];
let T = null, R = null, me = local.get('ybk.voice', null), cal = null, mine = null, heard = null, asrOff = '';

const enSy = ipa => ipa.split('.').filter(Boolean).map((x, i, a) => { const y = x.replace(/[ˈˌ]/g, ''), m = /^([^aeiouæɑɔəɚɛɝɪʊʌ]*)([aeiouæɑɔəɚɛɝɪʊʌː]+)(.*)$/.exec(y) || [0, '', y, '']; return { t: y, s: a.length === 1 || x[0] === 'ˈ' ? 1 : x[0] === 'ˌ' ? 2 : 0, on: m[1].length, co: m[3].length, long: /ː|[aeo][ɪʊ]|ɔɪ/.test(m[2]), hiss: /^(p|t|k|f|θ|s|ʃ|h)/.test(m[1]) } });
async function target(raw) {
  const text = raw.trim(); if (!text) return { err: '先輸入要練的字詞' };
  if ([...text].some(isHan)) {
    if (/[a-z0-9]/i.test(text)) return { err: '暫時不能中英夾雜，請分開練' }; const r = A.resolve(text); if (!r?.jps) return { err: '詞庫沒有這個字' };
    const t = r.kind === 'text' ? r.seg.flatMap(s => s.r || []) : [...r.text].map((c, i) => [c, (r.kind === 'char' ? book.get(idOf('yue', r.text))?.jp || r.jps[0] : r.jps[0]).split(' ')[i]]);
    if (t.some(x => !/^[a-z]+[1-6]$/.test(x[1] || ''))) return { err: '有字查不到粵拼，換一個試試' }; if (t.length > 12) return { err: '一次最多 12 個字，請分句練' };
    return { lang: 'yue', text: r.text, u: t.map(([c, jp]) => ({ c, jp })) };
  }
  await A.loadEn(); const w = text.match(/[a-z]+(?:'[a-z]+)?/gi) || [], u = [];
  for (const [i, x] of w.entries()) { const e = A.en(x); if (!e?.[1]) return { err: `詞庫沒有「${x}」的音標，換一個試試` }; const sy = enSy(e[1]); if (w.length > 1 && sy.length === 1 && WEAK.has(x.toLowerCase())) sy[0].s = 0; sy.forEach(s => u.push({ ...s, w: i, word: x })) }
  if (!u.length) return { err: '先輸入要練的字詞' }; if (u.length > 14) return { err: '句子太長，請分段練' };
  return { lang: 'en', text, u, words: w, ask: /\?\s*$/.test(text) ? (/^(do|does|did|is|are|am|was|were|can|could|will|would|have|has|had|should|may|shall)$/i.test(w[0]) ? 'up' : 'down') : w.length > 2 ? 'down' : '' };
}
async function setT(text) { cal = null; R = heard = mine = null; const t = await target(text).catch(() => ({ err: '英文詞庫載入失敗，請連網再試' })); T = t; $('cq').value = text; draw() }

const line = pts => `<path class="me" fill="none" vector-effect="non-scaling-stroke" d="M${pts.map(([x, y]) => `${(14 + 72 * x).toFixed(1)} ${A.LV(y).toFixed(1)}`).join('L')}"/>`;
const col = (std, pts, big, sub, state) => `<div class="col ${state || ''}">${A.staff(std).replace('</svg>', (pts ? line(pts) : '') + '</svg>')}${big ? `<b>${esc(big)}</b>` : ''}<i>${esc(sub)}</i>${state ? `<small class="tag2 ${state}">${TAG[state]}</small>` : ''}</div>`;
function draw() {
  const p = $('cp'); if (!p) return; const step = cal && CAL[cal.length]; $('cbtn').dataset.idle = step ? `按住，讀「${step[0]}」` : '按住說話'; if (!$('cbtn').classList.contains('rec')) $('chint').textContent = $('cbtn').dataset.idle;
  $('cbtn').hidden = !step && !!(T?.err || !T);
  if (step) p.innerHTML = `<p class="tag">聲線校準，第 ${cal.length + 1} 個，共 3 個：${step[3]}</p><div class="cols" style="--n:1">${col(A.toneLine(step[1]), null, step[0], step[1])}</div>`;
  else if (!T) p.innerHTML = '<p>正在準備</p>'; else if (T.err) p.innerHTML = `<p class="tag">${esc(T.err)}</p>`;
  else if (T.lang === 'yue') p.innerHTML = `<div class="cols" style="--n:${Math.min(6, T.u.length)};flex-wrap:wrap">${T.u.map((u, i) => col(A.toneLine(u.jp), R?.rows[i]?.line, u.c, u.jp, R?.rows[i]?.state)).join('')}</div>`;
  else p.innerHTML = `<p class="eng">${esc(T.text)}</p><div class="cols" style="--n:${Math.min(7, T.u.length)};flex-wrap:wrap;margin-top:6px">${T.u.map((u, i) => { const y = u.s === 1 ? 5 : u.s ? 3 : 1.4, v = R && V.clamp(3 + R.pow[i] * 1.5, .7, 5.3); return col([y, y, 24, 76], R && [[.08, v], [.92, v]], '', u.t, R?.st[i]) }).join('')}</div>`;
  $('ctools').innerHTML = step ? `<button data-act="cjp" data-jp="${step[1]}">聽示範</button><button class="link" data-act="ccal0">不做了</button>` : T && !T.err ? `<button data-act="cmodel">聽示範</button>${mine ? '<button data-act="cmine">聽自己</button>' : ''}<button data-act="cnext">下一個</button><p class="mute">藍線是標準，橙線是你</p>` : '';
  main();
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
function main() {
  const el = $('d-coach'); let h = '';
  if (R && T && !T.err && !cal) {
    const bad = R.st.filter(s => s === 'bad').length, none = R.st.filter(s => s === 'none').length, near = R.st.filter(s => s === 'near').length;
    h += `<section class="sec" aria-live="polite"><h2 class="ver">${esc(R.head || (bad ? `有 ${bad} 個音要改` : none ? `有 ${none} 個音聽不清，再讀一次` : near ? '聽得懂，有些音可以再準一點' : '讀得準'))}</h2><ul class="rows cr">${R.say.map(s => `<li><div class="rd">${s.c ? `<b>${esc(s.c)}</b>` : ''}${esc(s.r)}</div><p><span class="tag2 ${s.state}">${TAG[s.state]}</span> ${esc(s.t)}</p>${s.jp ? `<button class="play" data-act="cjp" data-jp="${esc(s.jp)}" data-c="${esc(s.c)}" aria-label="播放 ${esc(s.jp)}">${A.PLAY}</button>` : '<span></span>'}</li>`).join('')}</ul></section>`;
  }
  if (!cal && T && !T.err) h += `<section class="sec"><h2>聽不聽得懂</h2><div id="asr">${asr()}</div></section>`;
  if (!cal) h += `<section class="sec"><h2>聲線校準</h2><p>${me ? `已校準（${new Date(me.at).toLocaleDateString('zh-HK')}）。換了人用，或者判斷常常偏高偏低，就重做一次。` : '每個人的聲音高低不同。先讀三個字，系統才知道你的「高」和「低」在哪裏，判斷會準很多。'}</p><p style="margin-top:8px"><button class="${me ? '' : 'pri'}" data-act="ccal">${me ? '重新校準' : '開始校準，約 20 秒'}</button></p></section>`;
  const l = pool(); if (l.length && !cal) h += `<section class="sec"><h2>從生詞本挑</h2><div class="chips">${l.slice(0, 16).map(e => `<button data-act="cpick" data-t="${esc(e.text)}">${esc(e.text)}<small>${e.n > 1 ? `查過 ${e.n} 次` : esc(e.jp)}</small></button>`).join('')}</div></section>`;
  h += '<p class="mute">錄音和聲調分析只在這部裝置上進行，不會上傳。判斷用的是音高和輕重，環境太吵、聲音沙啞時會不準。</p>'; el.innerHTML = h;
}
const pool = () => [...book.values()].filter(e => [...e.text].length <= 12).sort((a, b) => b.n - a.n || a.box - b.box || b.seen.at(-1) - a.seen.at(-1));

function judge(x, sr) {
  const fr = V.frames(x, sr); if (!V.bounds(fr) || fr.peak < -52) return { quiet: 1 };
  if (T.lang === 'yue') {
    const r = V.tones(fr, T.u.map(u => u.jp), me); if (!r) return { quiet: 1 };
    const say = r.rows.map((o, i) => { const t = +o.jp.slice(-1), c = T.u[i].c, b = { c, r: o.jp, jp: o.jp, state: o.state };
      return { ...b, t: o.state === 'none' ? '這個音太輕或太短，聽不出高低' : o.state === 'good' ? `第 ${t} 聲，${TN[t]}${o.alone && [1, 3, 6].includes(t) ? '。未校準時，單獨一個平調只能看出平不平，看不出高低' : ''}` : o.state === 'near' ? `介乎第 ${t} 聲和第 ${o.near} 聲，本地人也常混，不影響聽懂。想更準：${o.say}` : `聽起來像第 ${o.near} 聲（${TN[o.near]}），應該是第 ${t} 聲（${TN[t]}）。${o.say}` } });
    if (me && r.rows.length > 1 && r.rows.every(o => o.state === 'good')) { me = { ...me, ref: +(me.ref * .85 + r.fit.ref * .15).toFixed(2) }; local.set('ybk.voice', me) }
    A.log(d => { d.say = d.say || [0, 0, 0, 0]; d.said = d.said || {}; const id = idOf('yue', T.text); d.said[id] = (d.said[id] || 0) + 1; d.tone = d.tone || {}; d.as = d.as || {}; for (const o of r.rows) { if (o.state === 'none') continue; const t = o.jp.slice(-1); d.say[0]++; d.say[{ good: 1, near: 2, bad: 3 }[o.state]]++; const a = d.tone[t] ||= [0, 0]; a[0]++; if (o.state === 'bad') { a[1]++; const k = t + o.near; d.as[k] = (d.as[k] || 0) + 1 } } });
    return { rows: r.rows, st: r.rows.map(o => o.state), say };
  }
  const r = V.stress(fr, T.u); if (!r) return { quiet: 1 }; const st = T.u.map(() => ''), say = []; let n = 0, bad = 0;
  T.words.forEach((w, k) => { const ix = T.u.map((u, i) => u.w === k ? i : -1).filter(i => i >= 0); if (ix.length < 2) return; const want = ix.find(i => T.u[i].s === 1) ?? ix[0], top = ix.reduce((a, b) => r.pow[b] > r.pow[a] ? b : a), gap = r.pow[top] - r.pow[want], s = top === want || gap < .45 ? 'good' : gap < .85 ? 'near' : 'bad'; n++; if (s === 'bad') bad++; st[want] = s; if (s === 'bad') st[top] = 'bad';
    const no = i => ix.indexOf(i) + 1; say.push({ c: '', r: w, state: s, t: s === 'good' ? `重音在第 ${no(want)} 個音節「${T.u[want].t}」，對了` : s === 'near' ? `重音應該在第 ${no(want)} 個音節「${T.u[want].t}」，你讀得和「${T.u[top].t}」差不多重。把「${T.u[want].t}」再讀高、讀長一點` : `你把重音放在第 ${no(top)} 個音節「${T.u[top].t}」，應該在第 ${no(want)} 個「${T.u[want].t}」。把它讀高、讀長、讀響，其他音節輕輕帶過` }) });
  if (T.ask) { const e = V.ending(fr), dir = !e ? '' : e.move > 1.2 ? 'up' : e.move < -1 ? 'down' : 'flat'; if (dir) say.push({ c: '', r: '句尾語調', state: dir === T.ask ? 'good' : 'near', t: dir === T.ask ? (dir === 'up' ? '往上升，是問句的語調，對了' : '往下收，對了') : T.ask === 'up' ? '這是「是不是」類的問句，句尾通常往上升，你讀得' + (dir === 'down' ? '往下掉' : '太平') : `${/\?/.test(T.text) ? 'wh- 開頭的問句' : '陳述句'}的句尾通常往下收，你讀得${dir === 'up' ? '往上揚，會像在問問題' : '太平'}` }) }
  if (n) A.log(d => { d.stress = d.stress || [0, 0]; d.stress[0] += n; d.stress[1] += bad; d.said = d.said || {}; const id = idOf('en', T.text); d.said[id] = (d.said[id] || 0) + 1 });
  if (!say.length) say.push({ c: '', r: T.text, state: 'good', t: '只有一個音節，沒有重音可以比較。用下面的「聽不聽得懂」檢查發音' });
  return { pow: r.pow, st, say, head: say.some(s => s.state === 'bad') ? '重音位置要改' : say.some(s => s.state === 'near') ? '大致對，可以再準一點' : '輕重對了' };
}

self.Hold.coach = {
  start: () => { heard = null; if (canBoth && !cal && T && !T.err && local.get('ybk.asr', true)) listen(true) },
  done(x, sr) {
    if (cal) { const fr = V.frames(x, sr), b = V.bounds(fr), c = b && V.contour(fr, b); if (!c) return toast('聽不清，請靠近話筒，讀長一點'); const s = CAL[cal.length]; cal.push([c.p, s[2]]);
      if (cal.length === 3) { const m = cal.map(q => V.mean(q[0].slice(1, 4))); if (m[0] - m[1] < 1 || m[1] - m[2] < .8) { cal = []; toast('三個音的高低太接近。先聽示範，再由「詩」重新開始') } else { const { ref, k } = V.tune(cal); me = { ref, k, at: Date.now() }; local.set('ybk.voice', me); cal = null; toast('校準好了') } } return draw() }
    if (!T || T.err) return; mine = self.Sound.wav(x, sr).buf; const r = judge(x, sr); if (r.quiet) { R = null; toast('聲音太小或太短，請靠近話筒再讀一次') } else R = r; self.rec0?.stop?.(); draw();
  },
};

/* ───── 瀏覽器語音識別：只用來看聽不聽得懂 ───── */
const SR = self.SpeechRecognition || self.webkitSpeechRecognition, apple = /Apple/.test(navigator.vendor || ''), touch = matchMedia('(pointer:coarse)').matches, canBoth = !!SR && !apple && !touch;
let rec = null;
function asr() {
  if (!SR || asrOff) return `<p class="mute">${asrOff || '這個瀏覽器沒有語音識別，上面的聲調和重音分析照常可用。電腦上可以改用 Chrome。'}</p>`;
  const w = apple ? 'Apple' : /Edg/.test(navigator.userAgent) ? 'Microsoft' : 'Google', on = local.get('ybk.asr', true);
  return `${heard ? `<p class="big">${heard}</p>` : ''}${canBoth ? `<label class="ck"><input type="checkbox" id="asron" ${on ? 'checked' : ''}> 說話時同時用瀏覽器識別</label>` : `<button data-act="clisten" aria-pressed="${!!rec}">${rec ? '正在聽，講吧' : heard ? '再試一次' : '點一下，再讀一次'}</button>`}<p class="mute">這一項會把聲音交給${w}的語音識別服務，需要連網。</p>`;
}
const put = () => { const el = $('asr'); if (el) el.innerHTML = asr() };
function listen(both) {
  if (rec) return rec.stop(); const want = T, r = rec = self.rec0 = new SR(); let got = false; r.lang = want.lang === 'en' ? local.get('ybk.accent', 'en-GB') : apple ? 'zh-HK' : 'yue-Hant-HK'; r.maxAlternatives = 5; r.interimResults = false; if (!both) self.Mic.close();
  r.onresult = ev => { got = true; const alts = [...ev.results[ev.results.length - 1]].map(a => a.transcript.trim()).filter(Boolean); if (T === want && alts.length) { heard = compare(want, alts); put() } };
  r.onerror = ev => { got = true; const e = ev.error; if (/service-not-allowed|language-not-supported/.test(e) || (e === 'not-allowed' && self.Mic.live)) asrOff = '這部裝置在這裏不能用語音識別，上面的聲調和重音分析照常可用。iPhone 可以改在 Safari 裏打開試試。'; else heard = { 'no-speech': '沒有聽到聲音，再試一次', network: '需要連網才能識別', 'not-allowed': '沒有話筒權限', 'audio-capture': '話筒正被佔用，再試一次' }[e] || (e === 'aborted' ? heard : '這次識別不到，再試一次') };
  r.onend = () => { if (rec === r) rec = null; if (!got && T === want) heard = '識別不到，再試一次'; put() };
  try { r.start() } catch { rec = null } if (!both) put();
}
/* 懶音（ng 脫落、n 讀成 l）本地人很常見，當作聽得懂 */
const bare = j => j.replace(/[1-6]$/, '').replace(/^ng(?=[aeiou])/, '').replace(/^n(?=[aeiou])/, 'l');
function compare(t, alts) {
  if (t.lang === 'en') { const c = s => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim(), w = c(t.text); if (alts.some(a => ` ${c(a)} `.includes(` ${w} `))) return '<span class="tag2 good">聽得懂</span> ' + esc(alts[0]); const ip = c(alts[0]).split(' ').map(x => A.en(x)?.[1]?.replace(/\./g, '')).filter(Boolean).join(' '); return `<span class="tag2 bad">聽成別的</span> 「${esc(alts[0])}」${ip ? `（${esc(ip)}）` : ''}，目標是「${esc(t.text)}」（${esc(t.u.map(u => u.t).join(''))}）` }
  const want = t.u.map(u => u.jp), txt = t.u.map(u => u.c).join(''), han = s => A.norm([...s].filter(isHan).join('')); const L = alts.map(a => { const h = han(a); return { h, j: A.readText(h).map(x => x[1] || '') } }).filter(x => x.h);
  if (!L.length) return `瀏覽器聽到的是「${esc(alts[0])}」，不是中文字，再試一次`; const same = (a, b) => a.length === b.length && a.every((v, i) => bare(v) === bare(b[i]));
  const hit = L.find(x => x.h.includes(txt)) || L.find(x => same(x.j, want)); if (hit) return `<span class="tag2 good">聽得懂</span> ${esc(hit.h)}${hit.h.includes(txt) ? '' : '（同音或只差聲調）'}`;
  const near = L.filter(x => x.j.length === want.length).sort((a, b) => a.j.filter((v, i) => bare(v) !== bare(want[i])).length - b.j.filter((v, i) => bare(v) !== bare(want[i])).length)[0]; if (!near) return `<span class="tag2 bad">聽成別的</span> 「${esc(L[0].h)}」${want.length === 1 ? '。單字太短，識別常常不準，只作參考' : ''}`;
  const diff = want.map((w, i) => { const [x] = A.parse(w), [y] = A.parse(near.j[i]); if (!y || bare(w) === bare(near.j[i])) return ''; return `「${t.u[i].c}」${w} 聽成 ${near.j[i]}，${[x.i !== y.i && `聲母（${y.i || '沒有'} 應為 ${x.i || '沒有'}）`, x.f !== y.f && `韻母（${y.f} 應為 ${x.f}）`].filter(Boolean).join('和')}不同` }).filter(Boolean);
  return `<span class="tag2 bad">聽成別的</span> 「${esc(near.h)}」。${esc(diff.join('；'))}${want.length === 1 ? '。單字太短，識別常常不準，只作參考' : ''}`;
}

const pick = t => { setT(t); scrollTo({ top: 0 }) };
Object.assign(A.act, {
  cjp: b => { self.Mic.rest(); A.sayJp(b.dataset.jp, b.dataset.c || undefined) }, cmodel: () => { self.Mic.rest(); A.sayItem({ lang: T.lang, text: T.text, jp: T.u.map(u => u.jp).join(' ') }, T.lang === 'yue' ? .85 : 1) }, cmine: () => self.Sound.playBuf(mine),
  cnext: () => { const l = pool(); if (!l.length) return toast('先去查幾個字，這裏就有得練'); const i = l.findIndex(e => e.text === T?.text); pick(l[(i + 1) % l.length].text) }, cpick: b => { if (A.tab !== 'coach') { A.coachWord = b.dataset.t; location.hash = '#coach' } else pick(b.dataset.t) },
  ccal: () => { cal = []; R = null; draw(); scrollTo({ top: 0 }) }, ccal0: () => { cal = null; draw() }, clisten: () => listen(false),
});
document.addEventListener('submit', ev => { if (ev.target.id === 'cf') { ev.preventDefault(); setT($('cq').value) } });
document.addEventListener('change', ev => { if (ev.target.id === 'asron') local.set('ybk.asr', ev.target.checked) });
$('cq').addEventListener('focus', () => $('cq').select());
A.onroute.push(t => { if (t !== 'coach') { rec?.abort?.(); return } if (!A.ready) return draw(); const w = A.coachWord || T?.text || pool()[0]?.text || '銀行'; A.coachWord = ''; if (w !== T?.text) setT(w); else draw() });
self.Coach = { judge: (x, sr) => judge(x, sr), get R() { return R } };
}
