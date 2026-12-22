// 知識庫（第一版，2026-12-22）
// 文章存在 Supabase public.kb_articles（只給客服帳號讀，RLS 見 docs/sql/2026-12-22_kb_articles.sql）。
// 這個檔案只有畫面和讀取程式，不放文章內容：repo 是公開的。
// 預覽頁會先放 window.KB_PREVIEW_DATA，就不讀 Supabase。

const KB_STATE={articles:[],loaded:false,loading:null,error:'',project:'',product:'',query:'',selected:''};

const KB_STYLE=`
#view-kb .kb-wrap{display:flex;gap:14px;flex:1;min-height:0;padding:14px 18px;}
#view-kb .kb-side{width:330px;flex-shrink:0;display:flex;flex-direction:column;gap:8px;min-height:0;}
#view-kb .search-box{flex:none;min-width:0;max-width:none;width:100%;}
#view-kb .kb-filters{display:flex;gap:6px;flex-wrap:wrap;}
#view-kb .kb-filters select{flex:1;min-width:0;}
#view-kb .kb-count{font-size:12px;color:var(--text3);}
#view-kb .kb-list{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding-right:2px;}
#view-kb .kb-item{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:9px 12px;cursor:pointer;text-align:left;font-family:inherit;color:var(--text);}
#view-kb .kb-item:hover{border-color:var(--accent);}
#view-kb .kb-item.active{border-color:var(--accent);box-shadow:0 0 0 3px rgba(138,106,216,.15);}
#view-kb .kb-item-title{font-size:14px;font-weight:700;line-height:1.45;}
#view-kb .kb-item-meta{font-size:12px;color:var(--text3);margin-top:2px;}
#view-kb .kb-main{flex:1;min-width:0;overflow-y:auto;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:18px 22px;}
#view-kb .kb-title{font-size:20px;font-weight:800;color:var(--text);margin-bottom:4px;}
#view-kb .kb-meta{font-size:12px;color:var(--text3);margin-bottom:10px;}
#view-kb .kb-chips{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px;}
.kb-chip{display:inline-block;font-size:12px;padding:2px 9px;border-radius:999px;background:var(--surface2);border:1px solid var(--border);color:var(--text2);}
#view-kb .kb-h{font-size:14px;font-weight:800;color:var(--accent);margin:16px 0 6px;}
#view-kb .kb-p{font-size:14px;color:var(--text);line-height:1.75;}
#view-kb ol,#view-kb ul{margin:0 0 0 20px;font-size:14px;line-height:1.75;color:var(--text);}
#view-kb li{margin-bottom:3px;}
#view-kb .kb-reply{border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--bg);}
#view-kb .kb-reply-head{display:flex;align-items:center;gap:8px;margin-bottom:6px;}
#view-kb .kb-reply-title{font-size:13px;font-weight:700;flex:1;}
#view-kb .kb-reply-src{font-size:11px;color:var(--text3);}
#view-kb .kb-reply-text{white-space:pre-wrap;font-size:13px;line-height:1.7;color:var(--text2);}
#view-kb .kb-pending{background:var(--tint-amber,rgba(251,191,36,.12));border:1px solid rgba(180,83,9,.25);border-radius:12px;padding:10px 14px;}
#view-kb .kb-pending li{color:var(--yellow);}
#view-kb .kb-empty{color:var(--text3);font-size:14px;padding:30px 10px;text-align:center;}
.kb-related{margin-top:12px;}
.kb-related-row{display:flex;flex-wrap:wrap;gap:6px;}
.kb-related-link{font-size:13px;padding:4px 10px;border-radius:999px;border:1px solid var(--border);background:var(--surface2);color:var(--accent);cursor:pointer;font-family:inherit;}
.kb-related-link:hover{border-color:var(--accent);}
@media (max-width:900px){#view-kb .kb-wrap{flex-direction:column;}#view-kb .kb-side{width:auto;max-height:40vh;}}
`;

function kbInjectStyle(){
  if(document.getElementById('kbStyle')) return;
  const style=document.createElement('style');
  style.id='kbStyle';
  style.textContent=KB_STYLE;
  document.head.appendChild(style);
}

function kbEsc(value){
  return String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function kbList(value){
  if(Array.isArray(value)) return value;
  if(typeof value==='string' && value.trim().startsWith('[')){
    try{return JSON.parse(value);}catch(e){return [];}
  }
  return [];
}

function kbNormalize(row){
  return {
    id:row.id,
    sort:Number(row.sort)||0,
    project:row.project||'',
    product:row.product||'',
    title:row.title||'',
    codes:kbList(row.codes),
    keywords:kbList(row.keywords),
    symptom:row.symptom||'',
    ask:kbList(row.ask),
    steps:kbList(row.steps),
    escalate:row.escalate||'',
    replies:kbList(row.replies),
    pending:kbList(row.pending),
    caseCount:Number(row.case_count??row.caseCount)||0,
    status:row.status||'',
    updatedAt:row.updated_at||'',
  };
}

function kbCodeLabel(code){
  const map=typeof V3_BY_CODE!=='undefined' ? V3_BY_CODE : (window.KB_PREVIEW_CODES||null);
  const item=map && (map.get ? map.get(code) : map[code]);
  return item && item.subcategory ? `${item.subcategory}` : code;
}

async function loadKbArticles(force){
  if(KB_STATE.loaded && !force) return KB_STATE.articles;
  if(KB_STATE.loading && !force) return KB_STATE.loading;
  KB_STATE.loading=(async()=>{
    try{
      let rows;
      if(Array.isArray(window.KB_PREVIEW_DATA)){
        rows=window.KB_PREVIEW_DATA;
      }else if(typeof sbFetch==='function'){
        rows=await sbFetch('kb_articles?select=*&status=neq.停用&order=sort.asc,id.asc');
      }else{
        throw new Error('沒有資料來源');
      }
      if(!Array.isArray(rows)) throw new Error('知識庫資料格式不對');
      KB_STATE.articles=rows.map(kbNormalize).sort((a,b)=>a.sort-b.sort);
      KB_STATE.error='';
    }catch(error){
      const text=String(error&&error.message||error);
      KB_STATE.articles=[];
      KB_STATE.error=/kb_articles|PGRST205|42P01|does not exist|schema cache/i.test(text)
        ? '知識庫資料表還沒建立。'
        : '知識庫載入失敗：'+text.slice(0,160);
    }
    KB_STATE.loaded=true;
    KB_STATE.loading=null;
    return KB_STATE.articles;
  })();
  return KB_STATE.loading;
}

function kbFiltered(){
  const q=KB_STATE.query.trim().toLowerCase();
  return KB_STATE.articles.filter(article=>{
    if(KB_STATE.project && article.project!==KB_STATE.project) return false;
    if(KB_STATE.product && article.product!==KB_STATE.product) return false;
    if(!q) return true;
    const haystack=[
      article.title,article.symptom,article.product,
      ...article.codes,...article.codes.map(kbCodeLabel),
      ...article.keywords,...article.steps,
      ...article.replies.map(reply=>`${reply.title} ${reply.text}`),
    ].join(' ').toLowerCase();
    return q.split(/\s+/).every(word=>haystack.includes(word));
  });
}

function kbOptions(values,current,allLabel){
  const unique=[...new Set(values.filter(Boolean))];
  return `<option value="">${allLabel}</option>`+unique.map(value=>`<option${value===current?' selected':''}>${kbEsc(value)}</option>`).join('');
}

async function renderKb(){
  kbInjectStyle();
  const view=document.getElementById('view-kb');
  if(!view) return;
  if(!KB_STATE.loaded){
    view.innerHTML='<div class="kb-empty">載入知識庫中…</div>';
    await loadKbArticles();
  }
  if(KB_STATE.error){
    view.innerHTML=`<div class="kb-empty">${kbEsc(KB_STATE.error)}<br><button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="loadKbArticles(true).then(renderKb)">重新載入</button></div>`;
    return;
  }
  const articles=KB_STATE.articles;
  const productSource=KB_STATE.project ? articles.filter(a=>a.project===KB_STATE.project) : articles;
  view.innerHTML=`
    <div class="kb-wrap">
      <div class="kb-side">
        <div class="search-box"><span class="si">🔍</span><input type="text" id="kbSearch" placeholder="搜尋症狀、關鍵字、分類…" value="${kbEsc(KB_STATE.query)}" oninput="kbSetQuery(this.value)"></div>
        <div class="kb-filters">
          <select id="kbProject" onchange="kbSetFilter('project',this.value)">${kbOptions(articles.map(a=>a.project),KB_STATE.project,'全部專案')}</select>
          <select id="kbProduct" onchange="kbSetFilter('product',this.value)">${kbOptions(productSource.map(a=>a.product),KB_STATE.product,'全部產品')}</select>
        </div>
        <div class="kb-count" id="kbCount"></div>
        <div class="kb-list" id="kbList"></div>
      </div>
      <div class="kb-main" id="kbMain"></div>
    </div>`;
  kbRenderList();
}

function kbRenderList(){
  const list=document.getElementById('kbList');
  if(!list) return;
  const items=kbFiltered();
  document.getElementById('kbCount').textContent=`共 ${items.length} 篇`;
  if(!items.some(a=>a.id===KB_STATE.selected)) KB_STATE.selected=items[0]?items[0].id:'';
  list.innerHTML=items.length ? items.map(article=>`
    <button class="kb-item${article.id===KB_STATE.selected?' active':''}" onclick="kbSelect('${kbEsc(article.id)}')">
      <div class="kb-item-title">${kbEsc(article.title)}</div>
      <div class="kb-item-meta">${kbEsc(article.product)}${article.caseCount?` ・ 過去 ${article.caseCount} 件`:''}${article.pending.length?` ・ ${article.pending.length} 題待確認`:''}</div>
    </button>`).join('') : '<div class="kb-empty">找不到符合的文章</div>';
  kbRenderArticle();
}

function kbRenderArticle(){
  const main=document.getElementById('kbMain');
  if(!main) return;
  const article=KB_STATE.articles.find(a=>a.id===KB_STATE.selected);
  if(!article){main.innerHTML='<div class="kb-empty">選左邊的文章</div>';return;}
  const section=(title,html)=>html?`<div class="kb-h">${title}</div>${html}`:'';
  const listHtml=(items,tag)=>items.length?`<${tag}>${items.map(item=>`<li>${kbEsc(item)}</li>`).join('')}</${tag}>`:'';
  main.innerHTML=`
    <div class="kb-title">${kbEsc(article.title)}</div>
    <div class="kb-meta">${kbEsc(article.project)} ／ ${kbEsc(article.product)}${article.caseCount?` ・ 過去已結案 ${article.caseCount} 件`:''} ・ ${kbEsc(article.id)}${article.status?` ・ ${kbEsc(article.status)}`:''}</div>
    ${article.codes.length?`<div class="kb-chips">${article.codes.map(code=>`<span class="kb-chip" title="${kbEsc(code)}">${kbEsc(kbCodeLabel(code))}</span>`).join('')}</div>`:''}
    ${section('症狀',article.symptom?`<div class="kb-p">${kbEsc(article.symptom)}</div>`:'')}
    ${section('先問客戶',listHtml(article.ask,'ul'))}
    ${section('排查步驟',listHtml(article.steps,'ol'))}
    ${section('什麼時候轉出',article.escalate?`<div class="kb-p">${kbEsc(article.escalate)}</div>`:'')}
    ${section('回覆範本',article.replies.map((reply,index)=>`
      <div class="kb-reply">
        <div class="kb-reply-head"><div class="kb-reply-title">${kbEsc(reply.title)}</div><button class="btn btn-outline btn-sm" onclick="kbCopyReply('${kbEsc(article.id)}',${index},this)">複製</button></div>
        <div class="kb-reply-src">${kbEsc(reply.source||'')}</div>
        <div class="kb-reply-text">${kbEsc(reply.text)}</div>
      </div>`).join(''))}
    ${article.pending.length?section('待確認',`<div class="kb-pending">${listHtml(article.pending,'ul')}</div>`):''}
  `;
  main.scrollTop=0;
}

function kbSetQuery(value){KB_STATE.query=value;kbRenderList();}
function kbSetFilter(key,value){
  KB_STATE[key]=value;
  if(key==='project') KB_STATE.product='';
  renderKb();
}
function kbSelect(id){
  KB_STATE.selected=id;
  document.querySelectorAll('#kbList .kb-item').forEach(el=>el.classList.toggle('active',el.getAttribute('onclick').includes(`'${id}'`)));
  kbRenderArticle();
}

async function kbCopyReply(id,index,button){
  const article=KB_STATE.articles.find(a=>a.id===id);
  const reply=article&&article.replies[index];
  if(!reply) return;
  try{
    await navigator.clipboard.writeText(reply.text);
    if(button){const old=button.textContent;button.textContent='已複製';setTimeout(()=>{button.textContent=old;},1500);}
  }catch(error){
    alert('複製失敗，請手動選取文字複製。');
  }
}

// 從案件跳到知識庫的某篇文章
function openKbArticle(id){
  KB_STATE.selected=id;
  KB_STATE.query='';KB_STATE.project='';KB_STATE.product='';
  if(typeof closeDetail==='function') closeDetail();
  const button=document.querySelector('.tab-btn[data-view="kb"]');
  if(button && typeof switchView==='function') switchView('kb',button);
}

function kbArticlesForCode(code){
  if(!code) return [];
  return KB_STATE.articles.filter(article=>article.codes.includes(code));
}

function kbRelatedHtml(record){
  const related=kbArticlesForCode(record&&record.classification_code);
  if(!related.length) return '';
  return `<div class="kb-related"><div class="dst">📚 相關知識</div><div class="kb-related-row">${related.map(article=>`<button class="kb-related-link" onclick="openKbArticle('${kbEsc(article.id)}')">${kbEsc(article.title)}</button>`).join('')}</div></div>`;
}

// 案件詳細視窗：依問題次分類（classification_code）帶出相關文章。
if(typeof renderDetailBody==='function'){
  const kbOriginalRenderDetailBody=renderDetailBody;
  renderDetailBody=function(record){
    kbInjectStyle();
    if(!KB_STATE.loaded) loadKbArticles().then(()=>{
      const body=document.getElementById('dBody');
      const shownId=(document.getElementById('dId')||{}).textContent;
      if(body && shownId===record.id && !body.querySelector('.kb-related')) body.insertAdjacentHTML('beforeend',kbRelatedHtml(record));
    });
    return kbOriginalRenderDetailBody(record)+kbRelatedHtml(record);
  };
}
