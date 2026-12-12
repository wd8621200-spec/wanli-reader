(function(root){
 const original=root.GraphInteraction;
 function zoomView(v,factor,p,base){const width=Math.max(base/4,Math.min(base/.4,v.width*factor)),f=width/v.width;return {x:p.x-(p.x-v.x)*f,y:p.y-(p.y-v.y)*f,width,height:v.height*f};}
 function pinchView(v,initial,current,rect,base){const distance=p=>Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),mid=p=>({x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2}),a=mid(initial),b=mid(current),anchor={x:v.x+(a.x-rect.left)/rect.width*v.width,y:v.y+(a.y-rect.top)/rect.height*v.height},next=zoomView(v,distance(initial)/Math.max(1,distance(current)),anchor,base);next.x-=(b.x-a.x)/rect.width*next.width;next.y-=(b.y-a.y)/rect.height*next.height;return next;}
 const api={...original,zoomView,pinchView};root.GraphInteraction=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
