// ===== LINE 自動處理規則（第一層：自動封存客套話、自動掛進行中案件）=====
// 純函式，不讀寫資料庫。預覽頁和日後正式版共用同一套規則。
// 規則：
//  1. 客套話／現場作業回報 → 自動封存
//  2. 同一個群組 3 天內（一對一私訊的同一個人放寬到 14 天）已連結過案件，且該案件還沒結案 → 自動掛到那個案件
//     - 訊息裡有車號：車號要對得上這個對話的某個進行中案件；對不上就留給人看（可能是新問題）
//     - 同時有好幾個進行中案件：先比車號，比不到就掛最近一次連結的案件
//  3. 其他 → 留給人處理
(function (root) {
  const COURTESY = /^(好的?|好喔|好唷|好滴|ok|okay|有?收到了?|謝謝|感謝|謝啦|辛苦了?|了解|瞭解|沒問題|不客氣|麻煩了?|再麻煩|早安|午安|晚安|你好|您好|嗯+|喔+|哦+|對|是的?|讚|👍|🙏|[!！。.~～、，,\s])+$/i;
  const ROUTINE_LOG = /^@?[^\d]{0,12}\d{3,4}(開始|結束)(丟|清運|作業|進場|倒)?[^\d]{0,8}$/;
  const PLATE = /(?:^|[^A-Z0-9])([A-Z]{2,4}-?\d{3,4}|\d{3,4}-?[A-Z]{2,4}|\d{2}-?[A-Z0-9]{2})(?=$|[^A-Z0-9])/gi;
  const NEW_ISSUE = /(請問|請教|反應|反映|問題|無法|不能|不行|故障|異常|沒有收到|沒收到|權限|新增|申請|報價|另外|還有一|又有|再請|請協助|請幫忙|幫忙確認|麻煩確認|是否可以|可否|可以.*嗎)/;
  const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;          // 群組：3 天
  const PERSON_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;  // 一對一私訊：14 天（回測 30 天內多掛 13 筆、0 筆掛錯）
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
    const isPerson = !message.group_id;
    const windowMs = isPerson ? PERSON_WINDOW_MS : WINDOW_MS;
    const windowLabel = isPerson ? '同一個人 14 天內' : '同一群組 3 天內';
    const recent = (history || [])
      .filter(h => h.case_id && new Date(h.received_at).getTime() < at && at - new Date(h.received_at).getTime() <= windowMs)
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
    return { action: 'link', case_id: openIds[0], reason: `${windowLabel}的進行中案件` };
  }

  // ===== 分類建議：從過去案件學 =====
  // 專案：同一個對話以前連結過的案件，最多的是哪個專案（回測約 95% 準）；沒有就看同公司的案件。
  // 問題分類：拿訊息跟過去案件的描述比相似度（回測約 1/4 準），只當建議，要人確認。
  function grams(text) {
    const t = String(text || '').toLowerCase()
      .replace(/https?:\S+/g, ' ')
      .replace(/[\s\d.,，。、:：;；!！?？()（）\[\]「」"'@#\-－_~～\/|]+/g, ' ');
    const out = new Set();
    t.split(' ').forEach(w => { for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2)); });
    return out;
  }

  function buildClassifier(cases) {
    const df = {};
    const examples = (cases || []).filter(c => c && c.classification_code).map(c => {
      const g = grams(c.description);
      g.forEach(x => { df[x] = (df[x] || 0) + 1; });
      return { id: c.id, company: c.company || '', project: c.project_name || '', category: c.new_category || '', subcategory: c.new_subcategory || '', code: c.classification_code, g };
    });
    const n = examples.length;
    const byId = {};
    examples.forEach(e => { byId[e.id] = e; });
    return { examples, byId, idf: x => Math.log((n + 1) / ((df[x] || 0) + 1)) };
  }

  function majority(values) {
    const count = {};
    values.filter(Boolean).forEach(v => { count[v] = (count[v] || 0) + 1; });
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : '';
  }

  // opts: { company, srcCaseIds: [這個對話以前連結過的案件 id] }
  function classify(classifier, text, opts) {
    if (!classifier || !classifier.examples.length) return null;
    const company = (opts && opts.company) || '';
    const srcProjects = ((opts && opts.srcCaseIds) || []).map(id => classifier.byId[id] && classifier.byId[id].project);
    let project = majority(srcProjects);
    let projectBasis = project ? '這個群組以前的案件' : '';
    if (!project && company) {
      project = majority(classifier.examples.filter(e => e.company === company).map(e => e.project));
      if (project) projectBasis = '這家公司以前的案件';
    }
    const pool = project ? classifier.examples.filter(e => e.project === project) : classifier.examples;
    const q = grams(text);
    const score = {};
    const meta = {};
    pool.forEach(e => {
      let s = 0;
      q.forEach(x => { if (e.g.has(x)) s += classifier.idf(x); });
      if (!s) return;
      if (company && e.company === company) s *= 1.6;
      score[e.code] = (score[e.code] || 0) + s * s;
      meta[e.code] = e;
    });
    const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    const hit = best ? meta[best[0]] : null;
    if (!project && hit) { project = hit.project; projectBasis = '相似的舊案件'; }
    return {
      project,
      projectBasis,
      category: hit ? hit.category : '',
      subcategory: hit ? hit.subcategory : '',
      code: hit ? hit.code : ''
    };
  }

  const api = { decide, platesIn, isCourtesy, isCaseOpenAt, plateKey, WINDOW_MS, PERSON_WINDOW_MS, buildClassifier, classify };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LineAuto = api;
})(typeof window !== 'undefined' ? window : globalThis);
