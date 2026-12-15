// 轉派工程師案件 → ClickUp 清單（只開連結，不寫入 ClickUp）
(function(global){
  const CLICKUP_LISTS={
    FMS:'https://app.clickup.com/9018404011/v/l/li/901812537468',
    SWIFT:'https://app.clickup.com/9018404011/v/l/li/901812537590'
  };
  function getClickupUrl(record){
    if(!record || record.status!=='轉派工程師') return '';
    const project=String(record.project_name||'').trim().toUpperCase();
    return CLICKUP_LISTS[project]||'';
  }
  function buildClickupSummary(record){
    const lines=[
      `【${record.id||''}】${record.company||''}${record.plate?'｜'+record.plate:''}`,
      `分類：${record.new_category||record.category||'未填'}／${record.new_subcategory||record.subcategory||'未填'}`,
      `問題描述：${record.description||'未填'}`
    ];
    return lines.join('\n');
  }
  function openClickup(record){
    const url=getClickupUrl(record);
    if(!url) return;
    global.open(url,'_blank','noopener');
    const text=buildClickupSummary(record);
    if(global.navigator && navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(()=>{
        if(typeof global.showToast==='function') global.showToast('已複製案件摘要，可貼到 ClickUp');
      }).catch(()=>{});
    }
  }
  function openClickupFromList(idx){
    const list=(typeof filtered!=='undefined'&&filtered)||[];
    openClickup(list[idx]);
  }
  const api={CLICKUP_LISTS,getClickupUrl,buildClickupSummary,openClickup,openClickupFromList};
  Object.assign(global,api);
  if(typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
