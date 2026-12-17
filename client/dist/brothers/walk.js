'use strict';
const Walk=(()=>{
 const get=id=>document.getElementById(id);
 const stage=get('stage'),world=get('world'),c=get('light').getContext('2d');
 let g,enter,live,dir=0,face=-1,dest=null,want='',phase=0,prev=0,frame=0,focus='',stride=0,moving=false;
 const dust=Array.from({length:130},()=>[Math.random()*1600,Math.random()*900,Math.random()*2+.4]);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function halo(x,y,r,clr){
  const grad=c.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,clr);grad.addColorStop(1,'transparent');
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function shape(color,d,edge=''){
  const path=new Path2D(d);c.fillStyle=color;c.fill(path);
  if(edge){c.strokeStyle=edge;c.lineWidth=1.3;c.stroke(path)}
 }
 function ellipse(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()}
 function actor(now){
  const walk=moving?1:0,breath=Math.sin(now*.0025),lift=Math.abs(Math.sin(phase))*7*walk;
  const dark='#090b0c',light=g.room===2?'#b4ccc0':'#cf9e69';
  c.save();c.translate(g.x*16,871);c.scale(face*1.05,1.05);
  ellipse(-10,0,102,13,'#0009');ellipse(-3,-2,78,6,'#0009');
  c.translate(0,-177-lift);
  function leg(p,near){
   const a=Math.sin(p)*.49*walk+(near?.11:-.13),bend=walk*Math.max(0,Math.cos(p))*.76;
   c.save();c.translate(near?-6:6,0);c.rotate(-a);
   const tone=near?'#15171a':'#090b0d';
   shape(tone,'M-21 -13 Q-29 30 -15 86 L-11 98 12 93 17 83 19 25 15 -13Z',near?'#37322f':'');
   c.translate(0,82);c.rotate(bend);
   // The foot follows the knee and ankle independently, keeping the heel near the floor.
   const len=(177+lift-82*Math.cos(a))/Math.cos(bend-a);
   const foot=Math.min(108,len)-12-19*bend;
   shape(tone,'M-16 -6 L16 -5 10 29 12 '+foot+' -13 '+foot+' -18 23Z',near?'#342f2b':'');
   c.translate(0,foot);c.rotate(a-bend*.6);
   shape('#080909','M-12 -5 L10 -5 Q14 2 27 3 Q36 4 35 11 L-14 11Z','#57493b');c.restore()
  }
  leg(phase+Math.PI,false);leg(phase,true);
  c.rotate(.04+.065*walk);c.translate(0,breath*2);
  function arm(near){
   c.save();c.translate(near?-10:12,-121);c.rotate((near?1:-1)*Math.sin(phase)*.46*walk+.08);
   shape(near?'#16191a':dark,'M-16 -5 Q-2 -21 14 -8 L16 59 11 78 -12 78 -20 46Z',near?'#554b42':'');
   c.translate(0,66);c.rotate(-.22);
   shape('#977861','M-8 50 L8 53 14 68 10 72 6 68 7 83 2 88 -7 81 -10 70Z');
   shape(near?'#151818':dark,'M-16 -6 L16 -7 13 56 -10 59 -15 45 -12 39 -17 8Z',near?'#423e37':'');
   if(near)shape('#47413b','M-13 8 L12 1 -9 11 4 13 -12 18Z');
   c.restore()
  }
  arm(false);
  const jacket=c.createLinearGradient(-36,0,34,0);jacket.addColorStop(0,'#393633');jacket.addColorStop(.23,'#1b1e20');jacket.addColorStop(.89,'#0b0e11');jacket.addColorStop(1,'#594c40');
  shape(jacket,'M-14 -149 Q-44 -133 -39 -95 L-32 -44 -40 -5 -36 6 29 9 30 -15 27 -23 31 -34 32 -90 24 -127 12 -141Z','#716250');
  shape('#47403a','M-30 -33 L23 -25 -18 -26 -32 -20 -12 -30 M17 -108 L24 -36 23 -96Z');
  c.save();c.translate(5,-145);c.rotate(.08+breath*.028);
  shape('#866650','M-18 13 -17 -27 4 -50 25 -37 25 -22 31 -11 26 -10 25 0 21 6 12 5 7 23Z',light);
  shape('#352b25','M1 -19 L25 -23 19 -17 25 -14 13 -15 5 -5Z');
  shape(dark,'M-19 8 -24 -7 -28 -2 -29 -29 -33 -25 -27 -49 -31 -50 -11 -58 3 -66 0 -60 18 -56 16 -60 Q33 -47 32 -28 L24 -39 20 -24 14 -31 6 -15 0 -16 -4 -3 -11 1Z','#635444');
  ellipse(0,-15,5,7,'#835e48');c.restore();
  shape('#242628','M-29 -153 4 -147 23 -137 17 -118 -19 -136Z','#655749');
  arm(true);c.restore()
 }
 let copyX=0,pauseAt=0,moveOn=0;

 function projection(t){
  // The exposed strip catches up after the player stops, then takes one extra step.
  const lag=Math.abs(copyX-g.x);
  if(moving){pauseAt=t;copyX=g.x-face*2;moveOn=0}
  if(!moving&&t-pauseAt>520&&t-pauseAt<1420){
   moveOn=clamp((t-pauseAt-520)/900,0,1);
   copyX=g.x+face*moveOn*11
  }
  if(lag>18)copyX=g.x;
  c.save();c.beginPath();c.rect(451,106,845,368);c.clip();
  c.globalAlpha=.58+Math.sin(t*.021)*.02;
  c.translate(455+clamp(copyX,0,100)*8.25-g.x*16*.76,-195);
  c.scale(.76,.76);
  const old=phase,walk=moving;
  if(!moving){phase=moveOn*Math.PI;moving=moveOn>0&&moveOn<.99}
  actor(t);moving=walk;phase=old;c.restore()
 }

 function paint(now){
  c.clearRect(0,0,1600,900);
  const v=.88+.07*Math.sin(.017*now);
  c.save();c.globalAlpha=v;
  if(g.room===0){
   halo(235,357,260,'#ffb46140');halo(1458,720,170,'#ed7d3440');
   if(g.projected||g.reverse){halo(566,291,168,'#c9e6ee65');halo(1127,337,94,'#fbc77490')}
  }else if(g.room===1){
   c.fillStyle=g.reverse?'#0b182a33':'#07142030';c.fillRect(450,105,846,370);
   if(g.reverse)halo(851,300,385,'#f8f0cc75');
   else projection(now);
   for(let i=0;i<6;i++){
    const x=531+i*123;
    ellipse(x,560,16,6,'#100c0c');if(!g.lamps[i])continue;
    halo(x,557,99,'#ffc16475');ellipse(x,556,10,5,'#ffe0a4')
   }
   if(!g.lamps.some(Boolean)){c.fillStyle='#0004';c.fillRect(0,0,1600,900);halo(1430,415,120,'#bfd4de74')}
  }else {halo(867,215,114,g.reverse?'#fdf5a6f0':'#fc151572');halo(865,635,g.reverse?300:115,'#faebb579')}
  for(const [x,y,r] of dust)ellipse((x+now*.007*r)%1600,(y+Math.sin(x+now*.0009)*14+now*.004*r)%900,r*.72,r*.8,'#ffecce61');
  c.restore();
  const fade=c.createLinearGradient(0,740,0,900);fade.addColorStop(0,'#06070700');fade.addColorStop(1,'#070809ed');c.fillStyle=fade;c.fillRect(0,740,1600,160);
  actor(now)
 }
 function nearest(){
  const list=Cinema.spots[g.room];
  return list.reduce((a,b)=>Math.abs(g.x-a[4])<Math.abs(g.x-b[4])?a:b)
 }
 function aim(id){
  if(!live())return;
  const item=Cinema.spots[g.room].find(v=>v[0]===id);
  if(!item)return;
  dir=0;dest=item[4];want=id
 }
 function stop(){dir=0;dest=null;want='';moving=false}
 function hold(n){stop();if(n&&live())dir=n}
 function locate(){
  const width=stage.clientWidth,height=stage.clientHeight;
  const span=Math.max(width*1.045,Math.min(width*3.32,height*16/9));
  const left=clamp(width*.5-span*g.x*.01,width-span,0);
  world.style.width=span+'px';world.style.transform='translate3d('+left+'px,'+(height/2-span*9/16)+'px,0)';
  const [key,title]=nearest();
  if(focus!==key){
   focus=key;
   for(const p of get('points').children)p.classList.toggle('near',p.dataset.id===key);
   get('use').textContent='查看 · '+title
  }
 }
 function tick(t){
  frame=requestAnimationFrame(tick);
  const dt=Math.min((t-prev)*.001,.06);prev=t;
  if(!live())return;
  let d=dest===null?dir*100:dest-g.x;
  let amount=clamp(d,-dt*24,dt*24);
  const x=clamp(g.x+amount,4,96);
  moving=Math.abs(x-g.x)>.001;
  if(moving){
   face=Math.sign(x-g.x);phase+=Math.abs(x-g.x)*.33;
   if(Math.floor(phase/Math.PI)!==stride){stride=Math.floor(phase/Math.PI);Sound.fx('step')}
  }
  g.x=x;
  if(dest!==null&&Math.abs(dest-g.x)<.01){
   const key=want;stop();
   if(key){
    face=Math.sign(Cinema.spots[g.room].find(s=>s[0]===key)[2]-g.x)||1;
    locate();paint(t);enter(key);return
   }
  }
  locate();paint(t)
 }
 function init(state,interact,active){
  stop();g=state;enter=interact;live=active;face=g.x>50?-1:1;focus='';copyX=g.x;pauseAt=performance.now();
  stage.scrollLeft=0;
  get('room').src=artwork(['booth','hall','back'][g.room]);
  get('points').replaceChildren();
  for(const [id,label,x,y] of Cinema.spots[g.room]){
   const p=document.createElement('button');p.className='spot';p.dataset.id=id;
   p.setAttribute('aria-label',label);p.style.left=x+'%';p.style.top=y+'%';
   p.innerHTML='<b></b><span>'+label+'</span>';p.onclick=()=>aim(id);get('points').append(p)
  }
  locate();paint(performance.now());if(!frame)frame=requestAnimationFrame(tick)
 }
 stage.addEventListener('click',e=>{
  if(!live()||e.target.closest('button'))return;
  const box=world.getBoundingClientRect(),x=100*(e.clientX-box.left)/box.width;
  const y=100*(e.clientY-box.top)/box.height;
  const point=Cinema.spots[g.room].find(([, ,a,b])=>Math.abs(a-x)<6&&Math.abs(y-b)<12);
  if(point)return aim(point[0]);stop();dest=clamp(x,4,96)
 });
 for(const [id,n] of [['left',-1],['right',1]]){
  const btn=get(id);
  btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);hold(n)};
  btn.onlostpointercapture=()=>{if(dir===n)hold(0)};
  btn.onclick=e=>{if(!e.detail&&live()){stop();dest=clamp(g.x+n*8,4,96)}}
 }
 window.addEventListener('blur',stop);
 return {init,aim,hold,stop,use:()=>aim(nearest()[0])}
})();
