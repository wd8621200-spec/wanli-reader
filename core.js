(function(root){
function createIndex(book,relations,profiles=[],webRelations=[]){
 const people=book.entities.map(e=>({...e,first:Infinity,records:[]}));
 const co=new Map();
 book.pages.forEach((blocks,i)=>blocks.forEach(block=>{
  const text=block.text,found=people.filter(e=>e.aliases.some(a=>text.includes(a)));
  found.forEach(e=>{e.first=Math.min(e.first,i+1);if(!block.heading&&!(text.length<20&&/像$/.test(text))){
   const sentences=text.match(/[^。！？]+[。！？]*/g)||[text];
   sentences.forEach(s=>{if(e.aliases.some(a=>s.includes(a))&&!e.records.some(r=>r.text===s))e.records.push({text:s,page:i+1,action:/[令授封罚任罢赐命召谏奏请拒教诏派死杀迁贬退创学劾写修率作行给支荐责主张]/.test(s)});});
  }});
  if(!block.heading)for(let x=0;x<found.length;x++)for(let y=x+1;y<found.length;y++){
   let a=found[x].id,b=found[y].id,key=[a,b].sort().join('|');
   if(!co.has(key))co.set(key,{a,b,label:'同段提及',page:i+1,evidence:text,co:true});
  }
 }));
 const edges=relations.map(r=>{const pi=book.pages.findIndex(p=>p.some(b=>b.text.includes(r.needle)));return {...r,origin:'book',page:pi<0?Infinity:pi+1,evidence:r.needle};});
 for(const r of webRelations){const a=people.find(p=>p.id===r.a),b=people.find(p=>p.id===r.b),p=r.unlockNeedle?book.pages.findIndex(page=>page.some(t=>t.text.includes(r.unlockNeedle)))+1:0;if(a&&b)edges.push({...r,page:Math.max(a.first,b.first,r.unlockNeedle?(p||Infinity):0),evidence:r.explain});}
 const facts=profiles.map(f=>({...f,page:book.pages.findIndex(p=>p.some(b=>b.text.includes(f.needle)))+1})).map(f=>({...f,page:f.page||Infinity}));
 return {people,edges,co:[...co.values()],facts};
}
function atProgress(index,read,query=''){
 const people=index.people.filter(e=>e.first<=read).map(e=>({...e,records:e.records.filter(r=>r.page<=read),intro:(index.facts||[]).filter(f=>f.id===e.id&&f.page<=read).sort((a,b)=>a.page-b.page)}));
 const ids=new Set(people.map(e=>e.id));
 const valid=e=>e.page<=read&&ids.has(e.a)&&ids.has(e.b);
 return {people:people.filter(e=>e.name.includes(query)||e.aliases.some(a=>a.includes(query))),edges:index.edges.filter(valid),co:index.co.filter(valid)};
}
function normalizeState(input,total){const clamp=(x,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(x))?Math.floor(Number(x)):min));return {read:clamp(input?.read??0,0,total),page:clamp(input?.page??1,1,total),size:clamp(input?.size??20,16,28),night:input?.night===true};}
function focusGraph(snapshot,focusId,includeCo=false){
 const hub=snapshot.people.find(p=>p.id===focusId)||snapshot.people[0];if(!hub)return {hub:null,nodes:[],edges:[]};
 const seen=new Set(),edges=[];
 for(const e of [...snapshot.edges,...(includeCo?snapshot.co:[])]){if(e.a!==hub.id&&e.b!==hub.id)continue;const key=[e.a,e.b].sort().join('|');if(seen.has(key))continue;seen.add(key);edges.push(e);}
 const ids=new Set([hub.id,...edges.flatMap(e=>[e.a,e.b])]);
 return {hub,nodes:[hub,...snapshot.people.filter(p=>p.id!==hub.id&&ids.has(p.id))],edges};
}
const api={createIndex,atProgress,normalizeState,focusGraph};if(typeof module==='object'&&module.exports)module.exports=api;root.ReaderCore=api;
})(typeof globalThis==='object'?globalThis:this);
