let statusTargetIdx = null;

function toggleStatusMenu(event, index){
  event.stopPropagation();
  const menu=document.getElementById('statusMenu');
  const rect=event.target.getBoundingClientRect();
  statusTargetIdx=index;
  menu.style.left=rect.left+'px';
  menu.style.top=(rect.bottom+4)+'px';
  menu.style.display=menu.style.display==='none'?'block':'none';
}

document.addEventListener('click',()=>{
  document.getElementById('statusMenu').style.display='none';
});

async function setStatus(newStatus){
  document.getElementById('statusMenu').style.display='none';
  if(statusTargetIdx===null) return;
  const record=filtered[statusTargetIdx];
  if(record.status===newStatus) return;
  setLoading(true);
  try{
    const updateData=buildStatusPatch(record,newStatus);
    await patchCaseRecord(record.id,updateData);
    await logActivity(record.id,ACTIVITY_ACTION.edit,`狀態變更：${record.status} → ${newStatus}`);
    showToast('✅ 狀態已更新為「'+newStatus+'」');
    await loadRecords();
  }catch(error){
    showToast(UI_TEXT.updateFailed+error.message,'var(--red)');
  }
  setLoading(false);
}

// A closed case that the customer comes back about goes back to 客服處理中.
// The old close date is cleared so the case no longer counts as closed, and
// is kept in the activity log so nothing is lost.
async function reopenCase(record){
  if(!record || record.status!=='結案') return;
  if(!confirm(`確定要重新受理 ${record.id}？狀態會改回「客服處理中」。`)) return;
  setLoading(true);
  try{
    const patch={status:'客服處理中',...buildDatePatch('closeDate',null)};
    await patchCaseRecord(record.id,patch);
    await logActivity(record.id,ACTIVITY_ACTION.edit,`重新受理：結案 → 客服處理中（原結案日：${record.closeDate||'—'}）`);
    showToast('✅ 已重新受理，狀態改回「客服處理中」');
    closeDetail();
    await loadRecords();
  }catch(error){
    showToast(UI_TEXT.updateFailed+error.message,'var(--red)');
  }
  setLoading(false);
}
