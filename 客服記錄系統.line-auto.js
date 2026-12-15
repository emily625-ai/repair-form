// ===== LINE 自動處理規則（第一層：自動封存客套話、自動掛進行中案件）=====
// 純函式，不讀寫資料庫。預覽頁和日後正式版共用同一套規則。
// 規則：
//  1. 客套話／現場作業回報 → 自動封存
//  2. 同一個群組（或同一個人）3 天內已連結過案件，且該案件還沒結案 → 自動掛到那個案件
//     - 訊息裡有車號：車號要對得上這個對話的某個進行中案件；對不上就留給人看（可能是新問題）
//     - 同時有好幾個進行中案件：先比車號，比不到就掛最近一次連結的案件
//  3. 其他 → 留給人處理
(function (root) {
  const COURTESY = /^(好的?|好喔|好唷|好滴|ok|okay|有?收到了?|謝謝|感謝|謝啦|辛苦了?|了解|瞭解|沒問題|不客氣|麻煩了?|再麻煩|早安|午安|晚安|你好|您好|嗯+|喔+|哦+|對|是的?|讚|👍|🙏|[!！。.~～、，,\s])+$/i;
  const ROUTINE_LOG = /^@?[^\d]{0,12}\d{3,4}(開始|結束)(丟|清運|作業|進場|倒)?[^\d]{0,8}$/;
  const PLATE = /(?:^|[^A-Z0-9])([A-Z]{2,4}-?\d{3,4}|\d{3,4}-?[A-Z]{2,4}|\d{2}-?[A-Z0-9]{2})(?=$|[^A-Z0-9])/gi;
  const NEW_ISSUE = /(請問|請教|反應|反映|問題|無法|不能|不行|故障|異常|沒有收到|沒收到|權限|新增|申請|報價|另外|還有一|又有|再請|請協助|請幫忙|幫忙確認|麻煩確認|是否可以|可否|可以.*嗎)/;
  const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
  const CLOSED = new Set(['結案']);

  function plateKey(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function platesIn(text) {
    const out = new Set();
    String(text || '').replace(PLATE, (_, p) => {
      const key = plateKey(p);
      if (key.length >= 5 && /[A-Z]/.test(key) && /\d/.test(key)) out.add(key);
      return _;
    });
    return [...out];
  }

  function isNonText(text) {
    return String(text || '').trim().startsWith('{');
  }

  function isCourtesy(text) {
    const compact = String(text || '').replace(/\s+/g, '');
    if (!compact) return false;
    if (compact.length <= 20 && COURTESY.test(compact)) return true;
    return ROUTINE_LOG.test(compact);
  }

  // caseInfo: { id, plate, status, closed_at }
  function isCaseOpenAt(caseInfo, atMs) {
    if (!caseInfo) return false;
    if (caseInfo.closed_at) return new Date(caseInfo.closed_at).getTime() > atMs;
    return !CLOSED.has(String(caseInfo.status || ''));
  }

  // history: 這個對話（同群組或同一人）之前已連結案件的訊息 [{ case_id, received_at }]
  // cases: { [id]: caseInfo }
  function decide(message, history, cases) {
    const text = message.raw_message || '';
    if (isNonText(text)) return { action: 'leave', reason: '圖片或檔案' };
    if (isCourtesy(text)) return { action: 'archive', reason: '客套話' };

    const at = new Date(message.received_at).getTime();
    const recent = (history || [])
      .filter(h => h.case_id && new Date(h.received_at).getTime() < at && at - new Date(h.received_at).getTime() <= WINDOW_MS)
      .sort((a, b) => new Date(b.received_at) - new Date(a.received_at));
    const openIds = [];
    recent.forEach(h => {
      if (!openIds.includes(h.case_id) && isCaseOpenAt(cases[h.case_id], at)) openIds.push(h.case_id);
    });
    if (!openIds.length) return { action: 'leave', reason: '沒有進行中的對話案件' };

    const plates = platesIn(text);
    if (!plates.length && NEW_ISSUE.test(text)) return { action: 'leave', reason: '像是新的問題' };
    if (plates.length) {
      const hit = openIds.find(id => plates.includes(plateKey(cases[id] && cases[id].plate)));
      if (hit) return { action: 'link', case_id: hit, reason: '車號相同的進行中案件' };
      return { action: 'leave', reason: '提到其他車號，可能是新問題' };
    }
    return { action: 'link', case_id: openIds[0], reason: '同一對話 3 天內的進行中案件' };
  }

  const api = { decide, platesIn, isCourtesy, isCaseOpenAt, plateKey, WINDOW_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LineAuto = api;
})(typeof window !== 'undefined' ? window : globalThis);
