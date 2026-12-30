{
/* 糾音台：把你的聲調、重音和標準畫在一起，說明哪裏不同、怎樣改 */
const A = self.App, { $, esc, toast, local, book, idOf, isHan } = A, V = self.Voice;
const TN = { 1: tl('高平', 'high level'), 2: tl('高升', 'high rising'), 3: tl('中平', 'mid level'), 4: tl('低降', 'low falling'), 5: tl('低升', 'low rising'), 6: tl('低平', 'low level') }, TAG = { good: tl('準', 'Good'), near: tl('接近', 'Close'), bad: tl('要改', 'Fix'), none: tl('聽不清', 'Unclear') };
const WEAK = new Set('a an the of to in on at for and or but is are am was were be been do does did have has had can could will would shall should may might must i you he she it we they me him her us them my your his its our their this that as if than from with by not'.split(' '));
const CAL = [['詩', 'si1', 1, tl('最高的平調', 'the highest level tone')], ['試', 'si3', 3, tl('中間的平調', 'the middle level tone')], ['時', 'si4', 4, tl('最低，往下沉', 'the lowest, sinking')]];
let T = null, R = null, me = local.get('ybk.voice', null), cal = null, mine = null, heard = null, asrOff = '';

const enSy = ipa => ipa.split('.').filter(Boolean).map((x, i, a) => { const y = x.replace(/[ˈˌ]/g, ''), m = /^([^aeiouæɑɔəɚɛɝɪʊʌ]*)([aeiouæɑɔəɚɛɝɪʊʌː]+)(.*)$/.exec(y) || [0, '', y, '']; return { t: y, s: a.length === 1 || x[0] === 'ˈ' ? 1 : x[0] === 'ˌ' ? 2 : 0, on: m[1].length, co: m[3].length, long: /ː|[aeo][ɪʊ]|ɔɪ/.test(m[2]), hiss: /^(p|t|k|f|θ|s|ʃ|h)/.test(m[1]) } });
async function target(raw) {
  const text = raw.trim(); if (!text) return { err: tl('先輸入要練的字詞', 'Type a word to practise first') };
  if ([...text].some(isHan)) {
    if (/[a-z0-9]/i.test(text)) return { err: tl('暫時不能中英夾雜，請分開練', 'Cantonese and English cannot be mixed yet. Practise them one at a time') }; const r = A.resolve(text); if (!r?.jps) return { err: tl('詞庫沒有這個字', 'Not in the dictionary') };
    const t = r.kind === 'text' ? r.seg.flatMap(s => s.r || []) : [...r.text].map((c, i) => [c, (r.kind === 'char' ? book.get(idOf('yue', r.text))?.jp || r.jps[0] : r.jps[0]).split(' ')[i]]);
    if (t.some(x => !/^[a-z]+[1-6]$/.test(x[1] || ''))) return { err: tl('有字查不到粵拼，換一個試試', 'One of these characters has no Jyutping. Try another') }; if (t.length > 16) return { err: tl('一次最多 16 個字，請分句練', '16 characters at most. Split the sentence') };
    return { lang: 'yue', text: r.text, u: t.map(([c, jp]) => ({ c, jp })) };
  }
  await A.loadEn(); const w = text.match(/[a-z]+(?:'[a-z]+)?/gi) || [], u = [];
  for (const [i, x] of w.entries()) { const e = A.en(x); if (!e?.[1]) return { err: tl(`詞庫沒有「${x}」的音標，換一個試試`, `No phonetics for “${x}”. Try another word`) }; const sy = enSy(e[1]); if (w.length > 1 && sy.length === 1 && WEAK.has(x.toLowerCase())) sy[0].s = 0; sy.forEach(s => u.push({ ...s, w: i, word: x })) }
  if (!u.length) return { err: tl('先輸入要練的字詞', 'Type a word to practise first') }; if (u.length > 20) return { err: tl('句子太長，請分段練', 'Too long. Practise it in parts') };
  return { lang: 'en', text, u, words: w, ask: /\?\s*$/.test(text) ? (/^(do|does|did|is|are|am|was|were|can|could|will|would|have|has|had|should|may|shall)$/i.test(w[0]) ? 'up' : 'down') : w.length > 2 ? 'down' : '' };
}
async function setT(text) { cal = null; R = heard = mine = null; const t = await target(text).catch(() => ({ err: tl('英文詞庫載入失敗，請連網再試', 'The English dictionary did not load. Go online and try again') })); T = t; $('cq').value = text; draw() }

const line = pts => `<path class="me" fill="none" vector-effect="non-scaling-stroke" d="M${pts.map(([x, y]) => `${(14 + 72 * x).toFixed(1)} ${A.LV(y).toFixed(1)}`).join('L')}"/>`;
const col = (std, pts, big, sub, state) => `<div class="col ${state || ''}${big ? A.tc(sub) : ''}">${A.staff(std).replace('</svg>', (pts ? line(pts) : '') + '</svg>')}${big ? `<b>${esc(big)}</b>` : ''}<i>${esc(sub)}</i>${state ? `<small class="tag2 ${state}">${TAG[state]}</small>` : ''}</div>`;
function draw() {
  const p = $('cp'); if (!p) return; const step = cal && CAL[cal.length]; $('cbtn').dataset.idle = step ? tl(`按住，讀「${step[0]}」`, `Hold and say ${step[0]}`) : tl('按住說話', 'Hold to talk'); if (!$('cbtn').classList.contains('rec')) $('chint').textContent = $('cbtn').dataset.idle;
  $('cbtn').hidden = !step && !!(T?.err || !T || self.Talk?.theirs);
  if (step) p.innerHTML = `<p class="tag">${tl(`聲線校準，第 ${cal.length + 1} 個，共 3 個：${step[3]}`, `Voice setup, ${cal.length + 1} of 3: ${step[3]}`)}</p><div class="cols" style="--n:1">${col(A.toneLine(step[1]), null, step[0], step[1])}</div>`;
  else if (!T) p.innerHTML = `<p>${tl('正在準備', 'Getting ready')}</p>`; else if (T.err) p.innerHTML = `<p class="tag">${esc(T.err)}</p>`;
  else if (T.lang === 'yue') p.innerHTML = `<div class="cols" style="--n:${fold(T.u.length)};flex-wrap:wrap">${T.u.map((u, i) => col(A.toneLine(u.jp), R?.rows[i]?.line, u.c, u.jp, R?.rows[i]?.state)).join('')}</div>`;
  else p.innerHTML = `<p class="eng">${esc(T.text)}</p><div class="cols" style="--n:${Math.min(7, T.u.length)};flex-wrap:wrap;margin-top:6px">${T.u.map((u, i) => { const y = u.s === 1 ? 5 : u.s ? 3 : 1.4, v = R && V.clamp(3 + R.pow[i] * 1.5, .7, 5.3); return col([y, y, 24, 76], R && [[.08, v], [.92, v]], '', u.t, R?.st[i]) }).join('')}</div>`;
  $('ctools').innerHTML = step ? `<button data-act="cjp" data-jp="${step[1]}">${tl('聽示範', 'Hear it')}</button><button class="link" data-act="ccal0">${tl('不做了', 'Skip')}</button>` : T && !T.err ? `<button data-act="cmodel">${tl('聽示範', 'Hear it')}</button>${mine ? `<button data-act="cmine">${tl('聽自己', 'Hear me')}</button>` : ''}${self.Talk?.on ? `<button data-act="tnext" class="${R ? 'pri' : ''}">${tl('下一句', 'Next line')}</button><button class="link" data-act="tstop">${tl('停止對戲', 'Stop')}</button>` : `<button data-act="cnext">${tl('下一個', 'Next')}</button>`}<p class="mute">${tl('粗線是標準，細線是你', 'Thick line: the target. Thin line: you')}</p>` : '';
  if (!step && T && !T.err) p.insertAdjacentHTML('afterbegin', self.Talk?.tag(T.text) || '');
  if (self.Talk?.theirs) $('chint').textContent = tl('聽對方講', 'Listen to the other side');
  main();
}
const fold = n => n <= 6 ? n : Math.ceil(n / Math.ceil(n / 6)); // 長句分行，每行字數平均
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
function main() {
  const el = $('d-coach'); let h = '';
  if (R && T && !T.err && !cal) {
    const bad = R.st.filter(s => s === 'bad').length, none = R.st.filter(s => s === 'none').length, near = R.st.filter(s => s === 'near').length;
    h += `<section class="sec" aria-live="polite"><h2 class="ver">${esc(R.head || (bad ? tl(`有 ${bad} 個音要改`, `${pl(bad, 'sound')} to fix`) : none ? tl(`有 ${none} 個音聽不清，再讀一次`, `${pl(none, 'sound')} unclear. Say it again`) : near ? tl('聽得懂，有些音可以再準一點', 'People will get it. A bit sharper and it is spot on') : tl('讀得準', 'Purrfect')))}</h2><ul class="rows cr">${R.say.map(s => `<li><div class="rd${s.jp ? A.tc(s.jp) : ''}">${s.c ? `<b>${esc(s.c)}</b>` : ''}${esc(s.r)}</div><p><span class="tag2 ${s.state}">${TAG[s.state]}</span> ${esc(s.t)}</p>${s.jp ? `<button class="play" data-act="cjp" data-jp="${esc(s.jp)}" data-c="${esc(s.c)}" aria-label="${tl('播放', 'Play')} ${esc(s.jp)}">${A.PLAY}</button>` : '<span></span>'}</li>`).join('')}</ul></section>`;
  }
  if (!cal && T && !T.err) h += `<section class="sec"><h2>${tl('聽不聽得懂', 'Would people get it?')}</h2><div id="asr">${asr()}</div></section>`;
  if (!cal) h += self.Talk?.panel(T?.text) || '';
  if (!cal) h += `<section class="sec"><h2>${tl('聲線校準', 'Voice setup')}</h2><p>${me ? tl(`已校準（${new Date(me.at).toLocaleDateString(LOC)}）。換了人用，或者判斷常常偏高偏低，就重做一次。`, `Done on ${new Date(me.at).toLocaleDateString(LOC)}. Redo it if someone else is using this, or if results keep running high or low.`) : tl('每個人的聲音高低不同。先讀三個字，系統才知道你的「高」和「低」在哪裏，判斷會準很多。', 'Everyone’s voice sits at a different height. Read three characters so it learns your high and your low. Results get much better.')}</p><p style="margin-top:8px"><button class="${me ? '' : 'pri'}" data-act="ccal">${me ? tl('重新校準', 'Redo it') : tl('開始校準，約 20 秒', 'Start, about 20 seconds')}</button></p></section>`;
  const l = pool(); if (l.length && !cal) h += `<section class="sec"><h2>${tl('從生詞本挑', 'Pick from your words')}</h2><div class="chips">${l.slice(0, 16).map(e => `<button data-act="cpick" data-t="${esc(e.text)}">${esc(e.text)}<small>${e.n > 1 ? tl(`查過 ${e.n} 次`, `${e.n} lookups`) : esc(e.jp)}</small></button>`).join('')}</div></section>`;
  h += `<p class="mute">${tl('錄音和聲調分析只在這部裝置上進行，不會上傳。判斷用的是音高和輕重，環境太吵、聲音沙啞時會不準。', 'Recording and tone analysis stay on this device. Nothing is uploaded. It listens to pitch and loudness, so noise or a sore throat will throw it off.')}</p>`; el.innerHTML = h;
}
const pool = () => [...book.values()].filter(e => [...e.text].length <= 16).sort((a, b) => b.n - a.n || a.box - b.box || b.seen.at(-1) - a.seen.at(-1));

function judge(x, sr) {
  const fr = V.frames(x, sr); if (!V.bounds(fr) || fr.peak < -52) return { quiet: 1 };
  if (T.lang === 'yue') {
    const r = V.tones(fr, T.u.map(u => u.jp), me); if (!r) return { quiet: 1 };
    const say = r.rows.map((o, i) => { const t = +o.jp.slice(-1), c = T.u[i].c, b = { c, r: o.jp, jp: o.jp, state: o.state };
      return { ...b, t: o.state === 'none' ? tl('這個音太輕或太短，聽不出高低', 'Too soft or too short to hear the pitch') : o.state === 'good' ? tl(`第 ${t} 聲，${TN[t]}${o.alone && [1, 3, 6].includes(t) ? '。未校準時，單獨一個平調只能看出平不平，看不出高低' : ''}`, `Tone ${t}, ${TN[t]}${o.alone && [1, 3, 6].includes(t) ? '. Before voice setup, a single level tone can only be checked for flatness, not height' : ''}`) : o.state === 'near' ? tl(`介乎第 ${t} 聲和第 ${o.near} 聲，本地人也常混，不影響聽懂。想更準：${o.say}`, `Between tone ${t} and tone ${o.near}. Locals mix these up too, so people will understand. To sharpen it: ${o.say}`) : tl(`聽起來像第 ${o.near} 聲（${TN[o.near]}），應該是第 ${t} 聲（${TN[t]}）。${o.say}`, `Sounds like tone ${o.near} (${TN[o.near]}). It should be tone ${t} (${TN[t]}). ${o.say[0].toUpperCase() + o.say.slice(1)}`) } });
    if (me && r.rows.length > 1 && r.rows.every(o => o.state === 'good')) { me = { ...me, ref: +(me.ref * .85 + r.fit.ref * .15).toFixed(2) }; local.set('ybk.voice', me) }
    A.log(d => { d.say = d.say || [0, 0, 0, 0]; d.said = d.said || {}; const id = idOf('yue', T.text); d.said[id] = (d.said[id] || 0) + 1; d.tone = d.tone || {}; d.as = d.as || {}; for (const o of r.rows) { if (o.state === 'none') continue; const t = o.jp.slice(-1); d.say[0]++; d.say[{ good: 1, near: 2, bad: 3 }[o.state]]++; const a = d.tone[t] ||= [0, 0]; a[0]++; if (o.state === 'bad') { a[1]++; const k = t + o.near; d.as[k] = (d.as[k] || 0) + 1 } } });
    return { rows: r.rows, st: r.rows.map(o => o.state), say };
  }
  const r = V.stress(fr, T.u); if (!r) return { quiet: 1 }; const st = T.u.map(() => ''), say = []; let n = 0, bad = 0;
  T.words.forEach((w, k) => { const ix = T.u.map((u, i) => u.w === k ? i : -1).filter(i => i >= 0); if (ix.length < 2) return; const want = ix.find(i => T.u[i].s === 1) ?? ix[0], top = ix.reduce((a, b) => r.pow[b] > r.pow[a] ? b : a), gap = r.pow[top] - r.pow[want], s = top === want || gap < .45 ? 'good' : gap < .85 ? 'near' : 'bad'; n++; if (s === 'bad') bad++; st[want] = s; if (s === 'bad') st[top] = 'bad';
    const no = i => ix.indexOf(i) + 1; say.push({ c: '', r: w, state: s, t: s === 'good' ? tl(`重音在第 ${no(want)} 個音節「${T.u[want].t}」，對了`, `Stress on syllable ${no(want)}, “${T.u[want].t}”. Right`) : s === 'near' ? tl(`重音應該在第 ${no(want)} 個音節「${T.u[want].t}」，你讀得和「${T.u[top].t}」差不多重。把「${T.u[want].t}」再讀高、讀長一點`, `The stress belongs on syllable ${no(want)}, “${T.u[want].t}”, but “${T.u[top].t}” came out just as strong. Make “${T.u[want].t}” higher and longer`) : tl(`你把重音放在第 ${no(top)} 個音節「${T.u[top].t}」，應該在第 ${no(want)} 個「${T.u[want].t}」。把它讀高、讀長、讀響，其他音節輕輕帶過`, `You stressed syllable ${no(top)}, “${T.u[top].t}”. It should be syllable ${no(want)}, “${T.u[want].t}”. Say that one higher, longer and louder, and skim over the rest`) }) });
  if (T.ask) { const e = V.ending(fr), dir = !e ? '' : e.move > 1.2 ? 'up' : e.move < -1 ? 'down' : 'flat'; if (dir) say.push({ c: '', r: tl('句尾語調', 'Ending'), state: dir === T.ask ? 'good' : 'near', t: dir === T.ask ? (dir === 'up' ? tl('往上升，是問句的語調，對了', 'Rises like a question. Right') : tl('往下收，對了', 'Falls at the end. Right')) : T.ask === 'up' ? tl('這是「是不是」類的問句，句尾通常往上升，你讀得' + (dir === 'down' ? '往下掉' : '太平'), 'Yes-or-no questions usually rise at the end. Yours ' + (dir === 'down' ? 'fell' : 'stayed flat')) : tl(`${/\?/.test(T.text) ? 'wh- 開頭的問句' : '陳述句'}的句尾通常往下收，你讀得${dir === 'up' ? '往上揚，會像在問問題' : '太平'}`, `${/\?/.test(T.text) ? 'Wh- questions' : 'Statements'} usually fall at the end. Yours ${dir === 'up' ? 'rose, so it sounds like a question' : 'stayed flat'}`) }) }
  if (n) A.log(d => { d.stress = d.stress || [0, 0]; d.stress[0] += n; d.stress[1] += bad; d.said = d.said || {}; const id = idOf('en', T.text); d.said[id] = (d.said[id] || 0) + 1 });
  if (!say.length) say.push({ c: '', r: T.text, state: 'good', t: tl('只有一個音節，沒有重音可以比較。用下面的「聽不聽得懂」檢查發音', 'One syllable, so there is no stress to compare. Use “Would people get it?” below to check the sound') });
  return { pow: r.pow, st, say, head: say.some(s => s.state === 'bad') ? tl('重音位置要改', 'The stress needs to move') : say.some(s => s.state === 'near') ? tl('大致對，可以再準一點', 'Nearly there') : tl('輕重對了', 'Purrfect stress') };
}

self.Hold.coach = {
  start: () => { heard = null; if (canBoth && !cal && T && !T.err && local.get('ybk.asr', true)) listen(true) },
  done(x, sr) {
    if (cal) { const fr = V.frames(x, sr), b = V.bounds(fr), c = b && V.contour(fr, b); if (!c) return toast(tl('聽不清，請靠近話筒，讀長一點', 'Unclear. Move closer and hold the sound longer')); const s = CAL[cal.length]; cal.push([c.p, s[2]]);
      if (cal.length === 3) { const m = cal.map(q => V.mean(q[0].slice(1, 4))); if (m[0] - m[1] < 1 || m[1] - m[2] < .8) { cal = []; toast(tl('三個音的高低太接近。先聽示範，再由「詩」重新開始', 'The three came out at nearly the same height. Hear the example, then start again from 詩')) } else { const { ref, k } = V.tune(cal); me = { ref, k, at: Date.now() }; local.set('ybk.voice', me); cal = null; toast(tl('校準好了', 'Voice setup done')) } } return draw() }
    if (!T || T.err) return; mine = self.Sound.wav(x, sr).buf; const r = judge(x, sr); if (r.quiet) { R = null; toast(tl('聲音太小或太短，請靠近話筒再讀一次', 'Too quiet or too short. Move closer and say it again')) } else { R = r; self.Talk?.judged(r) } self.rec0?.stop?.(); draw();
  },
};

/* ───── 瀏覽器語音識別：只用來看聽不聽得懂 ───── */
const SR = self.SpeechRecognition || self.webkitSpeechRecognition, apple = /Apple/.test(navigator.vendor || ''), touch = matchMedia('(pointer:coarse)').matches, canBoth = !!SR && !apple && !touch;
let rec = null;
function asr() {
  if (!SR || asrOff) return `<p class="mute">${asrOff || tl('這個瀏覽器沒有語音識別，上面的聲調和重音分析照常可用。電腦上可以改用 Chrome。', 'This browser has no speech recognition. The tone and stress check above still works. On a computer, try Chrome.')}</p>`;
  const w = apple ? 'Apple' : /Edg/.test(navigator.userAgent) ? 'Microsoft' : 'Google', on = local.get('ybk.asr', true);
  return `${heard ? `<p class="big">${heard}</p>` : ''}${canBoth ? `<label class="ck"><input type="checkbox" id="asron" ${on ? 'checked' : ''}> ${tl('說話時同時用瀏覽器識別', 'Also run it while I speak')}</label>` : `<button data-act="clisten" aria-pressed="${!!rec}">${rec ? tl('正在聽，講吧', 'Listening, go ahead') : heard ? tl('再試一次', 'Try again') : tl('點一下，再讀一次', 'Tap, then say it again')}</button>`}<p class="mute">${tl(`這一項會把聲音交給${w}的語音識別服務，需要連網。`, `This part sends your voice to ${w}’s speech recognition and needs a connection.`)}</p>`;
}
const put = () => { const el = $('asr'); if (el) el.innerHTML = asr() };
function listen(both) {
  if (rec) return rec.stop(); const want = T, r = rec = self.rec0 = new SR(); let got = false; r.lang = want.lang === 'en' ? local.get('ybk.accent', 'en-GB') : apple ? 'zh-HK' : 'yue-Hant-HK'; r.maxAlternatives = 5; r.interimResults = false; if (!both) self.Mic.close();
  r.onresult = ev => { got = true; const alts = [...ev.results[ev.results.length - 1]].map(a => a.transcript.trim()).filter(Boolean); if (T === want && alts.length) { heard = compare(want, alts); put() } };
  r.onerror = ev => { got = true; const e = ev.error; if (/service-not-allowed|language-not-supported/.test(e) || (e === 'not-allowed' && self.Mic.live)) asrOff = tl('這部裝置在這裏不能用語音識別，上面的聲調和重音分析照常可用。iPhone 可以改在 Safari 裏打開試試。', 'Speech recognition is not available here. The tone and stress check above still works. On iPhone, try opening this in Safari.'); else heard = { 'no-speech': tl('沒有聽到聲音，再試一次', 'Nothing heard. Try again'), network: tl('需要連網才能識別', 'This needs a connection'), 'not-allowed': tl('沒有話筒權限', 'No mic access'), 'audio-capture': tl('話筒正被佔用，再試一次', 'The mic is busy. Try again') }[e] || (e === 'aborted' ? heard : tl('這次識別不到，再試一次', 'It could not make that out. Try again')) };
  r.onend = () => { if (rec === r) rec = null; if (!got && T === want) heard = tl('識別不到，再試一次', 'It could not make that out. Try again'); put() };
  try { r.start() } catch { rec = null } if (!both) put();
}
/* 懶音（ng 脫落、n 讀成 l）本地人很常見，當作聽得懂 */
const bare = j => j.replace(/[1-6]$/, '').replace(/^ng(?=[aeiou])/, '').replace(/^n(?=[aeiou])/, 'l');
function compare(t, alts) {
  if (t.lang === 'en') { const c = s => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim(), w = c(t.text); if (alts.some(a => ` ${c(a)} `.includes(` ${w} `))) return `<span class="tag2 good">${tl('聽得懂', 'Understood')}</span> ` + esc(alts[0]); const ip = c(alts[0]).split(' ').map(x => A.en(x)?.[1]?.replace(/\./g, '')).filter(Boolean).join(' '); return `<span class="tag2 bad">${tl('聽成別的', 'Misheard')}</span> ${tl(`「${esc(alts[0])}」${ip ? `（${esc(ip)}）` : ''}，目標是「${esc(t.text)}」（${esc(t.u.map(u => u.t).join(''))}）`, `as “${esc(alts[0])}”${ip ? ` (${esc(ip)})` : ''}. You wanted “${esc(t.text)}” (${esc(t.u.map(u => u.t).join(''))})`)}` }
  const want = t.u.map(u => u.jp), txt = t.u.map(u => u.c).join(''), han = s => A.norm([...s].filter(isHan).join('')); const L = alts.map(a => { const h = han(a); return { h, j: A.readText(h).map(x => x[1] || '') } }).filter(x => x.h);
  if (!L.length) return tl(`瀏覽器聽到的是「${esc(alts[0])}」，不是中文字，再試一次`, `The browser heard “${esc(alts[0])}”, which is not Chinese. Try again`); const same = (a, b) => a.length === b.length && a.every((v, i) => bare(v) === bare(b[i]));
  const hit = L.find(x => x.h.includes(txt)) || L.find(x => same(x.j, want)); if (hit) return `<span class="tag2 good">${tl('聽得懂', 'Understood')}</span> ${esc(hit.h)}${hit.h.includes(txt) ? '' : tl('（同音或只差聲調）', ' (same sound, or only the tone differs)')}`;
  const near = L.filter(x => x.j.length === want.length).sort((a, b) => a.j.filter((v, i) => bare(v) !== bare(want[i])).length - b.j.filter((v, i) => bare(v) !== bare(want[i])).length)[0]; if (!near) return `<span class="tag2 bad">${tl('聽成別的', 'Misheard')}</span> 「${esc(L[0].h)}」${want.length === 1 ? tl('。單字太短，識別常常不準，只作參考', '. Single characters are often misheard, so take this lightly') : ''}`;
  const diff = want.map((w, i) => { const [x] = A.parse(w), [y] = A.parse(near.j[i]); if (!y || bare(w) === bare(near.j[i])) return ''; return tl(`「${t.u[i].c}」${w} 聽成 ${near.j[i]}，${[x.i !== y.i && `聲母（${y.i || '沒有'} 應為 ${x.i || '沒有'}）`, x.f !== y.f && `韻母（${y.f} 應為 ${x.f}）`].filter(Boolean).join('和')}不同`, `${t.u[i].c} ${w} was heard as ${near.j[i]}: ${[x.i !== y.i && `first sound ${y.i || 'none'}, should be ${x.i || 'none'}`, x.f !== y.f && `ending ${y.f}, should be ${x.f}`].filter(Boolean).join('; ')}`) }).filter(Boolean);
  return `<span class="tag2 bad">${tl('聽成別的', 'Misheard')}</span> ${tl(`「${esc(near.h)}」。${esc(diff.join('；'))}`, `as ${esc(near.h)}. ${esc(diff.join('. '))}`)}${want.length === 1 ? tl('。單字太短，識別常常不準，只作參考', '. Single characters are often misheard, so take this lightly') : ''}`;
}

const pick = t => { self.Talk?.stop(1); setT(t); scrollTo({ top: 0 }) };
A.coachSet = t => setT(t); A.coachDraw = () => draw();
Object.assign(A.act, {
  cjp: b => { self.Mic.rest(); A.sayJp(b.dataset.jp, b.dataset.c || undefined) }, cmodel: () => { self.Mic.rest(); A.sayItem({ lang: T.lang, text: T.text, jp: T.u.map(u => u.jp).join(' ') }, T.lang === 'yue' ? .85 : 1) }, cmine: () => self.Sound.playBuf(mine),
  cnext: () => { const l = pool(); if (!l.length) return toast(tl('先去查幾個字，這裏就有得練', 'Look up a few words first, then come back to practise')); const i = l.findIndex(e => e.text === T?.text); pick(l[(i + 1) % l.length].text) }, cpick: b => { if (A.tab !== 'coach') { A.coachWord = b.dataset.t; location.hash = '#coach' } else pick(b.dataset.t) },
  ccal: () => { cal = []; R = null; draw(); scrollTo({ top: 0 }) }, ccal0: () => { cal = null; draw() }, clisten: () => listen(false),
});
document.addEventListener('submit', ev => { if (ev.target.id === 'cf') { ev.preventDefault(); self.Talk?.stop(1); setT($('cq').value) } });
document.addEventListener('change', ev => { if (ev.target.id === 'asron') local.set('ybk.asr', ev.target.checked) });
$('cq').addEventListener('focus', () => $('cq').select());
A.onroute.push(t => { if (t !== 'coach') { rec?.abort?.(); self.Talk?.stop(1); return } if (!A.ready) return draw(); const w = A.coachWord || T?.text || pool()[0]?.text || '銀行'; A.coachWord = ''; if (w !== T?.text) setT(w); else draw() });
self.Coach = { judge: (x, sr) => judge(x, sr), get R() { return R } };
}
