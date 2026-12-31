# Pawnounce Note　粵英讀音簿

查粵語和英文讀音、自動記生詞、按時複習、跟讀糾音的網頁 app。可以加到手機主畫面，離線也能用。

網址：https://sherryrong.github.io/yue-en-notebook/

生詞本、錄音和學習記錄只存在每個人自己的裝置裏。唯一例外是「聽不聽得懂」，它會把聲音交給瀏覽器廠商的語音識別服務。

- `style.css`：外觀，顏色集中在最上面一段　`wm.svg`、`wm-dark.svg`：背景水印
- `index.html`、`app.js`：頁面、查音、生詞本、複習、備份
- `i18n.js`：中英文介面　`cat/`：小貓插畫
- `voice.js`：聲音分析（音高、切音節、聲調和重音判斷）
- `mic.js`、`rec.js`：話筒、按住說話、真人錄音
- `scenes.js`：對話場景（自己寫的，不是電影原句）　`talk.js`：對戲、自己的對白、語音包
- `poster.js`：日報海報
- `sync.js`：用自己的 GitHub 私人倉庫同步（`data.json` 和 `voices/`）
- `coach.js`：糾音台　`report.js`：學習日報
- `install.js`、`sw.js`、`manifest.webmanifest`：安裝和離線快取
- `*.json`：詞庫，來源和授權見 `NOTICE.txt`

改過頁面檔案後，先執行 `node tools/stamp.mjs` 再推送，已安裝的 app 才會收到更新。
