// 小修正預覽專用：只有「客服記錄系統_小修正預覽.html」會載入這個檔案，正式頁不受影響。
// 正式上線時，這些修改會直接寫進 data.js / todo.js / line-import.js（見分支 small-fixes-20261214），再刪掉這個檔案。

// 1. 案件超過 1000 筆時分批讀完，較舊的未結案件不再漏掉
async function loadRecords(){
  setLoading(true);
  try{
    const rows=[];
    for(let offset=0;offset<20000;offset+=CASE_LOAD_LIMIT){
      const batch=await sbFetch(`cases?order=occurred_at.desc.nullslast,date.desc.nullslast,id.asc&limit=${CASE_LOAD_LIMIT}&offset=${offset}`);
      rows.push(...batch);
      if(batch.length<CASE_LOAD_LIMIT) break;
    }
    records=rows
      .map(fromRow)
      .sort((a,b)=>(toDateValue(b.date)?.getTime()||0)-(toDateValue(a.date)?.getTime()||0));
    document.getElementById('totalCount').textContent=records.length;
    const limitNotice=document.getElementById('caseLimitNotice');
    if(limitNotice) limitNotice.style.display='none';
    applyFilters();
    renderDailyTodo();
  }catch(e){
    showToast(UI_TEXT.loadFailed+e.message,'var(--red)');
  }
  setLoading(false);
}

// 2. 今日新案件用台灣當地日期（UTC 在早上 8 點前會算成前一天）
function getTodayTodoDateText(){
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// 5. LINE「錯誤／需處理」其實是圖片、貼圖、檔案
if(typeof LINE_IMPORT_STATUS_LABELS==='object') LINE_IMPORT_STATUS_LABELS.error='圖片/貼圖/檔案';
