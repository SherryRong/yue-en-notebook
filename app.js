{
/* ───────── 小工具 ───────── */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MIN = 6e4, DAY = 864e5;
const isHan = c => /\p{Script=Han}/u.test(c);
const HK = Object.fromEntries('爲為 羣群 説說 麪麵 衞衛 綫線 麽麼 裡裏 啓啟 户戶 峯峰 牀床 温溫 脱脫 税稅 鈎鉤 滙匯 葱蔥 擡抬 粧妝 緑綠 録錄 内內 鷄雞 祕秘'.split(' ').map(p => [...p]));
const norm = s => [...s].map(c => HK[c] || c).join('');
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l6 5V4L8 9zM17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const local = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } } };
/* 沒有 Claude 也能跑：獨立網站版把生詞本存在這部裝置 */
const SOLO = !self.claude?.use;
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d };
const ago = t => { const n = Math.round((midnight(Date.now()) - midnight(t)) / DAY); return n < 1 ? tl('今日', 'today') : n === 1 ? tl('昨日', 'yesterday') : tl(n + ' 日前', n + ' days ago') };

/* ───────── 詞庫 ───────── */
/* 先載單字和 2.2 萬個常用詞就能查，其餘 8 萬詞在背景補上。
   詞庫檔存在裝置的 IndexedDB，之後打開不用再下載。改過任何詞庫檔，就要改 DICT_VER。 */
const DICT_VER = '2026-12-30b', FIRST = ['s2t.json', 'chars.json', 'words-common.json'], FIRST_BYTES = 26e5;
let C = new Map(), W = new Map(), WR = [], S2T = new Map(), SOUND = new Map(), E = null, ER = [], enWait = null, ready = false, full = false;
const idb = new Promise(done => {
  setTimeout(() => done(null), 1500);
  try { const q = indexedDB.open('ybk', 2); q.onupgradeneeded = () => { for (const n of ['files', 'voices']) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n) }; q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); done(q.result) }; q.onerror = () => done(null) } catch { done(null) }
});
const store = async (mode, fn, box = 'files') => { const d = await idb; if (!d) return null; return new Promise(ok => { try { const q = fn(d.transaction(box, mode).objectStore(box)); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null) } catch { ok(null) } }) };
async function getJson(name, tick) {
  const kept = await store('readonly', s => s.get(name));
  if (kept?.ver === DICT_VER) try { return JSON.parse(kept.text) } catch {}
  const r = await fetch(name); if (!r.ok) throw new Error(name);
  let text = '';
  if (r.body && tick) { const rd = r.body.getReader(), td = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; text += td.decode(value, { stream: true }); tick(value.length) } text += td.decode() }
  else text = await r.text();
  const v = JSON.parse(text); store('readwrite', s => s.put({ ver: DICT_VER, text }, name)); return v;
}
const addWords = w => { for (const r of w) { W.set(r[0], WR.length); WR.push(r) } };
async function loadDict() {
  let got = 0;
  const tick = n => { got += n; const b = $('bar'); if (b) b.style.width = Math.min(99, got / FIRST_BYTES * 100) + '%'; const l = $('loading'); if (l) l.textContent = tl(`第一次打開要下載詞庫，已收到 ${(got / 1e6).toFixed(1)} MB`, `Fetching the dictionary, first visit only: ${(got / 1e6).toFixed(1)} MB so far`) };
  const [s, c, w] = await Promise.all(FIRST.map(f => getJson(f, tick)));
  S2T = new Map(s); addWords(w);
  c.forEach((r, i) => { r.rank = i; C.set(r[0], r); const j = r[1][0]?.[0]; if (j) (SOUND.get(j) || SOUND.set(j, []).get(j)).push(r[0]) });
  ready = true;
}
/* 補上其餘詞語，再更新剛才未查到的結果；正在打字的欄位不動 */
async function loadMore(again = 1) {
  const from = Date.now();
  try { addWords(await getJson('words-more.json')); full = true; if (SOLO) keepEn() } catch { if (again) setTimeout(() => loadMore(0), 15e3); return }
  for (const e of [...book.values()]) if (e.lang === 'yue' && !e.def && e.added > from - 6e5 && W.has(e.text)) { const w = WR[W.get(e.text)]; if (w[2]) save({ ...e, jp: w[1].split('|')[0], def: w[2] }) }
  if (tab === 'lookup' && cur && !cur.demo && !cur.known && cur.kind !== 'wait' && !$('detail').contains(document.activeElement)) { const t = trail; look($('q').value); trail = t }
}
/* 獨立網站版：先把英文詞庫也存到裝置，離線時才查得到 */
async function keepEn() { if (navigator.connection?.saveData) return; const k = await store('readonly', s => s.get('english.json')); if (k?.ver === DICT_VER || E) return; try { const x = await fetch('english.json'); if (x.ok) { const text = await x.text(); await store('readwrite', s => s.put({ ver: DICT_VER, text }, 'english.json')) } } catch {} }
const loadEn = () => enWait ||= getJson('english.json').then(r => { ER = r; E = new Map(r.map((x, i) => [x[0].toLowerCase(), i])) }, e => { enWait = null; throw e });

const TJ = () => self.ToJyutping;
/* 整句按上下文注音；函式庫不在時退回每字最常用讀音 */
function readText(s) {
  try { if (TJ()) return TJ().getJyutpingList(s) } catch {}
  return [...s].map(c => [c, C.get(c)?.[1][0]?.[0] || null]);
}
/* 簡體 → 可能的繁體寫法 */
function trad(s) {
  let out = [''];
  for (const c of s) { const o = [c, ...(S2T.get(c) || '')]; out = out.flatMap(p => o.map(x => p + x)).slice(0, 240) }
  return out;
}
function findWord(s) {
  if (W.has(s)) return s;
  if (![...s].some(c => S2T.has(c))) return null;
  return trad(s).filter(v => W.has(v)).sort((a, b) => W.get(a) - W.get(b))[0] || null;
}
function split(s) {
  const a = [...s], out = [];
  for (let i = 0; i < a.length;) {
    if (!isHan(a[i])) { let j = i; while (j < a.length && !isHan(a[j])) j++; out.push({ raw: a.slice(i, j).join('') }); i = j; continue }
    let hit = null, n = 1;
    for (let L = Math.min(8, a.length - i); L > 1; L--) { const p = a.slice(i, i + L); if (p.every(isHan) && (hit = findWord(p.join('')))) { n = L; break } }
    if (!hit) hit = C.has(a[i]) ? a[i] : [...(S2T.get(a[i]) || a[i])][0];
    out.push({ w: hit }); i += n;
  }
  const j = readText(out.map(x => x.w ?? x.raw).join('')).filter(x => isHan(x[0])); let k = 0;
  for (const x of out) if (x.w) x.r = [...x.w].map(c => [c, j[k++]?.[1] || '']);
  return out;
}
const sameSound = (jp, not) => { const l = (SOUND.get(jp) || []).filter(c => c !== not), k = l.filter(c => C.get(c).rank < 3500); return (k.length ? k : l.slice(0, 2)).slice(0, 5) };

/* 把輸入變成一個可顯示的結果 */
function resolve(raw) {
  const q = raw.trim(); if (!q) return null;
  if ([...q].some(isHan)) {
    const t = norm(q).replace(/\s+/g, ''), n = [...t].length;
    if (n === 1) {
      const c = C.has(t) ? t : [...(S2T.get(t) || t)].find(x => C.has(x));
      if (!c) return { kind: 'none', lang: 'yue', text: t };
      return { kind: 'char', lang: 'yue', text: c, jps: C.get(c)[1].filter(r => r[1]).map(r => r[0]), def: C.get(c)[2], known: 1, also: [...(S2T.get(t) || '')].filter(x => x !== c && C.has(x)) };
    }
    const w = findWord(t);
    if (w) { const r = WR[W.get(w)]; return { kind: 'word', lang: 'yue', text: w, jps: r[1].split('|'), def: r[2], known: 1 } }
    const seg = split(q), fx = App.lines.get(q)?.split(' '); if (fx) { let k = 0; for (const s of seg) if (s.r) s.r = s.r.map(([c]) => [c, fx[k++] || '']) }
    if (n <= 6 && [...t].every(isHan)) return { kind: 'word', lang: 'yue', text: seg.map(s => s.w).join(''), jps: [seg.flatMap(s => s.r.map(x => x[1])).join(' ')], def: '', seg };
    return { kind: 'text', lang: 'yue', text: q, seg, jps: [seg.flatMap(s => s.r ? s.r.map(x => x[1]) : []).join(' ')], def: '' };
  }
  if (/^([a-z]+[1-6]\s*)+$/i.test(q)) {
    const jp = q.toLowerCase().match(/[a-z]+[1-6]/g).join(' '), hit = [];
    if (!jp.includes(' ')) { for (const [c, r] of C) { if (r[1].some(x => x[1] && x[0] === jp)) hit.push(c); if (hit.length > 40) break } }
    else for (const r of WR) { if (r[1].split('|').includes(jp)) hit.push(r[0]); if (hit.length > 40) break }
    return { kind: 'jp', text: jp, hit };
  }
  if (/[a-z]/i.test(q)) {
    if (!E) return { kind: 'wait' };
    const k = q.toLowerCase(), i = E.get(k) ?? E.get(k.replace(/(es|s|ed|ing)$/, ''));
    const like = []; if (k.length > 1) for (const r of ER) { if (r[0].toLowerCase().startsWith(k) && r[0].toLowerCase() !== k) like.push(r[0]); if (like.length > 5) break }
    if (i == null) return { kind: 'none', lang: 'en', text: q, like };
    const r = ER[i]; return { kind: 'en', lang: 'en', text: r[0], jps: [r[1], r[2]].filter(Boolean).slice(0, 1), us: r[1], dj: r[2], def: r[3], yue: r[4], base: r[5], known: E.has(k), like };
  }
  return { kind: 'none', lang: 'yue', text: q };
}

/* ───────── 聲調線 ───────── */
const TONE = { 1: [5, 5, tl('高平', 'high level')], 2: [2, 5, tl('高升', 'high rising')], 3: [3, 3, tl('中平', 'mid level')], 4: [2, 1, tl('低降', 'low falling')], 5: [2, 3, tl('低升', 'low rising')], 6: [2, 2, tl('低平', 'low level')] };
const LV = n => 58 - n * 9.6;
const staff = line => `<svg viewBox="0 0 100 58" preserveAspectRatio="none" aria-hidden="true">${[1,2,3,4,5].map(n => `<path class="st" vector-effect="non-scaling-stroke" d="M0 ${LV(n)}H100"/>`).join('')}${line ? `<path class="tn" fill="none" vector-effect="non-scaling-stroke" d="M${line[2]} ${LV(line[0])}L${line[3]} ${LV(line[1])}"/>` : ''}</svg>`;
const toneLine = jp => { const m = /([ptk]?)([1-6])$/.exec(jp || ''); return m && [...TONE[m[2]].slice(0, 2), 24, m[1] ? 48 : 76] };
const tc = jp => ' t' + (/[1-6]$/.exec(jp || '') || [0])[0]; // 聲調顏色
const toneName = jp => { const n = /[1-6]$/.exec(jp || ''); return n ? tl(`第 ${n[0]} 聲，${TONE[n[0]][2]}`, `Tone ${n[0]}, ${TONE[n[0]][2]}`) : '' };
function yueCols(text, jp, { hide, go } = {}) {
  const cs = [...text].filter(isHan), js = (jp || '').split(' ');
  return `<div class="cols" style="--n:${cs.length}">${cs.map((c, i) => `<${go ? `button data-go="${esc(c)}" aria-label="${tl(`查「${esc(c)}」${esc(js[i])}`, `Look up ${esc(c)} ${esc(js[i])}`)}"` : 'div'} class="col${hide ? '' : tc(js[i])}">${staff(hide ? null : toneLine(js[i]))}<b>${esc(c)}</b><i>${hide ? '？' : esc(js[i] || '—')}</i>${!hide && cs.length < 4 ? `<small>${toneName(js[i])}</small>` : ''}</${go ? 'button' : 'div'}>`).join('')}</div>`;
}
/* 英文：重音高、次重音中、弱讀低 */
function enCols(ipa) {
  const s = ipa.split('.').filter(Boolean); if (!s.length) return '';
  return `<div class="cols" style="--n:${s.length};margin-top:6px">${s.map(x => { const p = x[0] === 'ˈ' || s.length === 1 ? 5 : x[0] === 'ˌ' ? 3 : 1.4; return `<div class="col">${staff([p, p, p > 4 ? 18 : 30, p > 4 ? 82 : 70])}<i>${esc(s.length === 1 ? x.replace('ˈ', '') : x)}</i></div>` }).join('')}</div>`;
}
function ruby(seg) {
  return `<div class="ruby">${seg.map(s => s.w ? `<button data-go="${esc(s.w)}">${s.r.map(x => `<span class="${tc(x[1])}"><i>${esc(x[1])}</i><b>${esc(x[0])}</b></span>`).join('')}</button>` : `<em>${esc(s.raw)}</em>`).join('')}</div>`;
}

/* ───────── 發音：只用粵語語音，沒有就說明，不用普通話代替 ───────── */
const synth = self.speechSynthesis; let voices = [], utter = null, accent = local.get('ybk.accent', 'en-GB');
const getVoices = () => { voices = synth?.getVoices() || [] };
getVoices(); synth?.addEventListener?.('voiceschanged', getVoices);
const picked = k => { const n = local.get(k, ''); return n && voices.find(v => v.voiceURI === n) };
const yueVoice = () => picked('ybk.vyue') || voices.filter(v => /^(yue|zh[-_]hk)/i.test(v.lang) || /cantonese|粵|粤|廣東話/i.test(v.name)).sort((a, b) => /premium|enhanced|natural|neural|online/i.test(b.name) - /premium|enhanced|natural|neural|online/i.test(a.name))[0];
const enVoice = () => (picked('ybk.ven')?.lang.replace('_', '-') === accent && picked('ybk.ven')) || voices.find(v => v.lang.replace('_', '-') === accent) || voices.find(v => /^en/i.test(v.lang));
function say(text, lang, rate = 1) {
  getVoices(); const v = lang === 'en' ? enVoice() : yueVoice();
  if (!synth || (voices.length && !v)) return noVoice(lang);
  if (synth.speaking || synth.pending) synth.cancel(); self.Human?.hush(); const u = utter = new SpeechSynthesisUtterance(text);
  if (v) u.voice = v; u.lang = v?.lang || (lang === 'en' ? accent : 'zh-HK'); u.rate = rate;
  u.onstart = () => busy(); u.onend = () => { if (u === utter) ended() };
  u.onerror = e => { if (u !== utter) return; if (!/interrupted|canceled/.test(e.error)) noVoice(lang); ended() };
  busy(pressed); synth.speak(u);
}
/* 較自然的聲音多數要連網合成，會等一兩秒；等的時候按鈕會閃，讓人知道已經按到 */
let pressed = null, waiting = null, onEnd = null, endT = 0;
const busy = b => { waiting?.classList.remove('busy'); waiting = b || null; waiting?.classList.add('busy'); clearTimeout(busy.t); if (b) busy.t = setTimeout(() => busy(), 6000) };
const ended = () => { clearTimeout(endT); busy(); const f = onEnd; onEnd = null; f?.() };
/* 講完才做下一步。聲音沒有回報結束時，按長度估一個時間 */
function sayThen(x, f) { onEnd = null; if (synth?.speaking) synth.cancel(); onEnd = f; clearTimeout(endT); endT = setTimeout(ended, 4000 + 420 * [...x.text].length); sayItem(x) }
/* 單字多音時，讀一個只有這個音的同音字，避免機器讀錯 */
function sayJp(jp, c) {
  if (self.Pack?.syl(jp)) return;
  const only = x => C.get(x)?.[1].filter(r => r[1]).length === 1;
  const pick = c && only(c) ? c : (SOUND.get(jp) || []).find(only) || c || (SOUND.get(jp) || [])[0];
  if (pick) say(pick, 'yue', .85);
}
/* 有真人錄音就播真人，沒有才用機器音 */
function sayItem(x, rate, robot) {
  if (!x) return; if (!robot && self.Human?.play(x.id || idOf(x.lang, x.text), rate)) return;
  const jp0 = (x.jp ?? x.jps?.[0] ?? '').split('|')[0]; if (!robot && x.lang !== 'en' && self.Pack?.play(x.text, jp0, rate)) return;
  if (x.lang === 'en') return say(x.text, 'en', rate);
  if ([...x.text].length === 1) return sayJp(jp0, x.text);
  say(x.text, 'yue', rate);
}
function noVoice(lang) {
  const box = document.querySelector('[data-voice]:not([hidden])') || document.querySelector('[data-voice]');
  const msg = lang === 'en' ? tl('這部裝置沒有可用的英文語音。', 'This device has no English voice installed.') : tl('這部裝置沒有粵語語音，所以沒有播放（用普通話讀出來會教錯）。加裝方法：iPhone 或 Mac 在「設定 → 輔助使用」的朗讀聲音中加入「中文（香港）」；Windows 在「時間與語言 → 語音」加入「中文（香港特別行政區）」；Android 在文字轉語音設定下載「粵語（香港）」。', 'No Cantonese voice on this device, so nothing was played. A Mandarin voice would teach you the wrong sounds. To add one: on iPhone or Mac, go to Settings → Accessibility → Spoken Content and add Chinese (Hong Kong). On Windows, go to Time & language → Speech and add Chinese (Traditional, Hong Kong SAR). On Android, download Cantonese (Hong Kong) in the text-to-speech settings.');
  const el = [...document.querySelectorAll('[data-voice]')].find(e => e.offsetParent || e.parentElement?.offsetParent) || box;
  if (el) { el.textContent = msg; el.hidden = false } else toast(lang === 'en' ? tl('沒有可用的英文語音', 'No English voice available') : tl('這部裝置沒有粵語語音', 'No Cantonese voice on this device'));
}

/* ───────── 生詞本：先存本機，再同步到帳戶（每個詞一份文件） ───────── */
const book = new Map(), dirty = new Set(local.get('ybk.dirty', [])), gone = new Set(local.get('ybk.gone', []));
for (const e of local.get('ybk.items', [])) book.set(e.id, e);
let col = null, synced = false, flushing = false, syncNote = '正在連接帳戶';
const idOf = (lang, t) => { const h = [...t].map(c => c.codePointAt(0).toString(16)); let s = h.join('-'); if (s.length > 150) { let x = 5381; for (const c of t) x = (x * 33 ^ c.codePointAt(0)) >>> 0; s = h.slice(0, 20).join('-') + '_' + x.toString(36) } return lang + '_' + s };
function persist() {
  if (SOLO) { dirty.clear(); gone.clear() }
  if (!local.set('ybk.items', [...book.values()]) && SOLO) toast(tl('這部裝置存不下了，請先到生詞本匯出備份', 'This device is out of space. Export a backup from Words first'));
  local.set('ybk.dirty', [...dirty]); local.set('ybk.gone', [...gone]) }
/* 刪除記號。同步時靠它分辨「這裏刪了」和「另一部裝置還沒有」。鍵：w:字詞、r:錄音、s:自己的對白 */
function tomb(key, on) { const t = local.get('ybk.tomb', {}); if (on === undefined) return t[key] || 0; if (on) t[key] = Date.now(); else if (t[key]) delete t[key]; else return; local.set('ybk.tomb', t) }
function save(e) { const old = book.get(e.id); if ((old?.note || '') !== (e.note || '')) e.nt = Date.now(); e.upd = Date.now(); tomb('w:' + e.id, false); App.touch(); book.set(e.id, e); dirty.add(e.id); gone.delete(e.id); persist(); flush(); refresh() }
function remove(id) { tomb('w:' + id, true); App.touch(); book.delete(id); dirty.delete(id); gone.add(id); persist(); flush(); refresh() }
async function flush() {
  if (!col || !synced || flushing) return; flushing = true;
  try {
    for (const id of [...gone]) { await col.doc(id).delete(); gone.delete(id) }
    for (const id of [...dirty]) { const e = book.get(id); if (!e) { dirty.delete(id); continue } const u = e.upd; await col.doc(id).set(JSON.parse(JSON.stringify(e))); if (book.get(id)?.upd === u) dirty.delete(id) }
    syncNote = '已同步到你的 Claude 帳戶，換裝置也看得到';
  } catch (x) { syncNote = x?.code === 'quota_exceeded' ? '帳戶儲存空間已滿，新內容只存在這部裝置' : '暫時未能同步，內容已存在這部裝置' ; persist(); flushing = false; note(); return }
  persist(); flushing = false; note(); if (dirty.size || gone.size) flush();
}
function note() { $('sync').textContent = tl(`共 ${book.size} 個。${syncNote}。`, `${pl(book.size, 'word')}. ${syncNote}.`) }
/* 同一部裝置開了兩個分頁時，跟着另一頁更新 */
if (SOLO) addEventListener('storage', ev => { if (ev.key !== 'ybk.items') return; book.clear(); for (const e of local.get('ybk.items', [])) book.set(e.id, e); refresh() });
async function connect() {
  const offline = () => { syncNote = SOLO ? tl('內容存在這部裝置，想手機和電腦共用，可以開啟下面的同步', 'Saved on this device. To share it between phone and computer, turn on sync below') : '內容只存在這部裝置的瀏覽器'; note() };
  if (!self.claude?.use) return offline();
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id?.();
  if (!db || !id) return offline();
  col = db.collection('data/users/' + id);
  const slow = setTimeout(() => { syncNote = '暫時未能連接帳戶，內容已存在這部裝置'; note() }, 1e4);
  col.onSnapshot(s => {
    const seen = new Set();
    for (const d of s.docs) {
      const r = d.data(); if (!r?.text || gone.has(d.id)) continue; seen.add(d.id); const l = book.get(d.id);
      if (!l || !dirty.has(d.id)) { if (!l || (r.upd || 0) >= (l.upd || 0)) book.set(d.id, structuredClone(r)) }
      else if (!synced) { // 連線前在本機加過同一個詞：合併查詢次數和備註
        l.seen = [...new Set([...(r.seen || []), ...l.seen])].sort((a, b) => a - b).slice(-30); l.n = Math.max(l.n, r.n || 0, l.seen.length); l.added = Math.min(l.added, r.added || l.added); l.note ||= r.note || ''; l.ex ||= r.ex; l.upd = Date.now();
      }
    }
    if (!s.metadata.fromCache) {
      clearTimeout(slow); for (const k of [...book.keys()]) if (!seen.has(k) && !dirty.has(k)) book.delete(k);
      synced = true; syncNote = '已同步到你的 Claude 帳戶，換裝置也看得到'; flush();
    }
    persist(); refresh();
  }, () => { clearTimeout(slow); col = null; syncNote = '帳戶連線中斷，內容已存在這部裝置'; note() });
}

/* 查一次就記一次；再查同一個詞代表忘了，複習會提前 */
const STEP = [0, 1, 2, 4, 8, 16, 35, 90];
function record(r, extra = {}) {
  const id = idOf(r.lang, r.text), now = Date.now(); let e = book.get(id);
  if (!e) e = { id, lang: r.lang, text: r.text, jp: r.jps?.[0] || '', def: r.def || '', note: '', n: 1, seen: [now], added: now, box: 0, due: now + 10 * MIN, revs: 0, oks: 0, ...extra };
  else { e = { ...e, ...extra }; if (now - e.seen.at(-1) > MIN) { e.n++; e.seen = [...e.seen, now].slice(-30); e.box = 0; e.due = now + 10 * MIN } else if (!Object.keys(extra).length) return e }
  save(e); return e;
}
const dueList = lang => [...book.values()].filter(e => e.due <= Date.now() && (!lang || e.lang === lang)).sort((a, b) => a.due - b.due);

/* ───────── 查音 ───────── */
let cur = null, tab = 'lookup', idle = 0, skip = new Set(), trail = [], sample = null, dl = null;
const CAT = { lookup: 'sit', coach: 'meow', words: 'play', review: 'treat', report: 'sleep' };
/* 每次打開隨機抽一句對話，下面再抽幾個常用詞 */
let openLine = null, common = [];
const rnd = l => l[Math.random() * l.length | 0];
function opener(next) {
  if (next || !openLine) { const all = (self.SCENES || []).flatMap(s => s.l.map(l => [s, l])), last = local.get('ybk.last', []); openLine = rnd(all.filter(x => !last.includes(x[1][1]))) || rnd(all); if (!openLine) return null; local.set('ybk.last', [...last, openLine[1][1]].slice(-60)) }
  const [s, l] = openLine; return { ...resolve(l[1]), def: l[3], demo: 1, from: tl(`${s.t[0]}，${s.who[0][l[0]]}說`, `${s.t[1]}. ${s.who[1][l[0]]}:`) };
}
function commonWords(next) {
  if (ready && (next || !common.length)) { const was = new Set(common), p = self.COMMON.filter(t => W.has(t) && !was.has(WR[W.get(t)]) && !book.has(idOf('yue', t))); common = Array.from({ length: 6 }, () => p.splice(Math.random() * p.length | 0, 1)[0]).filter(Boolean).map(t => WR[W.get(t)]) }
  return common;
}
function look(raw, { log, from } = {}) {
  if (from && cur && !cur.demo && cur.text !== raw) trail.push(cur.text);
  clearTimeout(idle); cur = ready ? resolve(raw) || opener() : null; if (!cur) return;
  if (cur.kind === 'wait') { $('plate').innerHTML = tl('<p>正在載入英文詞庫（約 4 MB）</p>', '<p>Loading the English dictionary (about 4 MB)</p>'); $('detail').innerHTML = ''; return loadEn().then(() => look($('q').value, { log }), () => { $('plate').innerHTML = tl('<p>英文詞庫載入失敗。請檢查網絡後再按一次「查」。</p>', '<p>The English dictionary did not load. Check your connection, then press Go again.</p>') }) }
  const mine = cur.kind === 'char' && book.get(idOf('yue', cur.text))?.jp; if (mine) cur.jps = [mine, ...cur.jps.filter(j => j !== mine)];
  const can = (cur.known || (log && cur.kind === 'word')) && !cur.demo && ['char', 'word', 'en'].includes(cur.kind);
  if (can && log) { skip.delete(cur.text); record(cur) }
  else if (can && !skip.has(cur.text)) idle = setTimeout(() => record(cur), 1800);
  drawPlate(); drawDetail();
}
function drawPlate() {
  const r = cur, p = $('plate'); let h = '';
  if (r.kind === 'char' || r.kind === 'word') h = yueCols(r.text, r.jps[0], { go: r.kind === 'word' });
  else if (r.kind === 'text') h = ruby(r.seg);
  else if (r.kind === 'en') h = `<p class="eng" lang="en">${esc(r.text)}</p>${enCols(r.us)}`;
  else if (r.kind === 'jp') h = `<p class="tag">${tl(`讀 <b>${esc(r.text)}</b> 的字詞`, `Words that sound like <b>${esc(r.text)}</b>`)}</p><div class="chips" style="justify-content:center;margin-top:10px">${r.hit.map(x => `<button data-go="${esc(x)}">${esc(x)}</button>`).join('') || tl('詞庫裏沒有這個讀音，請檢查拼法和聲調。', 'No word has this sound. Check the spelling and the tone number.')}</div>`;
  else h = `<p class="eng">${esc(r.text)}</p><p class="tag">${tl('詞庫未收。問到讀音後，可以在下面自己記。', 'Not in the dictionary. Once someone tells you how to say it, write it down below.')}</p>`;
  if (r.def && r.lang === 'yue') h += `<p class="gloss" lang="en">${esc(r.def)}</p>`;
  if (r.kind === 'word' && !r.known) h += !full ? tl('<p class="tag">較少用的詞仍在載入，先按字顯示讀音。</p>', '<p class="tag">Rarer words are still loading. Showing each character on its own for now.</p>') : tl('<p class="tag">詞庫沒有收錄整個詞，讀音是按字推斷的，可能有變調。</p>', '<p class="tag">This word is not in the dictionary. The sound is guessed character by character, so a tone may differ.</p>');
  const snd = !['jp'].includes(r.kind);
  p.innerHTML = (r.demo ? `<p class="tag from">${esc(r.from)}</p>` : '') + h + (snd ? `<div class="tools"><button class="play" data-act="say" aria-label="${tl('播放', 'Play')}">${PLAY}</button><button data-act="slow">${tl('慢速', 'Slow')}</button>${SOLO && ['char', 'word', 'text', 'en'].includes(r.kind) ? `<button data-act="coach">${tl('跟讀', 'Say it')}</button>` : ''}${r.demo ? `<button data-act="another">${tl('換一句', 'Another')}</button>` : ''}${trail.length ? `<button class="link" data-act="back">${tl(`返回「${esc(trail.at(-1))}」`, `Back to ${esc(trail.at(-1))}`)}</button>` : ''}<p id="log"></p></div><div class="voice" data-voice hidden></div>` : '');
  drawLog();
}
function drawLog() {
  const el = $('log'); if (!el || !cur) return;
  const e = cur.lang && book.get(idOf(cur.lang, cur.text));
  if (!e) { el.innerHTML = cur.kind === 'none' ? '' : `<button data-act="add">${cur.kind === 'text' ? tl('收藏整句', 'Save sentence') : tl('記入生詞本', 'Save to words')}</button>`; return }
  const prev = e.seen.at(-2);
  el.innerHTML = `${e.n > 1 ? tl(`<b>第 ${e.n} 次查</b>${prev ? `，上次是${ago(prev)}` : ''}`, `<b>Looked up ${e.n} times</b>${prev ? `, last ${ago(prev)}` : ''}`) : tl(tl('已記入生詞本', 'Saved to your words'), 'Saved to your words')} <button class="link" data-act="drop">${tl('移出', 'Remove')}</button>`;
}
const chip = (t, sub) => `<button data-go="${esc(t)}">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
const jpOf = t => W.has(t) ? WR[W.get(t)][1].split('|')[0] : C.get(t)?.[1][0]?.[0] || '';
function drawDetail() {
  const r = cur; let a = '', b = '';
  if (r.kind === 'char') {
    const e = book.get(idOf('yue', r.text)), mine = e?.jp || r.jps[0], all = C.get(r.text)[1].filter(x => x[1] || x[2].length);
    a = `<h2>${all.length > 1 ? tl(`「${esc(r.text)}」有 ${all.length} 個讀音，看詞語分辨`, `${esc(r.text)} has ${all.length} readings. The word decides which`) : tl('讀音和例詞', 'Sound and example words')}</h2><ul class="rows">${all.map(([j, m, ex]) => `<li><div class="rd${tc(j)}">${esc(j)}<small>${m ? toneName(j) : tl('少用', 'rare')}</small></div><div><div class="chips">${ex.map(x => chip(x)).join('')}</div>${sameSound(j, r.text).length ? `<p class="mute">${tl(`同音字：${esc(sameSound(j, r.text).join('、'))}`, `Sounds the same: ${esc(sameSound(j, r.text).join('、'))}`)}</p>` : ''}${all.length > 1 ? (mine === j ? `<p class="mute"><b>${tl('生詞本記的是這個音', 'This is the one in your words')}</b></p>` : `<button class="link" data-act="pick" data-jp="${esc(j)}">${tl('改記這個音', 'Use this one instead')}</button>`) : ''}</div><button class="play" data-act="jp" data-jp="${esc(j)}" aria-label="${tl('播放', 'Play')} ${esc(j)}">${PLAY}</button></li>`).join('')}</ul>`;
    if (r.also?.length) a += `<p class="mute" style="margin-top:8px">${tl('你輸入的可能是簡體，也可以查：', 'That may be a simplified character. You can also look up:')}</p><div class="chips">${r.also.map(x => chip(x)).join('')}</div>`;
  } else if (r.kind === 'word') {
    const js = r.jps[0].split(' ');
    a = `<h2>${tl('逐字拆開', 'Character by character')}</h2><ul class="rows">${[...r.text].map((c, i) => `<li><div class="rd${tc(js[i])}"><b>${esc(c)}</b>${esc(js[i])}</div><p class="mute">${toneName(js[i])}${sameSound(js[i], c).length ? `<br>${tl(`同音字：${esc(sameSound(js[i], c).join('、'))}`, `Sounds the same: ${esc(sameSound(js[i], c).join('、'))}`)}` : ''}</p><button class="play" data-act="jp" data-jp="${esc(js[i])}" data-c="${esc(c)}" aria-label="${tl('播放', 'Play')} ${esc(js[i])}">${PLAY}</button></li>`).join('')}</ul>`;
    if (r.jps.length > 1) a += `<p class="mute">${tl(`另一讀法：${esc(r.jps.slice(1).join('；'))}`, `Also read: ${esc(r.jps.slice(1).join('; '))}`)}</p>`;
    if (r.seg && r.seg.length > 1) a += `<h2 style="margin-top:20px">${tl('裏面的詞', 'Words inside')}</h2>${ruby(r.seg)}`;
  } else if (r.kind === 'text') a = tl('<h2>點句子裏的詞，看詳細讀音</h2><p class="mute">只有你點過的詞會記入生詞本。</p>', '<h2>Tap a word in the sentence for details</h2><p class="mute">Only the words you tap are saved.</p>');
  else if (r.kind === 'en') {
    a = `<h2>${tl('中文意思', 'Meaning in Chinese')}</h2><p>${esc(r.def)}</p>`;
    if (r.yue.length) a += `<h2 style="margin-top:22px">${tl('可以對應的中文詞和粵語讀音', 'Chinese words for it, in Cantonese')}</h2><div class="chips">${r.yue.map(x => chip(x, jpOf(x))).join('')}</div>`;
    a += `<h2 style="margin-top:22px">${tl(tl('音標', 'Phonetics'), 'Phonetics')}</h2><ul class="rows">${r.us ? `<li><span>${tl('美式', 'American')}</span><span class="rd" style="font-family:sans-serif">${esc(r.us.split('.').length > 1 ? r.us : r.us.replace('ˈ', ''))}</span></li>` : ''}${r.dj ? `<li><span>${tl('字典音標', 'Dictionary')}</span><span class="rd" style="font-family:sans-serif">${esc(r.dj)}</span></li>` : ''}</ul><div class="bar2" style="margin-top:10px"><span class="mute">${tl('播放口音', 'Accent')}</span><div class="seg"><button data-act="acc" data-v="en-GB" aria-pressed="${accent === 'en-GB'}">${tl('英式', 'British')}</button><button data-act="acc" data-v="en-US" aria-pressed="${accent === 'en-US'}">${tl('美式', 'American')}</button></div></div>`;
    if (r.base) a += `<p class="mute">${tl('原形：', 'Base form:')}</p><div class="chips">${chip(r.base)}</div>`;
  } else if (r.kind === 'none') a = `<h2>${tl('自己記下讀音', 'Write down the sound yourself')}</h2>${editor({ jp: '', def: '', note: '' }, r.lang)}<p style="margin-top:10px"><button class="pri" data-act="own">${tl('記入生詞本', 'Save to words')}</button></p>`;
  if (r.like?.length) a += `<h2 style="margin-top:22px">${tl(`以「${esc($('q').value.trim())}」開頭的字`, `Words starting with ${esc($('q').value.trim())}`)}</h2><div class="chips">${r.like.map(x => chip(x)).join('')}</div>`;
  if (['char', 'word', 'en'].includes(r.kind) && !r.demo) {
    const e = book.get(idOf(r.lang, r.text));
    b = `<h2>${tl('備註', 'Note')}</h2><textarea id="memo" rows="2" aria-label="${tl('備註', 'Note')}" placeholder="${tl('例如：阿May 教的，在茶餐廳聽到', 'e.g. May taught me this at the cha chaan teng')}">${esc(e?.note)}</textarea><p class="mute">${tl('寫了備註會自動記入生詞本。', 'Adding a note also saves the word.')}</p>${SOLO && !e?.ex ? '' : '<h2 style="margin-top:22px">例句</h2><div id="ex"></div>'}`;
  }
  if (b && self.Human) b = Human.panel() + b;
  if (['char', 'word', 'en'].includes(r.kind)) a += '<div id="pex"></div>';
  $('detail').innerHTML = `<section>${a}</section><section>${b}</section>`; self.Talk?.examples(cur); self.Human?.fill(cur); drawEx(); drawRecent();
}
function drawEx() {
  const el = $('ex'); if (!el || !cur) return; const x = book.get(idOf(cur.lang, cur.text))?.ex;
  el.innerHTML = (x ? `${x.note ? `<p>${esc(x.note)}</p>` : ''}${x.list.map((s, i) => `<div class="ex">${ruby(split(String(s.yue)))}<p lang="en">${esc(s.en)}</p><div class="chips" style="margin-top:6px"><button data-act="exs" data-i="${i}" data-l="yue">聽粵語</button><button data-act="exs" data-i="${i}" data-l="en">聽英文</button></div></div>`).join('')}<p class="mute">例句由 Claude 寫，粵拼由詞庫標注。</p>` : '')
    + (sample ? `<button data-act="ai">${x ? '換兩句' : '請 Claude 寫兩句例句'}</button>${x ? '' : '<p class="mute">會用到你的 Claude 用量。</p>'}` : x ? '' : '<p class="mute">在 Claude 裏打開這一頁，就可以請 Claude 寫例句。</p>');
}
async function askAi(btn) {
  const r = cur, had = book.get(idOf(r.lang, r.text))?.ex; btn.disabled = true; btn.textContent = 'Claude 正在寫';
  const prompt = `你在幫一個住在香港、粵語和英文都有基礎的人練習。目標詞：「${r.text}」${r.lang === 'yue' ? `（粵拼 ${r.jps[0]}）` : ''}${r.def ? `，字典釋義：${r.def}` : ''}。
寫兩句香港人日常真的會講的句子，每句都有粵語口語版（用粵語用字，例如係、唔、嘅、喺，不要書面語，15 字以內）和自然的英文版。${r.lang === 'yue' ? '粵語版要包含目標詞，讀音要跟上面的粵拼一致。' : '英文版要包含目標詞。'}再用一句繁體中文說明這個詞的用法或場合；不確定就寫空字串。${had ? '不要重複這些句子：' + had.list.map(s => s.yue).join('／') : ''}
只回覆 JSON：{"note":"…","list":[{"yue":"…","en":"…"},{"yue":"…","en":"…"}]}`;
  try {
    const v = await sample.json(prompt, had ? { cache: false } : {});
    const list = (Array.isArray(v?.list) ? v.list : []).filter(s => s?.yue && s?.en).slice(0, 3).map(s => ({ yue: String(s.yue).slice(0, 120), en: String(s.en).slice(0, 240) }));
    if (!list.length) throw { code: 'invalid_json' };
    record(r, { ex: { note: String(v.note || '').slice(0, 200), list } }); if (cur === r) drawEx();
  } catch (e) {
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e?.code)) { sample = null; drawEx(); return }
    btn.disabled = false; btn.textContent = '再試一次'; toast(e?.code === 'rate_limited' ? '已到用量上限，請稍後再試' : '這次沒有成功，請再試一次');
  }
}
function drawRecent() {
  const l = [...book.values()].sort((a, b) => b.seen.at(-1) - a.seen.at(-1)).filter(e => e.text !== cur?.text).slice(0, 12);
  $('recent').innerHTML = (cur?.demo && commonWords().length ? `<h2>${tl('今日常用詞', 'Everyday words')}</h2><div class="chips">${common.map(r => chip(r[0], r[1].split('|')[0])).join('')}<button class="link" data-act="words6">${tl('換一批', 'New set')}</button></div><p style="height:26px"></p>` : '') + (l.length ? `<h2>${tl('最近查過', 'Looked up lately')}</h2><div class="chips">${l.map(e => `<button data-peek="${esc(e.id)}">${esc(e.text.length > 14 ? e.text.slice(0, 13) + '…' : e.text)}<small>${e.n > 1 ? tl(`查過 ${e.n} 次`, `${e.n} lookups`) : ago(e.seen.at(-1))}</small></button>`).join('')}</div>`
    : `<h2>${tl('試查一下', 'Try one of these')}</h2><div class="chips">${['行', '粥粉麵飯', '冚唪唥', '我哋聽日去邊度飲茶', 'schedule'].map(x => chip(x)).join('')}</div>`);
}

/* ───────── 生詞本 ───────── */
let open = null, shown = 60, fl = '', so = 'last';
const lv = e => `<span class="lv" role="img" aria-label="${tl(`熟悉度 ${Math.min(5, e.box)}／5`, `Familiarity ${Math.min(5, e.box)} of 5`)}">${[1,2,3,4,5].map(i => `<u class="${e.box >= i ? 'on' : ''}"></u>`).join('')}</span>`;
const editor = (e, lang) => `<label>${lang === 'en' ? tl('音標', 'Phonetics') : tl('粵拼', 'Jyutping')}<input data-f="jp" value="${esc(e.jp)}" autocapitalize="off" spellcheck="false" placeholder="${lang === 'en' ? 'ˈsɛd' : tl('例如 zuk1', 'e.g. zuk1')}"></label><label>${tl('意思', 'Meaning')}<input data-f="def" value="${esc(e.def)}"></label><label>${tl('備註', 'Note')}<input data-f="note" value="${esc(e.note)}" placeholder="${tl('跟誰學的、在哪裏聽到', 'Who taught you, where you heard it')}"></label>`;
const dueText = e => { const d = e.due - Date.now(); return d <= 0 ? tl('現在可複習', 'Due now') : d < 60 * MIN ? tl(`${Math.ceil(d / MIN)} 分鐘後`, `in ${Math.ceil(d / MIN)} min`) : midnight(e.due) === midnight(Date.now()) ? tl('今日稍後', 'later today') : tl(`${Math.round((midnight(e.due) - midnight(Date.now())) / DAY)} 日後`, `in ${pl(Math.round((midnight(e.due) - midnight(Date.now())) / DAY), 'day')}`) };
function drawBook() {
  note(); if ($('list').contains(document.activeElement) && document.activeElement.matches('input')) return;
  const k = $('find').value.trim().toLowerCase(), t = norm(k);
  const l = [...book.values()].filter(e => (!fl || e.lang === fl) && (!k || e.text.toLowerCase().includes(t) || `${e.jp} ${e.def} ${e.note}`.toLowerCase().includes(k)))
    .sort(so === 'n' ? (a, b) => b.n - a.n || a.box - b.box : (a, b) => b.seen.at(-1) - a.seen.at(-1));
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === fl));
  document.querySelectorAll('#sort button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === so));
  $('list').innerHTML = l.slice(0, shown).map(e => `<li data-id="${esc(e.id)}"><div class="ln"><button class="play" data-act="bsay" aria-label="${tl('播放', 'Play')} ${esc(e.text)}">${PLAY}</button><button class="wd" data-act="open" aria-expanded="${open === e.id}"><span><b>${esc(e.text)}</b><i>${esc(e.jp)}</i></span><span>${esc(e.def.length > 70 ? e.def.slice(0, 68) + '…' : e.def)}${e.note ? `<br>${tl(`備註：${esc(e.note)}`, `Note: ${esc(e.note)}`)}` : ''}</span></button><div class="st8">${lv(e)}${tl(`查過 <b>${e.n}</b> 次`, `<b>${e.n}</b> ${e.n === 1 ? 'lookup' : 'lookups'}`)}<br>${dueText(e)}</div></div>${open === e.id ? `<div class="ed">${editor(e, e.lang)}<div class="bar2"><button data-act="see">${tl('看詳細讀音', 'Full details')}</button><button data-act="now">${tl('今日再複習', 'Review today')}</button><button data-act="del">${tl('刪除', 'Delete')}</button></div></div>` : ''}</li>`).join('')
    || `<li><p style="padding:20px 0">${book.size ? tl('沒有符合的字詞。', 'Nothing matches.') : tl('還沒有字詞。到「查音」查過的字會自動出現在這裏，也可以在下面一次加入多個。', 'No words yet. Anything you look up lands here by itself, or add a batch below.')}</p></li>`;
  $('more').innerHTML = l.length > shown ? `<button data-act="more">${tl(`顯示更多（還有 ${l.length - shown} 個）`, `Show more (${l.length - shown} left)`)}</button>` : '';
}
async function bulk() {
  const lines = $('bulk').value.split('\n').map(s => s.trim()).filter(Boolean); if (!lines.length) return;
  if (lines.some(l => !/\p{Script=Han}/u.test(l))) await loadEn().catch(() => {});
  let n = 0;
  for (const l of lines) {
    const m = /^(.*?\p{Script=Han}[^a-z]*?)\s*((?:[a-z]+[1-6]\s*)+)?$/iu.exec(l), t = m ? m[1].trim() : l, r = resolve(t); if (!r || ['jp', 'wait'].includes(r.kind)) continue;
    record({ ...r, jps: [m?.[2]?.trim().toLowerCase() || r.jps?.[0] || ''] }, m?.[2] ? { jp: m[2].trim().toLowerCase() } : {}); n++;
  }
  $('bulk').value = ''; toast(tl(`已加入 ${n} 個`, `Added ${pl(n, 'word')}`));
}
/* 存檔：Claude 裏用它的下載功能；手機用分享面板；電腦直接下載 */
async function saveFile(name, text, type) {
  if (dl) { await dl.save({ filename: name, data: text }); return true }
  const f = new File([text], name, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' } } }
  if (!SOLO) return false;
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
const today = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, 0)}-${String(x.getDate()).padStart(2, 0)}` };
async function backup() {
  if (!book.size) return toast(tl('生詞本還是空的', 'Your word list is empty'));
  try { const extra = await App.pack(); toast(await saveFile(`${tl('Pawnounce Note 備份', 'Pawnounce Note backup')} ${today()}.json`, JSON.stringify({ app: 'ybk', ver: 1, at: Date.now(), items: [...book.values()], ...extra }), 'application/json') ? tl('備份已匯出', 'Backup exported') : tl('這裏不能匯出檔案', 'Files cannot be exported here')) } catch (e) { if (e?.code !== 'declined') toast(tl('匯出沒有成功', 'The export did not work')) }
}
/* 只留認得的欄位，補上缺的 */
function cleanItem(x) {
  if (!x || typeof x.text !== 'string' || !x.text || !['yue', 'en'].includes(x.lang)) return null;
  const str = (v, n) => String(v ?? '').slice(0, n), num = (v, y) => Number.isFinite(v) ? v : y, now = Date.now(), text = str(x.text, 400), seen = (Array.isArray(x.seen) ? x.seen : []).filter(Number.isFinite);
  const n = { id: idOf(x.lang, text), lang: x.lang, text, jp: str(x.jp, 900), def: str(x.def, 400), note: str(x.note, 1000), n: num(x.n, 1), seen: seen.length ? seen : [now], added: num(x.added, now), box: Math.min(7, Math.max(0, Math.floor(num(x.box, 0)))), due: num(x.due, now), revs: num(x.revs, 0), oks: num(x.oks, 0), upd: num(x.upd, 0) || num(x.added, now) };
  if (Number.isFinite(x.nt)) n.nt = x.nt;
  if (Array.isArray(x.ex?.list)) n.ex = { note: str(x.ex.note, 200), list: x.ex.list.slice(0, 3).map(s => ({ yue: str(s?.yue, 120), en: str(s?.en, 240) })) };
  return n;
}
/* 匯入備份和自動同步都用這裏合併。sync 時尊重刪除記號；匯入時，已刪的字會重新加回來 */
function mergeItems(list, sync) {
  let add = 0, mix = 0; const now = Date.now(), t = local.get('ybk.tomb', {});
  for (const x of list) {
    let n = cleanItem(x); if (!n) continue; const id = n.id, had = book.get(id), dead = t['w:' + id] || 0;
    if (dead) { if (sync) { if (n.upd <= dead) continue } else n.upd = now; tomb('w:' + id, false) }
    if (had) {
      const [a, b] = n.upd > (had.upd || 0) ? [n, had] : [had, n], all = [...new Set([...a.seen, ...b.seen])].sort((p, q) => p - q), [p, q] = (b.nt || 0) > (a.nt || 0) ? [b, a] : [a, b];
      n = { ...b, ...a, note: p.nt ? p.note : p.note || q.note, ex: a.ex || b.ex, seen: all.slice(-30), n: Math.max(a.n, b.n, all.length), added: Math.min(a.added, b.added) }; if (p.nt) n.nt = p.nt; if (!n.ex) delete n.ex; mix++;
    } else add++;
    book.set(id, n); if (!SOLO) dirty.add(id); gone.delete(id);
  }
  persist(); flush(); return [add, mix];
}
/* 匯入會合併：同一個詞保留較新的複習進度，查詢記錄合在一起，不會蓋掉現有的字 */
async function restore(file) {
  let d; try { d = JSON.parse(await file.text()) } catch {} if (d?.app !== 'ybk' || !Array.isArray(d.items)) return toast(tl('這不是 Pawnounce Note 的備份檔', 'That is not a Pawnounce Note backup'));
  const [add, mix] = mergeItems(d.items);
  const rec = await App.unpack(d); App.touch(); refresh(); toast(tl(`已匯入：新增 ${add} 個，合併 ${mix} 個${rec ? `，錄音 ${rec} 段` : ''}`, `Imported: ${add} new, ${mix} merged${rec ? `, ${pl(rec, 'recording')}` : ''}`));
}
async function csv() {
  const q = s => `"${String(s ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`, d = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, 0)}-${String(x.getDate()).padStart(2, 0)}` };
  const s = '\ufeff' + [tl(['字詞', '語言', '讀音', '意思', '備註', '查過次數', '首次', '下次複習'], ['Word', 'Language', 'Sound', 'Meaning', 'Note', 'Lookups', 'First seen', 'Next review']), ...[...book.values()].map(e => [e.text, e.lang === 'en' ? tl('英文', 'English') : tl('粵語', 'Cantonese'), e.jp, e.def, e.note, e.n, d(e.added), d(e.due)])].map(r => r.map(q).join(',')).join('\r\n');
  try { if (await saveFile(tl('粵英生詞本.csv', 'Pawnounce Note words.csv'), s, 'text/csv')) toast(tl('已匯出', 'Exported')); else { await navigator.clipboard.writeText(s); toast(tl('已複製，可以貼到試算表', 'Copied. Paste it into a spreadsheet')) } } catch (e) { if (e?.code !== 'declined') toast(tl('匯出沒有成功', 'The export did not work')) }
}

/* ───────── 複習 ───────── */
let mode = local.get('ybk.mode', 'read'), queue = [], at = null, shownAns = false, done = 0, typed = '', rl = '';
const parse = s => [...s.toLowerCase().matchAll(/([a-z]+)([1-6])?/g)].map(m => { const x = /^(ng|gw|kw|[bpmfdtnlgkhzcsjw])?(.*)$/.exec(m[1]); return x[2] ? { i: x[1] || '', f: x[2], t: m[2] || '', s: m[0] } : { i: '', f: m[1], t: m[2] || '', s: m[0] } });
function check(got, want) {
  const g = parse(got), w = parse(want); if (g.length !== w.length) return { ok: false, rows: [{ bad: 1, t: tl(`你打了 ${g.length} 個音節，應該是 ${w.length} 個`, `You typed ${pl(g.length, 'syllable')}, it should be ${w.length}`) }] };
  const rows = w.map((x, k) => { const y = g[k], b = [x.i !== y.i && tl('聲母', 'first sound'), x.f !== y.f && tl('韻母', 'ending'), x.t !== y.t && (y.t ? tl('聲調', 'tone') : tl('漏了聲調', 'missing tone'))].filter(Boolean); return { bad: b.length, t: b.length ? tl(`${y.s} → ${x.s}：${b.join('、')}${b.some(z => !z.startsWith('漏')) ? '不同' : ''}`, `${y.s} → ${x.s}: check the ${b.join(' and ')}`) : tl(`${x.s} 正確`, `${x.s} correct`) } });
  return { ok: rows.every(r => !r.bad), rows };
}
/* 詞語的另一讀法也算對；單字的其他讀音會提醒，但不算對 */
function judge(got, e) {
  const main = check(got, e.jp); if (main.ok) return main;
  const alt = W.has(e.text) ? WR[W.get(e.text)][1].split('|').find(j => j !== e.jp && check(got, j).ok) : null; if (alt) return { ok: true, rows: [{ t: tl(`${alt} 也是這個詞的讀法`, `${alt} is also a way to say it`) }] };
  const other = C.get(e.text)?.[1].find(x => check(got, x[0]).ok); if (other) return { ok: false, rows: [{ bad: 1, t: tl(`${other[0]} 也是「${e.text}」的讀音，不過你記的是 ${e.jp}`, `${other[0]} is also a reading of ${e.text}, but the one in your words is ${e.jp}`) }] };
  return main;
}
const nextBox = (e, g) => g === 0 ? 0 : g === 1 ? Math.max(1, e.box - 1) : Math.min(STEP.length - 1, Math.max(2, e.box + 1));
const start = list => { queue = list.map(e => e.id); done = 0; next() };
function next() { at = queue[0] ? book.get(queue[0]) : null; if (queue[0] && !at) { queue.shift(); return next() } shownAns = false; typed = ''; drawReview(); if (at && mode === 'listen') sayItem(at, 1) }
function drawReview() {
  const v = $('v-review'), bar = `<div class="bar2"><div class="seg"><button data-act="mode" data-v="read" aria-pressed="${mode === 'read'}">${tl('看字讀音', 'Read it')}</button><button data-act="mode" data-v="listen" aria-pressed="${mode === 'listen'}">${tl('聽音認字', 'Hear it')}</button></div><div class="seg"><button data-act="rl" data-v="" aria-pressed="${!rl}">${tl('全部', 'All')}</button><button data-act="rl" data-v="yue" aria-pressed="${rl === 'yue'}">${tl('粵語', 'Cantonese')}</button><button data-act="rl" data-v="en" aria-pressed="${rl === 'en'}">${tl('英文', 'English')}</button></div></div>`;
  if (!at) {
    const all = [...book.values()].filter(e => !rl || e.lang === rl), d = dueList(rl), nx = all.filter(e => e.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    v.innerHTML = bar + `<div class="plate q" style="text-align:center"><img class="zou" src="cat/${!all.length ? 'sit' : d.length ? 'play' : done ? 'treat' : 'sleep'}.webp" alt=""><p class="eng" style="font-size:40px">${!all.length ? tl('先查幾個字', 'Look up a few words first') : d.length ? tl(`${d.length} 個要複習`, `${d.length} to review`) : done ? tl('複習完，開餐', 'All done. Treat time') : tl('沒有要複習的', 'Nothing due. Nap on')}</p><p style="margin:10px 0 16px">${!all.length ? tl('查過的字 10 分鐘後就會出現在這裏。', 'Words you look up turn up here ten minutes later.') : d.length ? tl('先自己讀出來，再看答案。', 'Say it out loud first, then check.') : tl(`下一個是「${esc(nx.text)}」，${dueText(nx)}。`, `Next up: ${esc(nx.text)}, ${dueText(nx)}.`)}</p>${!all.length ? '' : d.length ? `<button class="pri" data-act="go">${tl('開始複習', 'Start')}</button>` : `<button data-act="early">${tl('提前練 10 個', 'Practise 10 anyway')}</button>`}</div>`;
    $('d-review').innerHTML = all.length ? `<div class="q">${tl('<h2>複習怎樣安排</h2><p>每次記得，下次就隔久一點：2、4、8、16、35、90 日。忘了，或者又去查同一個字，就從頭開始。</p>', '<h2>How the timing works</h2><p>Each time you remember, the gap grows: 2, 4, 8, 16, 35, then 90 days. Forget it, or look it up again, and it starts over.</p>')}</div>` : ''; return;
  }
  const e = at, yue = e.lang === 'yue', han = yue && [...e.text].every(isHan) && [...e.text].length <= 8, hear = mode === 'listen';
  let f;
  if (!shownAns) f = hear ? `<p class="tag">${tl('聽到的是甚麼？', 'What did you hear?')}</p><p style="text-align:center;margin:14px 0"><button class="pri" data-act="rsay" style="font-size:20px;padding:14px 26px">${tl('再聽一次', 'Play again')}</button></p>` : han ? yueCols(e.text, '', { hide: 1 }) : `<p class="eng">${esc(e.text)}</p>`;
  else f = (han ? yueCols(e.text, e.jp) : `<p class="eng">${esc(e.text)}</p>${yue ? `<p class="gloss" style="color:var(--jp);font-weight:700">${esc(e.jp)}</p>` : enCols(e.jp)}`) + `<p class="gloss">${esc(e.def)}</p>${e.note ? `<p class="tag">${tl(`備註：${esc(e.note)}`, `Note: ${esc(e.note)}`)}</p>` : ''}`;
  const ask = hear ? (yue ? tl('打出中文字或粵拼', 'Type the characters or Jyutping') : tl('拼出這個英文字', 'Spell the word')) : yue ? tl('打粵拼，例如 zuk1', 'Type Jyutping, e.g. zuk1') : '';
  let mark = '', best = 2;
  if (shownAns && typed) { const c = (hear && norm(typed) === e.text) || (!yue && typed.toLowerCase() === e.text.toLowerCase()) ? { ok: 1, rows: [{ t: tl('答對了', 'Correct') }] } : yue && /[a-z]/i.test(typed) ? judge(typed, e) : { rows: [{ bad: 1, t: tl(`你答的是「${typed}」`, `You answered “${typed}”`) }] }; best = c.ok ? 2 : 0; mark = `<ul class="chk">${c.rows.map(r => `<li class="${r.bad ? 'bad' : ''}">${esc(r.t)}</li>`).join('')}</ul>` }
  const when = g => { const b = nextBox(e, g); return b ? tl(STEP[b] + ' 日後', `in ${pl(STEP[b], 'day')}`) : tl('這輪再來', 'this round') };
  v.innerHTML = bar + `<div class="plate q"><p class="tag" style="text-align:right">${tl(`剩 ${queue.length} 個`, `${queue.length} left`)}</p>${f}${mark}${shownAns ? `<div class="gr">${tl(['忘了', '有點模糊', '記得'], ['Forgot', 'Fuzzy', 'Got it']).map((t, g) => `<button data-act="grade" data-v="${g}" class="${g === best ? 'pri' : ''}">${t}<small>${when(g)}</small></button>`).join('')}</div><div class="tools"><button class="play" data-act="rsay" aria-label="${tl('播放', 'Play')}">${PLAY}</button><button class="link" data-act="full">${tl('看詳細讀音', 'Full details')}</button>${SOLO ? `<button class="link" data-act="coach">${tl('跟讀', 'Say it')}</button>` : ''}</div>` : `<form id="rf" class="bar2" style="margin-top:14px">${ask ? `<input id="ra" aria-label="${tl('你的答案', 'Your answer')}" placeholder="${ask}${tl('（可以不填）', ' (optional)')}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false">` : `<p class="mute" style="flex:1">${tl('先讀出來，再看答案。', 'Say it out loud, then check.')}</p>`}<button class="pri">${tl('看答案', 'Check')}</button></form>`}<div class="voice" data-voice hidden></div></div>`;
  $('d-review').innerHTML = '';
  if (shownAns) v.querySelector('.gr .pri').focus({ preventScroll: true }); else if (matchMedia('(pointer:fine)').matches) $('ra')?.focus({ preventScroll: true });
}
function grade(g) {
  const e = { ...(book.get(at.id) || at) }, b = nextBox(e, g), now = Date.now(); queue.shift();
  e.revs++; if (g === 2) e.oks++; App.log(d => { d.rev = d.rev || [0, 0, 0]; d.rev[g]++; if (g === 0) { d.miss = d.miss || {}; d.miss[e.id] = (d.miss[e.id] || 0) + 1 } }); e.box = b; e.due = b ? midnight(now) + STEP[b] * DAY + 4 * 60 * MIN : now + 10 * MIN;
  if (!g) queue.splice(Math.min(3, queue.length), 0, e.id); else done++;
  save(e); next();
}

/* ───────── 切換頁面、更新 ───────── */
/* 每日記錄：複習和跟讀的結果。查過甚麼字由生詞本推算 */
const days = local.get('ybk.days', {});
/* 每部裝置記自己的每日數字，日報把所有裝置加起來 */
const dev = local.get('ybk.dev', '') || (d => (local.set('ybk.dev', d), d))(Math.random().toString(36).slice(2, 8)), others = local.get('ybk.others', {});
const sum = (a, b) => b == null ? a : a == null ? b : typeof b === 'number' ? (+a || 0) + b : Array.isArray(b) ? Array.from({ length: Math.max(a.length || 0, b.length) }, (_, i) => sum(a[i], b[i]) ?? 0) : Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, sum(a[k], b[k])]));
const App = self.App = {
  $, esc, book, local, store, toast, idOf, record, resolve, readText, sayItem, sayJp, say, staff, tc, toneLine, toneName, LV, norm, isHan, parse, loadEn, saveFile, dueList, refresh, midnight, DAY, MIN, PLAY, SOLO, days, dev, others, tomb, mergeItems, cleanItem, save, remove, touch: () => {}, setNote: t => { syncNote = t; note() }, dayAll: k => Object.values(others).reduce((a, o) => sum(a, o[k]), days[k]) || {}, sameSound, go: (...a) => go(...a), peek: id => peek(id),
  get en() { return E && (w => ER[E.get(w.toLowerCase())]) }, get ready() { return ready }, get cur() { return cur }, get tab() { return tab }, voices: () => { getVoices(); return voices }, redraw: () => { if (tab === 'lookup' && cur) { drawPlate(); drawDetail() } },
  onroute: [], act: {}, coachWord: '', lines: new Map((self.SCENES || []).flatMap(s => s.l.map(l => [l[1], l[2]]))), sayThen, ended: () => ended(), quiet: () => { onEnd = null; clearTimeout(endT); synth?.cancel(); self.Human?.hush() }, pack: async () => ({ days }), unpack: async () => 0,
  dayKey: t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, 0)}-${String(x.getDate()).padStart(2, 0)}` },
  log(fn) { const k = App.dayKey(Date.now()), d = days[k] ||= {}; fn(d); const ks = Object.keys(days).sort(); while (ks.length > 400) delete days[ks.shift()]; local.set('ybk.days', days); App.touch() },
};
let undo = null, tt = 0;
const UNDO = tl('復原', 'Undo');
function toast(t, back, word = UNDO) { undo = back || null; $('toast').innerHTML = `<span>${esc(t)}</span>${back ? `<button data-act="undo">${word}</button>` : ''}`; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, back ? (word === UNDO ? 7000 : 60000) : 3500) }
function refresh() {
  const n = dueList().length; $('due').hidden = !n; $('due').textContent = n;
  if (tab === 'lookup' && cur) { drawLog(); drawRecent() } else if (tab === 'words') drawBook(); else if (tab === 'review' && !at) drawReview();
}
const TABS = ['lookup', 'coach', 'words', 'review', 'report'];
function route() {
  const h = location.hash.slice(1); tab = TABS.includes(h) && $('d-' + h) ? h : 'lookup';
  for (const t of TABS) { if (!$('d-' + t)) continue; $('d-' + t).hidden = t !== tab; const v = $('v-' + t); if (v) v.hidden = t !== tab }
  document.body.dataset.tab = tab; $('peek').src = `cat/${CAT[tab]}.webp`;
  document.querySelectorAll('nav a').forEach(a => a.hash.slice(1) === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (tab === 'review') { at = null; queue = []; done = 0; drawReview() } refresh(); App.onroute.forEach(f => f(tab));
}
function go(text, opt) { $('q').value = text; if (tab !== 'lookup') location.hash = '#lookup'; look(text, opt); scrollTo({ top: 0 }) }
const act = {
  coach: () => { const t = tab === 'review' ? at?.text : cur?.text; if (t) { App.coachWord = t; location.hash = '#coach' } },
  another: () => { opener(1); look('') }, words6: () => { commonWords(1); drawRecent() }, say: () => sayItem(cur), slow: () => sayItem(cur, .6), jp: b => sayJp(b.dataset.jp, b.dataset.c || cur?.text),
  back: () => { const t = trail.pop(); $('q').value = t; look(t); clearTimeout(idle) },
  add: () => record(cur), drop: () => { const e = book.get(idOf(cur.lang, cur.text)); clearTimeout(idle); skip.add(cur.text); if (!e) return; remove(e.id); toast(tl(`已移出「${e.text}」`, `Removed ${e.text}`), () => save(e)) },
  pick: b => { const j = b.dataset.jp; record(cur, { jp: j }); cur.jps = [j, ...cur.jps.filter(x => x !== j)]; drawPlate(); drawDetail(); sayItem(cur) }, ai: askAi,
  exs: b => { const s = book.get(idOf(cur.lang, cur.text)).ex.list[b.dataset.i]; say(s[b.dataset.l], b.dataset.l, .9) },
  acc: b => { accent = b.dataset.v; local.set('ybk.accent', accent); drawDetail(); sayItem(cur) },
  own: () => { const f = Object.fromEntries([...$('detail').querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value.trim()])); record({ ...cur, jps: [f.jp], def: f.def }, f); toast(tl('已記入生詞本', 'Saved to your words')) },
  bsay: (b, id) => sayItem(book.get(id)), open: (b, id) => { open = open === id ? null : id; drawBook() }, see: (b, id) => peek(id),
  now: (b, id) => { save({ ...book.get(id), due: Date.now() }); toast(tl('已放進今日的複習', 'Added to today’s review')) },
  del: (b, id) => { const e = book.get(id); open = null; remove(id); toast(tl(`已刪除「${e.text}」`, `Deleted ${e.text}`), () => save(e)) },
  more: () => { shown += 60; drawBook() }, bulk, csv, backup, pickfile: () => $('file').click(), undo: () => { undo?.(); undo = null; $('toast').hidden = true },
  mode: b => { mode = b.dataset.v; local.set('ybk.mode', mode); if (at) next(); else drawReview() }, rl: b => { rl = b.dataset.v; at = null; queue = []; drawReview() },
  go: () => start(dueList(rl)), early: () => start([...book.values()].filter(e => !rl || e.lang === rl).sort((a, b) => a.box - b.box || a.due - b.due).slice(0, 10)),
  rsay: () => sayItem(at), grade: b => grade(+b.dataset.v), full: () => peek(at.id),
};
/* 從清單打開不算「再查一次」 */
function peek(id) { const e = book.get(id); trail = []; skip.add(e.text); go(e.text); clearTimeout(idle) }
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; pressed = b;
  if (b.dataset.go) return go(b.dataset.go, { log: resolveKind(b.dataset.go), from: 1 });
  if (b.dataset.peek) return peek(b.dataset.peek);
  if (b.dataset.act) return (act[b.dataset.act] || App.act[b.dataset.act])?.(b, b.closest('[data-id]')?.dataset.id);
  if (b.dataset.lang != null) { fl = b.dataset.lang; drawBook() } if (b.dataset.sort) { so = b.dataset.sort; drawBook() }
});
const resolveKind = t => /[a-z]/i.test(t) || ['char', 'word'].includes(resolve(t)?.kind);
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'ask') { trail = []; look($('q').value, { log: 1 }); if (matchMedia('(pointer:coarse)').matches) $('q').blur() }
  if (ev.target.id === 'rf') { typed = $('ra')?.value.trim() || ''; shownAns = true; drawReview(); sayItem(at) }
});
let ime = false;
$('q').addEventListener('compositionstart', () => ime = true);
$('q').addEventListener('compositionend', () => { ime = false; trail = []; look($('q').value) });
$('q').addEventListener('input', () => { if (!ime) { trail = []; look($('q').value) } });
$('q').addEventListener('focus', () => $('q').select());
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'memo' && cur) { const v = t.value.trim(); if (v || book.has(idOf(cur.lang, cur.text))) { record(cur, { note: v }); toast(tl('備註已儲存', 'Note saved')) } }
  if (t.id === 'file') { if (t.files[0]) restore(t.files[0]); t.value = ''; return }
  const id = t.closest?.('[data-id]')?.dataset.id; if (t.dataset?.f && id) { save({ ...book.get(id), [t.dataset.f]: t.value.trim() }); toast(tl('已儲存', 'Saved')) }
});
$('find').addEventListener('input', () => { shown = 60; drawBook() });
document.addEventListener('keydown', ev => { if (tab === 'review' && at && shownAns && /^[123]$/.test(ev.key) && !ev.target.matches('input,textarea')) grade(ev.key - 1) });
/* 電腦上按 / 直接跳到輸入框 */
document.addEventListener('keydown', ev => { if (ev.key === '/' && !ev.target.matches('input,textarea') && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); if (tab !== 'lookup') location.hash = '#lookup'; setTimeout(() => $('q').focus()) } });
addEventListener('hashchange', route);
setInterval(refresh, MIN);

const boot = s => {
  if (s?.q) $('q').value = s.q; route();
  loadDict().then(() => { look($('q').value); clearTimeout(idle); refresh(); loadMore(); App.onroute.forEach(f => f(tab)) }, () => { $('plate').innerHTML = tl('<p>詞庫載入失敗。請檢查網絡，然後重新打開這一頁。</p>', '<p>The dictionary did not load. Check your connection, then reopen this page.</p>') });
  connect().catch(() => { syncNote = tl('內容已存在這部裝置', 'Saved on this device'); note() });
  if (SOLO) navigator.storage?.persist?.().catch(() => {});
  self.claude?.use?.('sample').then(x => { sample = x; if (tab === 'lookup') drawEx() }, () => {});
  self.claude?.use?.('downloads').then(x => dl = x, () => {});
};
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ q: $('q').value }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
