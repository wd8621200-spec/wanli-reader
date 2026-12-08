(function(root){
 const KEY='wanli-graph-layout-v1',mounted=new WeakSet();
 const clamp=(p,w,h)=>({x:Math.max(53,Math.min(w-53,p.x)),y:Math.max(25,Math.min(h-25,p.y))});
 function radialLayout(ids,hub){
  const rest=[...new Set(ids)].filter(id=>id!==hub),radius=rest.length?Math.max(142,Math.ceil(rest.length*118/(2*Math.PI))):0;
  const size=radius?radius*2+144:300,center=size/2,positions=new Map([[hub,{x:center,y:center}]]);
  rest.forEach((id,i)=>{const angle=-Math.PI/2+i*2*Math.PI/rest.length;positions.set(id,{x:center+Math.cos(angle)*radius,y:center+Math.sin(angle)*radius});});
  return {width:size,height:size,positions};
 }
 function read(mode){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');return saved[mode]||{};}catch{return {};}}
 function write(mode,positions){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');saved[mode]=positions;localStorage.setItem(KEY,JSON.stringify(saved));}catch{}}
 function reset(mode){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');delete saved[mode];localStorage.setItem(KEY,JSON.stringify(saved));}catch{}}
 function geometry(a,b,label,w,h,occupied=[],obstacles=[]){
  const boundary=(p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,t=Math.min(49/(Math.abs(dx)||.001),20/(Math.abs(dy)||.001),.45);return {x:p.x+dx*t,y:p.y+dy*t};};
  const s=boundary(a,b),e=boundary(b,a),width=label.length*14+18;
  const dx=e.x-s.x,dy=e.y-s.y;
  let best=null;
  for(const fraction of [.55,.72,.4,.83,.3,.9,.2]){
   const x=s.x+dx*fraction,y=s.y+dy*fraction;
   const collisions=occupied.filter(l=>Math.abs(l.x-x)<(l.width+width)/2+6&&Math.abs(l.y-y)<30).length+obstacles.filter(n=>Math.abs(n.x-x)<49+width/2+7&&Math.abs(n.y-y)<38).length;
   const outside=x-width/2<4||x+width/2>w-4||y<16||y>h-16;
   const score=collisions*10000+Number(outside)*20000+Math.abs(fraction-.55)*100;
   if(!best||score<best.score)best={x,y,score};
  }
  const {x,y}=best;
  // Keep every edge straight. Only move its label along the segment.
  return {d:`M ${s.x} ${s.y} L ${e.x} ${e.y}`,x,y,width};
 }
 function mount(svg){
  if(!svg||mounted.has(svg))return;mounted.add(svg);
  const box=svg.viewBox.baseVal,w=Number(svg.dataset.worldWidth)||box.width,h=Number(svg.dataset.worldHeight)||box.height,mode=svg.dataset.layout;
  const nodes=new Map([...svg.querySelectorAll('.graph-node')].map(n=>[n.dataset.node,{el:n,x:Number(n.dataset.x),y:Number(n.dataset.y)}]));
  let drag=null,suppressUntil=0;
  function redraw(){
   nodes.forEach(n=>{n.el.setAttribute('transform',`translate(${n.x} ${n.y})`);n.el.dataset.x=n.x;n.el.dataset.y=n.y;});
   const occupied=[];
   svg.querySelectorAll('[data-graph-edge]').forEach(path=>{
    const a=nodes.get(path.dataset.a),b=nodes.get(path.dataset.b);if(!a||!b)return;
    const g=geometry(a,b,path.dataset.label,w,h,occupied,[...nodes.values()]);occupied.push(g);path.setAttribute('d',g.d);
    const label=svg.querySelector(`[data-graph-label="${path.dataset.graphEdge}"]`);if(!label)return;
    const r=label.querySelector('rect'),t=label.querySelector('text');r.setAttribute('x',g.x-g.width/2);r.setAttribute('y',g.y-13);t.setAttribute('x',g.x);t.setAttribute('y',g.y+5);
   });
  }
  function persist(){const saved=read(mode);nodes.forEach((n,id)=>saved[id]={x:n.x,y:n.y});write(mode,saved);}
  function point(e){const m=svg.getScreenCTM();if(!m)return null;return new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());}
  svg.addEventListener('pointerdown',e=>{
   const target=e.target.closest('.graph-node');if(!target||!svg.contains(target)||e.button!==0)return;
   const p=point(e),n=nodes.get(target.dataset.node);if(!p||!n)return;
   drag={id:e.pointerId,n,start:p,clientX:e.clientX,clientY:e.clientY,x:n.x,y:n.y,moved:false};
   // Capture only after movement starts; a tap keeps its original node click target.
  });
  svg.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;const p=point(e);if(!p)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)>5){drag.moved=true;svg.setPointerCapture(e.pointerId);drag.n.el.classList.add('dragging');}
   if(!drag.moved)return;const pos=clamp({x:drag.x+p.x-drag.start.x,y:drag.y+p.y-drag.start.y},w,h);Object.assign(drag.n,pos);redraw();e.preventDefault();
  });
  function end(e){if(!drag||drag.id!==e.pointerId)return;const done=drag;drag=null;done.n.el.classList.remove('dragging');if(done.moved){suppressUntil=performance.now()+600;persist();}if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);}
  svg.addEventListener('graph-cancel-drag',()=>{if(drag){drag.n.el.classList.remove('dragging');drag=null;}suppressUntil=performance.now()+600;});
  svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);svg.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)end(e);});
  svg.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  svg.addEventListener('keydown',e=>{const target=e.target.closest('.graph-node'),delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!target||!delta)return;const n=nodes.get(target.dataset.node),step=e.shiftKey?25:10;Object.assign(n,clamp({x:n.x+delta[0]*step,y:n.y+delta[1]*step},w,h));redraw();persist();e.preventDefault();e.stopPropagation();});
  redraw();
 }
 const api={clamp,radialLayout,geometry,read,reset,mount};if(typeof module==='object'&&module.exports)module.exports=api;root.GraphInteraction=api;
})(typeof globalThis==='object'?globalThis:this);
