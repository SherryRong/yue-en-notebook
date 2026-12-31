{
/* 對話場景、對戲、自己的對白，以及語音包 */
const A = self.App, { $, esc, toast, local, store, isHan } = A, L = EN ? 1 : 0;
const str = (v, n) => String(v ?? '').slice(0, n), han = t => [...String(t)].filter(isHan).join('');

/* ───── 語音包 ─────
   檔案：'YBKV1\n'、標頭長度（4 位元組，大端）、JSON 標頭、所有音檔接在後面。
   標頭 { id, name, mime, words: [[文字, 粵拼, 起點, 長度]], syl: [[粵拼, 起點, 長度]],
          scenes: [{ id, t: [中, 英], who: [[…], […]], l: [[角色（-1 是沒有）, 文字, 粵拼, 英文, 起點, 長度]] }] } */
const packs = new Map(), byText = new Map(), bySyl = new Map();
const put = (k, v) => (byText.get(k) || byText.set(k, []).get(k)).push(v), tones = jp => (jp || '').replace(/[^1-6]/g, '');
function index() {
  byText.clear(); bySyl.clear();
  for (const { head: h, body } of packs.values()) {
    const cut = (o, n) => () => body.slice(o, o + n, h.mime || 'audio/mpeg');
    for (const [t, jp, o, n] of h.words || []) put(han(t), { jp, clip: cut(o, n) });
    for (const [jp, o, n] of h.syl || []) bySyl.set(jp, cut(o, n));
    for (const s of h.scenes || []) for (const l of s.l) { if (l[5]) put(han(l[1]) || l[1], { jp: l[2], clip: cut(l[4], l[5]) }); if (l[2]) A.lines.set(l[1], l[2]) }
  }
}
const Pack = self.Pack = {
  find(t, jp) { const l = byText.get(han(t) || t); return l && (l.find(x => x.jp === jp) || l.find(x => !jp || !x.jp || tones(x.jp) === tones(jp))) },
  play(t, jp, rate) { const x = Pack.find(t, jp); if (!x) return false; self.Sound.playBlob(x.clip(), rate && rate < .8 ? .75 : 1); return true },
  syl(jp) { const x = bySyl.get(jp); if (!x) return false; self.Sound.playBlob(x()); return true },
};
async function loadPacks() {
  for (const k of await store('readonly', s => s.getAllKeys()) || []) if (String(k).startsWith('pack:')) { const p = await store('readonly', s => s.get(k)); if (p?.head) packs.set(p.head.id, { head: p.head, body: p.body instanceof Blob ? p.body : new Blob([p.body]) }) }
  if (packs.size) { index(); drawPacks(); if (A.ready) A.redraw(); if (A.tab === 'coach') A.coachDraw?.() }
}
const okRow = (r, i) => Array.isArray(r) && Number.isInteger(r[i]) && Number.isInteger(r[i + 1]);
async function importPack(file) {
  const bad = () => toast(tl('這不是語音包檔案', 'That is not a voice pack')); let head, body;
  try {
    const h = new Uint8Array(await file.slice(0, 10).arrayBuffer()); if (String.fromCharCode(...h.slice(0, 6)) !== 'YBKV1\n') return bad();
    const n = new DataView(h.buffer).getUint32(6); if (n > 2e7) return bad(); const x = JSON.parse(await file.slice(10, 10 + n).text());
    head = { id: str(x.id, 60), name: str(x.name, 80), note: str(x.note, 200), mime: /^audio\/[\w.+-]+$/.test(x.mime) ? x.mime : 'audio/mpeg', words: (x.words || []).filter(r => okRow(r, 2)).map(r => [str(r[0], 60), str(r[1], 200), r[2], r[3]]), syl: (x.syl || []).filter(r => okRow(r, 1)).map(r => [str(r[0], 8), r[1], r[2]]), scenes: clean(x.scenes) };
    if (!head.id) return bad(); body = new Blob([await file.slice(10 + n).arrayBuffer()]);
  } catch { return bad() }
  let ok = await store('readwrite', s => s.put({ head, body }, 'pack:' + head.id)); if (ok == null) ok = await store('readwrite', async0(await body.arrayBuffer(), head));
  packs.set(head.id, { head, body }); index(); drawPacks(); A.redraw();
  toast(ok == null ? tl('這部裝置存不下，關掉之後要重新匯入', 'Not enough space to keep it. It works until you close the app') : tl(`已匯入「${head.name}」`, `Imported ${head.name}`));
}
const async0 = (buf, head) => s => s.put({ head, body: buf }, 'pack:' + head.id); // 有些瀏覽器存不了 Blob，改存位元組
function drawPacks() {
  $('packs').innerHTML = [...packs.values()].map(({ head: h, body }) => `<li><span><b>${esc(h.name)}</b><small class="mute" style="display:block">${tl(`${h.words.length} 個詞，${h.syl.length} 個單音，${h.scenes.reduce((n, s) => n + s.l.length, 0)} 句，${(body.size / 1e6).toFixed(0)} MB`, `${h.words.length} words, ${h.syl.length} syllables, ${h.scenes.reduce((n, s) => n + s.l.length, 0)} sentences, ${(body.size / 1e6).toFixed(0)} MB`)}${h.note ? '<br>' + esc(h.note) : ''}</small></span><button class="link" data-act="pkdel" data-k="${esc(h.id)}">${tl('刪除', 'Delete')}</button></li>`).join('');
}

/* ───── 場景 ───── */
let mine = clean(local.get('ybk.mine', [])), open = null, rp = null, adding = false;
function clean(l) {
  return (Array.isArray(l) ? l : []).filter(s => s && Array.isArray(s.l)).slice(0, 400).map(s => ({
    id: str(s.id, 40), ...(Number.isFinite(s.re) && { re: s.re }), t: [str(s.t?.[0], 80), str(s.t?.[1] || s.t?.[0], 80)], who: [0, 1].map(k => (Array.isArray(s.who?.[k]) ? s.who[k] : []).slice(0, 6).map(x => str(x, 20))),
    l: s.l.filter(x => Array.isArray(x) && x[1]).slice(0, 300).map(x => [Number.isInteger(x[0]) ? x[0] : -1, str(x[1], 120), str(x[2], 300), str(x[3], 300), ...(okRow(x, 4) ? [x[4], x[5]] : [])]) }));
}
const packed = () => [...packs.values()].flatMap(p => p.head.scenes.map(s => ({ ...s, id: p.head.id + '/' + s.id, pack: p.head.name })));
const all = () => [...self.SCENES, ...mine, ...packed()], find = id => all().find(s => s.id === id);
const jpOf = l => l[2] || (isHan([...l[1]].find(isHan) || '') ? A.resolve(l[1])?.jps?.[0] || '' : ''), item = l => ({ lang: [...l[1]].some(isHan) ? 'yue' : 'en', text: l[1], jp: jpOf(l) });
const role = (s, l) => s.who[L]?.[l[0]] ?? s.who[0]?.[l[0]] ?? '';

const Talk = self.Talk = {
  get on() { return !!rp }, get theirs() { return !!rp && rp.s.l[rp.i]?.[0] !== rp.me },
  /* 糾音台字牌上方：誰的對白、意思 */
  tag(t) {
    if (rp) { const l = rp.s.l[rp.i]; if (l?.[1] === t) return `<p class="tag turn"><b>${l[0] === rp.me ? tl(`輪到你（${esc(role(rp.s, l))}）`, `Your line (${esc(role(rp.s, l))})`) : esc(role(rp.s, l))}</b>　${esc(l[3])}</p>` }
    const s = open && find(open), l = (s ? [s] : all()).flatMap(x => x.l.map(y => [x, y])).find(x => x[1][1] === t); return l ? `<p class="tag turn">${role(...l) ? `<b>${esc(role(...l))}</b>　` : ''}${esc(l[1][3])}</p>` : '';
  },
  panel(now) {
    const s = open && find(open); if (!s) open = null;
    if (s) {
      const ps = [...new Set(s.l.map(l => l[0]))].filter(i => i >= 0).sort(), two = ps.length > 1, w = i => esc(s.who[L]?.[i] || s.who[0]?.[i] || tl(`第 ${i + 1} 個人`, `Person ${i + 1}`));
      return `<section class="sec" id="talk"><h2>${esc(s.t[L])}</h2><div class="bar2">${two ? ps.slice(0, 4).map(i => `<button class="pri" data-act="tplayas" data-i="${i}">${tl(`對戲，我做${w(i)}`, `Act it out as ${w(i)}`)}</button>`).join('') : ''}<button data-act="tclose">${tl('其他場景', 'Other scenes')}</button>${mine.some(m => m.id === s.id) ? `<button class="link" data-act="tdel">${tl('刪除', 'Delete')}</button>` : ''}</div>
      <ul class="rows tk">${s.l.map((l, i) => `<li${l[1] === now ? ' aria-current="true"' : ''}><button class="play" data-act="tsay" data-i="${i}" aria-label="${tl('播放', 'Play')}">${A.PLAY}</button><div>${role(s, l) ? `<small>${esc(role(s, l))}</small>` : ''}<span class="zh">${esc(l[1])}</span>${jpOf(l) ? `<small class="jpx">${esc(jpOf(l))}</small>` : ''}${l[3] ? `<button class="link" data-act="ten" data-i="${i}" lang="en" title="${tl('練這句英文', 'Practise the English')}">${esc(l[3])}</button>` : ''}</div><button data-act="tset" data-i="${i}">${tl('練', 'Try')}</button></li>`).join('')}</ul></section>`;
    }
    const chips = l => `<div class="chips">${l.map(x => `<button data-act="topen" data-k="${esc(x.id)}">${esc(x.t[L])}<small>${tl(`${x.l.length} 句`, pl(x.l.length, 'line'))}</small></button>`).join('')}</div>`, by = Map.groupBy ? Map.groupBy(packed(), x => x.pack) : packed().reduce((m, x) => m.set(x.pack, [...(m.get(x.pack) || []), x]), new Map());
    return `<section class="sec" id="talk"><h2>${tl('對話場景', 'Scenes')}</h2><p class="mute" style="margin-bottom:10px">${tl('港產片風格的對白。可以逐句練，也可以對戲：它講一句，你講一句。', 'Dialogue in the style of Hong Kong films. Practise line by line, or act it out: it says one, you say the next.')}</p>${chips([...self.SCENES, ...mine])}
      ${[...by].map(([n, l]) => `<details><summary>${esc(n)}</summary>${chips(l)}</details>`).join('')}
      <details${adding ? ' open' : ''}><summary>${tl('加入自己的對白', 'Add your own lines')}</summary><p class="mute" style="margin:8px 0">${tl('貼上你喜歡的電影對白或者聽到的句子，一行一句。想對戲就寫「角色：對白」。英文意思可以用 | 隔開寫在後面。只存在這部裝置。', 'Paste film lines you love, or sentences you have heard, one per line. To act it out, write “Role: line”. Put the English after a |. Saved on this device only.')}</p><input id="tname" aria-label="${tl('名稱', 'Name')}" placeholder="${tl('名稱，例如電影名', 'Name, e.g. the film')}"><textarea id="ttext" rows="5" style="margin-top:8px" aria-label="${tl('對白', 'Lines')}" placeholder="${tl('阿強：你食咗飯未呀？ | Have you eaten?\n阿玲：等緊你請。', 'Keung: 你食咗飯未呀？ | Have you eaten?\nLing: 等緊你請。')}"></textarea><p style="margin-top:8px"><button class="pri" data-act="tadd">${tl('加入', 'Add')}</button></p></details></section>`;
  },
  judged(r) { if (rp && !Talk.theirs) { const k = rp.i; if (!rp.done.has(k)) rp.n++; if (!r.st.includes('bad') && !rp.done.get(k)) rp.ok++; rp.done.set(k, rp.done.get(k) || !r.st.includes('bad')) } },
  stop(silent) { if (!rp) return; rp = null; A.quiet(); if (!silent) A.coachDraw() },
  /* 查音頁的例句：先找有真人錄音的，再找短的 */
  examples(r) {
    const fit = x => Math.abs([...x[1]].length - 9); // 太短沒有上下文，太長不好讀
    const el = $('pex'); if (!el || !r) return; const yue = r.lang === 'yue', re = !yue && new RegExp('\\b' + r.text.replace(/[^\w' -]/g, '') + '\\b', 'i'), seen = new Set();
    const l = all().flatMap(s => s.l.map(x => [s, x])).filter(([, x]) => (yue ? x[1].includes(r.text) && han(x[1]) !== r.text : re.test(x[3])) && !seen.has(x[1]) && seen.add(x[1])).sort((a, b) => (b[1][5] ? 1 : 0) - (a[1][5] ? 1 : 0) || fit(a[1]) - fit(b[1])).slice(0, 4);
    ex = l.map(x => x[1]); const hit = t => esc(t).replaceAll(esc(r.text), `<mark>${esc(r.text)}</mark>`);
    el.innerHTML = l.length ? `<h2>${tl('句子裏怎樣用', 'In a sentence')}</h2><ul class="rows tk">${l.map(([s, x], i) => `<li><button class="play" data-act="exsay" data-i="${i}" aria-label="${tl('播放', 'Play')}">${A.PLAY}</button><div><span class="zh">${yue ? hit(x[1]) : esc(x[1])}</span><small class="jpx">${esc(jpOf(x))}</small>${x[3] ? `<small lang="en">${esc(x[3])}</small>` : ''}<small>${esc(s.pack ? s.pack + '，' + s.t[L] : s.t[L])}${x[5] ? tl('，真人錄音', ', real voice') : ''}</small></div><button data-act="extry" data-i="${i}">${tl('練', 'Try')}</button></li>`).join('')}</ul>` : '';
  },
};
let ex = [];
async function step() {
  const me = rp, l = me?.s.l[me.i]; if (!me) return;
  if (!l) { const { n, ok } = me; rp = null; A.coachDraw(); return toast(n ? tl(`完場！你講了 ${n} 句，${ok} 句過關`, `And cut! You said ${pl(n, 'line')}, ${ok} passed`) : tl('完場！', 'And cut!')) }
  await A.coachSet(l[1]); if (rp !== me || !Talk.theirs) return;
  const i = me.i; A.sayThen(item(l), () => { if (rp === me && me.i === i) { me.i++; step() } });
}
function add() {
  const rows = $('ttext').value.split('\n').map(x => x.trim()).filter(Boolean), who = [], name = $('tname').value.trim() || tl('我的對白', 'My lines');
  const l = rows.map(x => { const [a, en = ''] = x.split(/\s*[|｜]\s*/), m = /^([^：:，。！？,.!?]{1,10})[：:]\s*(.+)$/.exec(a), t = (m ? m[2] : a).trim(); let k = -1; if (m) { k = who.indexOf(m[1]); if (k < 0) k = who.push(m[1]) - 1 } return [k, t, '', en.trim()] }).filter(x => x[1]);
  if (!l.length) return toast(tl('先貼上對白，一行一句', 'Paste some lines first, one per line'));
  const s = { id: 'my' + Date.now().toString(36), t: [name, name], who: [who, who], l }; mine = clean([...mine, s]); A.touch(); if (!local.set('ybk.mine', mine)) toast(tl('這部裝置存不下了', 'This device is out of space')); adding = false; open = s.id; A.coachDraw(); toast(tl(`已加入 ${l.length} 句`, `Added ${pl(l.length, 'line')}`));
}
const at = b => find(open).l[b.dataset.i], top = () => scrollTo({ top: 0 }), toCoach = t => { A.coachWord = t; location.hash = '#coach' };
Object.assign(A.act, {
  topen: b => { open = b.dataset.k; A.coachDraw(); $('talk').scrollIntoView({ block: 'start' }) }, tclose: () => { Talk.stop(1); open = null; A.coachDraw(); $('talk').scrollIntoView({ block: 'start' }) },
  tsay: b => { Talk.stop(1); self.Mic.rest(); A.sayItem(item(at(b))) }, tset: b => { Talk.stop(1); A.coachSet(at(b)[1]); top() }, ten: b => { Talk.stop(1); A.coachSet(at(b)[3]); top() },
  tplayas: b => { A.quiet(); rp = { s: find(open), me: +b.dataset.i, i: 0, n: 0, ok: 0, done: new Map() }; top(); step() }, tnext: () => { A.quiet(); rp.i++; step() }, tstop: () => Talk.stop(), tadd: add,
  tdel: () => { const was = mine, id = open; mine = mine.filter(m => m.id !== id); local.set('ybk.mine', mine); A.tomb('s:' + id, true); A.touch(); open = null; A.coachDraw(); toast(tl('已刪除', 'Deleted'), () => { const s = was.find(m => m.id === id); s.re = Date.now(); mine = was; local.set('ybk.mine', mine); A.tomb('s:' + id, false); A.touch(); A.coachDraw() }) },
  exsay: b => A.sayItem(item(ex[b.dataset.i])), extry: b => toCoach(ex[b.dataset.i][1]),
  pkfile: () => $('pkin').click(), pkdel: async b => { const k = b.dataset.k, was = packs.get(k); packs.delete(k); index(); drawPacks(); await store('readwrite', s => s.delete('pack:' + k)); toast(tl('已刪除語音包', 'Voice pack deleted'), async () => { packs.set(k, was); index(); drawPacks(); await store('readwrite', s => s.put({ head: was.head, body: was.body }, 'pack:' + k)) }) },
});
$('pkin').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) { toast(tl('正在匯入', 'Importing')); importPack(f) } });

/* 備份帶上自己的對白；語音包檔案較大，不放進備份 */
const pack0 = A.pack, unpack0 = A.unpack;
A.pack = async () => ({ ...await pack0(), scenes: mine });
A.unpack = async d => { const have = new Set(mine.map(m => m.id)); for (const s of clean(d.scenes)) if (s.id && !have.has(s.id)) { if (A.tomb('s:' + s.id)) { s.re = Date.now(); A.tomb('s:' + s.id, false) } mine.push(s) } local.set('ybk.mine', mine); return unpack0(d) };
A.scenes = { get: () => mine, set(l) { mine = clean(l); local.set('ybk.mine', mine); if (A.tab === 'coach' && !rp && !$('talk')?.contains(document.activeElement)) A.coachDraw?.() } };
loadPacks();
}
