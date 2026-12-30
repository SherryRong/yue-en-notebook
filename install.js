{
/* 離線快取，以及「加到主畫面」提示 */
const g = id => document.getElementById(id);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!app) {
  g('how').textContent = ios ? '在 Safari 按「分享」，再選「加入主畫面」。建議先加好，再從主畫面的圖示打開來記字，因為兩邊的生詞本是分開的。' : '安裝後像 app 一樣打開，沒有網絡也能查。如果看不到安裝按鈕，可以在瀏覽器選單找「安裝」或「加到主畫面」。';
  g('install').hidden = false; let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; g('inst').hidden = false });
  g('inst').addEventListener('click', async () => { if (!ask) return; ask.prompt(); const r = await ask.userChoice; ask = null; g('inst').hidden = true; if (r.outcome === 'accepted') g('install').hidden = true });
}
}
