function openAnalyticsView(){
  const analyticsTab=document.querySelectorAll('.tab-btn')[1];
  if(analyticsTab) switchView('analytics',analyticsTab);
}

function openPendingInvoiceView(){
  const recordsTab=document.querySelectorAll('.tab-btn')[0];
  invoiceOnly=INVOICE_STATUS.pending;
  surveyTodoMode='';
  if(recordsTab) switchView('records',recordsTab);
  applyFilters();
}

function openSurveyTodoView(mode){
  const recordsTab=document.querySelectorAll('.tab-btn')[0];
  surveyTodoMode=mode;
  invoiceOnly='';
  showOverdue=false;
  const overdueBtn=document.getElementById('overdueBtn');
  if(overdueBtn) overdueBtn.classList.remove('active');
  if(recordsTab) switchView('records',recordsTab);
  applyFilters();
}

function openTodayCasesView(){
  const recordsTab=document.querySelectorAll('.tab-btn')[0];
  if(recordsTab) switchView('records',recordsTab);
  if(typeof setListTab==='function') setListTab('today');
  else applyFilters();
}

function toggleOverdueView(){
  const overdueBtn=document.getElementById('overdueBtn');
  if(overdueBtn){
    overdueBtn.click();
    return;
  }
  showOverdue=!showOverdue;
  applyFilters();
}

function createTodoItem({color,icon,text,action=''}){
  return {color,icon,text,action};
}

function getTodayTodoDateText(){
  // 用台灣當地日期，不用 UTC（UTC 在早上 8 點前會算成前一天）
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function collectDailyTodos(){
  const todos=[];
  const overdueRecords=records.filter(record=>isDispatchOverdue(record));
  if(overdueRecords.length){
    todos.push(createTodoItem({color:'var(--orange)',icon:'⚠️',text:`${overdueRecords.length} 筆超過 7 天未結案`,action:'toggleOverdueView()'}));
  }
  const warningRecords=records.filter(record=>isDispatchWarning(record));
  if(warningRecords.length){
    todos.push(createTodoItem({color:'var(--yellow)',icon:'⏳',text:`${warningRecords.length} 筆案件接近逾期`}));
  }
  const pendingInvoices=records.filter(record=>record.invoice===INVOICE_STATUS.pending);
  if(pendingInvoices.length){
    todos.push(createTodoItem({color:'var(--red)',icon:'🧾',text:`${pendingInvoices.length} 筆待開立發票`,action:'openPendingInvoiceView()'}));
  }
  const todayText=getTodayTodoDateText();
  const todayRecords=records.filter(record=>getDateOnlyText(record.date)===todayText);
  if(todayRecords.length){
    todos.push(createTodoItem({color:'var(--accent)',icon:'📌',text:`今日 ${todayRecords.length} 筆新案件`,action:typeof setListTab==='function'?'openTodayCasesView()':''}));
  }
  // 2026-12-31 規劃書第七段第 4 項：提醒列只留逾期、快逾期、待開發票、今日新增。
  // 結案未發問卷、問卷未回覆改到案件列表「更多篩選」的「問卷」選單。
  // 舊頁 classic.html 沒有「更多篩選」，那邊照舊顯示問卷兩項。
  if(typeof setSurveyFilter!=='function'){
    const closedWithoutSurvey=records.filter(record=>record.status==='結案' && !record.surveySent);
    if(closedWithoutSurvey.length){
      todos.push(createTodoItem({color:'var(--purple)',icon:'📝',text:`${closedWithoutSurvey.length} 筆結案未發問卷`,action:"openSurveyTodoView('closed-unsent')"}));
    }
    const sentWithoutReply=records.filter(record=>record.surveySent && !record.surveyReplied);
    if(sentWithoutReply.length){
      todos.push(createTodoItem({color:'var(--accent2)',icon:'📨',text:`${sentWithoutReply.length} 筆問卷未回覆`,action:"openSurveyTodoView('sent-unreplied')"}));
    }
  }
  return todos;
}

function renderTodoChip(todo){
  const cursorStyle=todo.action?'pointer':'default';
  const onClickAttr=todo.action?` onclick="${todo.action}"`:'';
  return `<span class="todo-chip" style="color:${todo.color};cursor:${cursorStyle}"${onClickAttr}>${todo.icon} ${todo.text}</span>`;
}

function renderDailyTodo(){
  const todoBar=document.getElementById('dailyTodo');
  const todoItems=document.getElementById('todoItems');
  const todos=collectDailyTodos();
  if(!todos.length){
    todoBar.style.display='none';
    return;
  }
  todoBar.style.display='';
  todoItems.innerHTML=todos.map(renderTodoChip).join('');
}
