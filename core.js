(function(root){
function createIndex(book,relations,profiles=[],webRelations=[]){
 const aliases={wanli:['万历','神宗'],rensheng:['仁圣太后'],changluo:['常洛'],changxun:['常洵'],taizu:['洪武皇帝','太祖洪武'],chengzu:['永乐皇帝'],li:['李卓吾','李温陵']};
 const people=book.entities.map(e=>({...e,name:({taizu:'洪武皇帝',chengzu:'永乐皇帝'})[e.id]||e.name,aliases:[...new Set([...e.aliases,...(aliases[e.id]||[])])],first:Infinity,records:[],passages:[],references:[]}));
 const co=new Map();
 const sourceBlocks=[];
 let inNotes=false;
 book.pages.forEach((blocks,i)=>blocks.forEach(block=>{
  const text=block.text,found=people.filter(e=>e.aliases.some(a=>text.includes(a)));
  if(block.heading&&/^第[一二三四五六七]章/.test(text))inNotes=false;
  if(text==='【注释】')inNotes=true;
  const narrative=!inNotes&&!block.heading&&block.chapter<7&&text.length>=8&&!/像$/.test(text)&&!/^(?:\[\d+\]|\*|【)/.test(text);
  const source={text,page:i+1,original:block.original};if(narrative)sourceBlocks.push(source);
  found.forEach(e=>{e.first=Math.min(e.first,i+1);if(!block.heading&&!(text.length<20&&/像$/.test(text))){
   if(narrative&&!e.passages.some(p=>p.text===text))e.passages.push({...source});
   if(!narrative&&text.length>=8&&!e.references.some(p=>p.text===text))e.references.push({...source,kind:block.chapter<7?'章末注释':'附录及其他材料'});
   const sentences=text.match(/[^。！？]+[。！？]*/g)||[text];
   sentences.forEach(s=>{if(e.aliases.some(a=>s.includes(a))&&!e.records.some(r=>r.text===s))e.records.push({text:s,page:i+1,action:/[令授封罚任罢赐命召谏奏请拒教诏派死杀迁贬退创学劾写修率作行给支荐责主张]/.test(s)});});
  }});
  if(!block.heading)for(let x=0;x<found.length;x++)for(let y=x+1;y<found.length;y++){
   let a=found[x].id,b=found[y].id,key=[a,b].sort().join('|');
   if(!co.has(key))co.set(key,{a,b,label:'同段提及',page:i+1,evidence:text,co:true});
  }
 }));
 for(const e of people){
  const groups=new Map();for(const p of e.passages)if(p.original!==undefined)groups.set(p.original,Math.min(groups.get(p.original)||Infinity,p.page));
  for(const part of sourceBlocks)if(groups.has(part.original)&&!e.passages.some(p=>p.text===part.text))e.passages.push({...part,context:true,unlockPage:Math.max(part.page,groups.get(part.original))});
  e.passages.sort((a,b)=>a.page-b.page);
 }
 const edges=relations.map(r=>{
  const evidenceParts=(r.needles||[r.needle]).map(text=>({text,page:book.pages.findIndex(p=>p.some(b=>b.text.includes(text)))+1}));
  const a=people.find(p=>p.id===r.a),b=people.find(p=>p.id===r.b);
  return {...r,origin:'book',page:Math.max(a?.first??Infinity,b?.first??Infinity,...evidenceParts.map(e=>e.page||Infinity)),evidence:r.needle||evidenceParts[0]?.text,evidenceParts};
 });
 for(const r of webRelations){const a=people.find(p=>p.id===r.a),b=people.find(p=>p.id===r.b),p=r.unlockNeedle?book.pages.findIndex(page=>page.some(t=>t.text.includes(r.unlockNeedle)))+1:0;if(a&&b)edges.push({...r,page:Math.max(a.first,b.first,r.unlockNeedle?(p||Infinity):0),evidence:r.explain});}
 const facts=profiles.map(f=>{
  const evidence=(f.needles||[f.needle]).map(text=>({text,page:book.pages.findIndex(p=>p.some(b=>b.text.includes(text)))+1}));
  return {...f,evidence,page:Math.max(...evidence.map(e=>e.page||Infinity))};
 });
 return {people,edges,co:[...co.values()],facts};
}
function atProgress(index,read,query=''){
 const people=index.people.filter(e=>e.first<=read).map(e=>({...e,records:e.records.filter(r=>r.page<=read),passages:e.passages.filter(p=>(p.unlockPage||p.page)<=read),references:e.references.filter(p=>p.page<=read),intro:(index.facts||[]).filter(f=>f.id===e.id&&f.page<=read).sort((a,b)=>a.page-b.page)}));
 const ids=new Set(people.map(e=>e.id));
 const valid=e=>e.page<=read&&ids.has(e.a)&&ids.has(e.b);
 return {people:people.filter(e=>e.name.includes(query)||e.aliases.some(a=>a.includes(query))),edges:index.edges.filter(valid),co:index.co.filter(valid)};
}
function normalizeState(input,total){const clamp=(x,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(x))?Math.floor(Number(x)):min));return {read:clamp(input?.read??0,0,total),page:clamp(input?.page??1,1,total),size:clamp(input?.size??20,16,28),night:input?.night===true,spoilers:input?.spoilers!==false};}
function knowledgeRead(input,total){const state=normalizeState(input,total);return state.spoilers?state.read:total;}
function focusGraph(snapshot,focusId,includeCo=false){
 const hub=snapshot.people.find(p=>p.id===focusId)||snapshot.people[0];if(!hub)return {hub:null,nodes:[],edges:[]};
 const seen=new Set(),edges=[];
 for(const e of [...snapshot.edges,...(includeCo?snapshot.co:[])]){if(e.a!==hub.id&&e.b!==hub.id)continue;const key=[e.a,e.b].sort().join('|');if(seen.has(key))continue;seen.add(key);edges.push(e);}
 const ids=new Set([hub.id,...edges.flatMap(e=>[e.a,e.b])]);
 return {hub,nodes:[hub,...snapshot.people.filter(p=>p.id!==hub.id&&ids.has(p.id))],edges};
}
function seekState(input,page,total){const next=normalizeState({...input,page},total);return {...next,read:next.page-1};}
function finishPage(input,total){const next=normalizeState(input,total);return {...next,read:Math.max(next.read,next.page)};}
const api={createIndex,atProgress,normalizeState,knowledgeRead,focusGraph,seekState,finishPage};if(typeof module==='object'&&module.exports)module.exports=api;root.ReaderCore=api;
})(typeof globalThis==='object'?globalThis:this);
