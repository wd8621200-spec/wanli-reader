(function(root){
 const KEY='wanli-graph-layout-v1',mounted=new WeakSet();
 const NODE_RADIUS=40;
 const clamp=(p,w,h)=>({x:Math.max(46,Math.min(w-46,p.x)),y:Math.max(46,Math.min(h-46,p.y))});
 function radialLayout(ids,hub){
  const rest=[...new Set(ids)].filter(id=>id!==hub),radius=rest.length?Math.max(142,Math.ceil(rest.length*118/(2*Math.PI))):0;
  const size=radius?radius*2+144:220,center=size/2,positions=new Map([[hub,{x:center,y:center}]]);
  rest.forEach((id,i)=>{const angle=-Math.PI/2+i*2*Math.PI/rest.length;positions.set(id,{x:center+Math.cos(angle)*radius,y:center+Math.sin(angle)*radius});});
  return {width:size,height:size,positions};
 }
 function read(mode){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');return saved[mode]||{};}catch{return {};}}
 function initialLayout(ids,hub,variant='large'){
  const layout=radialLayout(ids,hub),members=[...layout.positions.keys()].sort();
  // Old hub-only keys mixed coordinates from different ring sizes as more people unlocked.
  const mode=variant+':circle-v2:'+hub+':'+members.join(','),saved=read(mode);
  const restored=members.every(id=>Number.isFinite(saved[id]?.x)&&Number.isFinite(saved[id]?.y));
  if(restored)for(const id of members)layout.positions.set(id,{x:saved[id].x,y:saved[id].y});
  return {...layout,mode,restored};
 }
 function write(mode,positions){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');saved[mode]=positions;localStorage.setItem(KEY,JSON.stringify(saved));}catch{}}
 function reset(mode){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');delete saved[mode];localStorage.setItem(KEY,JSON.stringify(saved));}catch{}}
 function geometry(a,b,label,w,h,occupied=[],obstacles=[]){
  const boundary=(p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,t=Math.min(NODE_RADIUS/(Math.hypot(dx,dy)||.001),.45);return {x:p.x+dx*t,y:p.y+dy*t};};
  const s=boundary(a,b),e=boundary(b,a),width=label.length*14+18;
  const dx=e.x-s.x,dy=e.y-s.y;
  let best=null;
  for(const fraction of [.55,.72,.4,.83,.3,.9,.2]){
   const x=s.x+dx*fraction,y=s.y+dy*fraction;
   const collisions=occupied.filter(l=>Math.abs(l.x-x)<(l.width+width)/2+6&&Math.abs(l.y-y)<30).length+obstacles.filter(n=>Math.hypot(Math.max(0,Math.abs(n.x-x)-width/2),Math.max(0,Math.abs(n.y-y)-13))<NODE_RADIUS+6).length;
   const inWorld=[a,b].every(p=>p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h),outside=inWorld&&(x-width/2<4||x+width/2>w-4||y<16||y>h-16);
   const score=collisions*10000+Number(outside)*20000+Math.abs(fraction-.55)*100;
   if(!best||score<best.score)best={x,y,score};
  }
  const {x,y}=best;
  // Keep every edge straight. Only move its label along the segment.
  return {d:`M ${s.x} ${s.y} L ${e.x} ${e.y}`,x,y,width};
 }
 function moveNode(origin,start,current){return {x:origin.x+current.x-start.x,y:origin.y+current.y-start.y};}
 function mount(svg){
  if(!svg||mounted.has(svg))return;mounted.add(svg);
  const w=Number(svg.dataset.worldWidth),h=Number(svg.dataset.worldHeight),mode=svg.dataset.layout;
  const nodes=new Map([...svg.querySelectorAll('.graph-node')].map(n=>[n.dataset.node,{el:n,x:Number(n.dataset.x),y:Number(n.dataset.y)}]));
  const listeners=[],pointers=new Map();let drag=null,pan=null,pinch=null,suppressUntil=0,interacted=false;
  function fitted(bounds){const positions=[...nodes.values()],left=Math.min(0,...positions.map(n=>n.x-64)),right=Math.max(w,...positions.map(n=>n.x+64)),top=Math.min(0,...positions.map(n=>n.y-64)),bottom=Math.max(h,...positions.map(n=>n.y+64)),ratio=(bounds.width||1)/(bounds.height||1),width=Math.max(right-left,(bottom-top)*ratio),height=width/ratio;return {x:(left+right-width)/2,y:(top+bottom-height)/2,width,height};}
  let rect=svg.getBoundingClientRect(),view=fitted(rect),base=view.width;
  function on(type,handler,options){svg.addEventListener(type,handler,options);listeners.push([type,handler,options]);}
  function camera(next){view=next;svg.setAttribute('viewBox',`${view.x} ${view.y} ${view.width} ${view.height}`);svg.dataset.zoom=String(base/view.width);}
  function point(e){const m=svg.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):null;}
  function redraw(){
   nodes.forEach(n=>{n.el.setAttribute('transform',`translate(${n.x} ${n.y})`);n.el.dataset.x=n.x;n.el.dataset.y=n.y;});
   const occupied=[];
   svg.querySelectorAll('[data-graph-edge]').forEach(path=>{
    const a=nodes.get(path.dataset.a),b=nodes.get(path.dataset.b);if(!a||!b)return;
    const g=geometry(a,b,path.dataset.label,w,h,occupied,[...nodes.values()]);occupied.push(g);path.setAttribute('d',g.d);
    const label=svg.querySelector(`[data-graph-label="${path.dataset.graphEdge}"]`);if(!label)return;
    const r=label.querySelector('rect'),t=label.querySelector('text');r.setAttribute('x',g.x-g.width/2);r.setAttribute('y',g.y-13);t.setAttribute('x',g.x);t.setAttribute('y',g.y);
   });
  }
  function persist(){const saved=read(mode);nodes.forEach((n,id)=>saved[id]={x:n.x,y:n.y});write(mode,saved);}
  function capture(id){try{svg.setPointerCapture(id);}catch{}}
  function release(id){if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);}
  function cancel(){if(drag?.moved)persist();drag?.n.el.classList.remove('dragging');drag=pan=pinch=null;const ids=[...pointers.keys()];pointers.clear();ids.forEach(release);svg.classList.remove('panning');}
  on('pointerdown',e=>{
   if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size>=2){drag?.n.el.classList.remove('dragging');if(drag?.moved)persist();drag=null;pan=null;pinch={view:{...view},points:[...pointers.values()].slice(0,2),rect:svg.getBoundingClientRect()};pointers.forEach((_,id)=>capture(id));suppressUntil=performance.now()+600;e.preventDefault();return;}
   const target=e.target.closest('.graph-node'),p=point(e);
   if(target&&p){const n=nodes.get(target.dataset.node);drag={id:e.pointerId,n,start:p,origin:{x:n.x,y:n.y},clientX:e.clientX,clientY:e.clientY,moved:false};}
   else pan={id:e.pointerId,x:e.clientX,y:e.clientY,view:{...view},rect:svg.getBoundingClientRect(),moved:false};
  });
  on('pointermove',e=>{
   if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pinch&&pointers.size>=2){interacted=true;camera(root.GraphInteraction.pinchView(pinch.view,pinch.points,[...pointers.values()].slice(0,2),pinch.rect,base));suppressUntil=performance.now()+600;e.preventDefault();return;}
   if(drag?.id===e.pointerId){
    if(!drag.moved&&Math.hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)>5){drag.moved=true;interacted=true;capture(e.pointerId);drag.n.el.classList.add('dragging');}
    if(!drag.moved)return;const p=point(e);if(!p)return;Object.assign(drag.n,moveNode(drag.origin,drag.start,p));redraw();e.preventDefault();return;
   }
   if(pan?.id===e.pointerId){
    if(!pan.moved&&Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>5){pan.moved=true;interacted=true;capture(e.pointerId);svg.classList.add('panning');}
    if(!pan.moved)return;camera({...pan.view,x:pan.view.x-(e.clientX-pan.x)/pan.rect.width*pan.view.width,y:pan.view.y-(e.clientY-pan.y)/pan.rect.height*pan.view.height});e.preventDefault();
   }
  });
  function end(e){
   if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
   if(drag?.id===e.pointerId){drag.n.el.classList.remove('dragging');if(drag.moved){persist();suppressUntil=performance.now()+600;}drag=null;}
   if(pan?.id===e.pointerId){if(pan.moved)suppressUntil=performance.now()+600;pan=null;svg.classList.remove('panning');}
   if(pinch){pinch=null;suppressUntil=performance.now()+600;const left=[...pointers.entries()][0];pan=left?{id:left[0],x:left[1].x,y:left[1].y,view:{...view},rect:svg.getBoundingClientRect(),moved:false}:null;}
   release(e.pointerId);
  }
  on('pointerup',end);on('pointercancel',end);on('lostpointercapture',end);
  on('wheel',e=>{const p=point(e);if(!p)return;e.preventDefault();cancel();interacted=true;const delta=e.deltaY*(e.deltaMode===1?16:1);camera(root.GraphInteraction.zoomView(view,Math.exp(Math.max(-300,Math.min(300,delta))*.002),p,base));},{passive:false});
  on('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  on('keydown',e=>{const target=e.target.closest('.graph-node'),delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!target||!delta)return;interacted=true;const n=nodes.get(target.dataset.node),step=e.shiftKey?25:10;n.x+=delta[0]*step;n.y+=delta[1]*step;redraw();persist();e.preventDefault();e.stopPropagation();});
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!svg.isConnected){resize.disconnect();return;}const next=svg.getBoundingClientRect();if(!next.width||!next.height||Math.abs(next.width-rect.width)<.5&&Math.abs(next.height-rect.height)<.5)return;cancel();if(!interacted){const fit=fitted(next);base=fit.width;camera(fit);}else{const width=view.width*next.width/rect.width,height=width*next.height/next.width;camera({x:view.x+(view.width-width)/2,y:view.y+(view.height-height)/2,width,height});}rect=next;}):null;
  resize?.observe(svg);camera(view);redraw();
  return ()=>{cancel();resize?.disconnect();listeners.forEach(([type,handler,options])=>svg.removeEventListener(type,handler,options));mounted.delete(svg);};
 }
 const api={clamp,radialLayout,initialLayout,geometry,read,reset,mount,moveNode};if(typeof module==='object'&&module.exports)module.exports=api;root.GraphInteraction=api;
})(typeof globalThis==='object'?globalThis:this);
