/* 中英文介面。tl('中文', 'English') 按目前語言取一個；index.html 用 data-en、data-en-al、data-en-ph 標出英文。
   網址加 ?lang=en 或 ?lang=zh 可以直接指定 */
{
const q = new URLSearchParams(location.search).get('lang'), put = v => { try { localStorage.setItem('ybk.lang', JSON.stringify(v)) } catch {} };
if (q === 'en' || q === 'zh') { put(q); history.replaceState(null, '', location.pathname + location.hash) }
let l = q; try { l ||= JSON.parse(localStorage.getItem('ybk.lang')) } catch {}
const EN = self.EN = l === 'en';
/* 中文字型會把彎引號畫成全形，英文改用直引號 */
const fix = s => typeof s === 'string' ? s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"') : s;
self.tl = (zh, en) => EN ? fix(en) : zh;
self.pl = (n, w, ws) => `${n} ${+n === 1 ? w : ws || w + 's'}`;
self.LOC = EN ? 'en-GB' : 'zh-HK';
if (EN) {
  document.documentElement.lang = 'en'; document.title = 'Pawnounce Note';
  for (const e of document.querySelectorAll('[data-en]')) { const n = [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim()); if (n) n.data = fix(e.dataset.en) }
  for (const e of document.querySelectorAll('[data-en-al]')) e.setAttribute('aria-label', e.dataset.enAl);
  for (const e of document.querySelectorAll('[data-en-ph]')) e.placeholder = e.dataset.enPh;
  for (const n of document.querySelector('footer p').childNodes) if (n.nodeType === 3) n.data = n.data.replace(/（/g, ' (').replace(/）/g, ')').replace(/、/g, ', ');
}
const font = document.getElementById('font'); if (font) { const on = () => { font.media = 'all' }; if (font.sheet) on(); else font.addEventListener('load', on) } // 字型不擋畫面
const b = document.getElementById('lng');
if (b) { b.textContent = EN ? '中' : 'EN'; b.lang = EN ? 'zh-Hant' : 'en'; b.setAttribute('aria-label', EN ? '轉成中文介面' : 'Switch to English'); b.addEventListener('click', () => { put(EN ? 'zh' : 'en'); location.reload() }) }
}
