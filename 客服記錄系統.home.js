// 首頁儀表板（工作台 v2 版型）。只有預覽頁載入這個檔案。
// 數字從已載入的 records 算出；LINE 待處理另外向 line_messages 查數量。

let homeLinePendingCount=null;
let homePriorityRows=[];

function getHomeTodayText(){
  const now=new Date();
  const pad=n=>String(n).padStart(2,'0');
  return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
}

function getHomeNavButton(viewName){
  return document.querySelector(`.tab-btn[data-view="${viewName}"]`);
}

function goHomeView(viewName){
  const button=getHomeNavButton(viewName);
  if(button) switchView(viewName,button);
}

function collectHomeStats(){
  const todayText=getHomeTodayText();
  return {
    today:records.filter(record=>getDateOnlyText(record.date)===todayText),
    overdue:records.filter(record=>isDispatchOverdue(record)),
    warning:records.filter(record=>isDispatchWarning(record)),
    waitDispatch:records.filter(record=>record.status==='待派工'),
    pendingInvoice:records.filter(record=>record.invoice===INVOICE_STATUS.pending),
    open:records.filter(record=>!isClosedStatus(record.status)),
  };
}

function renderHomeCard({key,label,value,sub,tone=''}){
  return `<button type="button" class="home-card ${tone}" onclick="openHomeCard('${key}')">
    <div class="hc-label">${label}</div>
    <div class="hc-value">${value}</div>
    <div class="hc-sub">${sub}</div>
  </button>`;
}

function renderHomeCards(stats){
  const lineValue=homeLinePendingCount===null?'…':homeLinePendingCount;
  const cards=[
    {key:'today',label:'今日新案件',value:stats.today.length,sub:'今天進線的案件'},
    {key:'overdue',label:'逾期未結案',value:stats.overdue.length,sub:`另有 ${stats.warning.length} 筆快逾期`,tone:stats.overdue.length?'tone-danger':''},
    {key:'dispatch',label:'待派工',value:stats.waitDispatch.length,sub:'狀態是待派工',tone:stats.waitDispatch.length?'tone-warn':''},
    {key:'invoice',label:'待開發票',value:stats.pendingInvoice.length,sub:'發票狀態待開立',tone:stats.pendingInvoice.length?'tone-warn':''},
    {key:'line',label:'LINE 待處理',value:lineValue,sub:'還沒分類的訊息',tone:homeLinePendingCount?'tone-accent':''},
  ];
  document.getElementById('homeCards').innerHTML=cards.map(renderHomeCard).join('');
}

function buildHomePriorityRows(stats){
  const seen=new Set();
  const rows=[];
  const push=(list,label,tone)=>{
    list
      .slice()
      .sort((a,b)=>(toDateValue(a.date)?.getTime()||0)-(toDateValue(b.date)?.getTime()||0))
      .forEach(record=>{
        if(seen.has(record.id)) return;
        seen.add(record.id);
        rows.push({record,label,tone});
      });
  };
  push(stats.overdue,'逾期','tone-danger');
  push(stats.warning,'快逾期','tone-warn');
  push(stats.waitDispatch,'待派工','tone-warn');
  push(stats.pendingInvoice,'待開發票','tone-accent');
  return rows;
}

function renderHomePriority(stats){
  homePriorityRows=buildHomePriorityRows(stats);
  const body=document.getElementById('homePriorityBody');
  const empty=document.getElementById('homePriorityEmpty');
  const info=document.getElementById('homePriorityInfo');
  const shown=homePriorityRows.slice(0,15);
  info.textContent=homePriorityRows.length>shown.length
    ? `顯示最急的 ${shown.length} 筆，共 ${homePriorityRows.length} 筆`
    : `共 ${homePriorityRows.length} 筆`;
  if(!shown.length){
    body.innerHTML='';
    empty.style.display='';
    return;
  }
  empty.style.display='none';
  body.innerHTML=shown.map((row,index)=>{
    const r=row.record;
    const days=getElapsedDaysSince(r.date);
    const issue=[r.category,r.subcategory].filter(Boolean).join('・')||'—';
    return `<tr class="home-row" onclick="openHomePriority(${index})">
      <td><span class="home-tag ${row.tone}">${row.label}</span></td>
      <td class="mono">${escapeHtml(r.id||'—')}</td>
      <td>${escapeHtml(r.company||'—')}</td>
      <td class="home-issue">${escapeHtml(issue)}</td>
      <td>${r.status?`<span class="badge badge-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>`:'—'}</td>
      <td>${escapeHtml(r.handler||'—')}</td>
      <td style="white-space:nowrap">${days===null?'—':days+' 天'}</td>
    </tr>`;
  }).join('');
}

function renderHome(){
  if(!document.getElementById('view-home')) return;
  const stats=collectHomeStats();
  document.getElementById('homeDate').textContent=`${getHomeTodayText()}・未結案 ${stats.open.length} 筆`;
  renderHomeCards(stats);
  renderHomePriority(stats);
}

async function refreshHomeLineCount(){
  try{
    const rows=await sbFetch('line_messages?status=eq.pending&select=id&limit=2000');
    homeLinePendingCount=Array.isArray(rows)?rows.length:0;
  }catch(error){
    console.log('LINE count error:',error);
    homeLinePendingCount='—';
  }
  renderHome();
}

function openHomeCard(key){
  if(key==='line'){
    const select=document.getElementById('lineStatusFilter');
    if(select) select.value='pending';
    goHomeView('line-import');
    return;
  }
  clearFilters();
  if(key==='today'){
    const todayText=getHomeTodayText();
    document.getElementById('filterDateFrom').value=todayText;
    document.getElementById('filterDateTo').value=todayText;
  }
  if(key==='overdue') showOverdue=true;
  if(key==='dispatch') document.getElementById('filterStatus').value='待派工';
  if(key==='invoice') invoiceOnly=INVOICE_STATUS.pending;
  goHomeView('records');
  applyFilters();
}

function openHomePriority(index){
  const row=homePriorityRows[index];
  if(!row) return;
  let idx=filtered.indexOf(row.record);
  if(idx<0){
    clearFilters();
    idx=filtered.indexOf(row.record);
  }
  if(idx>=0) showDetail(idx);
}

// 每次重新載入案件後，也更新首頁。
const _homeOriginalRenderDailyTodo=renderDailyTodo;
renderDailyTodo=function(){
  _homeOriginalRenderDailyTodo();
  renderHome();
  refreshHomeLineCount();
};

// 切回首頁時重新整理數字。
const _homeOriginalSwitchView=switchView;
switchView=function(viewName, button){
  _homeOriginalSwitchView(viewName, button);
  if(viewName==='home') renderHome();
};
