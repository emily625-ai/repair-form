// 轉派工程師案件 → ClickUp 清單（只開連結，不寫入 ClickUp）
(function(global){
  const CLICKUP_LISTS={
    FMS:'https://app.clickup.com/9018404011/v/l/li/901812537468',
    SWIFT:'https://app.clickup.com/9018404011/v/l/li/901812537590'
  };
  const DISPATCH_URL='https://a-plan-poc-v01.emily625664820.chatgpt.site/';
  function getClickupUrl(record){
    if(!record || record.status!=='轉派工程師') return '';
    const project=String(record.project_name||'').trim().toUpperCase();
    // 每個專案都有按鈕：SWIFT 開 SWIFT 清單，其他（FMS、利澤焚化爐、榮福、未填）開 FMS 清單
    return CLICKUP_LISTS[project]||CLICKUP_LISTS.FMS;
  }
  // 案件外連：轉派工程師 → ClickUp；轉派技師 → 派工網站
  function getCaseLink(record){
    if(!record) return null;
    if(record.status==='轉派技師') return {url:DISPATCH_URL,label:'派工',detailLabel:'🛠 去派工'};
    const url=getClickupUrl(record);
    return url ? {url,label:'ClickUp',detailLabel:'🔧 開 ClickUp'} : null;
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
    const link=getCaseLink(record);
    if(!link) return;
    const url=link.url;
    global.open(url,'_blank','noopener');
    const text=buildClickupSummary(record);
    if(global.navigator && navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(()=>{
        if(typeof global.showToast==='function') global.showToast('已複製案件摘要，可直接貼上');
      }).catch(()=>{});
    }
  }
  function openClickupFromList(idx){
    const list=(typeof filtered!=='undefined'&&filtered)||[];
    openClickup(list[idx]);
  }
  const api={CLICKUP_LISTS,DISPATCH_URL,getCaseLink,getClickupUrl,buildClickupSummary,openClickup,openClickupFromList};
  Object.assign(global,api);
  if(typeof module!=='undefined') module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
