'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let book,index,state,panel='people',view='reader',snapshot,storageOK=true,graphFocus=null;
const KEY='wanli-reader-v1';
let toastTimer,autoReadTimer,autoReadFrame,graphCleanup;
function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.display='none',3000);}
function save(){try{localStorage.setItem(KEY,JSON.stringify({...state,edition:book.edition,version:1}));}catch{storageOK=false;toast('当前浏览器无法保存阅读进度。');}}
function modal(content){cancelAutoRead();$('#dialogBody').innerHTML=content;if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0;}
function close(){$('#dialog').close();queueAutoRead();}
function renderLibrary(){
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
 const query=normalize($('#librarySearch').value),catalog=window.READER_CATALOG;
 const entries=catalog.filter(entry=>normalize(`${entry.title} ${entry.author}`).includes(query));
 $('#libraryCount').textContent=query?`找到 ${entries.length} / ${catalog.length} 本书`:`${catalog.length} 本书`;
 $('#libraryEmpty').hidden=entries.length>0;
 $('#libraryGrid').innerHTML=entries.map(entry=>{const current=entry.id===book.id,total=current?book.pages.length:(entry.totalPages||0);let progress=current?state:{read:0,page:1};if(!current)try{progress=JSON.parse(localStorage.getItem(entry.progressKey)||'{}');}catch{}const read=Math.max(0,Math.min(total,Number(progress.read)||0)),percent=total?Math.round(read/total*100):0;return `<button class="book-tile" data-open-book="${esc(entry.id)}" aria-label="打开《${esc(entry.title)}》"><span class="shelf-cover" aria-hidden="true"><span class="shelf-cover-author">${esc(entry.author)} 著</span><span class="shelf-cover-title">${(entry.coverLines||[entry.title]).map(line=>`<span>${esc(line)}</span>`).join('')}</span><span class="shelf-cover-rule"></span></span><span class="book-tile-body"><strong>${esc(entry.title)}</strong><span class="book-tile-author">${esc(entry.author)} 著</span><span class="shelf-progress" aria-hidden="true"><span style="width:${percent}%"></span></span><span class="shelf-progress-label">${read?`已读 ${read} / ${total} 页`:'尚未开始'}<span>${percent}%</span></span></span></button>`;}).join('');
}
function showLibrary(){if(!book||!state)return;save();setView('library');closeToc();if($('#dialog').open)$('#dialog').close();if($('#graphDialog').open)$('#graphDialog').close();renderLibrary();window.scrollTo({top:0,behavior:'instant'});}
function openBook(id){const entry=window.READER_CATALOG.find(item=>item.id===id);if(!entry)return;if(id!==book.id){toast('这本书尚未完成接入。');return;}setView('reader');document.title=`随读 · ${entry.title}`;window.scrollTo({top:0,behavior:'instant'});}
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
 $('#bookTitle').textContent=book.title;$('#bookAuthor').textContent=book.author+' 著';
 $('#chapterTitle').textContent=currentChapter()?.title||book.title;
 renderPosition();
 const chapterLabel=(currentChapter()?.title||'').replace(/\s/g,'');
 $('#text').innerHTML=book.pages[state.page-1].map(b=>b.heading?(b.text.replace(/\s/g,'')===chapterLabel?'':`<h3>${esc(b.text)}</h3>`):`<p>${annotate(b.text)}</p>`).join('');
 $('#pageLabel').textContent=`阅读页 ${state.page} / ${book.pages.length}`;
 $('#prev').disabled=state.page===1;$('#next').disabled=state.page===book.pages.length;
 $('#toc').innerHTML=book.chapters.map((c,i)=>`<button data-chapter="${i}" ${c.page>state.read+1?'disabled':''} class="${c===currentChapter()?'active':''} ${c.page>state.read+1?'locked':''}">${c.page<=state.read+1?esc(c.title):`未读部分 ${i+1} · 尚未展开`}</button>`).join('');
 if(!$('#tocPanel').hidden)$('#toc .active')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
 document.documentElement.style.setProperty('--reading-size',`${state.size}px`);document.body.classList.toggle('night',state.night);
}
function readLimit(){return ReaderCore.knowledgeRead(state,book.pages.length);}
function introduction(person){return person.intro.length?person.intro.map(f=>f.text).join(''):'书中已出现的人物。目前读到的内容还不足以介绍其身份与经历。';}
function profileEvidence(f){const proof=(f.evidence||[{page:f.page,text:f.needle}]).map(e=>`<div class="profile-proof"><small>第 ${e.page} 阅读页</small><p>“${esc(e.text)}”</p><button data-goto="${e.page}">回到原文</button></div>`).join('');const sources=(f.sources||[]).filter(s=>/^https:\/\//.test(s.url));return proof+(sources.length?`<details class="profile-web-sources"><summary>网络核对资料（全文可能含未读信息）</summary>${sources.map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></p><p class="help">${esc(s.scope||f.verification||'')}</p>`).join('')}</details>`:'');}
function profilePassages(person){
 const entries=(items,reference=false)=>items.map(p=>{const sentence=(p.text.match(/[^。！？]+[。！？]*/g)||[p.text]).find(s=>person.aliases.some(a=>s.includes(a)))||p.text;const preview=sentence.slice(0,65)+(sentence.length>65?'…':'');return '<details class="chronicle-entry"><summary><small>第 '+p.page+' 阅读页'+(p.context?' · 同段续文':'')+(reference?' · '+esc(p.kind):'')+'</small><span>“'+esc(preview)+'”</span></summary><p>'+esc(p.text)+'</p><button data-goto="'+p.page+'">回到原文</button></details>';}).join('');
 return (person.passages.length?'<section class="profile-chronicle"><h3>逐页事迹与记述</h3><p class="help">以下为已读正文的记述索引，保留作者评价与引述的语境。</p>'+entries(person.passages)+'</section>':'')+(person.references.length?'<details class="profile-references"><summary>注释与附录中的提及 · '+person.references.length+' 条</summary>'+entries(person.references,true)+'</details>':'');
}

function renderPeople(){
 const people=ReaderCore.atProgress(index,readLimit(),$('#personSearch').value.trim()).people;
 $('#people').innerHTML=people.length?people.sort((a,b)=>a.first-b.first).map(e=>`<article class="person-card"><button class="card-toggle" data-person="${e.id}" aria-label="翻转${esc(e.name)}的人物卡" aria-pressed="false"><span class="card-inner"><span class="card-front"><span class="monogram">${esc(e.name[0])}</span><span><span class="card-name">${esc(e.name)}</span><span class="card-meta">第 ${e.first} 阅读页初见</span></span><span class="flip-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M3 12a9 9 0 1 0 9-9c-2.6 0-5 1.1-6.7 2.8L3 8M3 3v5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span><span class="card-back"><b>${esc(e.name)}</b><span class="card-biography">${e.intro.length?e.intro.map(f=>`<span class="card-fact">${f.title?`<strong>${esc(f.title)}</strong>`:''}${esc(f.text)}</span>`).join(''):esc(introduction(e))}</span><small>${state.spoilers?`仅据前 ${state.read} 阅读页`:'全书人物介绍'}</small></span></span></button><div class="card-reading-details">${e.intro.length?`<details class="card-evidence"><summary>介绍的原文依据</summary>${e.intro.map(f=>`<div class="card-evidence-entry">${f.title?`<strong>${esc(f.title)}</strong>`:''}${profileEvidence(f)}</div>`).join('')}</details>`:''}${profilePassages(e)}</div></article>`).join(''):`<div class="empty"><strong>${state.read?'没有匹配的已读人物':'故事还未展开'}</strong>${state.read?'换个名字试试。':'读到正文页尾后，人物会自动加入手记。'}</div>`;
}
function personModal(id){
 const p=snapshot.people.find(e=>e.id===id);if(!p)return;
 modal(`<span class="eyebrow">${state.spoilers?`人物介绍 · 仅到第 ${state.read} 阅读页`:'人物介绍 · 全书范围'}</span><h2>${esc(p.name)}</h2><p class="help">${p.intro.length} 条概述 · ${p.passages.length} 段逐页记述</p><div class="profile-intro">${p.intro.length?p.intro.map(f=>`<article class="profile-event"><small>读至第 ${f.page} 页</small>${f.title?`<h3>${esc(f.title)}</h3>`:''}<p>${esc(f.text)}</p><details class="profile-evidence"><summary>原文依据</summary>${profileEvidence(f)}</details></article>`).join(''):`<p>${esc(introduction(p))}</p>`}</div>${profilePassages(p)}`);
}
function graphMarkup(large=false){
 const all=snapshot.people, edges=snapshot.edges,includeCo=$('#cooccurrence').checked;
 if(!all.length)return '<div class="empty"><strong>关系随阅读生长</strong>先读一页，再回来看看。</div>';
 const focused=ReaderCore.focusGraph(snapshot,graphFocus,includeCo),hub=focused.hub,nodes=focused.nodes,es=focused.edges;
 graphFocus=hub.id;
 const layout=GraphInteraction.initialLayout(nodes.map(n=>n.id),hub.id,large?'large':'small'),W=layout.width,H=layout.height,positions=layout.positions,mode=layout.mode;
 const labels=[];
 const paths=es.map((e,i)=>{
  const g=GraphInteraction.geometry(positions.get(e.a),positions.get(e.b),e.label,W,H,labels,[...positions.values()]);
  labels.push({...g,label:e.label,co:e.co});
  return `<path data-graph-edge="${i}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" data-label="${esc(e.label)}" d="${g.d}" class="relationship-line ${e.co?'co':''} ${e.origin==='web'?'web':''}"><title>${esc(e.label)}${e.origin==='web'?' · 网络背景关系':''}</title></path>`;
 }).join('');
 const labelMarkup=labels.map((l,i)=>`<g data-graph-label="${i}" class="relationship-label ${l.co?'co':''}"><rect x="${l.x-l.width/2}" y="${l.y-13}" width="${l.width}" height="26" rx="8"/><text x="${l.x}" y="${l.y}" dominant-baseline="central" text-anchor="middle">${esc(l.label)}</text></g>`).join('');
 const material='graph-material-'+(large?'large':'small');
 const defs=`<defs><linearGradient id="${material}-surface" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--graph-surface-top)"/><stop offset="1" style="stop-color:var(--graph-surface-bottom)"/></linearGradient><linearGradient id="${material}-focus" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--graph-primary-top)"/><stop offset="1" style="stop-color:var(--graph-primary-bottom)"/></linearGradient><filter id="${material}-shadow" x="-30%" y="-70%" width="160%" height="240%"><feDropShadow dx="3" dy="4" stdDeviation="3" flood-color="#3a3b36" flood-opacity=".32"/><feDropShadow dx="-2" dy="-2" stdDeviation="2" flood-color="#ffffff" flood-opacity=".8"/></filter></defs>`;
 const boxes=nodes.map(e=>{const p=positions.get(e.id),chars=[...e.name],lines=chars.length<=4?[e.name]:Array.from({length:Math.ceil(chars.length/3)},(_,i)=>chars.slice(i*3,i*3+3).join(''));return `<g class="graph-node ${e.id===hub.id?'focus':''}" transform="translate(${p.x} ${p.y})" data-x="${p.x}" data-y="${p.y}" tabindex="0" role="button" aria-label="${esc(e.name)}，可拖动，${e.id===hub.id?'点击查看人物介绍':'点击设为关系中心'}" data-node="${e.id}"><circle class="node-surface" r="40"/><text text-anchor="middle" dominant-baseline="central">${lines.map((line,i)=>`<tspan x="0" y="${(i-(lines.length-1)/2)*19}">${esc(line)}</tspan>`).join('')}</text></g>`;}).join('');
 return `<div class="focus-picker"><div class="focus-search" data-graph-search-wrap><label class="sr-only" for="graphPersonSearch">搜索关系中心</label><input id="graphPersonSearch" type="search" data-graph-search aria-label="搜索关系中心" placeholder="搜索人物，切换关系中心" autocomplete="off"><div class="graph-search-results" data-graph-results hidden></div></div></div><div class="graph-actions"><button class="quiet" data-reset-graph="${mode}">重置布局</button></div><svg data-layout="${mode}" data-world-width="${W}" data-world-height="${H}" class="graph-svg labelled-graph zoom-canvas" style="--graph-node-fill:url(#${material}-surface);--graph-focus-fill:url(#${material}-focus);--graph-node-shadow:url(#${material}-shadow)" viewBox="0 0 ${W} ${H}" aria-label="以${esc(hub.name)}为中心的可拖动缩放人物关系图">${defs}${paths}${labelMarkup}${boxes}</svg><p class="graph-legend">黑线：正文关系 · 蓝灰线：网络补充 · 虚线：同段提及</p>`;
}
function relationEvidence(e){
 const proof=e.origin==='web'?`<p class="help">核对日期：${esc(e.checkedAt)}。网络补充关系在对应人物和正文背景已读后显示。</p>`:(e.evidenceParts||[{page:e.page,text:e.evidence}]).map(p=>`<div class="profile-proof"><small>第 ${p.page} 阅读页</small><p>正文依据：“${esc(p.text)}”</p><button data-goto="${p.page}">回到原文</button></div>`).join('');
 return proof+(e.verification?`<p class="help">${esc(e.verification)}${e.verificationNote?'：'+esc(e.verificationNote):''}</p>`:'');
}
function renderGraph(){
 if(!$('#graphDialog').open)return;
 graphCleanup?.();$('#graphReadScope').textContent=state.spoilers?`已读至第 ${state.read} 页`:'全书关系';
 $('#graph').innerHTML=graphMarkup(true);
 const focused=ReaderCore.focusGraph(snapshot,graphFocus,$('#cooccurrence').checked);
 const sources=focused.edges.map(e=>{
  const a=snapshot.people.find(x=>x.id===e.a),b=snapshot.people.find(x=>x.id===e.b);
  return `<details class="edge-item"><summary>${esc(a.name)} · ${esc(b.name)}<br><small>${esc(e.label)} · ${e.origin==='web'?'网络背景关系':'已读正文关系'}</small></summary><p>${esc(e.explain||'两人在同一原文段落中被提及，不据此推断亲属或政治关系。')}</p>${relationEvidence(e)}${e.source?`<a class="source-link" href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">${esc(e.sourceTitle)}（外部全文可能含后续信息）</a>`:''}</details>`;
 }).join('');
 $('#edges').innerHTML=sources?`<details class="graph-sources"><summary>查阅当前人物的关系出处</summary>${sources}</details>`:'';
 graphCleanup=GraphInteraction.mount($('#graph svg'));
}
function availableWords(){
 return GLOSSARY.filter(([word])=>(GLOSSARY_META[word]?.pages||[]).some(page=>!state.spoilers||page<=state.read||page===state.page));
}
function renderWords(){const q=$('#wordSearch').value.trim(),words=availableWords().filter(w=>w[0].includes(q));$('#words').innerHTML=words.map(w=>`<div class="word-item"><h3>${esc(w[0])}<span class="pron">${esc(w[1])}</span></h3><p>${esc(w[2])}</p><button data-word="${esc(w[0])}">查看词语</button></div>`).join('')||'<div class="empty">尚无匹配的词语。</div>';}
function wordModal(word){
 const w=GLOSSARY.find(x=>x[0]===word);if(!w||!availableWords().some(x=>x[0]===word))return;
 modal(`<span class="eyebrow">字里行间 · ${esc(GLOSSARY_META[word]?.type||'词语')}</span><div class="word-definition"><h3>${esc(w[0])}<span class="pron">${esc(w[1])}</span></h3><p>${esc(w[2])}</p></div>`);
}
function renderPosition(){
 const range=$('#pageSeek');range.max=book.pages.length;range.value=state.page;
 range.style.setProperty('--seek-progress',`${(state.page-1)/Math.max(1,book.pages.length-1)*100}%`);
 range.setAttribute('aria-valuetext',`第 ${state.page} 页，共 ${book.pages.length} 页`);
 $('#pageSeekLabel').textContent=`第 ${state.page} / ${book.pages.length} 页`;
 $('#readStatus').textContent=state.page<=state.read?`已读至第 ${state.read} 页 · 已自动保存`:'阅读到页尾后自动保存';
 $('#heroPercent').textContent=Math.round(state.read/book.pages.length*100);$('#heroPages').textContent=`已读 ${state.read} / ${book.pages.length} 页`;
}
function renderCompanion(){snapshot=ReaderCore.atProgress(index,readLimit());$('#knownNote').textContent=state.spoilers?`已读 ${state.read} / ${book.pages.length} 页 · 已出现${snapshot.people.length}位人物`:`全书 · 已出现${snapshot.people.length}位人物`;const control=$('#spoilerToggle');control.checked=state.spoilers;control.setAttribute('aria-label',`防剧透：${state.spoilers?'已开启':'已关闭'}`);renderPeople();renderGraph();renderWords();}
function render(){cancelAutoRead();renderReader();renderCompanion();save();queueAutoRead();}
function cancelAutoRead(){clearTimeout(autoReadTimer);autoReadTimer=null;cancelAnimationFrame(autoReadFrame);autoReadFrame=null;}
function canAutoRead(){
 if(!book||!state||view!=='reader'||state.page<=state.read||document.visibilityState!=='visible'||$('#dialog').open||$('#graphDialog').open||$('#tocPanel').hidden===false)return false;
 const text=$('#text').getBoundingClientRect(),reader=$('#readerScroll').getBoundingClientRect();
 const top=Math.max(reader.top,0),bottom=Math.min(reader.bottom,window.innerHeight);
 return reader.width>0&&bottom>top&&text.bottom<=bottom-8&&text.bottom>=top;
}
function finishCurrentPage(){if(state.page<=state.read)return;state=ReaderCore.finishPage(state,book.pages.length);renderPosition();renderCompanion();save();}
function queueAutoRead(){cancelAutoRead();autoReadFrame=requestAnimationFrame(()=>{autoReadFrame=null;if(canAutoRead())autoReadTimer=setTimeout(()=>{autoReadTimer=null;if(canAutoRead())finishCurrentPage();},1000);});}
function closeToc(){$('#tocPanel').hidden=true;$('#tocToggle').setAttribute('aria-expanded','false');}
function resumeReading(){$('#chapterTitle').scrollIntoView?.({block:'start',behavior:'instant'});queueAutoRead();}
function go(page,{seek=false}={}){cancelAutoRead();closeToc();state=seek?ReaderCore.seekState(state,page,book.pages.length):ReaderCore.normalizeState({...state,page},book.pages.length);close();if($('#graphDialog').open)$('#graphDialog').close();setView('reader');render();$('#readerScroll').scrollTop=0;window.scrollTo({top:0,behavior:'instant'});resumeReading();}
function setPanel(p){panel=p;$$('.panel-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.panel===p));['people','graph','words'].forEach(k=>$(`#${k}Panel`).hidden=k!==p);if(p==='graph')openLargeGraph();}
function setView(v){view=v;const home=v==='library';$('#app').dataset.screen=home?'library':'book';$('#library').hidden=!home;$('.workspace').hidden=home;$('.mobile-tabs').hidden=home;$('.spoiler-control').hidden=home;$('.workspace').dataset.view=v;$$('.mobile-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));document.title=home?'随读':`随读 · ${book.title}`;if(v!=='reader'&&!home)setPanel(v);if(v==='reader')queueAutoRead();else cancelAutoRead();}

function settings(){modal(`<span class="eyebrow">按自己的节奏</span><h2>阅读设置</h2><div class="form-row"><label for="fontSize">正文字号</label><select id="fontSize">${[16,18,20,22,24,26,28].map(n=>`<option value="${n}" ${state.size===n?'selected':''}>${n} px</option>`).join('')}</select></div><div class="form-row"><label class="settings-night-control"><span class="switch-name">深色阅读</span><input id="night" type="checkbox" role="switch" aria-label="深色阅读" ${state.night?'checked':''}><span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span></label></div><p class="help">修改后立即生效并自动保存，不会改变阅读页或解锁范围。进度保存在当前浏览器。</p>`);$('#fontSize').onchange=e=>{state.size=Number(e.target.value);document.documentElement.style.setProperty('--reading-size',`${state.size}px`);save();};$('#night').onchange=e=>{state.night=e.target.checked;document.body.classList.toggle('night',state.night);save();};}
function bind(){
 $('#librarySearch').oninput=renderLibrary;
 $('.brand').onclick=e=>{e.preventDefault();showLibrary();};
 document.addEventListener('click',e=>{const tile=e.target.closest('[data-open-book]');if(tile)openBook(tile.dataset.openBook);});
 $('#closeDialog').onclick=close;$('#dialog').addEventListener('close',queueAutoRead);$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog')){const r=$('#dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 $('#settingsBtn').onclick=settings;

 document.addEventListener('click',e=>{if(!$('#tocPanel').hidden&&!e.target.closest?.('#tocPanel,#tocToggle')){closeToc();queueAutoRead();}});
 $('#tocToggle').onclick=()=>{const open=$('#tocPanel').hidden;$('#tocPanel').hidden=!open;$('#tocToggle').setAttribute('aria-expanded',String(open));if(open)$('#toc .active')?.scrollIntoView?.({block:'nearest',inline:'nearest'});queueAutoRead();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#tocPanel').hidden&&e.target.closest?.('#readingNav')){closeToc();$('#tocToggle').focus?.();queueAutoRead();}});
 $('#spoilerToggle').onchange=e=>{state.spoilers=e.target.checked;renderCompanion();save();};
 $('#prev').onclick=()=>go(state.page-1);$('#next').onclick=()=>{finishCurrentPage();go(state.page+1);};
 $('#personSearch').oninput=renderPeople;$('#wordSearch').oninput=renderWords;$('#cooccurrence').onchange=renderGraph;
 $('#pageSeek').oninput=e=>{cancelAutoRead();const page=Number(e.target.value);$('#pageSeekLabel').textContent=`第 ${page} / ${book.pages.length} 页`;e.target.style.setProperty('--seek-progress',`${(page-1)/Math.max(1,book.pages.length-1)*100}%`);};
 $('#pageSeek').onchange=e=>go(Number(e.target.value),{seek:true});
 $('#readerScroll').addEventListener('scroll',queueAutoRead,{passive:true});window.addEventListener('scroll',queueAutoRead,{passive:true});window.addEventListener('resize',queueAutoRead);document.addEventListener('visibilitychange',queueAutoRead);
 $('#closeGraph').onclick=()=>$('#graphDialog').close();
 $('#graphDialog').addEventListener('close',()=>{graphCleanup?.();graphCleanup=null;document.body.classList.remove('graph-open');if(view==='graph')setView('people');else if(panel==='graph')setPanel('people');queueAutoRead();});
 document.addEventListener('click',e=>{const b=e.target.closest('button,[data-node]');if(!b)return;if(b.dataset.word)wordModal(b.dataset.word);if(b.dataset.person){const card=b.closest('.person-card');card.classList.toggle('flipped');b.setAttribute('aria-pressed',card.classList.contains('flipped'));}if(b.dataset.node)activateGraphNode(b.dataset.node);if(b.dataset.goto)go(Number(b.dataset.goto));if(b.dataset.panel)setPanel(b.dataset.panel);if(b.dataset.view){setView(b.dataset.view);window.scrollTo({top:0,behavior:'instant'});}if(b.dataset.chapter!==undefined)go(book.chapters[Number(b.dataset.chapter)].page);});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.node){e.preventDefault();if(!e.repeat)activateGraphNode(e.target.dataset.node);}});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-reset-graph]');if(!b)return;GraphInteraction.reset(b.dataset.resetGraph);renderGraph();});
 document.addEventListener('input',e=>{if(e.target.matches('[data-graph-search]'))searchGraph(e.target);});
 document.addEventListener('focusin',e=>{if(e.target.matches('[data-graph-search]'))searchGraph(e.target);});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-focus-person]');if(b)setGraphFocus(b.dataset.focusPerson);if(!e.target.closest('[data-graph-search-wrap]'))$$('[data-graph-results]').forEach(r=>r.hidden=true);});
 document.addEventListener('keydown',e=>{if(e.target.matches('[data-graph-search]')){const result=e.target.closest('[data-graph-search-wrap]').querySelector('[data-graph-results]');if(e.key==='Escape')result.hidden=true;if(e.key==='ArrowDown'){result.querySelector('button')?.focus();e.preventDefault();}if(e.key==='Enter'){const b=result.querySelector('button');if(b)setGraphFocus(b.dataset.focusPerson);e.preventDefault();}}else if(e.target.matches('[data-focus-person]')&&(e.key==='ArrowDown'||e.key==='ArrowUp')){(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling)?.focus();e.preventDefault();}});
}
function searchGraph(input){const results=input.closest('[data-graph-search-wrap]').querySelector('[data-graph-results]'),q=input.value.trim();const people=snapshot.people.filter(p=>p.name.includes(q)||p.aliases.some(a=>a.includes(q)));results.innerHTML=people.map(p=>`<button data-focus-person="${p.id}">${esc(p.name)}</button>`).join('')||'<p>没有匹配的已读人物</p>';results.hidden=false;}
function activateGraphNode(id){if(!snapshot.people.some(p=>p.id===id))return;if(id===graphFocus)personModal(id);else setGraphFocus(id);}
function setGraphFocus(id){if(!snapshot.people.some(p=>p.id===id))return;graphFocus=id;renderGraph();}
function openLargeGraph(){cancelAutoRead();if(!$('#graphDialog').open)$('#graphDialog').showModal();document.body.classList.add('graph-open');renderGraph();}

async function init(){try{const r=await fetch('book.json');if(!r.ok)throw Error('加载失败');book=await r.json();index=ReaderCore.createIndex(book,RELATIONS,PROFILES,WEB_RELATIONS);let previous={};try{previous=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}state=ReaderCore.normalizeState(previous,book.pages.length);bind();setView('library');setPanel('people');render();renderLibrary();$('#loading').hidden=true;$('#app').hidden=false;}catch(e){$('#loading').innerHTML='书页暂时未能打开。<button onclick="location.reload()">重新加载</button>';console.error(e);}}
init();



