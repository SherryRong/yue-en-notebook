{
/* 離線快取，以及「加到主畫面」提示 */
const g = id => document.getElementById(id);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const old = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}) })).catch(() => {});
  if (old) navigator.serviceWorker.addEventListener('controllerchange', () => self.App?.toast('有新版本，按「更新」就能用', () => location.reload(), '更新'));
}
/* 外觀顏色 */
const BAR = { cream: ['#fbedd3', '#2e251b'], mint: ['#d6efe6', '#17302a'] }, root = document.documentElement;
const mark = () => g('tone').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === root.dataset.tone)); mark();
self.App.act.tone = b => { root.dataset.tone = b.dataset.v; self.App.local.set('ybk.tone', b.dataset.v); document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => m.content = BAR[b.dataset.v][i]); mark() };
/* 朗讀聲音清單 */
const A = self.App, fill = () => { const vs = A.voices(); for (const [id, re] of [['vyue', /^(yue|zh[-_]hk)/i], ['ven', /^en/i]]) { const now = A.local.get('ybk.' + id, ''); g(id).innerHTML = '<option value="">自動</option>' + vs.filter(v => re.test(v.lang)).map(v => `<option value="${A.esc(v.voiceURI)}" ${v.voiceURI === now ? 'selected' : ''}>${A.esc(v.name)}（${A.esc(v.lang)}）</option>`).join('') } };
g('vo').addEventListener('toggle', fill); for (const id of ['vyue', 'ven']) g(id).addEventListener('change', e => { A.local.set('ybk.' + id, e.target.value); A.say(id === 'vyue' ? '你好，今日想練邊個字呀' : 'Hello, which word shall we practise today?', id === 'vyue' ? 'yue' : 'en') });
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!app) {
  g('how').textContent = ios ? '在 Safari 按「分享」，再選「加入主畫面」。建議先加好，再從主畫面的圖示打開來記字，因為兩邊的生詞本是分開的。' : '安裝後像 app 一樣打開，沒有網絡也能查。如果看不到安裝按鈕，可以在瀏覽器選單找「安裝」或「加到主畫面」。';
  g('install').hidden = false; let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; g('inst').hidden = false });
  g('inst').addEventListener('click', async () => { if (!ask) return; ask.prompt(); const r = await ask.userChoice; ask = null; g('inst').hidden = true; if (r.outcome === 'accepted') g('install').hidden = true });
}
}
