/* Prototipten birebir: izometrik voksel şehir sahnesi ve açılıştaki bulut kamerası. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* ---------- izometrik voksel sahne (havadan çekilmiş ekran görüntüsü hissi) ---------- */
var scene=document.createElement('canvas');
(function build(){
 var N=72,r=rng(21);
 var TW=26,TH=13,BH=15;
 var CW=(N*2)*TW/2+40,CH=N*TH+24*BH+40;
 scene.width=CW;scene.height=CH;
 var c=scene.getContext('2d');
 // değer gürültüsü
 var G=[];for(var i=0;i<=N/8+1;i++){G[i]=[];for(var j=0;j<=N/8+1;j++)G[i][j]=r()}
 function noise(x,y){var gx=x/8,gy=y/8,x0=Math.floor(gx),y0=Math.floor(gy),fx=gx-x0,fy=gy-y0;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);var a=G[x0][y0],b=G[x0+1][y0],cc=G[x0][y0+1],d=G[x0+1][y0+1];return a+(b-a)*fx+(cc-a)*fy+(a-b-cc+d)*fx*fy}
 var COL={grass:[96,148,58],dirt:[121,85,58],stone:[128,128,124],sand:[214,200,150],water:[44,92,128],leaf:[46,96,38],log:[92,68,40],quartz:[230,226,216],brick:[150,74,56],roof:[92,58,36],roof2:[64,44,30],path:[140,134,122],glass:[150,190,210],lamp:[255,214,130]};
 var V={};function set(x,y,z,t){V[x+','+y+','+z]=t}function get(x,y,z){return V[x+','+y+','+z]}
 var top=[];
 var cx=N*.52,cy=N*.56;
 for(var x=0;x<N;x++){top[x]=[];for(var y=0;y<N;y++){
  var dx=x-cx,dy=(y-cy)*1.1,d=Math.sqrt(dx*dx+dy*dy);
  var back=Math.max(0,(N*.55-(x+y)/2))/N;
  var h;
  if(d<13)h=5;
  else if(d<15)h=4;
  else if(d<22)h=2;
  else{h=Math.round(4+noise(x,y)*2.5+Math.max(0,d-24)*.35+back*6);if(d<25)h=4}
  top[x][y]=h;
  if(d>=15&&d<22){for(var z=0;z<=2;z++)set(x,y,z,'dirt');set(x,y,3,'water');continue}
  for(var z2=0;z2<=h;z2++)set(x,y,z2,z2===h?(d<15?(d<13?'path':'sand'):'grass'):(z2>h-3?'dirt':'stone'));
  if(d>=25&&r()<.32){var th=3+Math.floor(r()*2);for(var k=1;k<=th;k++)set(x,y,h+k,'log');for(var lx=-1;lx<=1;lx++)for(var ly=-1;ly<=1;ly++)for(var lz=th-1;lz<=th+1;lz++){if(lz===th+1&&(lx||ly))continue;if(!get(x+lx,y+ly,h+lz))set(x+lx,y+ly,h+lz,'leaf')}}
 }}
 // ada şehri
 function building(x0,y0,w,l,hgt,wall,roof){
  for(var x=x0;x<x0+w;x++)for(var y=y0;y<y0+l;y++){
   var edge=x===x0||y===y0||x===x0+w-1||y===y0+l-1;
   for(var z=6;z<6+hgt;z++){if(edge){var win=(z%2===0)&&((x+y)%2===0)&&z<5+hgt;set(x,y,z,win?'glass':wall)}}
  }
  for(var s=0;s<Math.ceil(Math.min(w,l)/2);s++)for(var x2=x0+s;x2<x0+w-s;x2++)for(var y2=y0+s;y2<y0+l-s;y2++){var rr=x2===x0+s||y2===y0+s||x2===x0+w-1-s||y2===y0+l-1-s;if(rr)set(x2,y2,6+hgt+s,roof)}
 }
 function tower(x0,y0,hgt){for(var x=x0;x<x0+3;x++)for(var y=y0;y<y0+3;y++)for(var z=6;z<6+hgt;z++)set(x,y,z,(z%3===0&&x===x0+1)?'glass':'quartz');set(x0+1,y0+1,6+hgt,'roof2');set(x0+1,y0+1,7+hgt,'roof2');set(x0+1,y0+1,8+hgt,'roof2');for(var x3=x0;x3<x0+3;x3++)for(var y3=y0;y3<y0+3;y3++)if(!get(x3,y3,6+hgt))set(x3,y3,6+hgt,'roof')}
 var ix=Math.round(cx),iy=Math.round(cy);
 building(ix-8,iy-9,7,6,5,'quartz','roof');
 building(ix+1,iy-9,6,5,4,'brick','roof2');
 building(ix-9,iy-1,5,7,4,'quartz','roof');
 building(ix-2,iy-1,8,6,7,'quartz','roof');
 building(ix+7,iy,4,6,3,'brick','roof');
 building(ix-6,iy+7,6,4,3,'quartz','roof2');
 building(ix+2,iy+7,5,4,4,'brick','roof');
 tower(ix-11,iy-6,9);tower(ix+9,iy-6,8);tower(ix-3,iy-12,11);
 for(var k=-12;k<=12;k++){set(ix+k,iy+6,5,'path');set(ix-1,iy+k,5,'path');if(k%4===0){set(ix+k,iy+6,6,'lamp')}}
 // köprü
 for(var b=13;b<23;b++){set(ix+b,iy+6,4,'log');set(ix+b,iy+6,5,'path')}
 // çizim
 var ox=N*TW/2+20,oy=20+24*BH;
 var keys=Object.keys(V).map(function(k){var p=k.split(',');return [+p[0],+p[1],+p[2],V[k]]});
 keys.sort(function(a,b){return (a[0]+a[1])-(b[0]+b[1])||a[2]-b[2]||a[0]-b[0]});
 function shade(rgb,f,j){var v=(r()-.5)*j;return 'rgb('+Math.max(0,Math.min(255,Math.round(rgb[0]*f+v)))+','+Math.max(0,Math.min(255,Math.round(rgb[1]*f+v)))+','+Math.max(0,Math.min(255,Math.round(rgb[2]*f+v)))+')'}
 keys.forEach(function(q){
  var x=q[0],y=q[1],z=q[2],t=q[3],col=COL[t];
  var sx=ox+(x-y)*TW/2,sy=oy+(x+y)*TH/2-z*BH;
  var isW=t==='water',occ=function(a,b,cz){var n=get(a,b,cz);return n&&n!=='water'&&n!=='glass'&&n!=='leaf'};
  var jit=t==='leaf'?26:t==='grass'?14:10;
  if(!get(x,y,z+1)||isW){
   if(isW){c.fillStyle='rgba('+(col[0]+(r()*10|0))+','+(col[1]+(r()*12|0))+','+(col[2]+(r()*14|0))+',0.94)'}else c.fillStyle=shade(col,1,jit);
   c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+TW/2,sy+TH/2);c.lineTo(sx,sy+TH);c.lineTo(sx-TW/2,sy+TH/2);c.closePath();c.fill();
   if(!isW&&t!=='glass'){c.fillStyle='rgba(0,0,0,'+(r()*.08).toFixed(3)+')';c.beginPath();c.moveTo(sx,sy+TH/2);c.lineTo(sx+TW/4,sy+TH*.75);c.lineTo(sx,sy+TH);c.lineTo(sx-TW/4,sy+TH*.75);c.closePath();c.fill()}
  }
  if(isW)return;
  if(!occ(x,y+1,z)){c.fillStyle=shade(t==='grass'?COL.dirt:col,.74,jit);c.beginPath();c.moveTo(sx-TW/2,sy+TH/2);c.lineTo(sx,sy+TH);c.lineTo(sx,sy+TH+BH);c.lineTo(sx-TW/2,sy+TH/2+BH);c.closePath();c.fill();if(t==='grass'){c.fillStyle=shade(col,.8,8);c.beginPath();c.moveTo(sx-TW/2,sy+TH/2);c.lineTo(sx,sy+TH);c.lineTo(sx,sy+TH+3);c.lineTo(sx-TW/2,sy+TH/2+3);c.closePath();c.fill()}}
  if(!occ(x+1,y,z)){c.fillStyle=shade(t==='grass'?COL.dirt:col,.58,jit);c.beginPath();c.moveTo(sx+TW/2,sy+TH/2);c.lineTo(sx,sy+TH);c.lineTo(sx,sy+TH+BH);c.lineTo(sx+TW/2,sy+TH/2+BH);c.closePath();c.fill();if(t==='grass'){c.fillStyle=shade(col,.64,8);c.beginPath();c.moveTo(sx+TW/2,sy+TH/2);c.lineTo(sx,sy+TH);c.lineTo(sx,sy+TH+3);c.lineTo(sx+TW/2,sy+TH/2+3);c.closePath();c.fill()}}
 });
 // ışık ve sis
 var g=c.createLinearGradient(0,0,0,CH);g.addColorStop(0,'rgba(190,215,235,.32)');g.addColorStop(.35,'rgba(190,215,235,0)');g.addColorStop(1,'rgba(255,190,120,.10)');c.fillStyle=g;c.fillRect(0,0,CW,CH);
})();
var cv=$('#scene'),ctx=cv.getContext('2d'),DPR=Math.min(2,window.devicePixelRatio||1);
cv.width=1280*DPR;cv.height=760*DPR;ctx.scale(DPR,DPR);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
var CROP={x:scene.width*.17,y:scene.height*.2,w:scene.width*.64,h:scene.width*.64*760/1280};
var t0=performance.now(),lf=0;
function draw(now){
 var cam=introCam(now);
 if(!RM&&!cam&&now-lf<40){requestAnimationFrame(draw);return}lf=now;
 var t=(now-t0)/1000,dx=Math.sin(t*.03)*30,dy=Math.cos(t*.025)*14,z=1+Math.sin(t*.02)*.02;
 if(cam){z*=cam.z;dx+=cam.dx;dy+=cam.dy}
 var w=CROP.w/z,h=CROP.h/z;
 if(cam){ctx.fillStyle='#050506';ctx.fillRect(0,0,1280,760)}
 ctx.drawImage(scene,CROP.x+dx+(CROP.w-w)/2,CROP.y+dy+(CROP.h-h)/2,w,h,0,0,1280,760);
 if(cam){drawClouds(ctx,cam);if(cam.dark>0){ctx.fillStyle='rgba(5,5,6,'+cam.dark.toFixed(3)+')';ctx.fillRect(0,0,1280,760)}}
 if(!RM)requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
function sceneThumb(cvs,fx,fy){var c=cvs.getContext('2d');var w=scene.width*.22,h=w*cvs.height/cvs.width;c.drawImage(scene,scene.width*fx-w/2,scene.height*fy-h/2,w,h,0,0,cvs.width,cvs.height)}
var INTRO=null,CLOUDS=[];
(function(){/* Minecraft bulutları: düz, köşeli dilimler */
 var r=rng(5);for(var i=0;i<11;i++){var a=r()*Math.PI*2,d=i<3?r()*60:90+r()*300,w=5+Math.floor(r()*5),h=3+Math.floor(r()*3),cells=[];
  for(var y=0;y<h;y++)for(var x=0;x<w;x++){var ex=Math.abs(x-(w-1)/2)/(w/2),ey=Math.abs(y-(h-1)/2)/(h/2);if(ex*ex+ey*ey<1.05||r()<.25)cells.push([x,y])}
  CLOUDS.push({x:Math.cos(a)*d,y:Math.sin(a)*d*.55,w:w,h:h,cells:cells,c:34+r()*14})}})();
function smooth(k){return k*k*k*(k*(k*6-15)+10)}
function introCam(now){/* kamera bulutların içinden şehre iner */
 if(INTRO===null)return null;
 var k=Math.min(1,(now-INTRO)/3600),e=smooth(k);
 return{k:k,z:.78+.22*e,dx:(1-e)*18,dy:-(1-e)*80,dark:Math.pow(Math.max(0,1-(now-INTRO)/1500),1.6),cloud:Math.max(0,1-k/.55),e:e}}
var CLC=document.createElement('canvas');CLC.width=1280;CLC.height=760;var CLX=CLC.getContext('2d');
function drawClouds(c,cam){
 if(cam.cloud<=0)return;var g=cam.e*3.4+1,al=Math.min(1,cam.cloud*1.3);
 CLX.clearRect(0,0,1280,760);
 CLOUDS.forEach(function(cl){var C=cl.c*g,ox=640+cl.x*g-cl.w*C/2,oy=380+cl.y*g-cl.h*C/2,th=Math.max(3,C*.22);
  CLX.fillStyle='#C4CCD6';cl.cells.forEach(function(q){CLX.fillRect(Math.round(ox+q[0]*C),Math.round(oy+q[1]*C+th),Math.ceil(C)+1,Math.ceil(C)+1)})});
 CLOUDS.forEach(function(cl){var C=cl.c*g,ox=640+cl.x*g-cl.w*C/2,oy=380+cl.y*g-cl.h*C/2;
  CLX.fillStyle='#F6F8FB';cl.cells.forEach(function(q){CLX.fillRect(Math.round(ox+q[0]*C),Math.round(oy+q[1]*C),Math.ceil(C)+1,Math.ceil(C)+1)})});
 c.save();c.globalAlpha=.9*al;c.drawImage(CLC,0,0,1280,760);c.restore()}
window.Scene={thumb:sceneThumb,introStart:function(){INTRO=performance.now()},introEnd:function(){INTRO=null}};
})();
