// SurveyCake 報修回覆解析（凱擘車隊大管家線上報修表單 Y9X9V）
// 從 SurveyCake 後台「回覆」頁複製一列，貼到快速新增，拆成案件欄位。
// 欄位順序（依 2026-12 的表單）：填答時間、站所、聯絡人、電話、問題類型、車牌、問題說明。
// 純函式，不讀寫資料庫。
(function (root) {
  const FORM_ID = 'Y9X9V';
  const TIME_RE = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
  const PHONE_RE = /^[0-9+()\-\s#轉]{7,20}$/;

  function pad(n) { return String(n).padStart(2, '0'); }

  function isEmptyCell(v) {
    const s = String(v || '').trim();
    return !s || s === '-' || s === '－' || s === '無' || s === 'N/A';
  }

  function tokens(text) {
    return String(text || '')
      .split(/[\t\r\n]+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  // 看起來像 SurveyCake 那一列才回傳結果，不像就回傳 null，讓原本的 LINE 解析接手。
  function parse(text) {
    const t = tokens(text);
    if (t.length < 6) return null;
    const m = t[0].match(TIME_RE);
    if (!m) return null;
    if (!PHONE_RE.test(t[3]) || t[3].replace(/\D/g, '').length < 7) return null;

    const date = `${m[1]}-${pad(m[2])}-${pad(m[3])}T${pad(m[4])}:${m[5]}:${m[6] || '00'}`;
    const station = t[1];
    const contact = t[2];
    const phone = t[3];
    const issueType = t[4];
    const plate = isEmptyCell(t[5]) ? '' : t[5].toUpperCase();
    const detail = t.slice(6).filter(s => !isEmptyCell(s)).join('\n');
    const filledAt = date.replace('T', ' ');

    const lines = [
      `SurveyCake ${FORM_ID}｜${station}回報：${detail || '（未填說明）'}`,
      `問題類型：${issueType}`,
      `聯絡人：${contact}`,
      `電話：${phone}`,
      `來源：凱擘車隊大管家線上報修表單（SurveyCake ${FORM_ID}），填答時間 ${filledAt}。`
    ];

    return {
      source: 'surveycake',
      channel: 'surveycake',
      company: '凱擘',
      product: 'FMS-GPS(系統平台)',
      date,
      station,
      contact,
      phone,
      issueType,
      plate,
      detail,
      description: lines.join('\n')
    };
  }

  const api = { parse, FORM_ID };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SurveyCakePaste = api;
})(typeof window !== 'undefined' ? window : globalThis);
