// 2026-12-16 宗悌：「點建案時你可以帶出建議的分類嗎？我常常不知道怎麼選」
// 建立案件時，依群組／公司以前的案件和訊息內容，建議專案、產品、案件類型、問題大類、問題次分類。
// 只當建議：帶入表單後由人確認再存檔。不會自動存、不改資料庫。
// 判斷順序：1) 專案：這個群組以前的案件 → 這家公司以前的案件 → FMS
//           2) 產品（FMS 才需要）：訊息關鍵字 → 這家公司最常見的產品
//           3) 次分類：關鍵字規則（排越前面越優先）→ 找不到時看最像的舊案件
(function (root) {
  'use strict';

  // [關鍵字, 次分類名稱, 限定產品（可省略）]
  // 故障先、諮詢後；同一句話有多種問題時，以故障為主。
  const RULES = {
    FMS: [
      [/發票/, '發票', '共通平台'],
      [/請款/, '請款', '共通平台'],
      [/匯款/, '匯款明細', '共通平台'],
      [/報價|價格|價錢|費用|多少錢|收費/, '報價/費用確認'],
      [/訂購|購買|想買|加購|零件/, '設備/零配件訂購'],
      [/移機|移裝|移至|移到新車|舊車.*新車|換車/, '移機'],
      [/拆機|拆除|拆下|拆掉|退租|不續約/, '拆機'],
      [/新車|新裝|裝機|安裝|加裝/, '新安裝'],
      [/校正/, '年度校正服務詢問', '冷鏈'],
      [/app.{0,12}(搜尋中|讀不到|讀不出|沒有?車|轉圈|空白|載入|沒有?資料|無資料)/i, 'App無法讀取資料', 'GPS'],
      [/無法登入|登不進|登入不了|密碼錯/, '平台無法登入'],
      [/無法連線|連不上|進不去|打不開|網頁.*(異常|錯誤)/, '平台無法連線'],
      [/很慢|速度慢|卡卡|跑不動/, '平台速度慢'],
      [/帳號|密碼|權限/, '帳號/權限設定'],
      [/車號.*(修改|更改|更正|變更)|(修改|更改|變更).*車號/, '車號修改'],
      [/駕駛/, '駕駛人資料新增/修改'],
      // 冷鏈
      [/感溫線|探棒.{0,4}(壞|斷|故障)/, '冷鏈感溫線故障', '冷鏈'],
      [/(未上線|離線|無訊號|沒訊號|沒有訊號)/, 'GPS主機離線', '冷鏈'],
      [/溫度.{0,6}(沒|無|收不到|未回傳|n\/a)|(沒|無).{0,4}溫度|n\/a/i, '冷鏈無溫度/n/a', '冷鏈'],
      [/溫度.{0,8}(異常|不對|過高|過低|跳|不準|正常嗎|怪)|尖尖|凸/, '冷鏈溫度值異常', '冷鏈'],
      [/溫度.{0,6}(延遲|不同步)/, '冷鏈溫度資料延遲', '冷鏈'],
      // 行車視野
      [/黑屏|黑畫面|螢幕.{0,4}黑/, '行車影像黑屏', '行車視野'],
      [/藍屏|藍畫面/, '行車影像藍屏', '行車視野'],
      [/霧化|起霧|水氣/, '行車鏡頭霧化', '行車視野'],
      [/模糊|不清楚/, '行車鏡頭模糊', '行車視野'],
      [/脫落|角度/, '行車鏡頭脫落/角度偏移', '行車視野'],
      [/記憶卡|硬碟|sd卡/i, 'DVR記憶卡/硬碟異常', '行車視野'],
      [/(沒有?|無法|不能).{0,4}錄影|未錄影/, 'DVR無法錄影', '行車視野'],
      [/(下載|調閱).{0,8}(失敗|不了|無法|異常)|(無法|不能).{0,4}下載/, '行車歷史影像下載異常', '行車視野'],
      [/無畫面|沒畫面|沒有畫面|沒影像|沒有影像|不會亮|不亮|無影像/, '行車影像無畫面', '行車視野'],
      [/分割/, '行車分割畫面異常', '行車視野'],
      [/相反|顛倒/, '行車影像方向相反', '行車視野'],
      // 雷達
      [/a柱/i, '雷達A柱偵測異常', '雷達'],
      [/燈盒/, '雷達燈盒異常', '雷達'],
      [/(左|右).{0,3}(側|邊)/, '雷達左右側偵測異常', '雷達'],
      [/前側|前方/, '雷達前側偵測異常', '雷達'],
      [/控制器/, '雷達控制器異常', '雷達'],
      // GPS
      [/(明細表|報表|里程|怠速|停車).{0,12}(下載|匯出).{0,6}(失敗|不了|無法|異常)/, 'GPS報表下載異常', 'GPS'],
      [/(明細表|報表|里程|怠速|停車明細)/, 'GPS報表資料異常', 'GPS'],
      [/api/i, 'GPS API呼叫異常', 'GPS'],
      [/(告警|警報).{0,10}(沒有?|無|查無|不見|空白)|(沒有?|無|查無).{0,6}(告警|警報)/, '查無告警資料', 'GPS'],
      [/告警|警報|圍籬|區域/, 'GPS區域告警異常', 'GPS'],
      [/超速/, 'GPS超速告警異常', 'GPS'],
      [/推播/, 'GPS推播未收到', 'GPS'],
      [/軌跡.{0,4}(缺|斷|不見|少)/, 'GPS軌跡缺漏', 'GPS'],
      [/偏移|漂移|飄移|跳點|位置.{0,4}(不對|錯)/, 'GPS定位偏移', 'GPS'],
      [/離線|未上線|沒訊號|無訊號|沒有訊號|更換gps|換gps/i, 'GPS設備離線', 'GPS'],
      [/延遲|又異常|又開始|不正常|時好時壞/, 'GPS定位延遲', 'GPS'],
      [/(沒有?|無|查無).{0,2}資料|資料.{0,4}(沒有|不見|空白)/, 'GPS資料未更新', 'GPS'],
      [/卡住|重啟|沒更新|未更新|不動|停留|沒有動|定位/, 'GPS定位未更新', 'GPS'],
      // 查詢
      [/進度|何時|什麼時候|幾點|預約|報修日期|還沒(來|裝|修)|有排/, '維修進度查詢'],
      [/歷史|調閱|回放|之前的資料/, '歷史資料調閱'],
      [/網址|下載app|app下載|軟體/i, '登入網址/軟體提供'],
      [/出貨|到貨|寄出|寄送/, '出貨/到貨進度查詢'],
      [/保固/, '保固查詢', '雷達'],
      [/怎麼|如何|操作|教學/, '操作協助'],
    ],
    SWIFT: [
      [/照片|影像|圖片|辨識|拍照/, '軟體異常'],
      [/差異|計算|查核結果|不符|對不上|算錯/, '軟體異常'],
      [/爐溫/, '硬體異常'],
      [/地磅.{0,8}(沒|未|無).{0,4}(回傳|資料|傳)/, '硬體異常'],
      [/(重量|數值|磅數).{0,6}(不對|異常|錯)/, '硬體異常'],
      [/無法登入|登不進|登入不了|無法連線|連不上|進不去|打不開/, '平台無法登入/連線'],
      [/權限不足|權限/, '平台無法登入/連線'],
      [/上線|改版|新系統|2\.0|帳號/, '平台改版/上線通知'],
      [/規則|參數|門檻/, '查核規則/參數調整'],
      [/報價|請款|發票|合約/, '報價/請款/文件提供'],
      [/補登|補資料|修正|更正|改資料/, '資料補登/修正'],
      [/會議|開會|討論/, '一般諮詢'],
      [/怎麼|如何|操作/, '一般諮詢'],
      [/分析|說明|為什麼/, '一般諮詢'],
    ],
    '榮福': [
      [/防毒|攔截/, '平台無法登入/連線'],
      [/希望|增加|多個|改.{0,2}選填|改.{0,2}必填|移除.{0,6}限制|可否.{0,4}(新增|調整)/, '申請文件/檢核項目調整'],
      [/上傳.{0,8}(失敗|不了|無法|錯誤|異常)|檢核.{0,6}(失敗|錯誤|異常|不過)/, '文件上傳/檢核異常'],
      [/(重量|代碼|報表).{0,8}(錯|異常|不對|有誤)/, '重量/代碼/報表資料異常'],
      [/顯示|頁面|畫面/, '頁面/資料顯示異常'],
      [/無法登入|登不進|登入不了|無法連線|連不上|進不去|打不開/, '平台無法登入/連線'],
      [/手冊|教材/, '操作手冊/教材更新'],
      [/驗收/, '驗收文件確認'],
      [/正式(平台|區|機)|測試(平台|區|機)|移轉/, '測試/正式平台移轉'],
      [/(申請|檢核項目).{0,6}(調整|新增|修改)/, '申請文件/檢核項目調整'],
      [/(報表|規則|欄位).{0,6}(調整|新增|修改)/, '資料/報表規則調整'],
      [/重量|代碼|報表/, '重量/代碼/報表說明'],
      [/怎麼|如何|操作|流程|是否|能否|可以嗎/, '操作協助'],
    ],
    '利澤焚化爐': [
      [/vpn/i, 'VPN連線異常'],
      [/安全帽/, '安全帽辨識誤判'],
      [/限高|車斗/, '車斗限高辨識誤判'],
      [/誤判|辨識/, '廢棄物辨識誤判'],
      [/重複/, '重複事件'],
      [/車號.{0,6}(錯|不對)/, '車號關聯錯誤'],
      [/日誌|違規紀錄/, '違規日誌未產生'],
      [/警示燈|警報器|蜂鳴|現場警示/, '現場警示未動作'],
      [/攝影機|鏡頭/, '攝影機異常'],
      [/nvr/i, 'NVR異常'],
      [/無畫面|沒畫面|沒影像/, '影像無畫面'],
      [/無法登入|登入失敗/, '平台登入失敗'],
      [/打不開|無法開啟/, '平台頁面無法開啟'],
      [/暫停/, '特定路別警報暫停申請'],
      [/恢復/, '特定路別警報恢復申請'],
      [/車籍/, '車籍資料新增/修改'],
      [/郵件|通知/, '郵件通知規則設定'],
      [/檢查表.{0,6}(pdf|列印|輸出)/i, '檢查表PDF輸出/列印協助'],
      [/報價|請款/, '報價/請款/文件提供'],
      [/怎麼|如何|操作/, '影像查閱操作協助'],
    ],
  };

  // FMS 產品：訊息關鍵字（越前面越優先）
  const FMS_PRODUCT_WORDS = [
    [/發票|請款|匯款/, '共通平台'],
    [/雷達|a柱|燈盒/i, '雷達'],
    [/溫度|冷鏈|低溫|冷藏|冷凍|醫藥櫃|探棒|感溫/, '冷鏈'],
    [/鏡頭|影像|螢幕|dvr|錄影|行車|黑屏|藍屏|畫面|記錄器|記憶卡/i, '行車視野'],
    [/gps|定位|軌跡|車機|位置|里程|怠速|告警|警報/i, 'GPS'],
  ];

  function cleanText(text) {
    return String(text || '')
      .replace(/LINE 客戶：[^\n]*?進線時間：[0-9:\- ]+/g, ' ')
      .replace(/【LINE 訊息】|【LINE 對話[^】]*】/g, ' ')
      .replace(/\{[^{}]*"message_type"[^{}]*\}/g, ' ')
      .toLowerCase();
  }

  function majority(values) {
    const count = {};
    values.filter(Boolean).forEach(v => { count[v] = (count[v] || 0) + 1; });
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : '';
  }

  function activeItems(table, project) {
    return table.filter(item => item.status === '使用中' && item.project === project);
  }

  // 相似舊案件（找不到關鍵字時才用）
  function grams(text) {
    const t = cleanText(text).replace(/https?:\S+/g, ' ')
      .replace(/[\s\d.,，。、:：;；!！?？()（）\[\]「」"'@#\-－_~～\/|]+/g, ' ');
    const out = new Set();
    t.split(' ').forEach(w => { for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2)); });
    return out;
  }

  function buildIndex(cases) {
    const df = {};
    const ex = (cases || []).filter(c => c && c.classification_code && /^V3-/.test(c.classification_code)).map(c => {
      const g = grams(c.description);
      g.forEach(x => { df[x] = (df[x] || 0) + 1; });
      return { case: c, g, len: 0 };
    });
    const n = ex.length;
    const idf = x => Math.log((n + 1) / ((df[x] || 0) + 1));
    ex.forEach(e => { e.len = Math.sqrt([...e.g].reduce((a, x) => a + idf(x), 0) + 1); });
    return { ex, idf };
  }

  function nearest(index, text, filter, company) {
    if (!index) return null;
    const q = grams(text);
    const scored = [];
    index.ex.forEach(e => {
      if (filter && !filter(e.case)) return;
      let s = 0;
      q.forEach(x => { if (e.g.has(x)) s += index.idf(x); });
      if (!s) return;
      s /= e.len;
      if (company && e.case.company === company) s *= 1.3;
      scored.push([s, e.case]);
    });
    scored.sort((a, b) => b[0] - a[0]);
    const vote = {};
    scored.slice(0, 5).forEach(([s, c]) => { vote[c.classification_code] = (vote[c.classification_code] || 0) + s; });
    const best = Object.entries(vote).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }

  // opts: { table: V3_CLASSIFICATIONS, cases: 舊案件, company, groupCaseIds: 這個群組以前連結的案件 id, index }
  function suggest(text, opts) {
    const o = opts || {};
    const table = o.table || [];
    const cases = o.cases || [];
    const t = cleanText(text);
    const byId = {};
    cases.forEach(c => { if (c && c.id) byId[c.id] = c; });

    const groupName = String(o.groupName || '');
    const named = [['SWIFT', /swift/i], ['榮福', /榮福/], ['利澤焚化爐', /利澤/]].find(([, re]) => re.test(groupName));
    let project = named ? named[0] : '';
    let basis = project ? '群組名稱' : '';
    if (!project) {
      project = majority((o.groupCaseIds || []).map(id => byId[id] && byId[id].project_name));
      if (project) basis = '這個群組以前的案件';
    }
    if (!project) {
      const inText = [['SWIFT', /swift/i], ['榮福', /榮福/], ['利澤焚化爐', /利澤/]].find(([, re]) => re.test(t));
      if (inText) { project = inText[0]; basis = '訊息內容'; }
    }
    if (!project && o.company) {
      project = majority(cases.filter(c => c.company === o.company).map(c => c.project_name));
      if (project) basis = '這家公司以前的案件';
    }
    if (!project || !RULES[project]) { project = project && RULES[project] ? project : 'FMS'; basis = basis || '預設'; }

    const items = activeItems(table, project);
    const products = [...new Set(items.map(i => i.product))];
    let product = products.length === 1 ? products[0] : '';
    let productBasis = '';
    if (!product) {
      const hit = FMS_PRODUCT_WORDS.find(([re]) => re.test(t));
      if (hit) { product = hit[1]; productBasis = '訊息內容'; }
      else if (o.company) {
        product = majority(cases.filter(c => c.company === o.company && c.project_name === project).map(c => c.new_product));
        if (product) productBasis = '這家公司以前的案件';
      }
    }

    let item = null;
    let reason = '';
    for (const [re, sub, onlyProduct] of (RULES[project] || [])) {
      const m = t.match(re);
      if (!m) continue;
      if (onlyProduct && product && onlyProduct !== product) continue;
      const wantProduct = onlyProduct || product;
      item = items.find(i => i.subcategory === sub && (!wantProduct || i.product === wantProduct))
        || items.find(i => i.subcategory === sub && i.product === product)
        || (!product ? items.find(i => i.subcategory === sub) : null);
      if (item) { reason = `訊息提到「${m[0]}」`; break; }
    }
    if (!item) {
      const index = o.index || buildIndex(cases);
      const code = nearest(index, text, c => c.project_name === project && (!product || c.new_product === product), o.company);
      const found = code && items.find(i => i.code === code);
      if (found) { item = found; reason = '跟以前的相似案件一樣'; }
    }
    if (item && !product) product = item.product;

    return {
      project, projectBasis: basis,
      product, productBasis,
      nature: item ? item.nature : '',
      category: item ? item.category : '',
      subcategory: item ? item.subcategory : '',
      code: item ? item.code : '',
      reason
    };
  }

  const api = { suggest, buildIndex, cleanText, RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CaseSuggest = api;
})(typeof window !== 'undefined' ? window : globalThis);
