// 改過頁面檔案後執行：node tools/stamp.mjs
// 重新計算 sw.js 的版本號，已安裝的 app 才會收到更新
import { readFileSync, writeFileSync } from 'fs'; import { createHash } from 'crypto';
const f = new URL('../sw.js', import.meta.url), s = readFileSync(f, 'utf8'), list = JSON.parse(/SHELL = (\[.*?\]);/s.exec(s)[1]), h = createHash('sha256');
for (const n of list) h.update(readFileSync(new URL('../' + n, import.meta.url)));
writeFileSync(f, s.replace(/VER = '[^']*'/, `VER = 'ybk-${h.digest('hex').slice(0, 10)}'`)); console.log(/VER = '([^']*)'/.exec(readFileSync(f, 'utf8'))[1]);
