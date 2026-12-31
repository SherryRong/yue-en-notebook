{
/* 話筒、按住說話，以及真人錄音 */
const A = self.App, { $, esc, toast, store, local, book, idOf, record, MIN } = A;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const Mic = self.Mic = {
  ctx: null, stream: null, pre: [], got: [], on: false, level: 0, busy: null, idle: 0,
  get live() { return !!this.stream && this.ctx?.state === 'running' && this.stream.getAudioTracks()[0]?.readyState === 'live' },
  open() { if (this.live) return Promise.resolve(); return this.busy ||= this._open().finally(() => this.busy = null) },
  async _open() {
    this.close(); if (!navigator.mediaDevices?.getUserMedia || !self.AudioWorkletNode) throw { name: 'Unsupported' };
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    const c = new (self.AudioContext || self.webkitAudioContext)(); this.stream = s; this.ctx = c; if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 1500))]);
    await c.audioWorklet.addModule('rec.js'); const n = new AudioWorkletNode(c, 'rec'), g = c.createGain(); g.gain.value = 0; this.src = c.createMediaStreamSource(s); this.src.connect(n); n.connect(g).connect(c.destination);
    const first = new Promise(ok => { n.port.onmessage = ev => { ok(); const d = ev.data; let e = 0; for (const v of d) e += v * v; this.level = Math.sqrt(e / d.length); if (this.on) this.got.push(d); else { this.pre.push(d); while (this.pre.length > Math.ceil(.3 * c.sampleRate / 2048)) this.pre.shift() } } });
    await Promise.race([first, new Promise((_, no) => setTimeout(() => no({ name: 'Silent' }), 4000))]);
  },
  begin() { clearTimeout(this.idle); this.got = [...this.pre]; this.pre = []; this.on = true },
  async end() { await new Promise(r => setTimeout(r, 180)); this.on = false; const sr = this.ctx.sampleRate, n = this.got.reduce((a, d) => a + d.length, 0), x = new Float32Array(n); let o = 0; for (const d of this.got) { x.set(d, o); o += d.length } this.got = []; this.idle = setTimeout(() => this.close(), 45e3); return [x, sr] },
  rest() { if (IOS) this.close() }, // iPhone 開着話筒時，喇叭聲會變得很小
  close() { clearTimeout(this.idle); this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close?.().catch(() => {}); this.stream = this.ctx = null; this.on = false; this.pre = [] },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancel(); Mic.close() } });
A.onroute.push(() => { cancel(); Mic.close() });

/* 按住說話：按住講、放手停；短按一下就變成「再按一次停」。空白鍵也可以 */
const Hold = self.Hold = {}; let h = null;
const ring = () => { if (!h?.on) return; h.b.style.setProperty('--lv', Math.min(1, Mic.level * 9).toFixed(2)); if (Date.now() - h.t > h.max) return stop(); requestAnimationFrame(ring) };
const label = (b, t) => { const l = b.parentElement.querySelector('.hint'); if (l) l.textContent = t };
async function down(b) {
  if (h?.latch) return stop(); if (h) return; const me = h = { b, down: true, max: +b.dataset.max || 12e3 }; b.classList.add('wait'); label(b, tl('準備話筒，稍等', 'Getting the mic ready')); self.speechSynthesis?.cancel(); Human.hush();
  try { await Mic.open() } catch (e) { if (h === me) { h = null; b.classList.remove('wait'); label(b, why(e)) } return }
  if (h !== me) return; b.classList.remove('wait'); if (!me.down) { h = null; label(b, tl('話筒準備好了，按住再講', 'Mic ready. Hold and speak')); return }
  Mic.begin(); me.on = true; me.t = Date.now(); b.classList.add('rec'); b.setAttribute('aria-pressed', 'true'); label(b, tl('正在聽，講完放手', 'Listening. Let go when done')); Hold[b.dataset.hold]?.start?.(b); ring();
}
function up() { if (!h) return; h.down = false; if (!h.on) return; if (Date.now() - h.t < 350) { h.latch = true; label(h.b, tl('正在聽，再按一次就停', 'Listening. Tap again to stop')) } else stop() }
async function stop() { const me = h; if (!me?.on || me.done) return; me.done = true; const [x, sr] = await Mic.end(); if (h === me) h = null; off(me.b); label(me.b, me.b.dataset.idle || tl('按住再講一次', 'Hold to try again')); if (x.length < sr * .25) return label(me.b, tl('太短了，按住再講', 'Too short. Hold and speak')); Hold[me.b.dataset.hold]?.done(x, sr, me.b) }
function cancel() { if (h) { off(h.b); label(h.b, h.b.dataset.idle || tl('按住說話', 'Hold to talk')); h = null; Mic.on = false } }
const off = b => { b.classList.remove('rec', 'wait'); b.setAttribute('aria-pressed', 'false'); b.style.removeProperty('--lv') };
const why = e => ({ NotAllowedError: tl('沒有話筒權限。請在瀏覽器的網站設定允許話筒，再試一次', 'No mic access. Allow the microphone in your browser’s site settings, then try again'), NotFoundError: tl('找不到話筒', 'No microphone found'), NotReadableError: tl('話筒正被其他 app 使用', 'Another app is using the microphone'), Unsupported: tl('這個瀏覽器不能錄音', 'This browser cannot record'), Silent: tl('話筒沒有聲音，請再按一次', 'The mic is silent. Press again') })[e?.name] || tl('話筒打不開，請再試一次', 'The mic did not open. Try again');
document.addEventListener('pointerdown', ev => { const b = ev.target.closest('[data-hold]'); if (!b || ev.button) return; ev.preventDefault(); try { b.setPointerCapture(ev.pointerId) } catch {} down(b) });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, up);
document.addEventListener('contextmenu', ev => { if (ev.target.closest('[data-hold]')) ev.preventDefault() });
document.addEventListener('keydown', ev => { const b = ev.target.closest?.('[data-hold]'); if (b && (ev.key === ' ' || ev.key === 'Enter')) { ev.preventDefault(); if (!ev.repeat) down(b) } });
document.addEventListener('keyup', ev => { if (ev.target.closest?.('[data-hold]') && (ev.key === ' ' || ev.key === 'Enter')) up() });

/* 存成 24 kHz WAV：所有手機和電腦都能播 */
function wav(x, sr) {
  const fr = Voice.frames(x, sr), b = Voice.bounds(fr); if (b) { const hop = .01 * sr; x = x.slice(Math.max(0, Math.round(b[0] * hop - .15 * sr)), Math.min(x.length, Math.round(b[1] * hop + .25 * sr))) }
  const to = sr > 30000 ? sr / Math.round(sr / 24000) : sr, k = sr / to, n = Math.floor(x.length / k); let pk = 1e-4; for (const v of x) pk = Math.max(pk, Math.abs(v)); const g = Math.min(12, .89 / pk), d = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, to, true); d.setUint32(28, to * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = Math.floor(i * k); j < (i + 1) * k && j < x.length; j++) { s += x[j]; c++ } d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s / c * g)) * 32767, true) }
  return { buf: d.buffer, ok: !!b, len: n / to };
}
const player = new Audio(); let url = ''; player.addEventListener('ended', () => A.ended());
const playBuf = (buf, rate) => playBlob(new Blob([buf], { type: 'audio/wav' }), rate);
function playBlob(blob, rate = 1) { Mic.rest(); const s = self.speechSynthesis; if (s?.speaking || s?.pending) s.cancel(); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); player.src = url; player.preservesPitch = player.webkitPreservesPitch = true; player.playbackRate = rate; player.play().catch(() => toast(tl('播放沒有成功，請再按一次', 'Playback failed. Press again'))) }
self.Sound = { wav, playBuf, playBlob };

/* ───── 真人示範 ───── 每個詞最多 5 段，存在這部裝置 */
const mem = new Map(); let cur = null;
/* 錄音的名稱：錄音時間加上字詞的短碼，在私人倉庫裏就是檔名 */
const rkey = (id, at) => { let x = 5381; for (const c of id) x = (x * 33 ^ c.charCodeAt(0)) >>> 0; return at + '-' + x.toString(36) }, rtime = x => Math.max(x.at, x.top || 0, x.re || 0);
const Human = self.Human = {
  all: () => mem, rkey, rtime,
  async load() { const ks = await store('readonly', s => s.getAllKeys(), 'voices') || []; for (const k of ks) mem.set(k, await store('readonly', s => s.get(k), 'voices')); A.redraw() },
  has: id => !!mem.get(id)?.length, list: id => mem.get(id) || [],
  play(id, rate) { const l = mem.get(id); if (!l?.length) return false; playBuf(l[0].buf, rate && rate < 1 ? .75 : 1); return true },
  hush() { player.pause() },
  async put(id, l, sync) {
    if (!sync) { const had = new Set(Human.list(id).map(x => x.at)), now = new Set(l.map(x => x.at)); for (const at of had) if (!now.has(at)) A.tomb('r:' + rkey(id, at), true);
      for (const x of l) if (!had.has(x.at) && A.tomb('r:' + rkey(id, x.at))) { x.re = Date.now(); A.tomb('r:' + rkey(id, x.at), false) } A.touch() }
    if (l.length) mem.set(id, l); else mem.delete(id); const ok = await store('readwrite', s => l.length ? s.put(l, id) : s.delete(id), 'voices'); if (l.length && ok == null) toast(tl('錄音存不下來，可能是空間不足', 'The recording could not be saved. The device may be full')) },
  panel: () => `<h2>${tl('真人示範', 'A real voice')}</h2><div id="human"></div>`,
  fill(r) { cur = r; const el = $('human'); if (!el || !r) return; const l = Human.list(idOf(r.lang, r.text));
    el.innerHTML = `${l.length ? `<ul class="rows hm">${l.map((x, i) => `<li><button class="play" data-act="hplay" data-i="${i}" aria-label="${tl('播放錄音', 'Play recording')}">${A.PLAY}</button><span>${esc(x.who || tl('沒有寫名字', 'No name'))}<small class="mute"> ${new Date(x.at).toLocaleDateString(LOC)}${i === 0 && l.length > 1 ? tl('，優先播放', ', plays first') : ''}</small></span><span>${i ? `<button class="link" data-act="htop" data-i="${i}">${tl('優先', 'Play first')}</button>` : ''}<button class="link" data-act="hdel" data-i="${i}">${tl('刪除', 'Delete')}</button></span></li>`).join('')}</ul><p class="mute">${tl('點喇叭會先播真人。', 'The speaker button plays this voice first. ')}<button class="link" data-act="robot">${tl('聽機器音', 'Hear the computer voice')}</button></p>` : `<p class="mute">${tl('有人教你這個詞的時候，請對方對着話筒講一次。以後點喇叭就會播真人的聲音。', 'When someone teaches you this word, ask them to say it into the mic. From then on the speaker button plays them, not a computer.')}</p>`}
    ${l.length < 5 ? `<div class="mini"><input id="who" aria-label="${tl('誰的聲音', 'Whose voice')}" placeholder="${tl('誰的聲音，例如：阿May', 'Whose voice, e.g. May')}" value="${esc(local.get('ybk.who', ''))}"><button class="hold sm" data-hold="human" data-max="15000" data-idle="${tl('按住錄音，先問過對方', 'Hold to record. Ask them first')}" aria-pressed="false" aria-label="${tl('按住錄音', 'Hold to record')}">${MICI}</button><p class="hint mute">${tl('按住錄音，先問過對方', 'Hold to record. Ask them first')}</p></div>` : ''}`; },
};
const MICI = self.MICI = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
Hold.human = { async done(x, sr) { const r = cur; if (!r) return; const w = wav(x, sr); if (!w.ok) return toast(tl('沒有聽到聲音，請靠近話筒再錄', 'Nothing heard. Move closer and record again')); const who = $('who')?.value.trim() || ''; local.set('ybk.who', who); if (!book.has(idOf(r.lang, r.text))) record(r); const id = idOf(r.lang, r.text); await Human.put(id, [{ at: Date.now(), who, buf: w.buf }, ...Human.list(id)].slice(0, 5)); if (A.cur === r) Human.fill(r); playBuf(w.buf); toast(tl(`已錄下「${r.text}」`, `Recorded ${r.text}`)) } };
const curId = () => idOf(cur.lang, cur.text);
Object.assign(A.act, {
  hplay: b => playBuf(Human.list(curId())[b.dataset.i].buf), robot: () => A.sayItem(cur, 1, 1),
  htop: async b => { const l = [...Human.list(curId())], [x] = l.splice(b.dataset.i, 1); x.top = Date.now(); await Human.put(curId(), [x, ...l]); Human.fill(cur) },
  hdel: async b => { const id = curId(), was = Human.list(id), r = cur; await Human.put(id, was.filter((_, i) => i !== +b.dataset.i)); Human.fill(cur); toast(tl('已刪除錄音', 'Recording deleted'), async () => { await Human.put(id, was); if (A.cur === r) Human.fill(r) }) },
});

/* 備份一起帶走錄音和每日記錄 */
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) };
A.b64 = b64; A.pack = async () => ({ dev: A.dev, others: A.others, days: A.days, voices: Object.fromEntries([...mem].map(([k, l]) => [k, l.map(x => ({ at: x.at, who: x.who, ...(x.top && { top: x.top }), wav: b64(x.buf) }))])) });
const max = (a, b) => typeof b === 'number' ? Math.max(typeof a === 'number' ? a : 0, b) : Array.isArray(b) ? b.slice(0, 8).map((v, i) => max(a?.[i], v)) : b && typeof b === 'object' ? Object.fromEntries([...new Set([...Object.keys(a || {}), ...Object.keys(b)])].slice(0, 500).map(k => [k, k in b ? max(a?.[k], b[k]) : a[k]])) : a ?? 0;
/* 同一部裝置的數字只會增加，取較大的；不同裝置分開存 */
const mergeDays = A.mergeDays = (who, l) => { if (!/^[a-z0-9]{1,12}$/.test(who) || !l || typeof l !== 'object') return; const to = who === A.dev ? A.days : A.others[who] ||= {}; for (const [k, v] of Object.entries(l)) if (/^\d{4}-\d\d-\d\d$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) to[k] = max(to[k], v) };
A.unpack = async d => {
  let n = 0;
  if (d.voices && typeof d.voices === 'object') for (const [id, l] of Object.entries(d.voices)) { if (!book.has(id) || !Array.isArray(l)) continue; const have = [...Human.list(id)];
    for (const x of l.slice(0, 5)) { if (typeof x?.wav !== 'string' || x.wav.length > 4e6 || !x.wav.startsWith('UklGR') || have.some(y => y.at === x.at)) continue; try { have.push({ at: +x.at || Date.now(), ...(+x.top && { top: +x.top }), who: String(x.who ?? '').slice(0, 40), buf: Uint8Array.from(atob(x.wav), c => c.charCodeAt(0)).buffer }); n++ } catch {} }
    if (have.length) await Human.put(id, have.sort((a, b) => rtime(b) - rtime(a)).slice(0, 5)) }
  for (const [who, l] of [[d.dev || A.dev, d.days], ...Object.entries(d.others || {})]) mergeDays(who, l);
  local.set('ybk.days', A.days); local.set('ybk.others', A.others);
  return n;
};
Human.ready = Human.load();
}
