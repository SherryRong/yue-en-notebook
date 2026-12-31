{
/* 日報海報：1080 × 1440。版面像練習冊，字寫在米字格裏，粵拼寫在四線格裏，全部對齊同一套 12 格闊的方格。
   前面那座山的高低，就是主角字的聲調，所以每天的山都不同。小貓的姿勢和配色每次隨機。
   全部在裝置上畫，不會上傳 */
const A = self.App, { $, esc, toast, isHan } = A, W = 1080, H = 1440, M = 84, G = 76, COL = 12, PAPER = '#fffdf8', FONT = '"Chiron GoRound TC","PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
/* 一星期七款：天空上、天空下、遠山、中山、前山 */
const SKIN = [['#ecdfc3', '#f7f2e8', '#cfa593', '#d9c594', '#80633a'], ['#cfdbe1', '#f3efea', '#d8bcb3', '#aebfc4', '#54717f'], ['#ebd5ce', '#f7f0eb', '#dccba6', '#d3aca1', '#98604f'], ['#d5ddcc', '#f3f1e9', '#a9bcc5', '#aab89f', '#5e7356'], ['#dfd4e0', '#f4eff1', '#dbbdb4', '#b9a8bc', '#7a6582'], ['#c9d6dc', '#f5ece6', '#e0c3b4', '#a9b8c9', '#5b6a85'], ['#e6d6cb', '#f3f1ea', '#b7c2a8', '#d2b39f', '#8a5b50']];
const INK = '#454147', MUTE = '#625b60', CHAR = '#4b454d', TONE = { 1: '#9c5440', 2: '#79602a', 3: '#526a4a', 4: '#43697d', 5: '#735a7e', 6: '#686058' };
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src });
/* 小貓的姿勢：檔名、海報上的闊度、腳底低過山脊多少（畫面是俯視，趴着的要多一點，後腳才踏得到地）、是不是躲在山後面（2：兩隻前腳再搭出來），和牠要說的話。有合適的數字就先說數字那句 */
const POSE = [
  ['nest', 440, 38, 1, f => [f.good >= .8 && tl('今日講得準，貓聽到瞓着咗。', 'Spoke so well, the cat dozed off.'), f.rn > 9 && tl(`溫咗 ${f.rn} 次，貓都攰到瞓着。`, `${f.rn} reviews. The cat is worn out.`), tl('學完，瞓覺。', 'Studied. Napping.')]],
  ['sit', 268, 30, 0, f => [f.streak > 2 && tl(`連續 ${f.streak} 日，貓都坐直晒。`, `${f.streak} days in a row. The cat sat up straight.`), tl('我睇實你㗎，再講一次。', 'Eyes on you. Say it again.')]],
  ['meow', 330, 30, 0, () => [tl('貓都開聲喇，到你。', 'The cat has spoken. Your turn.')]],
  ['play', 340, 26, 0, f => [f.good >= 0 && f.good < .5 && tl('聲調仲未捉到，再撲過。', 'Those tones got away. Pounce again.'), tl('聲調似逗貓棒，撲多幾次就中。', 'Tones are a feather toy. Keep pouncing.')]],
  ['treat', 250, 26, 0, f => [f.streak > 2 && tl(`連續 ${f.streak} 日，值得加餐。`, `${f.streak} days in a row. Extra treats.`), tl('學完，開餐。', 'Studied. Snack time.')]],
  ['peek', 340, 31, 2, f => [f.look > 7 && tl(`查咗 ${f.look} 個，仲有冇？`, `${f.look} words. Any more?`), tl('仲有冇字想查？', 'Any more words to look up?')]],
  ['stretch', 420, 64, 0, f => [f.rn > 9 && tl(`溫咗 ${f.rn} 次，伸返個懶腰。`, `${f.rn} reviews. Time for a stretch.`), tl('伸個懶腰，再嚟一個字。', 'Big stretch. One more word.')]],
  ['book', 430, 66, 0, () => [tl('本簿我霸咗，你照讀。', 'This notebook is mine now. Keep reading.')]],
  ['belly', 420, 56, 0, () => [tl('肚腩係陷阱，聲調都係。', 'The belly is a trap. So are the tones.')]],
  ['walk', 390, 34, 0, f => [f.good >= 0 && f.good < .5 && tl('聲調仲喺度爬山，貓陪你行。', 'My tones are still climbing. The cat came along.'), tl('慢慢行，啲字會跟住嚟。', 'Take it slow. The words will follow.')]],
  ['yawn', 280, 30, 0, () => [tl('開大個口，先講得準。', 'Open wide. That is how you say it right.')]],
  ['pencil', 430, 60, 0, () => [tl('你負責講，我負責寫。', 'You talk. I take notes.')]],
];
const hanJp = e => { const cs = [...e.text].filter(isHan), js = (e.jp || '').split('|')[0].split(' '); return cs.length && cs.length === js.length && js.every(j => /[1-6]$/.test(j)) ? cs.map((c, i) => [c, js[i]]) : null };

/* 釋義太長就只留第一個意思 */
const gloss = d => { const l = d.split(/;\s*/).filter((x, i) => !i || !/^\(/.test(x)); return l[1] && (l[0] + l[1]).length < 46 ? l[0] + '; ' + l[1] : l[0] };
function facts() {
  const r = A.report(), words = r.look.map(x => ({ ...x.e, k: x.n })); for (const id of r.practised) { const e = A.book.get(id); if (e && !words.some(w => w.id === id)) words.push({ ...e, k: 0 }) }
  const size = w => [...w.text].length, hero = words.filter(w => w.lang === 'yue' ? hanJp(w) && size(w) <= 6 : size(w) <= 14).sort((a, b) => (b.lang === 'yue' && size(b) > 1) - (a.lang === 'yue' && size(a) > 1) || b.k - a.k || b.n - a.n);
  const nums = [r.look.length && [r.look.length, tl('個字詞', r.look.length === 1 ? 'word' : 'words')], r.said && [r.said, tl('次開口', 'said aloud')], r.rn && [r.rn, tl('次複習', r.rn === 1 ? 'review' : 'reviews')], r.say[0] > 2 && [Math.round((r.say[1] + r.say[2]) / r.say[0] * 100) + '%', tl('聲調讀準', 'tones right')], r.streak > 1 && [r.streak, tl('日連續', 'day streak')]].filter(Boolean).slice(0, 3);
  return { t: r.t, words, hero, nums, good: r.say[0] > 3 ? (r.say[1] + r.say[2]) / r.say[0] : -1, rn: r.rn, look: r.look.length, streak: r.streak };
}

async function paint(n) {
  const f = facts(), day = new Date(f.t), [cat, kw, sink, hide, words] = order[n % order.length], [sky1, sky2, far, mid, near] = SKIN[(tint + n) % 7], hero = f.hero.length ? f.hero[n % f.hero.length] : null, say = words(f).find(Boolean);
  const cj = hero?.lang === 'yue' && hanJp(hero), big = !hero && f.nums[0], date = day.toLocaleDateString(LOC, { year: 'numeric', month: 'long', day: 'numeric' }), week = day.toLocaleDateString(LOC, { weekday: 'long' });
  const cap = !hero ? '' : cj ? tl(`山形是「${hero.text}」的聲調`, `The hill follows the tones of ${hero.text}`) : tl(`山形是 ${hero.text} 的輕重音`, `The hill follows the stress in ${hero.text}`), stat = f.nums.map(([v, l]) => v + ' ' + l).join(' · '), old = tl('溫故知新', 'Practice makes purrfect');
  // 中文字型分成很多小檔，先載入這張海報用到的字；載不到就用系統字型
  const every = 'Pawnounce Note…+·0123456789%' + cap + date + week + say + stat + old + f.words.map(w => w.text + w.jp + (w.def || '')).join('');
  await Promise.race([Promise.all([400, 700, 900].map(w => document.fonts.load(`${w} 40px "Chiron GoRound TC"`, every))), new Promise(r => setTimeout(r, 6000))]).catch(() => {});
  const [face, kit] = await Promise.all([pic('cat/face.webp'), pic(`cat/${cat}.webp`)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const font = (w, s) => { c.font = `${w} ${s}px ${FONT}` }, text = (t, x, y, w, s, col, al = 'left', op = 1, max) => { font(w, s); c.fillStyle = col; c.textAlign = al; c.globalAlpha = op; max ? c.fillText(t, x, y, max) : c.fillText(t, x, y); c.globalAlpha = 1 };
  const fit = (t, w, s, max) => { font(w, s); return Math.min(s, s * max / c.measureText(t).width) }, cut = (t, max) => { if (c.measureText(t).width <= max) return t; let s = [...t]; while (s.length && c.measureText(s.join('') + '…').width > max) s.pop(); return s.join('').trimEnd() + '…' };
  const brief = (t, max) => { while (c.measureText(t).width > max && /.[、；;,]/.test(t.slice(8))) t = t.replace(/\s*[、；;,][^、；;,]*$/, ''); return cut(t.replace(/[；;]\s*\w+\.$/, ''), max) }; // 太長就少寫幾個意思，不留省略號
  const wave = pts => { c.beginPath(); c.moveTo(-20, H + 20); c.lineTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], a = pts[i - 2] || p, b = pts[i + 1] || q; c.bezierCurveTo(p[0] + (q[0] - a[0]) / 5.5, p[1] + (q[1] - a[1]) / 5.5, q[0] - (b[0] - p[0]) / 5.5, q[1] - (b[1] - p[1]) / 5.5, ...q) } c.lineTo(W + 20, H + 20); c.closePath() };

  // 練習冊的格：line 畫幼線，cells 畫一排米字格，rule 畫四線格
  const line = (pts, w, op, dash = []) => { c.beginPath(); for (const [a, b, x, y] of pts) { c.moveTo(a, b); c.lineTo(x, y) } c.lineWidth = w; c.strokeStyle = near; c.globalAlpha = op; c.setLineDash(dash); c.stroke(); c.setLineDash([]); c.globalAlpha = 1 };
  const sheet = (x, y, w, h, lw) => { c.fillStyle = PAPER; c.globalAlpha = .82; c.fillRect(x, y, w, h); c.globalAlpha = .62; c.strokeStyle = near; c.lineWidth = lw; c.strokeRect(x, y, w, h); c.globalAlpha = 1 };
  const mi = (x, y, s) => line([[x, y + s / 2, x + s, y + s / 2], [x + s / 2, y, x + s / 2, y + s], [x, y, x + s, y + s], [x + s, y, x, y + s]], s > 99 ? 2 : 1, s > 99 ? .32 : .36, s > 99 ? [10, 9] : [4, 4]);
  const rule = (x, y, w, h, a = h / 3, b = h * 2 / 3) => line([[x, y + a, x + w, y + a], [x, y + b, x + w, y + b]], h > 60 ? 1.5 : 1, .26);

  const g = c.createLinearGradient(0, 0, 0, 1150); g.addColorStop(0, sky1); g.addColorStop(1, sky2); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // 頁頂
  c.save(); c.beginPath(); c.arc(M + 32, 104, 32, 0, 7); c.fillStyle = mid; c.fill(); c.clip(); c.drawImage(face, M, 72, 64, 64); c.restore();
  text('Pawnounce Note', M + 80, 116, 700, 34, INK); text(date, W - M, 98, 700, 27, INK, 'right'); text(week, W - M, 132, 400, 25, MUTE, 'right');

  // 其他字，先排好每行放哪幾個，再決定主角可以有多大
  const wide = w => { const cs = hanJp(w); if (cs) return cs.length; font(700, 40); return Math.min(COL, Math.ceil((c.measureText(w.text).width + 26) / G)) };
  const rest = f.words.filter(w => w !== hero && w.id !== hero?.id && wide(w) <= COL), pack = max => { const left = [...rest], rows = []; while (left.length && rows.length < max) { const row = []; let at = 0; for (let i = 0; i < left.length;) { const k = wide(left[i]); if (at + k <= COL - (rows.length === max - 1 && left.length > 1 ? 1 : 0)) { row.push([left[i], at, k]); at += k + 1; left.splice(i, 1) } else i++ } if (!row.length) break; rows.push(row) } return { rows, more: left.length } };
  const TOP = 164, END = 950, ROW = 112, GAP = 14, need = n => n * (ROW + GAP) - GAP, chars = cj || (big ? [...String(big[0])].map(x => [x]) : null), note = cj || hero ? hero.def && gloss(hero.def.replace(/\s*\n\s*/g, '; ')) : big?.[1], foot = note ? 80 : 36;
  let want = Math.min(2, Math.max(1, pack(2).rows.length)), y = TOP;
  if (chars) {
    const k = chars.length, tag = cj ? 84 : 0; let m = Math.min(6, Math.floor(COL / k)); while (m > 2 && TOP + tag + m * G + foot + need(want) > END) m--;
    const s = m * G, times = k === 1 && cj ? 2 : 1, w = s * k * times;
    if (tag) { sheet(M, y, w, tag, 3); rule(M, y, w, tag, 28, 57) } y += tag; sheet(M, y, w, s, 3); line(Array.from({ length: k * times - 1 }, (_, i) => [M + s * (i + 1), TOP, M + s * (i + 1), y + s]), 3, .62);
    for (let i = 0; i < k * times; i++) { const [ch, jp] = chars[i % k], x = M + s * (i + .5), ghost = i >= k; mi(M + s * i, y, s); text(ch, x, y + s / 2 + s * .84 * .37, 900, s * .84, CHAR, 'center', ghost ? .13 : 1); if (jp && !ghost) text(jp, x, TOP + 57, 700, fit(jp, 700, 54, s * .94), TONE[jp.slice(-1)], 'center') }
    y += s;
  } else if (hero) {
    // 英文寫在四線格，下面一行淡色的留給自己描
    const w = COL * G, s = fit(hero.text, 900, 200, w - 72), b = s * .54, h = Math.round(b * 3.1), jp = (hero.jp || '').split('|')[0];
    if (jp) { sheet(M, y, w, 84, 3); rule(M, y, w, 84, 28, 57); text(jp, M + 36, y + 57, 700, fit(jp, 700, 50, w - 72), TONE[4]); y += 84 }
    const lines = y + h * 2 + foot + need(want) <= END ? [1, .13] : [1];
    for (const op of lines) { sheet(M, y, w, h, 3); rule(M, y, w, h, h * .64 - b, h * .64); text(hero.text, M + 36, y + h * .64, 900, s, CHAR, 'left', op); y += h }
  }
  if (note) { font(400, 32); text(brief(note, COL * G), M, y + 52, 400, 32, INK) } y += foot;

  while (want < 4 && y + need(want + 1) <= END && pack(want).more) want++; const { rows, more } = pack(want);
  // 沒有其他字，就把主角字印淡，像描紅那樣給人照着寫
  const trace = !rows.length && (cj ? { text: hero.text.repeat(9), jp: '' } : { text: old, jp: '' });
  if (trace && y + ROW <= END) rows.push([]);
  rows.forEach((row, r) => {
    const w = COL * G, top = y + r * (ROW + GAP), bx = top + 36, solid = new Set(); sheet(M, top, w, 36, 2); rule(M, top, w, 36); sheet(M, bx, w, G, 2);
    const put = (ch, i, op) => text(ch, M + G * (i + .5), bx + G / 2 + 21, 700, 57, CHAR, 'center', op);
    for (const [e, at, k] of row) {
      const cs = hanJp(e), x = M + at * G; if (cs) { cs.forEach(([ch, jp], i) => { put(ch, at + i, 1); text(jp, x + G * (i + .5), top + 26, 700, 24, TONE[jp.slice(-1)], 'center', 1, G - 6) }); continue }
      for (let i = 0; i < k; i++) solid.add(at + i); rule(x, bx, k * G, G, 27, 49); font(700, 40); text(cut(e.text, k * G - 16), x + k * G / 2, bx + 49, 700, 40, CHAR, 'center'); const jp = (e.jp || '').split('|')[0]; font(700, 23); text(cut(jp, k * G - 8), x + k * G / 2, top + 26, 700, 23, TONE[4], 'center');
      if (at) line([[x, bx, x, bx + G]], 2, .5); if (at + k < COL) line([[x + k * G, bx, x + k * G, bx + G]], 2, .5);
    }
    if (trace && !EN || trace && cj) { const t = [...trace.text], k = cj ? cj.length : t.length, full = Math.floor(COL / k) * k; for (let i = 0; i < full; i++) put(t[i % t.length], i, .3 - .2 * i / COL) }
    else if (trace) { for (let i = 0; i < COL; i++) solid.add(i); rule(M, bx, w, G, 27, 49); text(trace.text, M + 24, bx + 49, 700, 40, CHAR, 'left', .3) }
    if (more && r === rows.length - 1) text('+' + more, M + G * (COL - .5), bx + 49, 700, 30, MUTE, 'center');
    const plus = more && r === rows.length - 1 ? COL - 1 : -1, open = [...Array(COL).keys()].filter(i => !solid.has(i)); for (const i of open) if (i !== plus) mi(M + i * G, bx, G); line(open.filter(i => i && !solid.has(i - 1)).map(i => [M + i * G, bx, M + i * G, bx + G]), 2, .5);
  });

  // 遠山和中山，右邊高起，襯住小貓
  c.fillStyle = far; wave([[-20, 1210], [300, 1210], [560, 1130], [800, 1050], [1100, 1110]]); c.fill();
  c.fillStyle = mid; wave([[-20, 1130], [160, 1140], [420, 1210], [820, 1150], [1100, 1195]]); c.fill();
  // 前山：主角字每個音節一段，左高右低就是由高讀到低
  const seg = cj ? cj.map(([, jp]) => A.toneLine(jp).slice(0, 2)) : hero?.jp ? hero.jp.split('|')[0].split(/[.\s]+/).filter(Boolean).map((x, i, a) => { const v = x[0] === 'ˈ' || a.length === 1 ? 5 : x[0] === 'ˌ' ? 3.2 : 1.6; return [v, v] }) : [[2, 3], [1.5, 1]];
  const X = 596, w = (X + 20) / seg.length, ry = v => 1272 - (v - 1) * 40, pts = seg.flatMap(([a, b], i) => [[w * (i + .28) - 20, ry(a)], [w * (i + .72) - 20, ry(b)]]);
  const FOOT = 1300, CREST = FOOT - Math.max(sink, 24), base = CREST + sink, low = rows.length ? y + need(rows.length) : y - 20, kh = Math.min(kw * kit.height / kit.width, base - low - 14), kw2 = kh * kit.width / kit.height, put = () => c.drawImage(kit, 806 - kw2 / 2, base - kh, kw2, kh);
  if (hide) put(); // 窩陷在山坡裏，探頭的那隻躲在山後面
  c.fillStyle = near; wave([[-20, pts[0][1] + 6], ...pts, [X + 50, CREST - 2], [820, CREST], [1100, CREST - 14]]); c.fill();
  if (hide === 2) { c.save(); c.beginPath(); for (const x of [.23, .77]) { c.ellipse(806 + kw2 * (x - .5), base - kh * .11, kw2 * .158, kh * .118, 0, 0, 7) } c.clip(); put(); c.restore() }
  if (!hide) { const rx = kw2 * .52, ry = sink * .5 + 6; c.save(); c.translate(806, base - ry + 5); c.scale(1, ry / rx); const d = c.createRadialGradient(0, 0, 0, 0, 0, rx); d.addColorStop(0, '#2b252c70'); d.addColorStop(.6, '#2b252c48'); d.addColorStop(1, '#2b252c00'); c.fillStyle = d; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); put() }

  text(say, M, 1362, 700, fit(say, 700, 46, W - M * 2), PAPER);
  const small = 25; font(400, small); const both = stat && cap && c.measureText(stat + cap).width < W - M * 2 - 50; if (stat) text(stat, M, 1408, 400, small, PAPER, 'left', .86); if (cap && (both || !stat)) text(cap, stat ? W - M : M, 1408, 400, small, PAPER, stat ? 'right' : 'left', .86);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) throw Error('toBlob'); return { blob, t: f.t, alt: [date + ' ' + week, hero && `${hero.text} ${hero.jp}`, stat, say].filter(Boolean).join(tl('，', ', ')) };
}

let n = 0, now = null, url = '', order = [], tint = 0;
/* 每次打開都重新洗牌，第一張不會和上一次相同 */
const deal = () => { const last = A.local.get('ybk.pose', ''); order = POSE.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]); if (order[0][0] === last) order.push(order.shift()); tint = Math.floor(Math.random() * 7); n = 0 };
const box = document.createElement('dialog'); box.className = 'poster'; box.setAttribute('aria-label', tl('日報海報', 'Daily poster')); document.body.append(box);
const touch = matchMedia('(pointer:coarse)').matches && !!navigator.canShare;
async function show() {
  const me = n; box.classList.add('wait'); let p; try { p = await paint(me) } catch (e) { console.error(e); box.close(); return toast(tl('海報畫不出來，請再試一次', 'The poster could not be drawn. Try again')) } if (me !== n || !box.open) return;
  now = p; A.local.set('ybk.pose', order[me % order.length][0]); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(p.blob); const i = box.querySelector('img'); i.src = url; i.alt = p.alt; box.classList.remove('wait');
}
Object.assign(A.act, {
  poster: () => { deal(); now = null; box.innerHTML = `<img width="1080" height="1440" alt=""><div class="bar2"><button class="pri" data-act="posave">${touch ? tl('儲存或分享', 'Save or share') : tl('儲存圖片', 'Save image')}</button>${!touch && self.ClipboardItem ? `<button data-act="pocopy">${tl('複製圖片', 'Copy image')}</button>` : ''}<button data-act="ponext">${tl('換一款', 'Another look')}</button><button data-act="poclose">${tl('關閉', 'Close')}</button></div>`; box.append($('toast')); box.showModal(); show() }, // 提示要放進對話框才看得到
  ponext: () => { n++; show() }, poclose: () => box.close(),
  posave: async () => { if (!now) return; const d = A.dayKey(now.t); try { await A.saveFile(tl(`Pawnounce Note 日報 ${d}.png`, `Pawnounce Note ${d}.png`), now.blob, 'image/png'); if (!touch) toast(tl('已存到「下載」', 'Saved to Downloads')) } catch (e) { if (e?.code !== 'declined') toast(tl('儲存沒有成功，可以長按圖片儲存', 'Saving did not work. Press and hold the picture instead')) } },
  pocopy: async () => { if (!now) return; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': now.blob })]); toast(tl('已複製，可以直接貼到聊天室', 'Copied. Paste it into a chat')) } catch { toast(tl('複製沒有成功，請改用儲存', 'Copying did not work. Save it instead')) } },
});
box.addEventListener('close', () => document.body.append($('toast')));
box.addEventListener('click', e => { if (e.target === box) box.close() });
}
