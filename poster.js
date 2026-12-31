{
/* 日報海報：1080 × 1440。前面那座山的高低，就是當天查過的字的聲調，所以每天的山都不同。
   全部在裝置上畫，不會上傳 */
const A = self.App, { $, esc, toast, isHan } = A, W = 1080, H = 1440, M = 76, FONT = '"Chiron GoRound TC","PingFang HK","Noto Sans HK","Noto Sans CJK HK","Microsoft JhengHei",sans-serif';
/* 一星期七款：天空上、天空下、遠山、中山、前山 */
const SKIN = [['#ecdfc3', '#f7f2e8', '#cfa593', '#d9c594', '#80633a'], ['#cfdbe1', '#f3efea', '#d8bcb3', '#aebfc4', '#54717f'], ['#ebd5ce', '#f7f0eb', '#dccba6', '#d3aca1', '#98604f'], ['#d5ddcc', '#f3f1e9', '#a9bcc5', '#aab89f', '#5e7356'], ['#dfd4e0', '#f4eff1', '#dbbdb4', '#b9a8bc', '#7a6582'], ['#c9d6dc', '#f5ece6', '#e0c3b4', '#a9b8c9', '#5b6a85'], ['#e6d6cb', '#f3f1ea', '#b7c2a8', '#d2b39f', '#8a5b50']];
const INK = '#454147', MUTE = '#625b60', CHAR = '#4b454d', TONE = { 1: '#9c5440', 2: '#79602a', 3: '#526a4a', 4: '#43697d', 5: '#735a7e', 6: '#686058' };
const PAW = new Path2D('M0 2C5.5 2 11 7.5 11 12.5 11 17 6.5 18 0 16.5-6.5 18-11 17-11 12.5-11 7.5-5.5 2 0 2ZM-12-3.5a3.8 4.8-20 1 0 .1 0ZM-4.5-10.500a4 5.200-6 1 0 .1 0ZM4.500-10.500a4 5.200 6 1 0 .1 0ZM12-3.500a3.800 4.800 20 1 0 .1 0Z');
const CATS = ['sit', 'meow', 'play', 'treat', 'sleep'];
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src });
const hanJp = e => { const cs = [...e.text].filter(isHan), js = (e.jp || '').split('|')[0].split(' '); return cs.length && cs.length === js.length && js.every(j => /[1-6]$/.test(j)) ? cs.map((c, i) => [c, js[i]]) : null };

function facts() {
  const r = A.report(), words = r.look.map(x => ({ ...x.e, k: x.n })); for (const id of r.practised) { const e = A.book.get(id); if (e && !words.some(w => w.id === id)) words.push({ ...e, k: 0 }) }
  const size = w => [...w.text].length, hero = words.filter(w => w.lang === 'yue' ? hanJp(w) && size(w) <= 6 : size(w) <= 14).sort((a, b) => (b.lang === 'yue' && size(b) > 1) - (a.lang === 'yue' && size(a) > 1) || b.k - a.k || b.n - a.n);
  const nums = [r.look.length && [r.look.length, tl('個字詞', r.look.length === 1 ? 'word' : 'words')], r.said && [r.said, tl('次開口', 'said aloud')], r.rn && [r.rn, tl('次複習', r.rn === 1 ? 'review' : 'reviews')], r.say[0] > 2 && [Math.round((r.say[1] + r.say[2]) / r.say[0] * 100) + '%', tl('聲調讀準', 'tones right')], r.streak > 1 && [r.streak, tl('日連續', 'day streak')]].filter(Boolean).slice(0, 3);
  const good = r.say[0] > 3 ? (r.say[1] + r.say[2]) / r.say[0] : -1;
  const lines = [good >= .8 && tl('今日講嘢，隻貓都聽得明。', 'Even the cat understood me today.'), good >= 0 && good < .5 && tl('聲調仲喺度爬山，聽日再嚟。', 'My tones are still climbing. Back tomorrow.'), r.streak > 2 && tl(`連續 ${r.streak} 日，貓都冇咁勤力。`, `${r.streak} days in a row. The cat could never.`), r.rn > 9 && tl(`溫咗 ${r.rn} 次，貓都話攰。`, `${r.rn} reviews. The cat needs a nap.`), r.look.length > 7 && tl(`查咗 ${r.look.length} 個字，獎自己一條肉泥。`, `${r.look.length} words. That deserves a treat.`), tl('今日唔做貓食泥。', 'Less mumbling, more meowing.'), tl('講多啲，驚少啲。', 'Say more, worry less.'), tl('少少哋，慢慢嚟。', 'A little every day.')].filter(Boolean);
  return { t: r.t, words, hero, nums, lines, cat: r.said > 2 ? 1 : r.rn > r.look.length ? 3 : r.streak > 2 ? 2 : 0 };
}

async function paint(n) {
  const f = facts(), day = new Date(f.t), [sky1, sky2, far, mid, near] = SKIN[(day.getDay() + n) % 7], hero = f.hero.length ? f.hero[n % f.hero.length] : null, say = f.lines[n % f.lines.length], cat = CATS[(f.cat + n) % CATS.length];
  const cap = tl('山的高低，就是這些字的聲調', 'The hills follow the tones of these words'), date = day.toLocaleDateString(LOC, { year: 'numeric', month: 'long', day: 'numeric' }), week = day.toLocaleDateString(LOC, { weekday: 'long' });
  const every = 'Pawnounce Note…0123456789%' + cap + date + week + say + f.words.map(w => w.text + w.jp + (w.def || '')).join('') + f.nums.flat().join('');
  // 中文字型分成很多小檔，先載入這張海報用到的字；載不到就用系統字型
  await Promise.race([Promise.all([400, 700, 900].map(w => document.fonts.load(`${w} 40px "Chiron GoRound TC"`, every))), new Promise(r => setTimeout(r, 6000))]).catch(() => {});
  const [face, kit] = await Promise.all([pic('cat/face.webp'), pic(`cat/${cat}.webp`)]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const font = (w, s) => { c.font = `${w} ${s}px ${FONT}` }, text = (t, x, y, w, s, col, al = 'left') => { font(w, s); c.fillStyle = col; c.textAlign = al; c.fillText(t, x, y) };
  const cut = (t, max) => { if (c.measureText(t).width <= max) return t; let s = [...t]; while (s.length && c.measureText(s.join('') + '…').width > max) s.pop(); return s.join('').trimEnd() + '…' };
  const wave = pts => { c.beginPath(); c.moveTo(-20, H + 20); c.lineTo(-20, pts[0][1]); c.lineTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [a, b] = pts[i + 1]; c.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2) } c.lineTo(...pts.at(-1)); c.lineTo(W + 20, H + 20); c.closePath() };

  const g = c.createLinearGradient(0, 0, 0, 1150); g.addColorStop(0, sky1); g.addColorStop(1, sky2); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // 貓掌印，由右上走到小貓那裏
  c.fillStyle = far; for (const [i, [x, y, a]] of [[1010, 236, 200], [946, 322, 212], [1000, 424, 190], [936, 516, 196], [990, 616, 180], [930, 706, 186]].entries()) { c.save(); c.globalAlpha = .28 + i * .05; c.translate(x, y); c.rotate(a / 57.3); c.scale(1.5, 1.5); c.fill(PAW); c.restore() }

  // 遠山在右邊高起，襯住小貓
  c.fillStyle = far; wave([[-20, 1168], [200, 1190], [430, 1150], [640, 1040], [830, 960], [980, 1010], [1100, 990]]); c.fill();
  c.fillStyle = mid; wave([[-20, 1150], [160, 1128], [380, 1196], [620, 1150], [820, 1078], [1000, 1110], [1100, 1080]]); c.fill();

  // 頁頂
  c.save(); c.beginPath(); c.arc(M + 32, 104, 32, 0, 7); c.fillStyle = mid; c.fill(); c.clip(); c.drawImage(face, M, 72, 64, 64); c.restore();
  text('Pawnounce Note', M + 80, 116, 700, 34, INK); text(date, W - M, 102, 700, 28, INK, 'right'); text(week, W - M, 138, 400, 25, MUTE, 'right');

  // 主角字
  if (hero) {
    const cj = hero.lang === 'yue' && hanJp(hero), room = W - M * 2;
    if (cj) {
      const k = cj.length, s = Math.min(270, room / k * .92), step = Math.min(s * 1.08, room / k), top = 214, lv = v => top + 116 - (v - 1) * 26, wide = step * k;
      c.lineWidth = 2; c.strokeStyle = CHAR; c.globalAlpha = .16; for (let v = 1; v < 6; v++) { c.beginPath(); c.moveTo(M, lv(v)); c.lineTo(M + wide, lv(v)); c.stroke() } c.globalAlpha = 1;
      const base = top + 116 + s * .98;
      cj.forEach(([ch, jp], i) => { const x = M + step * (i + .5), q = A.toneLine(jp), col = TONE[jp.slice(-1)]; c.strokeStyle = col; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - step / 2 + step * q[2] / 100, lv(q[0])); c.lineTo(x - step / 2 + step * q[3] / 100, lv(q[1])); c.stroke();
        text(ch, x, base, 900, s, CHAR, 'center'); font(700, 56); const w = c.measureText(jp).width; text(jp, x, base + 82, 700, Math.min(56, 56 * step * .92 / w), col, 'center') });
      if (hero.def) { font(400, 31); text(cut(hero.def.split(/;\s*/).slice(0, 2).join('; '), 800), M + (step - s) / 2, base + 142, 400, 31, INK) }
    } else {
      font(900, 200); const s = Math.min(200, 200 * room / c.measureText(hero.text).width); text(hero.text, M, 470, 900, s, CHAR); text((hero.jp || '').split('|')[0], M + 4, 556, 700, 52, TONE[4]);
      if (hero.def) { font(400, 31); text(cut(hero.def.replace(/\s*\n\s*/g, '; '), 800), M + 4, 622, 400, 31, INK) }
    }
  } else if (f.nums.length) { const [v, l] = f.nums.shift(); text(String(v), M - 10, 540, 900, 360, CHAR); text(l, M, 620, 700, 52, near) } // 沒有查字的日子，數字做主角

  // 數字
  let x = M; for (const [v, l] of f.nums) { text(String(v), x, 874, 900, 78, near); const a = c.measureText(String(v)).width; text(l, x, 916, 400, 27, MUTE); x += Math.max(a, c.measureText(l).width) + 56 }
  // 其他字：兩行，到小貓前面為止，第二行留位寫「還有幾個」
  const rest = f.words.filter(w => w !== hero && w.id !== hero?.id), edge = 700; let row = 0, shown = 0; x = M;
  for (const w of rest) {
    font(700, 36); const name = cut(w.text, 300), a = c.measureText(name).width; font(700, 21); const jp = (w.jp || '').split('|')[0], sub = cut(jp, Math.max(a, 330)), wide = Math.max(a, c.measureText(sub).width);
    if (x + wide > edge) { if (++row > 1) break; x = M } if (row && rest.length > shown + 1 && x + wide + 124 > edge) { row = 2; break } const y = 984 + row * 78; text(name, x, y, 700, 36, CHAR);
    if (w.lang === 'yue' && sub === jp) { let q = x; for (const j of jp.split(' ')) { text(j, q, y + 28, 700, 21, TONE[j.slice(-1)] || MUTE); q += c.measureText(j + ' ').width } } else text(sub, x, y + 28, 700, 21, TONE[4]);
    x += wide + 34; shown++;
  }
  if (rest.length > shown) { font(400, 25); const t = tl(`還有 ${rest.length - shown} 個`, `+${rest.length - shown} more`); text(t, x, 984 + Math.min(row, 1) * 78, 400, 25, MUTE) }

  // 前山：每個字一段聲調
  const syl = []; for (const w of [hero, ...rest]) { const cj = w?.lang === 'yue' && hanJp(w); if (cj && syl.length + cj.length <= 12) syl.push(...cj) }
  const PX = 742, PY = 1196, ry = v => 1276 - (v - 1) * 30, pts = [], tags = [];
  if (syl.length) { const L = 30, w = (PX - L) / syl.length; pts.push([-20, ry(A.toneLine(syl[0][1])[0])]); syl.forEach(([ch, jp], i) => { const q = A.toneLine(jp); pts.push([L + w * (i + .28), ry(q[0])], [L + w * (i + .72), ry(q[1])]); tags.push([ch, L + w * (i + .5), (ry(q[0]) + ry(q[1])) / 2, jp]) }) } else pts.push([-20, 1236], [200, 1200], [420, 1250], [600, 1220]);
  pts.push([PX + 40, PY], [PX + 160, PY - 4], [PX + 280, PY], [1100, PY + 14]);
  c.fillStyle = near; wave(pts); c.fill();
  if (tags.length) { const s = Math.min(34, PX / tags.length * .62); for (const [ch, tx, ty] of tags) { c.globalAlpha = .92; text(ch, tx, ty + 26 + s, 700, s, '#fffdfb', 'center') } c.globalAlpha = 1 }
  // 小貓坐在山頂
  const kw = cat === 'sleep' ? 318 : kit.width * 306 / kit.height, kh = kw * kit.height / kit.width, kx = 892 - kw / 2; c.globalAlpha = .2; c.fillStyle = '#2b262a'; c.beginPath(); c.ellipse(892, PY + 6, kw * .46, 13, 0, 0, 7); c.fill(); c.globalAlpha = 1; c.drawImage(kit, kx, PY + 14 - kh, kw, kh);

  font(700, 42); let s = 42; while (c.measureText(say).width > W - M * 2 && s > 26) font(700, --s); text(say, M, 1376, 700, s, '#fffdfb');
  if (tags.length) { c.globalAlpha = .82; text(cap, M, 1412, 400, 22, '#fffdfb'); c.globalAlpha = 1 }
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) throw Error('toBlob'); return { blob, t: f.t, alt: [date, hero && `${hero.text} ${hero.jp}`, ...f.nums.map(v => v.join(' ')), say].filter(Boolean).join(tl('，', ', ')) };
}

let n = 0, now = null, url = '';
const box = document.createElement('dialog'); box.className = 'poster'; box.setAttribute('aria-label', tl('日報海報', 'Daily poster')); document.body.append(box);
const touch = matchMedia('(pointer:coarse)').matches && !!navigator.canShare;
async function show() {
  const me = n; box.classList.add('wait'); let p; try { p = await paint(me) } catch (e) { console.error(e); box.close(); return toast(tl('海報畫不出來，請再試一次', 'The poster could not be drawn. Try again')) } if (me !== n || !box.open) return;
  now = p; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(p.blob); const i = box.querySelector('img'); i.src = url; i.alt = p.alt; box.classList.remove('wait');
}
Object.assign(A.act, {
  poster: () => { n = 0; now = null; box.innerHTML = `<img width="1080" height="1440" alt=""><div class="bar2"><button class="pri" data-act="posave">${touch ? tl('儲存或分享', 'Save or share') : tl('儲存圖片', 'Save image')}</button>${!touch && self.ClipboardItem ? `<button data-act="pocopy">${tl('複製圖片', 'Copy image')}</button>` : ''}<button data-act="ponext">${tl('換一款', 'Another look')}</button><button data-act="poclose">${tl('關閉', 'Close')}</button></div>`; box.append($('toast')); box.showModal(); show() }, // 提示要放進對話框才看得到
  ponext: () => { n++; show() }, poclose: () => box.close(),
  posave: async () => { if (!now) return; const d = A.dayKey(now.t); try { await A.saveFile(tl(`Pawnounce Note 日報 ${d}.png`, `Pawnounce Note ${d}.png`), now.blob, 'image/png'); if (!touch) toast(tl('已存到「下載」', 'Saved to Downloads')) } catch (e) { if (e?.code !== 'declined') toast(tl('儲存沒有成功，可以長按圖片儲存', 'Saving did not work. Press and hold the picture instead')) } },
  pocopy: async () => { if (!now) return; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': now.blob })]); toast(tl('已複製，可以直接貼到聊天室', 'Copied. Paste it into a chat')) } catch { toast(tl('複製沒有成功，請改用儲存', 'Copying did not work. Save it instead')) } },
});
box.addEventListener('close', () => document.body.append($('toast')));
box.addEventListener('click', e => { if (e.target === box) box.close() });
}
