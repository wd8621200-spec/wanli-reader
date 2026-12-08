(function(root){
 const original=root.GraphInteraction,initialized=new WeakSet();
 function zoomView(v,factor,p,base){const width=Math.max(base/4,Math.min(base/.4,v.width*factor)),f=width/v.width;return {x:p.x-(p.x-v.x)*f,y:p.y-(p.y-v.y)*f,width,height:v.height*f};}
 function pinchView(v,initial,current,rect,base){const distance=p=>Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),mid=p=>({x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}),a=mid(initial),b=mid(current),anchor={x:v.x+(a.x-rect.left)/rect.width*v.width,y:v.y+(a.y-rect.top)/rect.height*v.height},next=zoomView(v,distance(initial)/Math.max(1,distance(current)),anchor,base);next.x-=(b.x-a.x)/rect.width*next.width;next.y-=(b.y-a.y)/rect.height*next.height;return next;}
 function mount(svg){
  if(!svg||initialized.has(svg))return;initialized.add(svg);original.mount(svg);
  const b=svg.viewBox.baseVal,base=Number(svg.dataset.worldWidth)||b.width;
  let view={x:b.x,y:b.y,width:b.width,height:b.height},pan=null,pinch=null,suppress=0;const pointers=new Map();
  function camera(next){view=next;svg.setAttribute('viewBox',`${next.x} ${next.y} ${next.width} ${next.height}`);svg.dataset.zoom=String(base/next.width);}
  function point(e){const m=svg.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):null;}
  svg.addEventListener('wheel',e=>{const p=point(e);if(!p)return;e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:1);camera(zoomView(view,Math.exp(Math.max(-300,Math.min(300,delta))*.002),p,base));},{passive:false});
  svg.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===2){svg.dispatchEvent(new Event('graph-cancel-drag'));pan=null;pinch={view:{...view},points:[...pointers.values()],rect:svg.getBoundingClientRect()};pointers.forEach((_,id)=>svg.setPointerCapture(id));e.preventDefault();e.stopImmediatePropagation();}
   else if(!e.target.closest('.graph-node')){pan={id:e.pointerId,x:e.clientX,y:e.clientY,view:{...view},rect:svg.getBoundingClientRect(),moved:false};e.stopImmediatePropagation();}
  },true);
  svg.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pinch&&pointers.size>=2){camera(pinchView(pinch.view,pinch.points,[...pointers.values()].slice(0,2),pinch.rect,base));suppress=performance.now()+600;e.preventDefault();e.stopImmediatePropagation();return;}
   if(pan?.id===e.pointerId){if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>5){pan.moved=true;svg.setPointerCapture(e.pointerId);camera({...pan.view,x:pan.view.x-(e.clientX-pan.x)/pan.rect.width*pan.view.width,y:pan.view.y-(e.clientY-pan.y)/pan.rect.height*pan.view.height});e.preventDefault();}e.stopImmediatePropagation();}
  },true);
  function end(e){pointers.delete(e.pointerId);if(pinch){pinch=null;pan=null;suppress=performance.now()+600;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);e.stopImmediatePropagation();}else if(pan?.id===e.pointerId){if(pan.moved)suppress=performance.now()+600;pan=null;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);e.stopImmediatePropagation();}}
  svg.addEventListener('pointerup',end,true);svg.addEventListener('pointercancel',end,true);
  svg.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))end(e);},true);
  svg.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation();}},true);
  camera(view);
 }
 const api={...original,mount,zoomView,pinchView};root.GraphInteraction=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
