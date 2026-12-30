/* 自己寫的對話場景，港產片風格，不是電影原句。每句：[角色, 粵語, 粵拼, 英文] */
self.SCENES = [
{ id: 'cafe', t: ["茶餐廳","At the cha chaan teng"], who: [["伙計","客人"],["Waiter","Customer"]], l: [
  [0,"幾多位呀？坐入啲吖唔該。","gei2 do1 wai6 aa3 co5 jap6 di1 aa1 m4 goi1","How many? Move further in, please."],
  [1,"一位。有冇卡位呀？","jat1 wai6 jau5 mou5 kaa1 wai2 aa3","Just me. Is there a booth?"],
  [0,"得你一個坐乜嘢卡位，搭枱啦。","dak1 nei5 jat1 go3 co5 mat1 je5 kaa1 wai2 daap3 toi2 laa1","A booth for one? Share a table."],
  [1,"噉要個乾炒牛河，凍檸茶少甜。","gam2 jiu3 go3 gon1 caau2 ngau4 ho2 dung3 ning2 caa4 siu2 tim4","Then beef chow fun, and an iced lemon tea, less sweet."],
  [0,"凍飲加三蚊喎。","dung3 jam2 gaa1 saam1 man1 wo3","Cold drinks are three dollars extra."],
  [1,"我坐咗半個鐘，碟河呢？","ngo5 co5 zo2 bun3 go3 zung1 dip6 ho2 ne1","I have been sitting here half an hour. Where are my noodles?"],
  [0,"急乜嘢呀，隻牛都未瞓醒。","gap1 mat1 je5 aa3 zek3 ngau4 dou1 mei6 fan3 seng2","What is the rush? The cow has not even woken up."],
  [1,"唔該埋單，我去隔籬食。","m4 goi1 maai4 daan1 ngo5 heoi3 gaak3 lei4 sik6","The bill, please. I will eat next door."]
] },
{ id: 'taxi', t: ["的士","In a taxi"], who: [["乘客","司機"],["Passenger","Driver"]], l: [
  [0,"唔該去尖沙咀，快啲吖。","m4 goi1 heoi3 zim1 saa1 zeoi2 faai3 di1 aa1","Tsim Sha Tsui, please, and quickly."],
  [1,"快得去邊呀，你睇吓條隧道。","faai3 dak1 heoi3 bin1 aa3 nei5 tai2 haa5 tiu4 seoi6 dou6","How fast can I go? Look at that tunnel."],
  [0,"我趕住去見女朋友㗎。","ngo5 gon2 zyu6 heoi3 gin3 neoi5 pang4 jau5 gaa3","I am rushing to meet my girlfriend."],
  [1,"遲到使乜驚，帶束花咪得囉。","ci4 dou3 sai2 mat1 geng1 daai3 cuk1 faa1 mai6 dak1 lo1","Late is nothing to fear. Just bring flowers."],
  [0,"噉前面花檔停一停吖。","gam2 cin4 min6 faa1 dong3 ting4 jat1 ting4 aa1","Then stop at the flower stall ahead."],
  [1,"捨得買花，你仲有得救。","se2 dak1 maai5 faa1 nei5 zung6 jau5 dak1 gau3","Willing to buy flowers? There is hope for you yet."],
  [0,"佢等咗我兩個鐘喇。","keoi5 dang2 zo2 ngo5 loeng5 go3 zung1 laa3","She has been waiting for two hours."],
  [1,"噉你買多束，我即刻踩油。","gam2 nei5 maai5 do1 cuk1 ngo5 zik1 hak1 caai2 jau4","Then buy two bunches. I am stepping on it."]
] },
{ id: 'roof', t: ["天台","On the rooftop"], who: [["臥底","上司"],["Undercover","Superior"]], l: [
  [1,"你遲到咗。","nei5 ci4 dou3 zo2","You are late."],
  [0,"我兜咗三個圈先敢上嚟。","ngo5 dau1 zo2 saam1 go3 hyun1 sin1 gam2 soeng5 lei4","I went round three times before I dared come up."],
  [1,"批貨幾時到？","pai1 fo3 gei2 si4 dou3","When does the shipment come in?"],
  [0,"聽晚十二點，西環碼頭。","ting1 maan5 sap6 ji6 dim2 sai1 waan4 maa5 tau4","Midnight tomorrow, the pier in Sai Wan."],
  [1,"做完呢單嘢，你就可以返嚟。","zou6 jyun4 ni1 daan1 je5 nei5 zau6 ho2 ji5 faan1 lei4","After this job you can come back."],
  [0,"上次你都係噉講。","soeng6 ci3 nei5 dou1 hai6 gam2 gong2","That is what you said last time."],
  [1,"今次我應承你。","gam1 ci3 ngo5 jing1 sing4 nei5","This time I promise."],
  [0,"我唔想再呃我阿媽喇。","ngo5 m4 soeng2 zoi3 aak1 ngo5 aa3 maa1 laa3","I do not want to lie to my mum any more."]
] },
{ id: 'gang', t: ["江湖飯局","Dinner with the boss"], who: [["大佬","細佬"],["Boss","Junior"]], l: [
  [0,"大家自己人，坐低慢慢講。","daai6 gaa1 zi6 gei2 jan4 co5 dai1 maan6 maan2 gong2","We are all family here. Sit down and take it slow."],
  [1,"大佬，條數對唔上喎。","daai6 lou2 tiu4 sou3 deoi3 m4 soeng5 wo3","Boss, the numbers do not add up."],
  [0,"爭幾多呀？","zaang1 gei2 do1 aa3","How much is missing?"],
  [1,"爭十蚊。","zaang1 sap6 man1","Ten dollars."],
  [0,"十蚊你同我嘈足成晚？","sap6 man1 nei5 tung4 ngo5 cou4 zuk1 seng4 maan5","You have been going on all night about ten dollars?"],
  [1,"出得嚟行，條數要計清楚。","ceot1 dak1 lei4 haang4 tiu4 sou3 jiu3 gai3 cing1 co2","In this line of work, the sums must be right."],
  [0,"好，有前途。今餐你請。","hou2 jau5 cin4 tou4 gam1 caan1 nei5 ceng2","Good. You will go far. Dinner is on you."],
  [1,"大佬，我得返十蚊咋。","daai6 lou2 ngo5 dak1 faan1 sap6 man1 zaa3","Boss, ten dollars is all I have."]
] },
{ id: 'cop', t: ["差館","At the police station"], who: [["阿Sir","疑犯"],["Officer","Suspect"]], l: [
  [0,"三更半夜，你入銀行做乜？","saam1 gaang1 bun3 je6 nei5 jap6 ngan4 hong4 zou6 mat1","What were you doing in a bank at midnight?"],
  [1,"長官，我嚟借廁所咋。","zoeng2 gun1 ngo5 lei4 ze3 ci3 so2 zaa3","Officer, I only came to use the toilet."],
  [0,"借廁所使唔使蒙面呀？","ze3 ci3 so2 sai2 m4 sai2 mung4 min6 aa3","Do you need a mask to use the toilet?"],
  [1,"天口凍，我怕冷親塊面吖嘛。","tin1 hau2 dung3 ngo5 paa3 laang5 can1 faai3 min6 aa1 maa3","It is cold out. I did not want my face to freeze."],
  [0,"噉你手上面嗰袋錢呢？","gam2 nei5 sau2 soeng6 min6 go2 doi6 cin2 ne1","And that bag of money in your hand?"],
  [1,"執到㗎，正諗住交畀你。","zap1 dou2 gaa3 zing3 nam2 zyu6 gaau1 bei2 nei5","I found it. I was just about to hand it in."],
  [0,"多謝合作，坐低慢慢寫。","do1 ze6 hap6 zok3 co5 dai1 maan6 maan2 se2","Thank you for cooperating. Sit down and write it all out."]
] },
{ id: 'kungfu', t: ["武館","At the kung fu school"], who: [["徒弟","師父"],["Student","Master"]], l: [
  [0,"師父，我幾時先可以學功夫？","si1 fu2 ngo5 gei2 si4 sin1 ho2 ji5 hok6 gung1 fu1","Master, when can I start learning kung fu?"],
  [1,"你先掃三年地。","nei5 sin1 sou3 saam1 nin4 dei6","First, sweep the floor for three years."],
  [0,"隔籬街三日就教識喎。","gaak3 lei4 gaai1 saam1 jat6 zau6 gaau3 sik1 wo3","The place on the next street teaches it in three days."],
  [1,"佢教你打人，我教你唔使打。","keoi5 gaau3 nei5 daa2 jan4 ngo5 gaau3 nei5 m4 sai2 daa2","He teaches you to hit people. I teach you not to need to."],
  [0,"噉人哋打我點算？","gam2 jan4 dei6 daa2 ngo5 dim2 syun3","Then what if someone hits me?"],
  [1,"走囉。掃咗三年地，實快過佢。","zau2 lo1 sou3 zo2 saam1 nin4 dei6 sat6 faai3 gwo3 keoi5","Run. After three years of sweeping, you will be faster than him."],
  [0,"師父，噉你掃咗幾多年？","si1 fu2 gam2 nei5 sou3 zo2 gei2 do1 nin4","Master, how many years did you sweep?"],
  [1,"我？我買咗部吸塵機。","ngo5 ngo5 maai5 zo2 bou6 kap1 can4 gei1","Me? I bought a vacuum cleaner."]
] },
{ id: 'rain', t: ["雨夜道別","Goodbye in the rain"], who: [["她","他"],["Her","Him"]], l: [
  [0,"落緊雨，你冇帶遮呀？","lok6 gan2 jyu5 nei5 mou5 daai3 ze1 aa3","It is raining. You did not bring an umbrella?"],
  [1,"我特登冇帶。","ngo5 dak6 dang1 mou5 daai3","I left it on purpose."],
  [0,"你成日都係噉，講嘢講一半。","nei5 seng4 jat6 dou1 hai6 gam2 gong2 je5 gong2 jat1 bun3","You are always like this. You only say half of it."],
  [1,"講晒出嚟，就冇嘢留低喇。","gong2 saai3 ceot1 lei4 zau6 mou5 je5 lau4 dai1 laa3","If I said it all, there would be nothing left."],
  [0,"我聽日走。幾時返嚟，唔知。","ngo5 ting1 jat6 zau2 gei2 si4 faan1 lei4 m4 zi1","I leave tomorrow. I do not know when I will be back."],
  [1,"噉我唔送你喇，我驚會留你。","gam2 ngo5 m4 sung3 nei5 laa3 ngo5 geng1 wui5 lau4 nei5","Then I will not see you off. I might ask you to stay."],
  [0,"你早啲講，我可能唔走。","nei5 zou2 di1 gong2 ngo5 ho2 nang4 m4 zau2","Had you said so earlier, I might not be going."],
  [1,"而家講，仲嚟唔嚟得切？","ji4 gaa1 gong2 zung6 lei4 m4 lei4 dak1 cit3","If I say it now, is there still time?"]
] },
{ id: 'mahjong', t: ["麻雀枱","At the mahjong table"], who: [["阿玲","老陳"],["Ling","Chan"]], l: [
  [0,"等陣，等我諗吓先。","dang2 zan6 dang2 ngo5 nam2 haa5 sin1","Wait, let me think first."],
  [1,"諗咗十分鐘喇，小姐。","nam2 zo2 sap6 fan1 zung1 laa3 siu2 ze2","You have been thinking for ten minutes, miss."],
  [0,"急乜嘢，慢工出細貨吖嘛。","gap1 mat1 je5 maan6 gung1 ceot1 sai3 fo3 aa1 maa3","What is the rush? Good work takes time."],
  [1,"你打隻牌，天都光晒。","nei5 daa2 zek3 paai2 tin1 dou1 gwong1 saai3","By the time you play a tile, it will be morning."],
  [0,"唔好意思，食糊。","m4 hou2 ji3 si1 sik6 wu2","Sorry, I win."],
  [1,"吓？唔係啩，又係你？","haa2 m4 hai6 gwaa3 jau6 hai6 nei5","What? No way, you again?"],
  [0,"今晚手氣好，擋都擋唔住。","gam1 maan5 sau2 hei3 hou2 dong2 dou1 dong2 m4 zyu6","I am on a roll tonight. Nothing can stop it."],
  [1,"我肚餓，聽日先計數得唔得？","ngo5 tou5 ngo6 ting1 jat6 sin1 gai3 sou3 dak1 m4 dak1","I am hungry. Can we settle up tomorrow?"]
] },
{ id: 'job', t: ["搵工面試","Job interview"], who: [["老闆","應徵者"],["Boss","Applicant"]], l: [
  [0,"你有乜嘢專長？","nei5 jau5 mat1 je5 zyun1 coeng4","What are you good at?"],
  [1,"我食得苦。","ngo5 sik6 dak1 fu2","I can take hardship."],
  [0,"仲有呢？","zung6 jau5 ne1","What else?"],
  [1,"仲食得兩碗飯。","zung6 sik6 dak1 loeng5 wun2 faan6","And two bowls of rice."],
  [0,"點解離開上一間公司？","dim2 gaai2 lei4 hoi1 soeng6 jat1 gaan1 gung1 si1","Why did you leave your last company?"],
  [1,"唔係我離開佢，係佢執笠。","m4 hai6 ngo5 lei4 hoi1 keoi5 hai6 keoi5 zap1 lap1","I did not leave it. It went bust."],
  [0,"幾時可以返工？","gei2 si4 ho2 ji5 faan1 gung1","When can you start?"],
  [1,"食完飯就得。","sik6 jyun4 faan6 zau6 dak1","Right after lunch."]
] },
{ id: 'ward', t: ["醫院走廊","In the hospital corridor"], who: [["仔","媽"],["Son","Mum"]], l: [
  [0,"媽，醫生點講呀？","maa1 ji1 sang1 dim2 gong2 aa3","Mum, what did the doctor say?"],
  [1,"冇事，叫我食多啲嘢啫。","mou5 si6 giu3 ngo5 sik6 do1 di1 je5 ze1","Nothing much. He told me to eat more, that is all."],
  [0,"你唔好呃我啦。","nei5 m4 hou2 aak1 ngo5 laa1","Please do not lie to me."],
  [1,"你食咗飯未？我煲咗湯。","nei5 sik6 zo2 faan6 mei6 ngo5 bou1 zo2 tong1","Have you eaten? I made soup."],
  [0,"你仲理我食唔食飯。","nei5 zung6 lei5 ngo5 sik6 m4 sik6 faan6","You are still worrying about whether I eat."],
  [1,"我唔理你，邊個理你？","ngo5 m4 lei5 nei5 bin1 go3 lei5 nei5","If I do not look after you, who will?"],
  [0,"聽日我請假陪你。","ting1 jat6 ngo5 ceng2 gaa3 pui4 nei5","I will take tomorrow off and stay with you."],
  [1,"傻仔，返工要緊。","so4 zai2 faan1 gung1 jiu3 gan2","Silly boy, work comes first."]
] },
{ id: 'market', t: ["街市","At the wet market"], who: [["客人","檔主"],["Customer","Stallholder"]], l: [
  [0,"老闆，啲菜心點賣？","lou5 baan2 di1 coi3 sam1 dim2 maai6","How much is the choy sum?"],
  [1,"十二蚊一斤，靚女。","sap6 ji6 man1 jat1 gan1 leng3 neoi2","Twelve dollars a catty, my dear."],
  [0,"咁貴？尋日先賣十蚊。","gam3 gwai3 cam4 jat6 sin1 maai6 sap6 man1","That much? It was ten yesterday."],
  [1,"今日啲菜靚啲吖嘛。","gam1 jat6 di1 coi3 leng3 di1 aa1 maa3","Today's are nicer, that is why."],
  [0,"平啲啦，我買兩斤。","peng4 di1 laa1 ngo5 maai5 loeng5 gan1","Go a bit cheaper. I will take two catties."],
  [1,"計你二十，送埋條蔥。","gai3 nei5 ji6 sap6 sung3 maai4 tiu4 cung1","Twenty for you, and I will throw in a spring onion."],
  [0,"唔該晒，下次再幫襯。","m4 goi1 saai3 haa6 ci3 zoi3 bong1 can3","Thanks a lot. I will come again."]
] },
{ id: 'lift', t: ["十四樓","The fourteenth floor"], who: [["新住客","伯伯"],["New tenant","Old man"]], l: [
  [0,"你好，我啱啱搬嚟十四樓。","nei5 hou2 ngo5 ngaam1 ngaam1 bun1 lei4 sap6 sei3 lau2","Hello, I have just moved in on the fourteenth floor."],
  [1,"呢棟樓得十三層咋，後生仔。","ni1 dung6 lau2 dak1 sap6 saam1 cang4 zaa3 hau6 saang1 zai2","This building only has thirteen floors, young man."],
  [0,"吓？我朝早先收咗樓喎。","haa2 ngo5 ziu1 zou2 sin1 sau1 zo2 lau2 wo3","What? I picked up the keys this morning."],
  [1,"收樓嗰陣，個經紀有冇影？","sau1 lau2 go2 zan6 go3 ging1 gei2 jau5 mou5 jing2","When you did, did the agent have a shadow?"],
  [0,"伯伯，你唔好嚇我啦。","baak3 baak3 nei5 m4 hou2 haak3 ngo5 laa1","Please do not scare me, sir."],
  [1,"我講笑啫，使乜咁驚青。","ngo5 gong2 siu3 ze1 sai2 mat1 gam3 geng1 ceng1","I am only joking. No need to panic."],
  [0,"哎吔，嚇到我腳都軟埋。","ai1 jaa3 haak3 dou3 ngo5 goek3 dou1 jyun5 maai4","Oh my, my legs have gone weak."],
  [1,"返去早啲瞓啦。我都住十四樓。","faan1 heoi3 zou2 di1 fan3 laa1 ngo5 dou1 zyu6 sap6 sei3 lau2","Go home and sleep early. I live on fourteen too."]
] }
];
/* 開頁的「今日常用詞」從這裏隨機抽 */
self.COMMON = "早晨 唔該 多謝 唔好意思 對唔住 冇問題 冇所謂 隨便 恭喜 拜拜 得閒 唔緊要 食飯 飲茶 食晏 宵夜 外賣 埋單 茶餐廳 凍檸茶 奶茶 菠蘿包 蛋撻 雲吞麵 燒賣 蝦餃 腸粉 叉燒 白飯 牛腩 魚蛋 雪糕 朱古力 薯條 生果 西瓜 士多啤梨 雞蛋 豆腐 湯水 糖水 餐牌 筷子 紙巾 飲管 街市 超級市場 便利店 商場 藥房 銀行 醫院 診所 學校 公司 寫字樓 屋企 廁所 洗手間 升降機 電梯 樓梯 門口 停車場 公園 圖書館 戲院 酒店 機場 地鐵 巴士 小巴 的士 電車 八達通 車站 過海 塞車 轉車 落車 上車 紅綠燈 左邊 右邊 前面 後面 對面 隔籬 附近 樓上 樓下 今日 聽日 尋日 後日 而家 頭先 等陣 朝早 下晝 夜晚 半夜 星期日 禮拜一 上個月 下個月 舊年 出年 成日 間中 即刻 一陣 遲到 準時 天氣 落雨 打風 冷氣 風扇 返工 放工 開會 請假 老闆 同事 客人 電郵 電話 手機 電腦 充電器 密碼 上網 打電話 傾偈 講笑 搞掂 搞錯 麻煩 緊急 小心 快啲 慢慢 等等 開心 瞓覺 起身 沖涼 刷牙 洗衫 煮飯 洗碗 睇戲 睇電視 影相 行街 買嘢 行山 游水 跑步 打波 唱歌 旅行 減價 幾錢 現金 信用卡 退錢 銀包 鎖匙 眼鏡 背囊 頭痛 肚痛 發燒 感冒 睇醫生 食藥 休息 身體 朋友 男朋友 女朋友 屋企人 爸爸 媽媽 哥哥 家姐 細佬 細妹 仔女 鄰居 後生仔 細路 靚女 靚仔 先生 小姐 點解 邊度 邊個 幾時 幾多 點樣 乜嘢 呢度 嗰度 呢個 嗰個 鍾意 想要 知道 記得 唔記得 明白 識得 幫手 開始 完成 可能 應該 一定 其實 不過 所以 因為 如果 雖然 同埋 或者 特別 普通 方便 簡單 複雜 有趣 無聊 奇怪 重要 緊張 放心 失禮 好彩 孤寒 大方 醒目 勤力 得意 核突 污糟 乾淨 冚唪唥 是但 求其 差唔多 幾好 麻麻哋 好似 唔使 唔好 要緊 犀利".split(' ');
