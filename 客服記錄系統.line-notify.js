// ===== LINE 新訊息電腦通知（2026-12-16 宗悌：規劃書第 1 步「新訊息提醒、例行回報不提醒」）=====
// 系統開著（分頁在背景也可以）就每分鐘看一次有沒有新的 LINE 訊息，要處理的才跳通知。
// 不跳：貼圖、客套話（好的／謝謝…）、例行回報（1400開始丟…），以及其他群組裡跟系統或異常無關的訊息。
// 會跳：一對一對話、其他群組裡反應系統問題或異常的訊息（榮福等正式接手前不跳）。
// 只在這台電腦的瀏覽器跳，不會傳任何訊息給客戶，也不用 LINE 的每月則數。
const LINE_NOTIFY_POLL_MS = 60 * 1000;
const LINE_NOTIFY_OFF_KEY = 'cs_line_notify_off';
let lineNotifySince = null;
let lineNotifyTimer = null;
let lineNotifyUnseen = 0;
const lineNotifyBaseTitle = document.title;

function lineNotifySupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function lineNotifyIsOff() {
  try { return localStorage.getItem(LINE_NOTIFY_OFF_KEY) === '1'; } catch (error) { return false; }
}

function lineNotifyDescribe(row) {
  const raw = String(row.raw_message || '').trim();
  if (raw.startsWith('{')) {
    let type = '';
    try { type = JSON.parse(raw).message_type || ''; } catch (error) { type = ''; }
    if (type === 'sticker') return null;
    const labels = { image: '傳了一張圖片', video: '傳了一段影片', file: '傳了一個檔案', location: '傳了位置', audio: '傳了語音' };
    return labels[type] || '傳了訊息';
  }
  return raw;
}

function lineNotifyShouldAlert(row) {
  const text = lineNotifyDescribe(row);
  if (!text) return false;
  const raw = String(row.raw_message || '').trim();
  const kind = typeof getLineGroupKind === 'function' ? getLineGroupKind(row) : (row.group_id ? 'other' : '');
  if (kind === 'rongfu' && typeof LINE_RONGFU_ON_HOLD !== 'undefined' && LINE_RONGFU_ON_HOLD) return false; // 榮福等正式接手
  if (raw.startsWith('{')) return kind !== 'other';
  const compact = raw.replace(/\s+/g, '');
  if (typeof LINE_COURTESY_PATTERN !== 'undefined' && compact.length <= 20 && LINE_COURTESY_PATTERN.test(compact)) return false;
  if (typeof LINE_ROUTINE_LOG_PATTERN !== 'undefined' && LINE_ROUTINE_LOG_PATTERN.test(compact)) return false;
  if (kind === 'other') return typeof isLineSystemIssueText === 'function' ? isLineSystemIssueText(raw) : false;
  return true;
}

function lineNotifyWhere(row) {
  const sender = String(row.sender_name || '').trim() || 'LINE 用戶';
  const group = String(row.group_name || '').trim();
  return group ? `${group}｜${sender}` : sender;
}

function lineNotifyOpenLine() {
  try { window.focus(); } catch (error) { /* ignore */ }
  const button = document.querySelector('.tab-btn[data-view="line-import"]');
  if (typeof switchView === 'function') switchView('line-import', button);
}

function lineNotifyShow(rows) {
  if (!rows.length || !lineNotifySupported() || Notification.permission !== 'granted' || lineNotifyIsOff()) return;
  const items = rows.length > 3
    ? [{ title: `有 ${rows.length} 則新的 LINE 訊息要看`, body: rows.slice(0, 3).map(row => lineNotifyWhere(row)).join('、'), tag: 'line-batch-' + rows[rows.length - 1].id }]
    : rows.map(row => {
        const text = lineNotifyDescribe(row) || '';
        return { title: lineNotifyWhere(row), body: text.length > 90 ? text.slice(0, 90) + '…' : text, tag: 'line-' + row.id };
      });
  items.forEach(item => {
    try {
      const note = new Notification(item.title, { body: item.body, tag: item.tag });
      note.onclick = () => { lineNotifyOpenLine(); note.close(); };
    } catch (error) {
      console.warn('LINE notify failed:', error);
    }
  });
  if (document.hidden) {
    lineNotifyUnseen += rows.length;
    document.title = `(${lineNotifyUnseen}) ${lineNotifyBaseTitle}`;
  }
}

async function lineNotifyPoll() {
  if (typeof isAuthenticated === 'function' && !isAuthenticated()) return;
  if (typeof sbFetch !== 'function') return;
  try {
    if (!lineNotifySince) {
      const latest = await sbFetch('line_messages?select=created_at&order=created_at.desc&limit=1');
      lineNotifySince = latest?.[0]?.created_at || new Date().toISOString();
      return;
    }
    const rows = await sbFetch(`line_messages?select=id,sender_name,sender_id,group_id,group_name,raw_message,received_at,created_at,status&created_at=gt.${encodeURIComponent(lineNotifySince)}&order=created_at.asc&limit=100`);
    if (!Array.isArray(rows) || !rows.length) {
      // 沒有新訊息也重畫一次 LINE 匯入清單，讓「超過 30 分鐘沒處理」的標紅跟著時間更新
      const lineView = document.getElementById('view-line-import');
      if (lineView && lineView.classList.contains('active') && typeof renderLinePendingMessages === 'function') renderLinePendingMessages();
      return;
    }
    lineNotifySince = rows[rows.length - 1].created_at || lineNotifySince;
    lineNotifyShow(rows.filter(lineNotifyShouldAlert));
    // 有新訊息就順便更新 LINE 匯入清單和首頁的 LINE 數字
    const lineView = document.getElementById('view-line-import');
    if (lineView && lineView.classList.contains('active') && typeof refreshLineImportPendingRows === 'function') {
      refreshLineImportPendingRows({ silent: true });
    }
    if (typeof refreshHomeLineToday === 'function') refreshHomeLineToday();
  } catch (error) {
    console.warn('LINE notify poll failed:', error);
  }
}

function updateLineNotifyButton() {
  const button = document.getElementById('lineNotifyBtn');
  if (!button) return;
  if (!lineNotifySupported()) { button.style.display = 'none'; return; }
  const permission = Notification.permission;
  if (permission === 'granted') button.textContent = lineNotifyIsOff() ? '🔕 LINE 通知：關' : '🔔 LINE 通知：開';
  else if (permission === 'denied') button.textContent = '🔕 通知被瀏覽器擋住';
  else button.textContent = '🔔 開啟 LINE 通知';
}

async function toggleLineNotify() {
  if (!lineNotifySupported()) return;
  if (Notification.permission === 'default') {
    await Notification.requestPermission();
    if (Notification.permission === 'granted') {
      try { localStorage.removeItem(LINE_NOTIFY_OFF_KEY); } catch (error) { /* ignore */ }
      try { new Notification('LINE 通知已開啟', { body: '有要處理的 LINE 新訊息時，會在這裡跳出來。', tag: 'line-test' }); } catch (error) { /* ignore */ }
    }
  } else if (Notification.permission === 'granted') {
    try {
      if (lineNotifyIsOff()) localStorage.removeItem(LINE_NOTIFY_OFF_KEY);
      else localStorage.setItem(LINE_NOTIFY_OFF_KEY, '1');
    } catch (error) { /* ignore */ }
  } else {
    alert('瀏覽器擋住了這個網站的通知。請點網址列左邊的圖示，把「通知」改成允許，再重新整理頁面。');
  }
  updateLineNotifyButton();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lineNotifyUnseen = 0;
    document.title = lineNotifyBaseTitle;
  }
});

function startLineNotify() {
  updateLineNotifyButton();
  if (lineNotifyTimer) return;
  lineNotifyPoll();
  lineNotifyTimer = setInterval(lineNotifyPoll, LINE_NOTIFY_POLL_MS);
}

startLineNotify();
