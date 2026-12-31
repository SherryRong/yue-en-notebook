{
/* 用使用者自己的 GitHub 私人倉庫，在幾部裝置之間同步。
   倉庫裏：data.json 放字詞、進度、每日數字、自己的對白和刪除記號；voices/ 每段錄音一個檔。
   鑰匙只存在這部裝置，只送往 api.github.com。倉庫是公開的就拒絕上傳。 */
const A = self.App, { $, esc, toast, local, book } = A, API = 'https://api.github.com';
let cfg = local.get('ybk.sync', null), last = local.get('ybk.syncst', {}), busy = false, again = false, timer = 0, state = cfg ? 'idle' : 'off', why = '', ranAt = 0;
const wait = ms => new Promise(r => setTimeout(r, ms)), fail = (code, more) => Object.assign(new Error(code), { code, more });

async function api(method, path, { body, raw } = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6e4); let r;
  try { r = await fetch(API + path, { method, cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal, headers: { Authorization: 'Bearer ' + cfg.token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) }) }
  catch { clearTimeout(t); throw fail('net') }
  try {
    if (r.ok) return raw === 'text' ? await r.text() : raw ? await r.arrayBuffer() : r.status === 204 ? null : await r.json();
    if (r.status === 401) throw fail('auth');
    if (r.status === 429 || r.status >= 500 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after')))) throw fail('later');
    if (r.status === 409 || r.status === 422) throw fail('clash');
    throw fail(method === 'GET' ? 'repo' : 'write');
  } catch (e) { throw e.code && typeof e.code === 'string' ? e : fail('net') } finally { clearTimeout(t) }
}
const put = (path, buf, sha, msg) => api('PUT', `/repos/${cfg.repo}/contents/${path}`, { body: { message: msg, content: A.b64(buf), ...(sha && { sha }) } });
/* 和 git 一樣算檔案的指紋，內容沒變就不用上傳 */
async function gitSha(u) { const h = new TextEncoder().encode(`blob ${u.length}\0`), x = new Uint8Array(h.length + u.length); x.set(h); x.set(u, h.length); return [...new Uint8Array(await crypto.subtle.digest('SHA-1', x))].map(b => b.toString(16).padStart(2, 0)).join('') }
/* 鍵排好次序，同樣的內容一定寫出同樣的檔案；一個字詞一行，GitHub 上也看得清楚 */
const tidy = v => Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, tidy(v[k])])) : v;
const rows = (l, a, z) => l.length ? `${a}\n${l.join(',\n')}\n${z}` : a + z, js = v => JSON.stringify(tidy(v));
const byKey = (a, b) => a[0] < b[0] ? -1 : 1, obj = o => rows(Object.entries(o).sort(byKey).map(([k, v]) => `${JSON.stringify(k)}:${js(v)}`), '{', '}');
function build() {
  const recs = {}; for (const [id, l] of Human.all()) if (l.length) recs[id] = l.map(x => ({ at: x.at, who: x.who || '', ...(x.top && { top: x.top }), ...(x.re && { re: x.re }) }));
  const old = Date.now() - 730 * A.DAY, tomb = Object.fromEntries(Object.entries(local.get('ybk.tomb', {})).filter(([, t]) => t > old));
  return `{"app":"ybk-sync","ver":1,\n"items":${rows([...book.values()].map(A.cleanItem).filter(Boolean).sort((a, b) => a.id < b.id ? -1 : 1).map(js), '[', ']')},\n"recs":${obj(recs)},\n"scenes":${rows([...A.scenes.get()].sort((a, b) => a.id < b.id ? -1 : 1).map(js), '[', ']')},\n"days":${obj({ ...A.others, [A.dev]: A.days })},\n"tomb":${obj(tomb)}}\n`;
}

/* 把遠端的內容合併進來；回傳還要下載的錄音 */
function merge(d) {
  const t = local.get('ybk.tomb', {}), before = js([[...book.values()], A.scenes.get(), A.others]);
  for (const [k, v] of Object.entries(d.tomb || {})) if (/^[wrs]:/.test(k) && Number.isFinite(v) && v > (t[k] || 0)) t[k] = v;
  // 刪掉之後又加回來的，記號作廢
  for (const e of book.values()) if (t['w:' + e.id]) { if ((e.upd || e.added || 0) > t['w:' + e.id]) delete t['w:' + e.id]; else book.delete(e.id) }
  local.set('ybk.tomb', t); A.mergeItems(Array.isArray(d.items) ? d.items : [], 1);
  const t2 = local.get('ybk.tomb', {}), alive = s => { const x = t2['s:' + s.id]; if (!x) return true; if ((s.re || 0) > x) { delete t2['s:' + s.id]; return true } return false };
  const mine = A.scenes.get(), sc = new Map(); for (const s of [...(Array.isArray(d.scenes) ? d.scenes : []), ...mine]) if (s?.id && alive(s) && !((sc.get(s.id)?.re || 0) > (s.re || 0))) sc.set(s.id, s);
  const order = new Map(mine.map((s, i) => [s.id, i])), next = [...sc.values()].sort((a, b) => (order.get(a.id) ?? 1e6) - (order.get(b.id) ?? 1e6) || (a.id < b.id ? -1 : 1));
  local.set('ybk.tomb', t2); if (js(next) !== js(mine)) A.scenes.set(next);
  for (const [who, l] of Object.entries(d.days || {})) A.mergeDays(who, l); local.set('ybk.days', A.days); local.set('ybk.others', A.others);
  return js([[...book.values()], A.scenes.get(), A.others]) !== before;
}
/* 錄音：先按刪除記號清理，再下載缺的、上傳新的 */
async function voices(files, remote) {
  const t = local.get('ybk.tomb', {}), back = [], path = (id, x) => `voices/${Human.rkey(id, x.at)}.wav`, sort = l => [...l].sort((a, b) => Human.rtime(b) - Human.rtime(a)); let changed = false;
  const dead = (id, x) => { const k = 'r:' + Human.rkey(id, x.at); if (!t[k]) return false; if (Human.rtime(x) > t[k]) { delete t[k]; back.push(k); return false } return true }; // 刪掉之後又加回來的，記號作廢
  for (const [id, l] of [...Human.all()]) { const keep = l.filter(x => !dead(id, x)); if (keep.length !== l.length) { await Human.put(id, keep, 1); changed = true } }
  for (const [id, l] of Object.entries(remote?.recs || {})) {
    if (!/^(yue|en)_/.test(id) || !Array.isArray(l)) continue;
    for (const m of l.slice(0, 12)) {
      if (!Number.isFinite(m?.at) || dead(id, m)) continue; const have = Human.list(id), x = have.find(y => y.at === m.at);
      if (x) { if ((m.top || 0) > (x.top || 0) || (m.re || 0) > (x.re || 0)) { x.top = Math.max(x.top || 0, m.top || 0); x.re = Math.max(x.re || 0, m.re || 0); if (!x.top) delete x.top; if (!x.re) delete x.re; await Human.put(id, sort(have), 1); changed = true } continue }
      const sha = files.get(path(id, m)); if (!sha) continue;
      say('busy', tl('正在下載錄音', 'Fetching recordings')); const buf = await api('GET', `/repos/${cfg.repo}/git/blobs/${sha}`, { raw: 1 });
      if (buf.byteLength > 4e6 || new TextDecoder().decode(new Uint8Array(buf, 0, 4)) !== 'RIFF') continue;
      await Human.put(id, sort([...Human.list(id), { at: m.at, who: String(m.who ?? '').slice(0, 40), ...(Number.isFinite(m.top) && { top: m.top }), ...(Number.isFinite(m.re) && { re: m.re }), buf }]), 1); changed = true;
    }
  }
  if (back.length) { const c = local.get('ybk.tomb', {}); for (const k of back) delete c[k]; local.set('ybk.tomb', c) }
  const live = new Set(), up = []; for (const [id, l] of Human.all()) for (const x of l) { const p = path(id, x); live.add(p); if (!files.has(p)) up.push([p, x]) }
  for (const [i, [p, x]] of up.entries()) { say('busy', tl(`正在上傳錄音，${i + 1}／${up.length}`, `Uploading recording ${i + 1} of ${up.length}`)); await put(p, x.buf, null, 'voice'); files.set(p, 'new') }
  for (const k of Object.keys(t)) if (k[0] === 'r') { const p = `voices/${k.slice(2)}.wav`, sha = files.get(p); if (sha && !live.has(p)) { await api('DELETE', `/repos/${cfg.repo}/contents/${p}`, { body: { message: 'delete voice', sha } }); files.delete(p) } }
  return changed;
}

async function once() {
  const R = await api('GET', `/repos/${cfg.repo}`); if (R.private !== true) throw fail('public');
  const tree = await api('GET', `/repos/${cfg.repo}/git/trees/${encodeURIComponent(R.default_branch || 'main')}?recursive=1`).catch(e => { if (e.code === 'clash' || e.code === 'repo') return { tree: [] }; throw e }); // 新倉庫是空的
  const files = new Map((tree.tree || []).filter(x => x.type === 'blob').map(x => [x.path, x.sha])), sha = files.get('data.json'); let changed = false, d = null;
  if (sha && (sha !== last.sha || last.repo !== cfg.repo)) {
    const text = await api('GET', `/repos/${cfg.repo}/git/blobs/${sha}`, { raw: 'text' }); try { d = JSON.parse(text) } catch {}
    if (d?.app !== 'ybk-sync') throw fail('alien'); if (d.ver > 1) throw fail('old'); changed = merge(d);
  }
  await Human.ready; const v = await voices(files, d); if (changed || v) show(changed, v);
  const u = new TextEncoder().encode(build()), mine = await gitSha(u);
  if (mine !== sha) { say('busy', tl('正在上傳', 'Uploading')); await put('data.json', u.buffer, sha, 'sync ' + kind) }
  last = { sha: mine, repo: cfg.repo, at: Date.now() }; local.set('ybk.syncst', last);
}
/* 合併後更新畫面，正在打字、錄音、複習的地方不動 */
function show(changed, voice) {
  const on = document.activeElement, typing = on && /INPUT|TEXTAREA|SELECT/.test(on.tagName) && on.closest('main');
  if (changed && !typing) { A.refresh(); if (A.tab === 'report') A.reportDraw() }
  if (voice && !typing && A.tab === 'lookup' && A.cur && !Mic.on) Human.fill(A.cur);
}
const WHY = {
  net: () => tl('沒有網絡，連上後會自動補傳', 'Offline. It will catch up when you are back online'), later: () => tl('GitHub 暫時沒有回應，稍後會再試', 'GitHub is not answering. It will try again later'), clash: () => tl('兩部裝置同時在更新，稍後會再試', 'Two devices were updating at once. It will try again'),
  auth: () => tl('鑰匙不對，或者已經過期。請重新建立一把', 'The key is wrong or has expired. Please make a new one'), repo: () => tl('找不到這個倉庫。檢查名稱，以及建立鑰匙時有沒有選中它', 'Repository not found. Check the name, and that you selected it when making the key'),
  write: () => tl('這把鑰匙只能看，不能寫。建立時 Contents 要選 Read and write', 'This key can read but not write. Set Contents to Read and write when making it'), public: () => tl('這個倉庫是公開的，為免錄音外洩，沒有上傳任何內容。請改用私人（Private）倉庫', 'This repository is public, so nothing was uploaded. Please use a private one'),
  alien: () => tl('倉庫裏已有別的 data.json，沒有動它。請換一個空的倉庫', 'That repository already has a different data.json, so it was left alone. Please use an empty one'), old: () => tl('另一部裝置的版本較新，請先更新這個 app', 'Another device runs a newer version. Update this app first'),
};
const STOP = ['auth', 'repo', 'write', 'public', 'alien', 'old'];
async function run(manual) {
  if (!cfg || (!manual && state === 'stop')) return false; if (busy) { again = true; return false }
  busy = true; again = false; clearTimeout(timer); clearTimeout(run.max); run.max = 0; ranAt = Date.now(); say('busy', tl('正在同步', 'Syncing'));
  const go = async () => { for (let i = 0; ; i++) try { return await once() } catch (e) { if (e.code !== 'clash' || i > 3) throw e; await wait(600 * (i + 1) + Math.random() * 600) } };
  let ok = false;
  try { await (navigator.locks ? navigator.locks.request('ybk-sync', go) : go()); ok = true; say('ok') }
  catch (e) { if (!e.code || typeof e.code !== 'string') { console.error(e); e.code = 'later' } if (cfg) say(STOP.includes(e.code) ? 'stop' : 'late', (WHY[e.code] || WHY.later)()); run.code = e.code }
  busy = false; if (again && ok) touch(); return ok;
}
/* 有改動就等幾秒，把連續的改動合成一次上傳；最多等一分鐘 */
function touch() { if (!cfg) return; if (busy) { again = true; return } clearTimeout(timer); timer = setTimeout(run, 10e3); run.max ||= setTimeout(run, 6e4) }
A.touch = touch;

/* ───── 介面 ───── */
const ua = navigator.userAgent, kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'PC';
const guess = (/^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1] || '') + '/yue-en-data';
const clock = t => new Date(t).toLocaleString(LOC, Date.now() - t < 72e6 ? { hour: '2-digit', minute: '2-digit' } : { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
function say(s, t = '') {
  state = s; why = t; const b = $('syst'); b.className = 'syst ' + s;
  b.textContent = s === 'off' ? tl('未開啟', 'Off') : s === 'busy' ? tl('同步中', 'Syncing') : s === 'stop' ? tl('要處理', 'Needs attention') : last.at ? tl(`${clock(last.at)} 已同步`, `Synced ${clock(last.at)}`) : tl('等待同步', 'Waiting');
  const l = $('sline'); if (l) l.textContent = line();
}
const line = () => why || (last.at ? tl(`${clock(last.at)} 已同步。共 ${book.size} 個字詞，${count()} 段錄音。`, `Synced ${clock(last.at)}. ${pl(book.size, 'word')}, ${pl(count(), 'recording')}.`) : '');
const count = () => [...Human.all().values()].reduce((n, l) => n + l.length, 0);
const NOTE = [tl('內容存在這部裝置，想手機和電腦共用，可以開啟下面的同步', 'Saved on this device. To share it between phone and computer, turn on sync below'), tl('手機和電腦自動同步', 'Synced across your devices')];
function draw() {
  A.setNote(NOTE[cfg ? 1 : 0]);
  const q = o => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  $('sybody').innerHTML = cfg ? `<p id="sline" role="status">${esc(line())}</p><p class="mute" style="margin:8px 0">${tl(`存在私人倉庫 <a href="https://github.com/${esc(cfg.repo)}" target="_blank" rel="noopener">${esc(cfg.repo)}</a>。改動後約 10 秒自動上傳，打開 app 時自動下載。語音包檔案較大，不會同步，每部裝置各匯入一次。`, `Kept in the private repository <a href="https://github.com/${esc(cfg.repo)}" target="_blank" rel="noopener">${esc(cfg.repo)}</a>. Changes go up after about 10 seconds, and come down when you open the app. Voice packs are large and are not synced, so import them on each device.`)}</p><div class="bar2"><button class="pri" data-act="synow">${tl('立即同步', 'Sync now')}</button><button data-act="syoff">${tl('在這部裝置停用', 'Turn off on this device')}</button></div>`
    : `<p class="mute" style="margin:8px 0">${tl('字詞、進度、日報、自己的對白和真人錄音，會自動存到你自己的 GitHub 私人倉庫，手機和電腦看到同一份。每部裝置設定一次。', 'Your words, progress, daily reports, own lines and recordings are kept in your own private GitHub repository, so phone and computer share one copy. Set it up once per device.')}</p><ol class="steps">
      <li><b>${tl('開一個私人倉庫', 'Make a private repository')}</b><p>${tl('打開的頁面確認選了 Private，再按 Create repository。第二部裝置跳過這一步。', 'Check that Private is selected, then press Create repository. Skip this on your second device.')}</p><a class="btn" target="_blank" rel="noopener" href="https://github.com/new?${q({ name: 'yue-en-data', visibility: 'private', description: 'Pawnounce Note data' })}">${tl('開倉庫', 'Make repository')}</a></li>
      <li><b>${tl('建立這部裝置的鑰匙', 'Make a key for this device')}</b><p>${tl('在 Repository access 選 Only select repositories，再選 yue-en-data。Contents 已經填好 Read and write，不用改。到最下面按 Generate token，複製那串 github_pat_ 開頭的字。', 'Under Repository access choose Only select repositories, then yue-en-data. Contents is already set to Read and write. Press Generate token at the bottom and copy the text starting with github_pat_.')}</p><a class="btn" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?${q({ name: `Pawnounce Note ${kind} ${A.dev.slice(0, 3)}`, description: 'Sync for Pawnounce Note', expires_in: 366, contents: 'write' })}">${tl('建立鑰匙', 'Make key')}</a></li>
      <li><b>${tl('貼到這裏', 'Paste it here')}</b><form id="syf" autocomplete="off"><label>${tl('倉庫', 'Repository')}<input id="syr" value="${esc(local.get('ybk.syrepo', guess))}" autocapitalize="off" autocorrect="off" spellcheck="false"></label><label>${tl('鑰匙', 'Key')}<input id="syt" type="password" autocomplete="off" placeholder="github_pat_…"></label><p class="mute">${tl('鑰匙只存在這部裝置，只能動這一個倉庫。不要傳給任何人。', 'The key stays on this device and only opens this one repository. Never share it.')}</p><button class="pri">${tl('連接', 'Connect')}</button> <span id="sline" role="status"></span></form></li></ol>`;
}
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'syf') return; ev.preventDefault(); if (busy) return;
  const repo = $('syr').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/(\.git)?\/*$/, ''), token = $('syt').value.trim(), no = t => { $('sline').textContent = t };
  if (!/^[\w-]+\/[\w.-]+$/.test(repo)) return no(tl('倉庫名稱要寫成「帳號/倉庫」', 'Write the repository as “account/name”'));
  if (/^(ghp|gho|ghu|ghs|ghr)_/.test(token)) return no(tl('這種鑰匙能動你所有倉庫，不安全。請按上面的按鈕，建立只限一個倉庫的鑰匙', 'That kind of key opens all your repositories. Use the button above to make one limited to a single repository'));
  if (!/^github_pat_\w{20,}$/.test(token)) return no(tl('鑰匙應該是 github_pat_ 開頭的一長串字', 'The key should be a long text starting with github_pat_'));
  cfg = { repo, token }; local.set('ybk.syrepo', repo); run.code = ''; const ok = await run(1);
  if (!ok && STOP.includes(run.code)) { const t = why; cfg = null; say('off'); return no(t) } // 設定不對就不留鑰匙
  local.set('ybk.sync', cfg); draw(); say(state, why); if (ok) toast(tl('已連接，之後會自動同步', 'Connected. It will sync by itself from now on'));
});
Object.assign(A.act, {
  synow: async () => { if (await run(1)) toast(tl('已同步', 'Synced')); else if (why) toast(why) },
  syoff: () => { const was = cfg; cfg = null; clearTimeout(timer); local.set('ybk.sync', null); say('off'); draw(); toast(tl('已停用。這部裝置和倉庫裏的內容都保留', 'Turned off. Everything here and in the repository is kept'), () => { cfg = was; local.set('ybk.sync', cfg); draw(); say('idle'); run(1) }) },
});
draw(); say(state); $('sy').open = false;
const wake = () => { if (!document.hidden && Date.now() - ranAt > 3e4) run() };
if (cfg) setTimeout(run, 1500);
addEventListener('online', () => run()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (timer && run.max) run() } else wake() }); setInterval(wake, 5 * 6e4);
}
