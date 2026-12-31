// 2026-12-16 案件列表改版（規劃書第七段前三項，宗悌「案件列表改版」）：
// 1. 上方分頁：未結案、今日新增、逾期、待開發票、全部；打開停在未結案。
// 2. 篩選收起來：平常只留搜尋和狀態，其他放進「更多篩選」。
// 3. 欄位改成判斷用的：進線（幾小時前）、公司、問題（大類／次分類）、狀態、處理人、已經幾天。
// 這個檔案只在畫面上重排既有元素、覆寫列表的顯示，不改資料。拿掉這個 script 和 list-v2.css 就回到舊列表。
(function(){
  const LIST_TABS=[
    {key:'open',label:'未結案'},
    {key:'today',label:'今日新增'},
    {key:'overdue',label:'逾期'},
    {key:'invoice',label:'待開發票'},
    {key:'all',label:'全部'},
  ];
  const MORE_FILTER_IDS=['filterProject','filterNature','filterTracking','filterCategory','filterWarranty','filterHandler','filterChannel'];
  let listTab='open';
  let moreOpen=false;

  function todayText(){
    const d=new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  // 待專案交接不算「未結案」分頁（和首頁一樣），要看可以選狀態或點「全部」。
  function tabMatch(record, tab){
    switch(tab){
      case 'open': return !isClosedStatus(record.status) && record.status!=='待專案交接';
      case 'today': return getDateOnlyText(record.date)===todayText();
      case 'overdue': return isDispatchOverdue(record);
      case 'invoice': return record.invoice===INVOICE_STATUS.pending;
      default: return true;
    }
  }

  // 首頁、提醒等舊入口會設 showOverdue / invoiceOnly / 日期，這裡換成對應分頁。
  function syncLegacyFlags(){
    if(showOverdue){listTab='overdue';showOverdue=false;}
    if(invoiceOnly===INVOICE_STATUS.pending){listTab='invoice';invoiceOnly='';}
    if(surveyTodoMode) listTab='all';
    const status=document.getElementById('filterStatus').value;
    if(listTab==='open' && (status==='結案' || status==='待專案交接')) listTab='all';
    const from=document.getElementById('filterDateFrom'), to=document.getElementById('filterDateTo');
    if(from.value && from.value===to.value && from.value===todayText() && listTab==='open'){
      listTab='today';from.value='';to.value='';
    }
  }

  const baseMatches=window.recordMatchesFilters;
  window.recordMatchesFilters=function(record, state){
    if(!tabMatch(record, listTab)) return false;
    return baseMatches(record, state);
  };

  const baseApply=window.applyFilters;
  window.applyFilters=function(){
    syncLegacyFlags();
    baseApply();
    renderTabs();
    renderMoreButton();
    renderResultHint();
  };

  const baseClear=window.clearFilters;
  window.clearFilters=function(){
    listTab='open';
    baseClear();
  };

  window.setListTab=function(key){
    listTab=key;
    applyFilters();
  };

  // 從首頁點某一筆：目前分頁找不到就換到「全部」再開。
  window.openHomeRecord=function(record){
    if(!record) return;
    let idx=filtered.indexOf(record);
    if(idx<0){clearFilters();idx=filtered.indexOf(record);}
    if(idx<0){listTab='all';applyFilters();idx=filtered.indexOf(record);}
    if(idx>=0) showDetail(idx);
  };

  // 從歷史案件點車牌：查同車牌要看全部。
  const baseSearchByPlate=window.searchByPlate;
  window.searchByPlate=function(plate){
    listTab='all';
    baseSearchByPlate(plate);
  };

  function countFor(tab){
    const state=getFilterState();
    return records.filter(record=>tabMatch(record, tab) && baseMatches(record, state)).length;
  }

  function renderTabs(){
    const el=document.getElementById('listTabs');
    if(!el) return;
    el.innerHTML=LIST_TABS.map(tab=>{
      const count=countFor(tab.key);
      const warn=(tab.key==='overdue' || tab.key==='invoice') && count>0 ? ' list-tab-warn' : '';
      return `<button type="button" class="list-tab${tab.key===listTab?' active':''}${warn}" onclick="setListTab('${tab.key}')">${tab.label}<span class="list-tab-count">${count}</span></button>`;
    }).join('');
  }

  function activeMoreCount(){
    let n=MORE_FILTER_IDS.filter(id=>document.getElementById(id) && document.getElementById(id).value).length;
    if(document.getElementById('filterDateFrom').value || document.getElementById('filterDateTo').value) n++;
    if(surveyTodoMode) n++;
    return n;
  }

  function renderMoreButton(){
    const btn=document.getElementById('moreFilterBtn');
    if(!btn) return;
    const n=activeMoreCount();
    btn.textContent=(moreOpen?'▴ ':'▾ ')+'更多篩選'+(n?`（${n}）`:'');
    btn.classList.toggle('has-active', n>0);
    const panel=document.getElementById('moreFilterPanel');
    if(panel) panel.style.display=moreOpen?'':'none';
    const survey=document.getElementById('filterSurvey');
    if(survey) survey.value=surveyTodoMode||'';
  }

  // 2026-12-31 規劃書第七段第 4 項：問卷兩項從提醒列移到這裡。
  window.setSurveyFilter=function(mode){
    surveyTodoMode=mode||'';
    if(surveyTodoMode){invoiceOnly='';showOverdue=false;}
    applyFilters();
  };

  window.toggleMoreFilters=function(){
    moreOpen=!moreOpen;
    renderMoreButton();
  };

  // 搜尋時如果其他分頁還有符合的，提示一下。
  function renderResultHint(){
    const info=document.getElementById('filterResultInfo');
    if(!info) return;
    const state=getFilterState();
    const parts=[];
    if(state.query && listTab!=='all'){
      const all=records.filter(record=>baseMatches(record, state)).length;
      if(all>filtered.length) parts.push(`<a href="javascript:void(0)" onclick="setListTab('all')">全部分頁有 ${all} 筆，看全部</a>`);
    }
    info.innerHTML=parts.join(' ');
  }

  // ---------- 欄位 ----------
  function relTime(value){
    const d=toDateValue(value);
    if(!d) return '—';
    const ms=new Date()-d;
    if(ms>=0 && ms<60*60000) return `${Math.max(1,Math.floor(ms/60000))} 分鐘前`;
    if(ms>=0 && ms<24*3600000) return `${Math.floor(ms/3600000)} 小時前`;
    const pad=n=>String(n).padStart(2,'0');
    const sameYear=d.getFullYear()===new Date().getFullYear();
    return `${sameYear?'':d.getFullYear()+'-'}${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function elapsedText(ms){
    const m=Math.floor(ms/60000), h=Math.floor(ms/3600000), d=Math.floor(ms/864e5);
    if(d>=1) return `${d} 天`;
    if(h>=1) return `${h} 小時`;
    return `${Math.max(0,m)} 分`;
  }

  function ageCell(record){
    if(isClosedStatus(record.status)){
      const dur=calcDur(record.date, record.closeDate);
      return `<span class="age age-closed">${dur?'花 '+escapeHtml(dur):'已結案'}</span>`;
    }
    const d=toDateValue(record.date);
    if(!d) return '<span class="age">—</span>';
    const text=elapsedText(new Date()-d);
    const state=getCaseVisualState(record);
    const cls=state==='overdue'?'age-overdue':state==='warning'?'age-warning':'';
    const note=record.status==='待專案交接'?'<div class="age-note">待交接不算逾期</div>':'';
    return `<span class="age ${cls}">${text}</span>${note}`;
  }

  function problemCell(record, query){
    const cat=record.new_category||record.category||'';
    const sub=getSubcategoryDisplay(record);
    if(!cat && !sub) return '<span class="muted">未分類</span>';
    return `<span class="prob-cat">${highlightText(cat,query)}</span>${sub?`<span class="prob-sep">／</span><span class="prob-sub">${highlightText(sub,query)}</span>`:''}`;
  }

  function statusCell(recordIndex, record){
    const meta=getRowVisualMeta(record);
    const invoice=record.invoice===INVOICE_STATUS.pending?'<span class="badge list-invoice-badge">待開發票</span>':'';
    return `${renderStatusDropdown(recordIndex, record)}${meta.statusNote}${invoice}`;
  }

  window.renderRecordRow=function(record, recordIndex, query){
    const meta=getRowVisualMeta(record);
    const fullTime=fdt(record.date);
    return `<tr class="${meta.rowClass}" data-idx="${recordIndex}">
      <td style="text-align:center"><input type="checkbox" class="rowCheck" value="${recordIndex}" onclick="updateBatchBar()"></td>
      <td class="lv-time" title="${escapeHtml(fullTime)}"><div>${relTime(record.date)}</div><div class="lv-sub mono">${hl(record.id,query)}${record.channel?' · '+escapeHtml(record.channel):''}</div></td>
      <td class="lv-company"><strong class="lv-company-name" onclick="showCompanyHistoryFromRow(${recordIndex})" title="${escapeHtml(record.company||'')}｜點一下查看歷史案件">${hl(record.company,query)||'—'}</strong>${record.plate?`<div class="lv-sub">${hl(record.plate,query)}</div>`:''}</td>
      <td class="lv-problem">${problemCell(record, query)}</td>
      <td class="lv-status">${statusCell(recordIndex, record)}</td>
      <td class="lv-handler">${hl(record.handler,query)||'—'}</td>
      <td class="lv-age">${ageCell(record)}</td>
      <td class="lv-actions"><div class="row-actions">
        <button class="btn btn-outline btn-sm" onclick="showDetail(${recordIndex})">詳細</button>
        <button class="btn btn-outline btn-sm" onclick="openEdit(${recordIndex})">編輯</button>
        ${typeof getCaseLink==='function' && getCaseLink(record) ? '<button class="btn btn-outline btn-sm" title="開啟連結並複製案件摘要" onclick="openClickupFromList('+recordIndex+')">'+getCaseLink(record).label+'</button>' : ''}
        ${typeof isAdminUser==='function' && isAdminUser() ? '<button class="btn btn-sm" style="background:rgba(248,113,113,.15);border:1px solid rgba(248,113,113,.3);color:var(--red)" onclick="deleteRecord('+recordIndex+')">刪除</button>' : ''}
      </div></td>
    </tr>`;
  };

  // ---------- 版面重排（搬移既有元素，id 不變） ----------
  function wrapLabel(text, el){
    const label=document.createElement('label');
    label.className='more-filter-item';
    label.append(text+' ');
    label.appendChild(el);
    return label;
  }

  function setupLayout(){
    const view=document.getElementById('view-records');
    if(!view || view.dataset.listV2) return;
    view.dataset.listV2='1';
    const toolbar=view.querySelector('.toolbar');
    const primary=view.querySelector('.toolbar-primary-filters');
    const search=view.querySelector('.search-box');
    const status=document.getElementById('filterStatus');

    // 分頁列
    const tabs=document.createElement('div');
    tabs.id='listTabs';
    tabs.className='list-tabs';
    toolbar.insertBefore(tabs, toolbar.firstChild);

    // 更多篩選面板
    const panel=document.createElement('div');
    panel.id='moreFilterPanel';
    panel.className='more-filter-panel';
    panel.style.display='none';
    const labelText={filterCategory:'產品大類',filterWarranty:'保固',filterHandler:'處理人',filterChannel:'管道'};
    MORE_FILTER_IDS.forEach(id=>{
      const el=document.getElementById(id);
      if(!el) return;
      const parentLabel=el.closest('label');
      if(parentLabel && parentLabel.parentElement===primary){
        parentLabel.classList.add('more-filter-item');
        panel.appendChild(parentLabel);
      }else{
        panel.appendChild(wrapLabel(labelText[id]||'', el));
      }
    });
    const from=document.getElementById('filterDateFrom'), to=document.getElementById('filterDateTo');
    const dateItem=document.createElement('span');
    dateItem.className='more-filter-item';
    dateItem.append('進線日期 ');
    dateItem.appendChild(from);
    dateItem.append(' ～ ');
    dateItem.appendChild(to);
    panel.appendChild(dateItem);
    const survey=document.createElement('select');
    survey.id='filterSurvey';
    survey.innerHTML='<option value="">全部</option><option value="closed-unsent">結案未發問卷</option><option value="sent-unreplied">問卷未回覆</option>';
    survey.onchange=()=>window.setSurveyFilter(survey.value);
    panel.appendChild(wrapLabel('問卷', survey));
    const perPage=document.getElementById('perPageSelect');
    if(perPage) panel.appendChild(wrapLabel('每頁', perPage));

    // 主列：搜尋、狀態、更多篩選、清除、匯出、新增
    const moreBtn=document.createElement('button');
    moreBtn.type='button';
    moreBtn.id='moreFilterBtn';
    moreBtn.className='btn btn-outline btn-sm more-filter-btn';
    moreBtn.onclick=window.toggleMoreFilters;
    const clearBtn=[...primary.querySelectorAll('button')].find(b=>b.textContent.includes('清除'));
    const exportBtn=[...primary.querySelectorAll('button')].find(b=>b.textContent.includes('匯出'));
    const info=document.getElementById('filterResultInfo');
    const actions=view.querySelector('.action-group');
    const metaRow=view.querySelector('.toolbar-row.meta-row');

    primary.innerHTML='';
    primary.classList.add('list-v2-main');
    [search,status,moreBtn,clearBtn,info].forEach(el=>{if(el) primary.appendChild(el);});
    const spacer=document.createElement('span');
    spacer.className='toolbar-spacer';
    primary.appendChild(spacer);
    if(exportBtn) primary.appendChild(exportBtn);
    if(actions) primary.appendChild(actions);
    if(metaRow) metaRow.replaceWith(panel); else toolbar.appendChild(panel);

    // 表頭
    const table=view.querySelector('.records-table');
    if(table) table.classList.add('list-v2-table');
    const thead=view.querySelector('.records-table thead tr');
    if(thead){
      thead.innerHTML=`<th style="width:32px"><input type="checkbox" id="selectAll" onclick="toggleSelectAll()" style="cursor:pointer"></th>
        <th class="lv-time">進線</th><th class="lv-company">公司</th><th class="lv-problem">問題</th><th class="lv-status">狀態</th><th class="lv-handler">處理人</th><th class="lv-age">已經幾天</th><th class="lv-actions">操作</th>`;
    }
    renderTabs();
    renderMoreButton();
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', setupLayout);
  else setupLayout();
})();
