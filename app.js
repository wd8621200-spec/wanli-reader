'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let book,index,state,panel='people',view='reader',snapshot,storageOK=true,graphFocus=null;
const KEY='wanli-reader-v1';
let toastTimer;
function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.display='none',3000);}
function save(){try{localStorage.setItem(KEY,JSON.stringify({...state,edition:book.edition,version:1}));}catch{storageOK=false;toast('浏览器无法保存，请导出进度备份。');}}
function modal(content){$('#dialogBody').innerHTML=content;if(!$('#dialog').open)$('#dialog').showModal();}
function close(){$('#dialog').close();}
function currentChapter(){return book.chapters.filter(c=>c.page<=state.page).at(-1);}
function annotate(t){
 let words=GLOSSARY.filter(([w])=>t.includes(w)).sort((a,b)=>b[0].length-a[0].length);
 if(!words.length)return esc(t);
 const regex=new RegExp(words.map(([w])=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
 let result='',offset=0;
 for(const m of t.matchAll(regex)){result+=esc(t.slice(offset,m.index))+`<button class="word" data-word="${esc(m[0])}" aria-label="${esc(m[0])}：查看释义">${esc(m[0])}</button>`;offset=m.index+m[0].length;}
 return result+esc(t.slice(offset));
}
function renderReader(){
 $('#chapterTitle').textContent=currentChapter()?.title||book.title;
 $('#progressBtn').textContent=`已读 ${state.read} / ${book.pages.length}`;
 $('#bar').style.width=`${state.read/book.pages.length*100}%`;
 $('#pageState').textContent=state.page<=state.read?'本页已读 · 人物与关系仅展示到已读进度':`本页尚未标记 · 读完后点“已读至此页”更新手记`;
 $('#text').innerHTML=book.pages[state.page-1].map(b=>b.heading?`<h3>${esc(b.text)}</h3>`:`<p>${annotate(b.text)}</p>`).join('');
 $('#pageLabel').textContent=`阅读页 ${state.page} / ${book.pages.length}`;
 $('#prev').disabled=state.page===1;$('#next').disabled=state.page===book.pages.length;
 $('#mark').textContent=state.page<=state.read?'本页已读':'已读至此页';$('#mark').disabled=state.page<=state.read;
 $('#toc').innerHTML=book.chapters.map((c,i)=>`<button data-chapter="${i}" ${c.page>state.read+1?'disabled':''} class="${c===currentChapter()?'active':''} ${c.page>state.read+1?'locked':''}">${c.page<=state.read+1?esc(c.title):`未读部分 ${i+1} · 尚未展开`}</button>`).join('');
 document.documentElement.style.setProperty('--reading-size',`${state.size}px`);document.body.classList.toggle('night',state.night);
}
function introduction(person){return person.intro.length?person.intro.map(f=>f.text).join(''):'书中已出现的人物。目前读到的内容还不足以介绍其身份与经历。';}
function renderPeople(){
 const people=ReaderCore.atProgress(index,state.read,$('#personSearch').value.trim()).people;
 $('#people').innerHTML=people.length?people.sort((a,b)=>a.first-b.first).map(e=>{
  return `<button class="person-card" data-person="${e.id}" aria-label="翻转${esc(e.name)}的人物卡" aria-pressed="false"><span class="card-inner"><span class="card-front"><span class="monogram">${esc(e.name[0])}</span><span><span class="card-name">${esc(e.name)}</span><span class="card-meta">第 ${e.first} 阅读页初见<br>点击翻面 · 人物介绍</span></span><span class="flip-hint">↺</span></span><span class="card-back"><b>${esc(e.name)}</b><p>${esc(introduction(e))}</p><small>人物介绍 · 仅据前 ${state.read} 阅读页</small></span></span></button><button class="timeline-button" data-timeline="${e.id}">查看人物介绍</button>`;
 }).join(''):`<div class="empty"><strong>${state.read?'没有匹配的已读人物':'故事还未展开'}</strong>${state.read?'换个名字试试。':'读完第一页后，点击“已读至此页”。人物将从书页中逐一走来。'}</div>`;
}
function personModal(id){
 const p=snapshot.people.find(e=>e.id===id);if(!p)return;
 modal(`<span class="eyebrow">人物介绍 · 仅到第 ${state.read} 阅读页</span><h2>${esc(p.name)}</h2><div class="profile-intro">${p.intro.length?p.intro.map(f=>`<p>${esc(f.text)}</p>`).join(''):`<p>${esc(introduction(p))}</p>`}</div><p class="help">介绍随阅读更新，未读经历暂不展示。</p>${p.intro.length?`<details class="profile-sources"><summary>查看介绍的原文依据</summary>${p.intro.map(f=>`<div class="timeline-entry"><small>第 ${f.page} 阅读页</small><p>“${esc(f.needle)}”</p><button data-goto="${f.page}">回到原文</button></div>`).join('')}</details>`:''}`);
}
function graphMarkup(large=false){
 const all=snapshot.people, edges=snapshot.edges,includeCo=$('#cooccurrence').checked;
 if(!all.length)return '<div class="empty"><strong>关系随阅读生长</strong>先读一页，再回来看看。</div>';
 const focused=ReaderCore.focusGraph(snapshot,graphFocus,includeCo),hub=focused.hub,nodes=focused.nodes,es=focused.edges;
 graphFocus=hub.id;
 const layout=GraphInteraction.radialLayout(nodes.map(n=>n.id),hub.id),W=layout.width,H=layout.height,positions=layout.positions;
 const mode=(large?'large:':'small:')+'radial-v1:'+hub.id,saved=GraphInteraction.read(mode);
 positions.forEach((p,id)=>{const s=saved[id];if(s&&Number.isFinite(s.x)&&Number.isFinite(s.y))positions.set(id,GraphInteraction.clamp(s,W,H));});
 const labels=[];
 const paths=es.map((e,i)=>{
  const g=GraphInteraction.geometry(positions.get(e.a),positions.get(e.b),e.label,W,H,labels,[...positions.values()]);
  labels.push({...g,label:e.label,co:e.co});
  return `<path data-graph-edge="${i}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" data-label="${esc(e.label)}" d="${g.d}" class="relationship-line ${e.co?'co':''} ${e.origin==='web'?'web':''}"><title>${esc(e.label)}${e.origin==='web'?' · 网络背景关系':''}</title></path>`;
 }).join('');
 const labelMarkup=labels.map((l,i)=>`<g data-graph-label="${i}" class="relationship-label ${l.co?'co':''}"><rect x="${l.x-l.width/2}" y="${l.y-13}" width="${l.width}" height="26" rx="8"/><text x="${l.x}" y="${l.y+5}" text-anchor="middle">${esc(l.label)}</text></g>`).join('');
 const material='graph-material-'+(large?'large':'small');
 const defs=`<defs><linearGradient id="${material}-surface" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--graph-surface-top)"/><stop offset="1" style="stop-color:var(--graph-surface-bottom)"/></linearGradient><linearGradient id="${material}-focus" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--graph-primary-top)"/><stop offset="1" style="stop-color:var(--graph-primary-bottom)"/></linearGradient><filter id="${material}-shadow" x="-30%" y="-70%" width="160%" height="240%"><feDropShadow dx="3" dy="4" stdDeviation="3" flood-color="#aa9b87" flood-opacity=".32"/><feDropShadow dx="-2" dy="-2" stdDeviation="2" flood-color="#ffffff" flood-opacity=".8"/></filter></defs>`;
 const boxes=nodes.map(e=>{const p=positions.get(e.id);return `<g class="graph-node ${e.id===hub.id?'focus':''}" transform="translate(${p.x} ${p.y})" data-x="${p.x}" data-y="${p.y}" tabindex="0" role="button" aria-label="${esc(e.name)}，可拖动，点击设为关系中心" data-node="${e.id}"><rect x="-49" y="-20" width="98" height="40" rx="20"/><text x="0" y="5" text-anchor="middle">${esc(e.name)}</text></g>`;}).join('');
 return `<div class="focus-picker"><div class="focus-search" data-graph-search-wrap><label>关系中心 · ${esc(hub.name)}<input type="search" data-graph-search aria-label="搜索关系中心" placeholder="搜索已读人物" autocomplete="off"></label><div class="graph-search-results" data-graph-results hidden></div></div><button data-timeline="${hub.id}">人物介绍</button></div><div class="graph-actions"><span>滚轮／双指缩放 · 拖动空白平移</span><button class="quiet" data-reset-graph="${mode}">重置布局</button></div><svg data-layout="${mode}" data-world-width="${W}" data-world-height="${H}" class="graph-svg labelled-graph zoom-canvas" style="--graph-node-fill:url(#${material}-surface);--graph-focus-fill:url(#${material}-focus);--graph-node-shadow:url(#${material}-shadow)" viewBox="0 0 ${W} ${H}" aria-label="以${esc(hub.name)}为中心的可拖动缩放人物关系图">${defs}${paths}${labelMarkup}${boxes}</svg><p class="help">${es.length?`当前为${esc(hub.name)}的 ${es.length} 条直接关系。`:'当前资料尚未收录此人与已出现人物的明确关系，可搜索其他人物。'} 棕线：书中关系；蓝线：网络补充；虚线：同段提及。</p>`;
}
function renderGraph(){
 $('#graph').innerHTML=graphMarkup();
 GraphInteraction.mount($('#graph svg'));
 const focused=ReaderCore.focusGraph(snapshot,graphFocus,$('#cooccurrence').checked);
 const sources=focused.edges.map(e=>{
  const a=snapshot.people.find(x=>x.id===e.a),b=snapshot.people.find(x=>x.id===e.b);
  return `<details class="edge-item"><summary>${esc(a.name)} · ${esc(b.name)}<br><small>${esc(e.label)} · ${e.origin==='web'?'网络背景关系':'已读正文关系'}</small></summary><p>${esc(e.explain||'两人在同一原文段落中被提及，不据此推断亲属或政治关系。')}</p>${e.origin==='web'?`<p class="help">核对日期：${esc(e.checkedAt)}。两人均已在阅读中出现，补充基本身份关系，不展示后续事件。</p>`:`<p>正文依据：“${esc(e.evidence)}”</p><button data-goto="${e.page}">回到原文</button>`}${e.source?`<a class="source-link" href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">${esc(e.sourceTitle)}（外部全文可能含后续信息）</a>`:''}</details>`;
 }).join('');
 $('#edges').innerHTML=sources?`<details class="graph-sources"><summary>查阅当前人物的关系出处</summary>${sources}</details>`:'';
}
function availableWords(){
 const text=book.pages.slice(0,Math.max(state.read,state.page)).flat().map(b=>b.text).join('\n');
 // A page ahead of saved progress only contributes the currently open page, never skipped pages.
 const allowed=book.pages.slice(0,state.read).flat().concat(book.pages[state.page-1]).map(b=>b.text).join('\n');
 return GLOSSARY.filter(([w])=>allowed.includes(w));
}
function renderWords(){let q=$('#wordSearch').value.trim();const words=availableWords().filter(w=>w[0].includes(q));$('#words').innerHTML=words.map(w=>`<div class="word-item"><h3>${esc(w[0])}<span class="pron">${esc(w[1])}</span></h3><p>${esc(w[2])}</p><button data-word="${esc(w[0])}">查看词语</button></div>`).join('')||'<div class="empty">尚无匹配的词语。</div>';}
function wordModal(word){
 const w=GLOSSARY.find(x=>x[0]===word);if(!w||!availableWords().some(x=>x[0]===word))return;
 modal(`<span class="eyebrow">字里行间</span><div class="word-definition"><h3>${esc(w[0])}<span class="pron">${esc(w[1])}</span></h3><p>${esc(w[2])}</p></div>`);
}
function render(){snapshot=ReaderCore.atProgress(index,state.read);renderReader();$('#knownNote').textContent=`已读至第 ${state.read} 阅读页 · 已认识 ${snapshot.people.length} 位人物`;renderPeople();renderGraph();renderWords();save();}
function go(page){state.page=Math.min(book.pages.length,Math.max(1,page));close();setView('reader');render();$('#reader').scrollTop=0;window.scrollTo({top:0,behavior:'instant'});}
function setPanel(p){panel=p;$$('.panel-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.panel===p));['people','graph','words'].forEach(k=>$(`#${k}Panel`).hidden=k!==p);}
function setView(v){view=v;$('.workspace').dataset.view=v;$$('.mobile-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));if(v!=='reader')setPanel(v);}
function progressModal(){
 modal(`<span class="eyebrow">阅读坐标</span><h2>读到哪里了？</h2><p>当前已读 ${state.read} / ${book.pages.length} 阅读页。页面按固定文本切分，每页不超过650字；与纸书页码不同。</p><div class="form-row"><label for="progressInput">将前多少阅读页设为已读？</label><input id="progressInput" type="number" min="0" max="${book.pages.length}" value="${state.read}"></div><p class="help">调高会解锁前面所有页面的人物和关系；调低会隐藏后续记录。仅浏览目录不会更新进度。</p><div class="modal-actions"><button id="applyProgress" class="primary">更新已读进度</button><button id="cancelProgress">取消</button></div>`);
 $('#applyProgress').onclick=()=>{const n=Number($('#progressInput').value);if(!Number.isInteger(n)||n<0||n>book.pages.length){toast('请输入范围内的整数');return;}if(n>state.read+1&&!confirm(`将前 ${n} 阅读页全部标为已读，并解锁其中的人物和关系。确认已经读过这些内容？`))return;state.read=n;state.page=Math.max(1,n);close();render();toast(n?'进度已更新':'已回到初读状态');};$('#cancelProgress').onclick=close;
}
function settings(){modal(`<span class="eyebrow">按自己的节奏</span><h2>阅读设置</h2><div class="form-row"><label for="fontSize">正文字号</label><select id="fontSize">${[16,18,20,22,24,26,28].map(n=>`<option value="${n}" ${state.size===n?'selected':''}>${n} px</option>`).join('')}</select></div><div class="form-row"><label><input id="night" type="checkbox" ${state.night?'checked':''}> 深色阅读</label></div><p class="help">字号变化不会改变阅读页或解锁范围。进度保存在此浏览器，换设备请导出后再导入。</p><button id="saveSettings" class="primary">保存设置</button>`);$('#saveSettings').onclick=()=>{state.size=Number($('#fontSize').value);state.night=$('#night').checked;close();render();};}
function about(){modal(`<span class="eyebrow">关于这一卷</span><h2>万历十五年 · 随读</h2><p>${esc(book.edition)}。正文取自你提供的电子书，包含七章、参考书目、附录及相关出版材料。卷前说明与自序放在末尾的“卷前资料”，避免其中的概述提前揭示后文。</p><p>阅读页按固定文本切分，当前共 ${book.pages.length} 页，与实体书页码不对应。原书注释保留在章节文字中，图片尚未接入。</p><p>人物卡覆盖45位预设人物，背面为依据已读正文整理的人物介绍；介绍中的每条信息都在读到对应依据后解锁，原文出处可展开核对。资料不足时不补写经历。词笺为精选词表，并非每个生僻字都已有释义。</p><p>图中棕线表示书中关系，蓝线表示网络补充，均可展开核对出处；同段出现使用虚线，不据此推断人际关系。网络背景关系在两位人物均已出现后展示，可能补充尚未在正文中说明的身份关系；后续事件仍按正文进度解锁。</p><p>防剧透约束页面展示与检索；原书自身的预叙、章节标题及脚注仍按原文保留。导出的进度不含正文，也不自动同步到其他设备。</p><p class="help">本工具为你个人阅读使用。外部出处页面可能含有后续内容，打开前请留意提示。</p>`);}
function downloadProgress(){const value={format:'wanli-progress',version:1,edition:book.edition,total:book.pages.length,...state};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.download='万历十五年-阅读进度.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('进度已导出，可在手机导入');}
function bind(){
 $('#closeDialog').onclick=close;$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog')){const r=$('#dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 $('#settingsBtn').onclick=settings;$('#progressBtn').onclick=progressModal;$('#aboutBtn').onclick=about;
 $('#mark').onclick=()=>{state.read=Math.max(state.read,state.page);render();toast('人物与关系已更新到本页');};
 $('#prev').onclick=()=>go(state.page-1);$('#next').onclick=()=>{state.read=Math.max(state.read,state.page);go(state.page+1);};
 $('#personSearch').oninput=renderPeople;$('#wordSearch').oninput=renderWords;$('#cooccurrence').onchange=renderGraph;
 $('#exportBtn').onclick=downloadProgress;
 $('#importProgress').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>20000)throw Error();const obj=JSON.parse(await f.text());if(obj.format!=='wanli-progress'||obj.version!==1||obj.total!==book.pages.length||obj.edition!==book.edition||!Number.isInteger(obj.read)||obj.read<0||obj.read>book.pages.length)throw Error();if(!confirm(`导入后将显示到第 ${obj.read} 阅读页的人物与关系，替换当前进度。继续？`))return;state=ReaderCore.normalizeState(obj,book.pages.length);close();render();toast('进度已导入');}catch{toast('进度文件不匹配或格式错误');}finally{e.target.value='';}};
 document.addEventListener('click',e=>{const b=e.target.closest('button,[data-node]');if(!b)return;if(b.dataset.word)wordModal(b.dataset.word);if(b.dataset.person){b.classList.toggle('flipped');b.setAttribute('aria-pressed',b.classList.contains('flipped'));}if(b.dataset.timeline)personModal(b.dataset.timeline);if(b.dataset.node)setGraphFocus(b.dataset.node);if(b.dataset.goto)go(Number(b.dataset.goto));if(b.dataset.panel)setPanel(b.dataset.panel);if(b.dataset.view){setView(b.dataset.view);window.scrollTo({top:0,behavior:'instant'});}if(b.dataset.chapter!==undefined)go(book.chapters[Number(b.dataset.chapter)].page);});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.node){e.preventDefault();setGraphFocus(e.target.dataset.node);}});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-reset-graph]');if(!b)return;GraphInteraction.reset(b.dataset.resetGraph);if(b.dataset.resetGraph.startsWith('large:'))openLargeGraph();else renderGraph();});
 document.addEventListener('input',e=>{if(e.target.matches('[data-graph-search]'))searchGraph(e.target);});
 document.addEventListener('focusin',e=>{if(e.target.matches('[data-graph-search]'))searchGraph(e.target);});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-focus-person]');if(b)setGraphFocus(b.dataset.focusPerson);if(!e.target.closest('[data-graph-search-wrap]'))$$('[data-graph-results]').forEach(r=>r.hidden=true);});
 document.addEventListener('keydown',e=>{if(e.target.matches('[data-graph-search]')){const result=e.target.closest('[data-graph-search-wrap]').querySelector('[data-graph-results]');if(e.key==='Escape')result.hidden=true;if(e.key==='ArrowDown'){result.querySelector('button')?.focus();e.preventDefault();}if(e.key==='Enter'){const b=result.querySelector('button');if(b)setGraphFocus(b.dataset.focusPerson);e.preventDefault();}}else if(e.target.matches('[data-focus-person]')&&(e.key==='ArrowDown'||e.key==='ArrowUp')){(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling)?.focus();e.preventDefault();}});
}
function searchGraph(input){const results=input.closest('[data-graph-search-wrap]').querySelector('[data-graph-results]'),q=input.value.trim();const people=snapshot.people.filter(p=>p.name.includes(q)||p.aliases.some(a=>a.includes(q)));results.innerHTML=people.map(p=>`<button data-focus-person="${p.id}">${esc(p.name)}</button>`).join('')||'<p>没有匹配的已读人物</p>';results.hidden=false;}
function setGraphFocus(id){if(!snapshot.people.some(p=>p.id===id))return;graphFocus=id;if($('#dialog svg'))openLargeGraph();else renderGraph();}
function openLargeGraph(){modal(`<span class="eyebrow">已读至第 ${state.read} 阅读页</span><h2>人物关系图谱</h2>${graphMarkup(true)}`);GraphInteraction.mount($('#dialog svg'));}
async function init(){try{const r=await fetch('book.json');if(!r.ok)throw Error('加载失败');book=await r.json();index=ReaderCore.createIndex(book,RELATIONS,PROFILES,WEB_RELATIONS);let previous={};try{previous=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}state=ReaderCore.normalizeState(previous,book.pages.length);bind();setView('reader');setPanel('people');render();$('#loading').hidden=true;$('#app').hidden=false;}catch(e){$('#loading').innerHTML='书页暂时未能打开。<button onclick="location.reload()">重新加载</button>';console.error(e);}}
init();



