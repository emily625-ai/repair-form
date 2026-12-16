// 首頁儀表板（工作台 v2 版型，薰衣草奶茶配色）。只有預覽頁載入這個檔案。
// 數字從已載入的 records 算出；LINE 今天的對話另外向 line_messages 查。
// 上方可切換專案，切換後卡片和清單只算該專案（LINE 訊息沒有專案欄位，維持全部合計）。
// SWIFT 專案從 2026-12-14 這週開始承接，之前的 SWIFT 舊案不追，不算進清單和逾期數字。

const HOME_SWIFT_START='2026-12-14';
const HOME_PROJECT_ALL='';
const HOME_PROJECT_UNSET='__unset__';
const HOME_HOLDERS=[
  {key:'客服處理中',label:'你處理中',icon:'🙋',tone:'tone-purple',tag:'tone-purple'},
  {key:'轉派技師',label:'等技師',icon:'🔧',tag:'tone-red'},
  {key:'轉派工程師',label:'等工程師',icon:'💻',tag:'tone-amber'},
  {key:'待派工',label:'待派工',icon:'📌',tag:'tone-green'},
];
const HOME_CUSTOMER_STATUSES=['待客戶確認','待客戶寄回'];

let homeLineConversations=null;
let homeTodayRows=[];
let homeOldRows=[];
let homeProject=(()=>{try{return localStorage.getItem('homeProject')||HOME_PROJECT_ALL;}catch(e){return HOME_PROJECT_ALL;}})();

function getHomeTodayText(){
  const now=new Date();
  const pad=n=>String(n).padStart(2,'0');
  return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
}

function getHomeGreeting(){
  const hour=new Date().getHours();
  if(hour<11) return '早安呀 ☀️ 今天要處理的事';
  if(hour<18) return '午安 🍵 今天要處理的事';
  return '晚安 🌙 今天還剩這些';
}

function getHomeWeekday(){
  return '日一二三四五六'[new Date().getDay()];
}

function getHomeNavButton(viewName){
  return document.querySelector(`.tab-btn[data-view="${viewName}"]`);
}

function goHomeView(viewName){
  const button=getHomeNavButton(viewName);
  if(button) switchView(viewName,button);
}

function getHomeProjectOf(record){
  return record.project_name||HOME_PROJECT_UNSET;
}

function isHomeSwift(record){
  return record.project_name==='SWIFT';
}

// 12/14 之前進來、還沒結案的 SWIFT 舊案：不追。
function isHomeOldSwift(record){
  if(!isHomeSwift(record) || isClosedStatus(record.status)) return false;
  const dateText=getDateOnlyText(record.date);
  return !!dateText && dateText<HOME_SWIFT_START;
}

// 2026-12-16 宗悌：首頁隱藏「待專案交接」的案件（卡片、清單、專案數字都不算）。案件列表和報表照舊。
function isHomeHidden(record){
  return record.status==='待專案交接';
}

function getHomeHolder(record){
  if(HOME_CUSTOMER_STATUSES.includes(record.status)) return {key:'customer',label:'等客戶',tag:'tone-gray'};
  return HOME_HOLDERS.find(holder=>holder.key===record.status)||{key:'other',label:record.status||'未填',tag:'tone-gray'};
}

function getHomeProjectList(){
  const counts=new Map();
  records.filter(record=>!isHomeHidden(record)).forEach(record=>{
    const project=getHomeProjectOf(record);
    if(!counts.has(project)) counts.set(project,0);
    if(!isClosedStatus(record.status) && !isHomeOldSwift(record)) counts.set(project,counts.get(project)+1);
  });
  return [...counts.entries()]
    .sort((a,b)=>(a[0]===HOME_PROJECT_UNSET)-(b[0]===HOME_PROJECT_UNSET) || b[1]-a[1] || a[0].localeCompare(b[0],'zh-Hant'))
    .map(([name,open])=>({name,open}));
}

function renderHomeProjects(){
  const el=document.getElementById('homeProjects');
  if(!el) return;
  const list=getHomeProjectList();
  if(homeProject!==HOME_PROJECT_ALL && !list.some(item=>item.name===homeProject)) homeProject=HOME_PROJECT_ALL;
  const total=list.reduce((sum,item)=>sum+item.open,0);
  const pills=[{name:HOME_PROJECT_ALL,label:'全部專案',open:total},...list.map(item=>({...item,label:item.name===HOME_PROJECT_UNSET?'未填專案':item.name}))];
  el.innerHTML=pills.map(item=>`<button type="button" class="home-project${item.name===homeProject?' active':''}" onclick="setHomeProject('${escapeHtml(item.name)}')">${escapeHtml(item.label)}<span class="home-project-count">${item.open}</span></button>`).join('');
}

function setHomeProject(name){
  homeProject=name;
  try{localStorage.setItem('homeProject',name);}catch(e){}
  renderHome();
}

function inHomeProject(record){
  return homeProject===HOME_PROJECT_ALL || getHomeProjectOf(record)===homeProject;
}

function collectHomeStats(){
  const todayText=getHomeTodayText();
  const scoped=records.filter(record=>inHomeProject(record) && !isHomeHidden(record));
  const open=scoped.filter(record=>!isClosedStatus(record.status));
  const tracked=open.filter(record=>!isHomeOldSwift(record));
  const byStatus={};
  tracked.forEach(record=>{byStatus[record.status]=(byStatus[record.status]||0)+1;});
  return {
    today:scoped.filter(record=>getDateOnlyText(record.date)===todayText),
    overdue:tracked.filter(record=>isDispatchOverdue(record)),
    pendingInvoice:scoped.filter(record=>record.invoice===INVOICE_STATUS.pending),
    swiftNew:tracked.filter(record=>isHomeSwift(record)),
    oldSwift:open.filter(record=>isHomeOldSwift(record)),
    customerWait:tracked.filter(record=>HOME_CUSTOMER_STATUSES.includes(record.status)),
    open,
    tracked,
    byStatus,
  };
}

function renderHomeCard({key,icon,label,value,sub='',tone=''}){
  return `<button type="button" class="home-card ${tone}" onclick="openHomeCard('${key}')">
    <div class="hc-label">${icon?icon+' ':''}${label}</div>
    <div class="hc-value">${value}</div>
    <div class="hc-sub">${sub}</div>
  </button>`;
}

function renderHomeCards(stats){
  const lineValue=homeLineConversations===null?'…':(Array.isArray(homeLineConversations)?homeLineConversations.length:'—');
  const allProjects=homeProject===HOME_PROJECT_ALL;
  const todayCards=[
    {key:'today',icon:'🆕',label:'今日新案件',value:stats.today.length,sub:'點了看今天的案件',tone:'tone-blue'},
    {key:'line',icon:'💬',label:'LINE 今天有新訊息',value:lineValue,sub:allProjects?'個對話，平日約 6–14 個':'個對話，LINE 不分專案',tone:'tone-red'},
    {key:'invoice',icon:'🧾',label:'待開發票',value:stats.pendingInvoice.length,sub:'已結案還沒開',tone:'tone-amber'},
  ];
  if(allProjects || homeProject==='SWIFT'){
    todayCards.push({key:'swift',icon:'🚛',label:'SWIFT 新案',value:stats.swiftNew.length,sub:'12/14 起承接、還沒結案',tone:'tone-green'});
  }
  todayCards.push({key:'overdue',icon:'⏰',label:'逾期未結',value:stats.overdue.length,sub:stats.oldSwift.length||allProjects?'超過 7 天，不含 SWIFT 舊案':'超過 7 天還沒結案',tone:'tone-muted'});
  const holderCards=HOME_HOLDERS.map(holder=>{
    const sub='';
    return {key:'status:'+holder.key,icon:holder.icon,label:holder.label,value:stats.byStatus[holder.key]||0,sub,tone:holder.tone||''};
  });
  if(stats.customerWait.length){
    holderCards.push({key:'customer',icon:'🙂',label:'等客戶',value:stats.customerWait.length,sub:'待客戶確認或寄回'});
  }
  const todayEl=document.getElementById('homeCardsToday');
  todayEl.style.gridTemplateColumns=`repeat(${todayCards.length},minmax(0,1fr))`;
  todayEl.innerHTML=todayCards.map(renderHomeCard).join('');
  const holderEl=document.getElementById('homeCardsHolder');
  holderEl.style.gridTemplateColumns=`repeat(${holderCards.length},minmax(0,1fr))`;
  holderEl.innerHTML=holderCards.map(renderHomeCard).join('');
}

function formatHomeTime(value){
  const date=toDateValue(value);
  if(!date) return '';
  const pad=n=>String(n).padStart(2,'0');
  const time=`${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const sameDay=date.getFullYear()===new Date().getFullYear() && date.getMonth()===new Date().getMonth() && date.getDate()===new Date().getDate();
  return sameDay?time:`${date.getMonth()+1}/${date.getDate()} ${time}`;
}

function getHomeIssue(record){
  return [record.new_category||record.category,record.new_subcategory||record.subcategory].filter(Boolean).join('・')||'—';
}

function buildHomeTodayRows(stats){
  const rows=[];
  if(homeProject===HOME_PROJECT_ALL){
    (Array.isArray(homeLineConversations)?homeLineConversations:[]).forEach(conv=>{
      rows.push({kind:'line',name:conv.name,text:conv.text,time:conv.time,sortTime:conv.sortTime});
    });
  }
  const seen=new Set();
  [...stats.today,...stats.swiftNew].forEach(record=>{
    if(seen.has(record.id)) return;
    seen.add(record.id);
    const swift=isHomeSwift(record);
    rows.push({
      kind:'case',record,
      tag:swift?'SWIFT':'新案件',tone:swift?'tone-green':'tone-blue',
      name:record.company||'—',text:getHomeIssue(record),
      time:formatHomeTime(record.date),sortTime:toDateValue(record.date)?.getTime()||0,
    });
  });
  return rows.sort((a,b)=>b.sortTime-a.sortTime);
}

function renderHomeToday(stats){
  homeTodayRows=buildHomeTodayRows(stats);
  const body=document.getElementById('homeTodayBody');
  const empty=document.getElementById('homeTodayEmpty');
  const info=document.getElementById('homeTodayInfo');
  const shown=homeTodayRows.slice(0,20);
  if(homeProject!==HOME_PROJECT_ALL) info.textContent='這個專案今天的新案件';
  else info.textContent=homeLineConversations===null?'LINE 讀取中…':'新案件和今天的 LINE 對話';
  empty.style.display=shown.length?'none':'';
  body.innerHTML=shown.map((row,index)=>{
    const lead=row.kind==='line'
      ? '<span class="home-dot"></span>LINE'
      : `<span class="home-tag ${row.tone}">${row.tag}</span>`;
    return `<tr class="home-row" onclick="openHomeToday(${index})">
      <td style="white-space:nowrap">${lead}</td>
      <td style="white-space:nowrap">${escapeHtml(row.name)}</td>
      <td class="home-issue home-muted">${escapeHtml(row.text||'')}</td>
      <td class="home-muted" style="white-space:nowrap">${escapeHtml(row.time||'')}</td>
    </tr>`;
  }).join('');
}

function buildHomeOldRows(stats){
  return stats.tracked
    .filter(record=>{const days=getElapsedDaysSince(record.date);return days!==null && days>7;})
    .sort((a,b)=>(toDateValue(a.date)?.getTime()||0)-(toDateValue(b.date)?.getTime()||0));
}

function renderHomeOld(stats){
  homeOldRows=buildHomeOldRows(stats);
  const body=document.getElementById('homeOldBody');
  const empty=document.getElementById('homeOldEmpty');
  const info=document.getElementById('homeOldInfo');
  const shown=homeOldRows.slice(0,15);
  info.textContent=homeOldRows.length>shown.length
    ? `最久的 ${shown.length} 件，共 ${homeOldRows.length} 件`
    : '超過 7 天，最久的在上面';
  empty.style.display=shown.length?'none':'';
  const showProject=homeProject===HOME_PROJECT_ALL;
  body.innerHTML=shown.map((record,index)=>{
    const holder=getHomeHolder(record);
    const days=getElapsedDaysSince(record.date);
    const project=showProject?`<div class="home-sub">${escapeHtml(record.project_name||'未填專案')}</div>`:'';
    return `<tr class="home-row" onclick="openHomeOld(${index})">
      <td style="white-space:nowrap"><span class="home-tag ${holder.tag}">${holder.label}</span></td>
      <td style="white-space:nowrap">${escapeHtml(record.company||'—')}${project}</td>
      <td class="home-issue home-muted">${escapeHtml(getHomeIssue(record))}</td>
      <td class="home-muted" style="white-space:nowrap">已過 ${days===null?'—':days} 天</td>
    </tr>`;
  }).join('');
}

function renderHome(){
  if(!document.getElementById('view-home')) return;
  renderHomeProjects();
  const stats=collectHomeStats();
  const projectLabel=homeProject===HOME_PROJECT_ALL?'':(homeProject===HOME_PROJECT_UNSET?'未填專案・':`${homeProject}・`);
  document.getElementById('homeTitle').textContent=getHomeGreeting();
  document.getElementById('homeDate').textContent=`${getHomeTodayText()}（${getHomeWeekday()}）・${projectLabel}追蹤中的未結案 ${stats.tracked.length} 件`;
  renderHomeCards(stats);
  renderHomeToday(stats);
  renderHomeOld(stats);
}

// 今天有新訊息的 LINE 對話：群組以 group_id、個人以 sender_id 分。
async function refreshHomeLineToday(){
  try{
    const start=new Date();
    start.setHours(0,0,0,0);
    const rows=await sbFetch(`line_messages?received_at=gte.${encodeURIComponent(start.toISOString())}&select=received_at,source_type,group_id,group_name,sender_id,sender_name,normalized_message,raw_message&order=received_at.desc&limit=2000`);
    const map=new Map();
    (Array.isArray(rows)?rows:[]).forEach(row=>{
      const key=row.group_id||row.sender_id||'unknown';
      if(map.has(key)) return;
      const isGroup=!!row.group_id;
      const text=(row.normalized_message||row.raw_message||'').replace(/\s+/g,' ').trim();
      map.set(key,{
        name:isGroup?(row.group_name||'LINE 群組'):`${row.sender_name||'LINE 用戶'}（個人）`,
        text:text||'（圖片、貼圖或檔案）',
        time:formatHomeTime(row.received_at),
        sortTime:toDateValue(row.received_at)?.getTime()||0,
      });
    });
    homeLineConversations=[...map.values()];
  }catch(error){
    console.log('LINE today error:',error);
    homeLineConversations='error';
  }
  renderHome();
}

function openHomeCard(key){
  if(key==='line'){
    const select=document.getElementById('lineStatusFilter');
    if(select) select.value='all';
    goHomeView('line-import');
    if(typeof refreshLineImportPendingRows==='function') refreshLineImportPendingRows();
    return;
  }
  clearFilters();
  if(homeProject!==HOME_PROJECT_ALL) document.getElementById('filterProject').value=homeProject;
  if(key==='today'){
    const todayText=getHomeTodayText();
    document.getElementById('filterDateFrom').value=todayText;
    document.getElementById('filterDateTo').value=todayText;
  }
  if(key==='overdue') showOverdue=true;
  if(key==='invoice') invoiceOnly=INVOICE_STATUS.pending;
  if(key==='swift'){
    document.getElementById('filterProject').value='SWIFT';
    document.getElementById('filterDateFrom').value=HOME_SWIFT_START;
  }
  if(key.startsWith('status:')) document.getElementById('filterStatus').value=key.slice(7);
  if(key==='customer') document.getElementById('filterStatus').value=HOME_CUSTOMER_STATUSES[0];
  goHomeView('records');
  applyFilters();
}

function openHomeRecord(record){
  if(!record) return;
  let idx=filtered.indexOf(record);
  if(idx<0){
    clearFilters();
    idx=filtered.indexOf(record);
  }
  if(idx>=0) showDetail(idx);
}

function openHomeToday(index){
  const row=homeTodayRows[index];
  if(!row) return;
  if(row.kind==='line'){openHomeCard('line');return;}
  openHomeRecord(row.record);
}

function openHomeOld(index){
  openHomeRecord(homeOldRows[index]);
}

// 每次重新載入案件後，也更新首頁。
const _homeOriginalRenderDailyTodo=renderDailyTodo;
renderDailyTodo=function(){
  _homeOriginalRenderDailyTodo();
  renderHome();
  refreshHomeLineToday();
};

// 切回首頁時重新整理數字。
const _homeOriginalSwitchView=switchView;
switchView=function(viewName, button){
  _homeOriginalSwitchView(viewName, button);
  if(viewName==='home'){ renderHome(); refreshHomeLineToday(); }
};

// 2026-12-15 宗悌：LINE 今天的對話數要會跟著更新。停在首頁時每 3 分鐘重抓一次（分頁在背景時不抓）。
setInterval(()=>{
  if(document.hidden) return;
  const home=document.getElementById('view-home');
  if(home && !home.classList.contains('active')) return;
  refreshHomeLineToday();
}, 3*60*1000);
