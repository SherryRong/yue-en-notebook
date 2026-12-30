/* 糾音台的聲音分析：全部在裝置上計算，不上傳錄音。
   輸入錄音（Float32Array）和音節數，輸出每個音節的音高、輕重和長短，再與應有的聲調或重音比較。 */
(root => {
const HOP = .01, log2 = Math.log2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] };

/* 降到約 12 kHz，之後的計算快幾倍 */
function shrink(x, sr) {
  const k = Math.max(1, Math.round(sr / 12000)); if (k === 1) return [x, sr];
  const L = 8 * k + 1, h = new Float32Array(L); let sum = 0;
  for (let i = 0; i < L; i++) { const t = i - (L - 1) / 2, w = .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / L); h[i] = (t ? Math.sin(.9 * Math.PI * t / k) / (Math.PI * t) : .9 / k) * w; sum += h[i] }
  const n = Math.floor(x.length / k), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const c = i * k - (L - 1) / 2; for (let j = 0; j < L; j++) { const q = c + j; if (q >= 0 && q < x.length) s += x[q] * h[j] } y[i] = s / sum }
  return [y, sr / k];
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m } }
}

/* 每 10 毫秒：音高（Hz，無聲為 0）、音量（dB）、14 個頻帶能量 */
function frames(pcm, rate) {
  const [x, sr] = shrink(pcm, rate), hop = Math.round(sr * HOP), W = Math.round(sr * .03), lo = Math.floor(sr / 480), hi = Math.ceil(sr / 70), n = Math.max(0, Math.floor((x.length - W - hi) / hop));
  const db = new Float32Array(n), bands = [], cand = [], N = 512, win = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W));
  const mel = f => 2595 * Math.log10(1 + f / 700), top = mel(5200), edge = Array.from({ length: 16 }, (_, i) => Math.round((700 * (10 ** ((mel(120) + (top - mel(120)) * i / 15) / 2595) - 1)) * N / sr));
  for (let t = 0; t < n; t++) {
    const o = t * hop; let e = 0; for (let i = 0; i < W; i++) e += x[o + i] ** 2; db[t] = 10 * Math.log10(e / W + 1e-10);
    const re = new Float32Array(N), im = new Float32Array(N); for (let i = 0; i < W && i < N; i++) re[i] = (x[o + i] - .95 * (x[o + i - 1] || 0)) * win[i]; fft(re, im);
    bands.push(Float32Array.from({ length: 14 }, (_, b) => { let s = 1e-9; for (let k = edge[b]; k <= Math.max(edge[b], edge[b + 2]); k++) s += re[k] ** 2 + im[k] ** 2; return 10 * Math.log10(s) }));
    // 正規化互相關，找週期
    const r = new Float32Array(hi + 2); let e2 = 0; for (let i = 0; i < W; i++) e2 += x[o + lo - 1 + i] ** 2;
    for (let l = lo - 1; l <= hi; l++) { let s = 0; for (let i = 0; i < W; i++) s += x[o + i] * x[o + l + i]; r[l] = s / Math.sqrt(e * e2 + 1e-9); e2 += x[o + l + W] ** 2 - x[o + l] ** 2; if (e2 < 0) e2 = 0 }
    const c = []; for (let l = lo; l < hi; l++) if (r[l] > .3 && r[l] >= r[l - 1] && r[l] > r[l + 1]) { const a = r[l - 1], b = r[l], d = r[l + 1], sh = (a - d) / (2 * (a - 2 * b + d) || 1); c.push([sr / (l + sh), b]) }
    c.sort((a, b) => (b[1] - b[0] * -4e-5) - (a[1] - a[0] * -4e-5)); cand.push(c.slice(0, 6));
  }
  // 逐格選音高：偏向連續、避免跳八度
  const peak = pct(db, .98), quiet = pct(db, .08), gate = Math.max(peak - 38, quiet + 5); let prev = [{ c: 0, f: 0, p: null }];
  for (let t = 0; t < n; t++) {
    const opts = [[0, .42 + (db[t] < gate ? -.4 : 0)], ...cand[t].map(([f, r]) => [f, 1 - r + .00004 * (480 - f) + (db[t] < gate ? .3 : 0)])];
    prev = opts.map(([f, loc]) => { let best = null; for (const q of prev) { const tr = !f && !q.f ? 0 : !f || !q.f ? .14 : Math.abs(log2(f / q.f)) * 1.6, v = q.c + tr; if (!best || v < best.v) best = { v, q } } return { c: best.v + loc, f, p: best.q } });
  }
  const f0 = new Float32Array(n); let s = prev.reduce((a, b) => b.c < a.c ? b : a, prev[0]); for (let t = n - 1; t >= 0; t--) { f0[t] = s.f; s = s.p }
  // 去掉太短的，和 s、f、sh 這類擦音被誤認成的高音
  const core = []; for (let t = 0; t < n; t++) if (f0[t] && db[t] > peak - 14) core.push(log2(f0[t])); const mid = med(core);
  for (let t = 0; t < n;) { if (!f0[t]) { t++; continue } let u = t; while (u < n && f0[u]) u++; let far = 0, air = 0; for (let k = t; k < u; k++) { if (Math.abs(log2(f0[k]) - mid) > .95) far++; const b = bands[k]; if ((b[10] + b[11] + b[12] + b[13]) - (b[0] + b[1] + b[2] + b[3]) > 16) air++ } if (u - t < 4 || far > (u - t) / 2 || (air > (u - t) * .7 && u - t < 14)) f0.fill(0, t, u); t = u }
  return { n, f0, db, bands, peak, quiet };
}

/* 說話的起止 */
function bounds(fr) {
  const th = Math.max(fr.quiet + .28 * (fr.peak - fr.quiet), fr.peak - 32); let runs = [], a = -1;
  for (let t = 0; t <= fr.n; t++) { const on = t < fr.n && (fr.db[t] > th || (fr.f0[t] && fr.db[t] > th - 6)); if (on && a < 0) a = t; if (!on && a >= 0) { runs.push([a, t]); a = -1 } }
  const m = []; for (const r of runs) { const l = m.at(-1); if (l && r[0] - l[1] < 28) l[1] = r[1]; else m.push([...r]) }
  const loud = ([s, e]) => { let v = 0; for (let t = s; t < e; t++) if (fr.f0[t]) v++; return v }; const keep = m.filter(r => loud(r) >= 5); if (!keep.length) return null;
  return [keep[0][0], keep.at(-1)[1]];
}

/* 已知有幾個音節，找最合理的切點。hint：{ d 相對長度, stop 這個音節以清輔音開頭 } */
function cut(fr, [s, e], hint) {
  const N = hint.length, T = e - s; if (N === 1) return [[s, e]]; if (T < N * 5) return null;
  const sm = new Float32Array(T); for (let t = 0; t < T; t++) { let v = 0, c = 0; for (let k = -2; k <= 2; k++) { const q = s + t + k; if (q >= s && q < e) { v += fr.db[q]; c++ } } sm[t] = v / c }
  const sal = new Float32Array(T + 1), un = new Float32Array(T + 1);
  for (let t = 3; t < T - 3; t++) {
    let d = 0; for (let b = 0; b < 14; b++) { let p = 0, q = 0; for (let k = 1; k <= 3; k++) { p += fr.bands[s + t - k][b]; q += fr.bands[s + t + k - 1][b] } d += Math.abs(p - q) / 3 } // 頻譜變化
    let l = -99, r = -99; for (let k = 1; k <= 14; k++) { if (t - k >= 0) l = Math.max(l, sm[t - k]); if (t + k < T) r = Math.max(r, sm[t + k]) } const dip = Math.min(l, r) - sm[t];
    let u = 0; for (let k = -4; k <= 4; k++) if (s + t + k >= s && s + t + k < e && !fr.f0[s + t + k]) u++;
    sal[t] = clamp(dip / 14, 0, 1.3) + clamp(d / 14 / 9, 0, 1) * .8; un[t] = u / 9;
  }
  const vo = new Int16Array(T + 1); for (let t = 0; t < T; t++) vo[t + 1] = vo[t] + (fr.f0[s + t] ? 1 : 0); const need = Math.min(5, vo[T] / N * .4); // 每個音節都要有響音
  const tot = hint.reduce((a, h) => a + h.d, 0), exp = hint.map(h => T * h.d / tot), cost = Array.from({ length: N + 1 }, () => new Float32Array(T + 1).fill(1e9)), from = cost.map(() => new Int16Array(T + 1)); cost[0][0] = 0;
  for (let i = 1; i <= N; i++) for (let t = i * 5; t <= T; t++) {
    if (i === N && t !== T) continue; const gain = t === T ? 0 : sal[t] * 1.5 + (hint[i].stop ? un[t] * 1.2 : -un[t] * .4);
    for (let u = (i - 1) * 5; u <= t - 5; u++) { const c0 = cost[i - 1][u]; if (c0 > 1e8) continue; const c = c0 + 1.5 * Math.log((t - u) / exp[i - 1]) ** 2 - gain + (vo[t] - vo[u] < need ? 3 : 0); if (c < cost[i][t]) { cost[i][t] = c; from[i][t] = u } }
  }
  const out = []; let t = T; for (let i = N; i > 0; i--) { const u = from[i][t]; out.unshift([s + u, s + t]); t = u } return out;
}

const st = f => 12 * log2(f / 100); // 半音，以 100 Hz 為 0
/* 一個音節的音高走勢：取響亮的一段，頭尾各去一點，分五點 */
function contour(fr, [s, e]) {
  let pk = -99; for (let t = s; t < e; t++) if (fr.f0[t]) pk = Math.max(pk, fr.db[t]);
  const v = []; for (let t = s; t < e; t++) if (fr.f0[t] && fr.db[t] > pk - 16) v.push([t, st(fr.f0[t])]); if (v.length < 4) return null;
  // 取最長的連續段
  let best = [], cur = [v[0]]; for (let i = 1; i <= v.length; i++) { if (i < v.length && v[i][0] - v[i - 1][0] <= 3 && Math.abs(v[i][1] - v[i - 1][1]) < 4) cur.push(v[i]); else { if (cur.length > best.length) best = cur; cur = i < v.length ? [v[i]] : [] } } if (best.length < 4) return null;
  const a = Math.floor(best.length * .16), b = Math.max(a + 3, Math.ceil(best.length * .95)), seg = best.slice(a, b), p = Array.from({ length: 5 }, (_, i) => { const c = i / 4 * (seg.length - 1), l = Math.max(0, Math.round(c - seg.length * .1)), r = Math.min(seg.length, Math.round(c + seg.length * .1) + 1); return med(seg.slice(l, r).map(x => x[1])) });
  return { p, len: best.length, full: best, db: pk };
}

/* 六個聲調的標準走勢：半音，以第 3 聲中段為 0。由 1,200 多個單字錄音量出，再按文獻把第 4、6 聲略為拉低 */
const TPL = { 1: [4.5, 4.4, 4.4, 4.2, 3.9], 2: [-2, -2.2, -.8, 2.3, 3.9], 3: [.8, .4, .1, 0, -.4], 4: [-1.1, -2, -2.9, -3.4, -3.7], 5: [-1.2, -1.7, -1.3, .2, 1.4], 6: [-.4, -.9, -1.2, -1.5, -1.7] };
const WT = [.4, .8, 1, 1.2, 1.1], WTS = [.7, 1, 1, 1, .5], MIX = ['25', '36', '46', '56']; // MIX：本地人也常混的組合
const isStop = jp => /[ptk][1-6]$/.test(jp), toneOf = jp => +jp.slice(-1);
const dist = (p, tone, ref, k, stop) => { const w = stop ? WTS : WT; let s = 0, m = 0; for (let i = 0; i < 5; i++) { s += w[i] * (p[i] - ref - (stop ? mean(TPL[tone].slice(1, 4)) : TPL[tone][i]) * k) ** 2; m += w[i] } return Math.sqrt(s / m) };
const rise = p => (p[3] + p[4]) / 2 - (p[0] + p[1]) / 2;

const yueHint = jps => jps.map((j, i) => ({ d: (isStop(j) ? .7 : 1) * (i === jps.length - 1 && i ? 1.15 : 1), stop: /^(p|t|k|b|d|g|z|c|s|f|h)/.test(j) }));

/* me：{ ref, k } 是這個人的聲線（第 3 聲多高、高低幅度多大），做過校準才有 */
function tones(fr, jps, me) {
  const b = bounds(fr), segs = b && cut(fr, b, yueHint(jps)); if (!segs) return null;
  const cs = segs.map(x => contour(fr, x)), N = jps.length, ok = cs.map((c, i) => c && i).filter(i => i != null && i !== false); if (!ok.length) return null;
  const all = ok.flatMap(i => cs[i].p), ks = [.7, .85, 1, 1.15, 1.3, 1.5], ds = N >= 4 ? [0, 1, 2, 3] : [0]; let fit = null;
  for (const k of ks) for (const d of ds) for (let ref = Math.min(...all) - 5; ref <= Math.max(...all) + 5; ref += .25) {
    let c = Math.log(k / (me?.k || 1)) ** 2 * (me ? 12 : 9) + d * d * .03 + (me ? clamp((ref - d / 2 - me.ref) / 1.1, -3, 3) ** 2 * (N === 1 ? 2.4 : 1.5) : 0);
    for (const i of ok) c += Math.min(dist(cs[i].p, toneOf(jps[i]), ref - (N > 1 ? d * i / (N - 1) : 0), k, isStop(jps[i])), 2.5) ** 2 * .5;
    if (!fit || c < fit.c) fit = { c, ref, k, d };
  }
  const rows = jps.map((jp, i) => {
    const c = cs[i], t = toneOf(jp), stop = isStop(jp); if (!c) return { jp, state: 'none' };
    const ref = fit.ref - (N > 1 ? fit.d * i / (N - 1) : 0), D = {}; for (const x of stop ? [1, 3, 6, ...(t === 2 || t === 5 || t === 4 ? [t] : [])] : [1, 2, 3, 4, 5, 6]) D[x] = dist(c.p, x, ref, fit.k, stop);
    const near = +Object.keys(D).sort((x, y) => D[x] - D[y])[0], gap = D[t] - D[near], mix = MIX.includes([t, near].sort().join(''));
    let state = near === t || D[t] < 1.1 || (gap < .45 && D[t] < 1.9) ? 'good' : mix && D[t] < 2.8 ? 'near' : 'bad';
    // 第 2 聲開頭很低，常常沙啞得量不到，只剩後面的高音；前面出現過明顯較低的音，或者只量到後半段，就當作有往上升
    if (t === 2 && state === 'bad' && c.p[4] - ref > 1.2 * fit.k) { const [s0, e0] = segs[i], lo = []; for (let q = s0; q < s0 + (e0 - s0) * .65; q++) if (fr.f0[q]) lo.push(st(fr.f0[q])); if (rise(c.p) > 1.2 || (lo.length && Math.min(...lo) < c.p[4] - 2.2) || c.full[0][0] - s0 > (e0 - s0) * .4) state = 'near' }
    // 整句連讀時，字音本來就會走樣（用真人句子量過），只在差得明顯時才說要改；句尾語氣詞的高低隨語氣變，不算錯
    if (N > 5 && state === 'bad' && (gap < 1.6 || D[t] < 2.6 || (i === N - 1 && /^(aa|laa|lo|wo|ne|zaa|gaa|ze|maa|gwaa|e)\d$/.test(jp)))) state = 'near';
    const alone = !me && N === 1; // 沒有參照時，平調高低無法判斷，只看走向
    const tp = TPL[t].map(v => v * fit.k), up = rise(c.p) - (stop ? 0 : rise(tp)), hi = mean(c.p) - ref - mean(tp);
    let say = ''; if (state !== 'good') {
      if ((t === 2 || t === 5) && up < -1.3) say = t === 2 ? tl('尾音要一直往上升，升到很高', 'keep rising to the very end, all the way up') : tl('尾音要稍微往上升', 'let the end rise a little'); else if (t === 5 && up > 1.3) say = tl('升得太高，尾音只要升一點點', 'that rose too far; the end only lifts a little');
      else if (t === 4 && up > 1.2) say = tl('要愈讀愈低，沉下去', 'let it sink lower and lower'); else if ([1, 3, 6].includes(t) && Math.abs(up) > 1.8) say = tl(`要保持平，不要往${up > 0 ? '上揚' : '下掉'}`, `keep it level, do not let it ${up > 0 ? 'rise' : 'drop'}`);
      else say = hi > 0 ? tl('整個音再低一點', 'say the whole thing a bit lower') : tl('整個音再高一點', 'say the whole thing a bit higher');
    }
    // 畫圖用：換算成五度
    const five = v => clamp(3 + (v - ref) / fit.k * .47, .6, 5.4);
    return { jp, state, near, say, d: D[t], line: c.full.map((x, j) => [j / (c.full.length - 1), five(x[1])]), seg: segs[i], alone };
  });
  return { rows, fit, segs, len: (b[1] - b[0]) * HOP };
}

/* 校準：讀過第 1、3、4 聲，算出這個人的聲線 */
function tune(items) {
  let best = null; for (let k = .55; k <= 1.8; k += .05) for (let ref = -8; ref < 30; ref += .2) { let c = Math.log(k) ** 2 * 3; for (const [p, t] of items) c += dist(p, t, ref, k) ** 2; if (!best || c < best.c) best = { c, ref, k } }
  return { ref: +best.ref.toFixed(2), k: +best.k.toFixed(2), err: Math.sqrt(best.c / items.length) };
}

/* 英文重音：音節 { s: 1 主重 2 次重 0 弱, on, co 起首和收尾輔音, long 長母音 } */
const enHint = sy => sy.map((x, i) => ({ d: ({ 1: 1.1, 2: 1.05, 0: .8 })[x.s] * (x.long ? 1.15 : 1) + .13 * x.on + .13 * x.co + (i === sy.length - 1 ? .25 : 0), stop: !!x.hiss }));
/* 每個音節有多「重」：主要看音高，其次音量和長度 */
function stress(fr, sy) {
  const b = bounds(fr), segs = b && cut(fr, b, enHint(sy)); if (!segs) return null;
  const F = segs.map(([s, e], i) => { let pk = -99, A = 0, f = []; for (let t = s; t < e; t++) if (fr.f0[t]) { pk = Math.max(pk, fr.db[t]); A += 10 ** (fr.db[t] / 20); f.push(st(fr.f0[t])) } return [Math.log(A + 1e-3), Math.log((f.length + 1) / (sy[i].long ? 1.2 : 1)), Math.max(pk, -60) / 8.7, f.length > 2 ? pct(f, .9) / 4 : null, segs.length > 1 ? i / (segs.length - 1) : 0] });
  const fm = mean(F.map(a => a[3]).filter(v => v != null)); if (Number.isNaN(fm)) return null; const W = [.3, .3, .2, 1.4, .3], raw = F.map(a => a.reduce((s, v, i) => s + (v ?? fm - .4) * W[i], 0)), m = mean(raw);
  return { pow: raw.map(v => v - m), segs, len: (b[1] - b[0]) * HOP };
}

/* 句尾語調：最後一段有聲部分往上還是往下（半音） */
function ending(fr) {
  const b = bounds(fr); if (!b) return null; const v = []; for (let t = b[0]; t < b[1]; t++) if (fr.f0[t]) v.push([t, st(fr.f0[t])]); if (v.length < 10) return null;
  const tail = v.filter(x => x[0] > v.at(-1)[0] - 32), n = Math.max(2, Math.round(tail.length * .25)); return { move: med(tail.slice(-n).map(x => x[1])) - med(tail.slice(0, n).map(x => x[1])), span: pct(v.map(x => x[1]), .92) - pct(v.map(x => x[1]), .08) };
}

root.Voice = { tones, tune, stress, ending, TPL, frames, bounds, cut, contour, st, med, mean, pct, clamp, HOP };
if (typeof module !== 'undefined') module.exports = root.Voice;
})(typeof self !== 'undefined' ? self : globalThis);
