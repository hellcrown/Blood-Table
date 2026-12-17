'use strict';
// 从 A 卷交互分镜保留的录像、雨夜光照及程序音效。读头 t 与回波距离 d 分开更新。
const $=id=>document.getElementById(id), W=1120,H=630;
const film=$('film').getContext('2d',{alpha:false}),radar=$('radar').getContext('2d');

let c=film, t=12, d=36, zoom=false, playing=false, stage=0, shadow=false;
let effectStart=null, lightAt=-10000,cutAt=-10000, sound=false, fear=true;
const art={},TAU=Math.PI*2,grain=layer(W+200,H+200);
const msg=str=>$('message').textContent=str;
const show=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};

const clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
function rand(seed){let n=seed|0;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()}
function path(col,points,width=0){
 c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke()}else{c.fillStyle=col;c.closePath();c.fill()}
}
function fade(y,z,a,b){const g=c.createLinearGradient(0,y,0,z);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function glow(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,g)
}
function label(text,x,y,size,color){c.font='bold '+size+'px Consolas, "Microsoft Yahei", monospace';c.fillStyle=color;c.fillText(text,x,y)}
function layer(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}

function smooth(lo,hi,x){const u=clamp((x-lo)/(hi-lo),0,1);return u*u*(3-2*u)}
function fxAlpha(a){c.globalAlpha=clamp(a,0,1)}
function grainInit(){
 const g=grain.getContext('2d'),r=rand(718),data=g.createImageData(grain.width,grain.height);
 for(let i=0;i<data.data.length;i+=4){const v=r()>.47?0:224;data.data[i]=data.data[i+1]=data.data[i+2]=v;data.data[i+3]=r()*30}
 g.putImageData(data,0,0)
}
function dirt(now,amp=1){
 const r=rand(Math.trunc(now*.016)+2857);
 c.save();fxAlpha(.62*amp);c.drawImage(grain,-r()*198,-r()*198);c.restore();
 const vignette=c.createRadialGradient(545,303,205,568,321,652);
 vignette.addColorStop(0,'#01050900');vignette.addColorStop(1,'#020508c9');box(0,0,W,H,vignette)
}
function roll(ms,strength){
 if(strength<=0)return;
 const r=rand(Math.floor(ms/47)+53);
 for(let i=0;i<9;i++){
  const y=r()*H|0,h=Math.min(H-y,2+Math.floor(r()*45)),dx=(r()-.5)*strength*79|0;
  if(h)c.drawImage(c.canvas,0,y,W,h,dx,y,W,h);
  if(i%3===0)box(0,y,W,1+r()*3,'#c6eadb3b')
 }
}
function rain(time,close=false){
 const r=rand(1432);c.save();c.strokeStyle='#dfedf1';
 for(let band=0;band<3;band++){
  c.beginPath();c.lineWidth=.56+band*.26;fxAlpha(.078+band*.033);
  for(let i=0;i<280-band*105;i++){
   const v=280+r()*300+band*250,x=r()*1240-60,y=(r()*760+time*v)%760-72;
   const px=x-y*(.035+band*.022);c.moveTo(px,y);c.lineTo(px-1.4-band,y+v*(close?.043:.029))
  }
  c.stroke()
 }
 if(!close){
  for(let i=0;i<115;i++){
   const x=r()*W,y=390+r()*250,phase=(r()+time*(.68+r()))%1;
   fxAlpha(.17*(1-phase));c.beginPath();c.ellipse(x,y,phase*(4+r()*19),.1+phase*2.4,0,0,TAU);c.stroke()
  }
 }
 c.restore()
}
// 水珠留在窗户上。录像暂停时，室外雨线冻结，窗户的冷凝水仍会流动。
function beads(now,intensity){
 const r=rand(923);c.save();
 for(let i=0;i<100;i++){
  const x=r()*W,s=.42+r()*1.68,y=(r()*810+now*.001*(r()>.81?13+r()*18:0))%810-60;
  fxAlpha(intensity*(.26+r()*.6));
  if(i%4===0)box(x,y-55,s,55,fade(y-55,y,'#b1d4cb00','#a3cfcd26'));
  oval(x,y,s*.86,s*1.7,'#010708bd');oval(x-.45,y+.92,s*.55,s*.53,'#ccedea91')
 }
 c.restore()
}
function spot(x,y,rx,ry,col){
 c.save();c.translate(x,y);c.scale(1,ry/rx);glow(0,0,rx,col);c.restore()
}
function roadLight(x,y,w,h,col,amount,randSeed){
 const f=rand(randSeed);c.save();
 for(let i=0;i<100;i++){
  const v=f(),r=w*(.3+v*.6),z=x+(f()-.5)*r+v*24;
  fxAlpha(amount*(1-v)*f());box(z,y+h*v,1+f()*r*.61,.5+f()*2.5,col)
 }
 c.restore()
}
const poses=[[10,120,244,850],[263,132,235,829],[502,116,246,873],[750,109,232,866],[988,82,245,900],[1244,104,292,895]];
function person(x,y,h,pose,lit){
 const [u,v,w,b]=poses[pose],width=w*h/b;
 c.save();c.translate(x,y);
 spot(0,-1,width*.84,h*.05,'#000308da');
 c.save();c.scale(1,-.75);c.globalAlpha=.38;
 c.drawImage(art.walker,u,v,w,b,-width*.5,-h,width,h);c.restore();
 c.drawImage(art.walker,u,v,w,b,-width*.5,-h,width,h);
 if(lit>.05){c.save();c.globalCompositeOperation='screen';fxAlpha(lit*.95);
 c.drawImage(art.walker,u,v,w,b,-width*.5,-h,width,h);c.restore()}
 if(pose>=4&&lit>.2){
  const ex=(pose===4?-.27:-.23)*width,ey=-h*.93;
  for(const off of [-1,1]){glow(ex+off*h*.015,ey-off*h*.012,h*.012,'#a4d5e59c');oval(ex+off*h*.015,ey-off*h*.012,h*.0031,h*.0031,'#e4f3ee')}
 }
 c.restore()
}
function watcher(now,age,lit){
 const pathLength=36-d,depth=(36/Math.max(12,d)-1)*.5;
 const stride=pathLength/.8,angle=stride*Math.PI;
 let pose=[0,1,2,3][Math.floor(stride*2)%4];
 if(stage>=1||lit>.32||d<20)pose=4;
 if(d<=12.01||shadow)pose=5;
 if(d<12&&age<0)return;
 if(age>=0){if(age>2100)return;pose=age<870?0:age<1660?4:5}
 const h=128+depth*265+(pose===4?5:0),x=263-71*depth+Math.sin(angle)*3,y=403+depth*144;
 if(lit>0){c.save();fxAlpha(lit);spot(x,y-h*.6,h*.64,h*1.01,'#a3cec780');c.restore()}
 person(x,y,h,pose,lit);
}
function car(clock,age){
 const q=clock/12,width=319+q*291,k=width/1536;
 const x=355+153*q,y=440+147*q;
 const pulse=.12+Math.pow(Math.max(0,Math.sin(clock*5.6)),5)*.88;
 spot(x+width*.48,y-width*.045,width*.6,width*.123,'#010305f8');
 spot(x+width*.53,y-width*.079,width*.48,width*.11,'#000000f9');
 c.save();c.translate(x,y);c.scale(k,k);
 // 车轮与路面接触处的暗部、车灯在水面上的投影
 spot(213,-111,188,45,'#000204f2');spot(864,-4,276,47,'#000002ed');
 roadLight(1207,-26,231,620,'#ffce85',.83,70);
 roadLight(1466,-100,120,674,'#ffe8b0',.64,125);
 spot(1480,-52,828,146,'#ffd18065');
 c.drawImage(art.unit17,0,-1024,1536,1024);
 // 按车轮半径计算滚动弧度，轮毂的短轴与车身透视一致。
 for(const [ax,ay,rx,ry,slant] of [[221,-223,47,75,-.12],[863,-125,64,85,-.06]]){
  c.save();c.translate(ax,ay);c.rotate(slant);c.scale(rx,ry);c.beginPath();c.arc(0,0,.96,0,TAU);c.clip();
  c.rotate(clock*1.35);
  c.drawImage(art.unit17,ax-rx,ay+1024-ry,rx*2,ry*2,-1,-1,2,2);c.restore()
 }
 if(shadow||age>=1250&&age<=2100){
  c.save();c.beginPath();c.roundRect(395,-762,228,181,20);c.clip();
  c.globalAlpha=shadow?.57:.23;c.drawImage(art.walker,994,83,167,188,448,-744,104,145);
  c.restore()
 }
 c.globalCompositeOperation='screen';
 spot(1234,-326,322,200,'#ffd48a97');spot(1497,-359,180,133,'#ffe4a7aa');
 spot(1398,-335,640,14,'#f5deb857');spot(12,-489,141,118,'#f141227b');
 fxAlpha(pulse);glow(748,-915,372,'#ff8725bc');spot(747,-907,600,19,'#ffad3474');
 c.restore();
 if(pulse>.55)spot(x+width*.5,y-width*.6,365,123,'#f2994513')
}

// 值班室的底噪、耳侧的呼吸和隧道内有混响的脚步分开混音。
let audio, master, room, hiss, rainVol, pulseDue=0, ringDue=0;
function wire(node,vol,pan,far){
 const g=audio.createGain(),p=audio.createStereoPanner();p.pan.value=pan;g.gain.value=vol;
 node.connect(g).connect(p).connect(master);if(far)p.connect(room);
 return g.gain
}
function voice(f0,f1,len,v,pan=0,delay=0,kind='sine',far=false,rise=.008){
 if(!sound||!audio)return;
 const now=audio.currentTime+delay,osc=audio.createOscillator();
 osc.type=kind;osc.frequency.value=f0;
 osc.frequency.exponentialRampToValueAtTime(f1,now+len);
 const g=wire(osc,0,pan,far);
 g.setValueAtTime(0,now);g.linearRampToValueAtTime(v,now+rise);g.exponentialRampToValueAtTime(.00001,now+len);
 osc.start(now);osc.stop(now+len)
}
function noise(freq,end,len,v,pan=0,delay=0,rise=.01,far=false,q=1.1){
 if(!sound||!audio)return;
 const now=audio.currentTime+delay,n=audio.createBufferSource(),b=audio.createBiquadFilter();
 n.buffer=hiss;b.type='bandpass';b.frequency.value=freq;b.Q.value=q;b.frequency.exponentialRampToValueAtTime(end,now+len);n.connect(b);
 const g=wire(b,0,pan,far);g.setValueAtTime(0,now);g.linearRampToValueAtTime(v,now+rise);g.exponentialRampToValueAtTime(.00001,now+len);
 n.start(now,Math.random());n.stop(now+len)
}
function knock(pan=-.6,delay=0,weight=1){
 voice(156,43,.35,.32*weight,pan,delay,'sine',true);
 noise(470,110,.22,.57*weight,pan,delay,.003,true);noise(3200,900,.055,.14*weight,pan,delay);
 voice(516,410,.21,.054*weight,pan,delay+.003,'triangle',true)
}
function foot(){
 const p=(36-d)/24,k=.07+p*.25;
 noise(750,110,.27,k,-.32-p*.42,0,.015,true);voice(104,44,.32,k*.66,-.44,0,'sine',true);
 noise(3100,880,.33,k*.2,-.52,.037,.062)
}
function callBell(){
 for(const offset of [0,.21])for(const f of [797,951,1540]){
  voice(f,f*.993,.43,.039,.6,offset,'triangle',true);
  noise(1900,1300,.2,.026,.6,offset)
 }
}
function exhale(pan){
 noise(380,890,1.56,.24,pan,0,.35,false,1.8);
 noise(1840,3200,1.35,.049,pan,.05,.22);
 voice(84,60,1.48,.044,pan,.11,'triangle',false,.19)
}
function impact(){
 knock(.1,0,1.5);knock(-.53,.113,.63);
 voice(93,26,1.63,.72,0,0,'sine',true);
 noise(2820,280,.68,.33,.02,.02,.014,true,1.7);
 for(const f of [448,506,743,925,1192])voice(f,f*.34,.88,.04,Math.sin(f)*.46,.033,'sawtooth',true,.026);
 noise(480,142,1.65,.33,.1,.06,.185,true);noise(1570,490,1.2,.105,.67,.29,.052,false,10)
}
function initAudio(){
 audio=new AudioContext();
 const rate=audio.sampleRate,lim=audio.createDynamicsCompressor();
 lim.threshold.value=-15;lim.knee.value=7;lim.ratio.value=9;lim.attack.value=.002;lim.release.value=.19;
 master=audio.createGain();master.gain.value=0;master.connect(lim).connect(audio.destination);
 const random=rand(53),ir=audio.createBuffer(2,rate*1.7,rate);hiss=audio.createBuffer(2,rate*4,rate);
 for(let k=0;k<2;k++){
  const data=ir.getChannelData(k),n=hiss.getChannelData(k);
  for(let i=0;i<n.length;i++)n[i]=random()*2-1;
  for(let i=rate*.042|0;i<data.length;i++)data[i]=(random()*2-1)*Math.pow(1-i/data.length,3.5);
 }
 room=audio.createConvolver();room.buffer=ir;const tail=audio.createGain();tail.gain.value=.45;room.connect(tail).connect(master);
 const h=audio.createBufferSource(),b=audio.createBiquadFilter();h.buffer=hiss;h.loop=true;
 b.type='lowpass';b.frequency.value=2500;h.connect(b);rainVol=wire(b,.105,0,false);h.start();
 for(const f of [42.6,43,84.2,125.4]){
  const osc=audio.createOscillator();osc.frequency.value=f;
  wire(osc,f>80?.014:.056,.03,false);osc.start()
 }
}

function ambient(now){
 if(!audio||!sound)return;
 const age=effectStart===null?-1:now-effectStart;
 rainVol.setTargetAtTime(age>900&&age<3470?.004:playing?.157:.084,audio.currentTime,.12);
 if(age>=0)return;
 if(incoming()&&now>ringDue){callBell();ringDue=now+2830}
 if(d<29&&now>pulseDue){
  const w=(29-d)/28;
  voice(87,49,.26,.07+w*.1);voice(68,43,.32,.042+w*.05,.1,.175);
  pulseDue=now+1300-w*540
 }
}

function wide(now,age,lit){
 c.drawImage(art.portal,0,0,W,H);
 const gust=Math.sin(t*1.14)*32;spot(233+gust,339,278,120,'#a6d9d52c');
 const rightBeam=age<0&&g.lights.at(-1)==='右';
 if(lit>0){
  c.save();if(rightBeam){c.translate(W,0);c.scale(-1,1)}
  fxAlpha(lit);const flood=c.createLinearGradient(130,200,380,510);
  flood.addColorStop(0,'#abe7dd00');flood.addColorStop(1,'#dcffeb63');
  path(flood,[147,124,221,124,447,566,369,621,55,566]);glow(185,110,236,'#bdffffe1');c.restore()
 }
 watcher(now,age,rightBeam?0:lit);car(t,age);rain(t);
 if(age>900&&age<3380){
  const dip=smooth(900,1910,age)*(1-smooth(2780,3380,age));
  c.save();fxAlpha(dip);box(0,0,W,H,'#000408c0');spot(185,169,434,448,'#010303e1');c.restore()
 }
}
function cabin(now){
 const diff=t-4,hint=smooth(1,2.65,Math.abs(diff));
 // 手动追踪侧窗。驶过检查灯的两秒里才能锁定可读帧。
 if(hint>=1){
  c.save();const k=(319+t/12*291)/1536;
  c.translate(W/2,H/2);c.scale(.7/k,.7/k);c.translate(-(355+153*t/12+k*808),-(440+147*t/12-550*k));
  car(t,-1);c.restore();rain(t,true);
  box(0,0,W,H,'#05111566')
 }else{
  c.drawImage(art.wrist,0,0,W,H);
  const pulse=.05+.12*Math.max(0,Math.sin(t*5.6));
  c.save();fxAlpha(pulse);spot(958,435,475,374,'#ff8719cf');c.restore();
  // 截取腕带后，原先只映着雨水的后视镜里多了一双眼睛。
  if(stage>=1){
   c.save();c.beginPath();c.roundRect(949,49,139,181,44);c.clip();c.globalAlpha=.67;
   c.drawImage(art.walker,995,84,135,148,940,65,142,172);c.restore();
   glow(991,136,7,'#ceeef694');glow(1015,111,7,'#ceeef6b5')
  }
  rain(t,true);
  if(hint>0){c.save();fxAlpha(hint);box(0,0,W,H,'#060d11');c.restore()}
  else{
   c.save();c.translate(501,247);c.lineWidth=1.4;c.strokeStyle=stage?'#87dec6':'#f3ebc5';
   for(let i=0;i<4;i++){
    c.save();c.scale(i%2?1:-1,i<2?1:-1);
    path(c.strokeStyle,[91,65,121,65,121,41],1.5);c.restore()
   }
   c.restore()
  }
 }
}
function attack(now,ms){
 // 三次独立机位切换。黑场后硬切到窗户，玻璃和镜头按各自的衰减曲线响应撞击。
 const delta=ms-3650;
 if(ms<2260){wide(now,ms,ms>860?.68:0);return}
 if(ms<3650){
  wide(now,ms,0);const a=smooth(2330,3080,ms);
  c.save();fxAlpha(a);box(0,0,W,H,'#010503e9');c.restore();
  if(ms<2420)roll(now,1.3);return
 }
 if(delta<1490){
  c.save();const amp=Math.exp(-delta/243),j=24*amp;
  const dx=Math.sin(delta*.083)*j+Math.cos(delta*.015)*3,dy=Math.cos(delta*.111)*j+smooth(320,1450,delta)*29;
  c.translate(W/2+dx,H/2+dy);c.rotate(Math.sin(delta*.062)*amp*.046);
  const over=38+Math.max(0,amp*31);c.drawImage(art.visitor,-W/2-over,-H/2-over*.563,W+over*2,H+over*1.126);
  c.restore();
  if(delta<230||delta>1270)roll(now,delta<230?.81:.42);
  if(delta>340){
   c.save();const f=rand(72);fxAlpha(smooth(340,1200,delta)*.63);
   spot(617,471,414,188,'#b4cec281');
   for(let i=0;i<15;i++){
    const x=930+f()*182,y=80+f()*210,dy=smooth(340+f()*220,1430,delta)*(69+f()*167);
    box(x,y,1+f()*3,dy,fade(y,y+dy+1,'#01020800','#a9c3b696'))
   }
   c.restore()
  }
  beads(now,1);return
 }
 if(delta<2050){box(0,0,W,H,'#030608');if(delta<1630)roll(now,.8);return}
 wide(now,-1,0);if(delta<2190)roll(now,.49)
}

function sweep(now){
 c=radar;c.clearRect(0,0,560,350);c.save();c.translate(280,304);
 const a=.92,dir=-Math.PI/2+Math.sin(now*.00195)*.905;
 const jam=fear&&scene==='call'&&effectStart!==null&&(now-effectStart>2310&&now-effectStart<5680);
 const hue=jam?'#ff8266':'#8ae9be';
 for(let i=1;i<=4;i++){
  c.beginPath();c.arc(0,0,i*66,-Math.PI/2-a,-Math.PI/2+a);c.strokeStyle='#32504b';c.lineWidth=1.45;c.stroke();
  label(i*g.range/4+'m',Math.sin(a)*i*66+12,6-Math.cos(a)*i*66,17,'#91aaa2')
 }
 for(let i=-3;i<=3;i++)path('#345250',[0,0,264*Math.sin(a*i/3),-264*Math.cos(a*i/3)],1.6);
 c.save();c.beginPath();c.moveTo(0,0);c.arc(0,0,265,-Math.PI/2-a,-Math.PI/2+a);c.closePath();c.clip();
 for(let i=0;i<36;i++){
  const theta=dir-i*Math.sign(Math.cos(now*.00195))*.014;c.globalAlpha=.34*(36-i)/36;
  path(hue,[0,0,264*Math.cos(theta),264*Math.sin(theta)],4)
 }
 c.restore();path(hue,[0,0,264*Math.cos(dir),264*Math.sin(dir)],2);
 const factor=264/g.range;
 if(g.range>=12){
  const gy=-factor*11.65;
  if(!g.power)path('#e6a764',[-82,gy,82,gy],2);
  label(g.power?'门开了':'铁门',-132,gy+6,18,'#efb271');
 }else{path('#f9bf77',[-91,-85,91,-85],2);label('窗户',-162,-79,17,'#e8b878')}
 if(!jam&&d<=g.range){
  const x=factor*d*Math.cos(-1.81),y=factor*d*Math.sin(-1.81);glow(x,y,31+6*Math.sin(now*.005),'#83ffbdab');oval(x,y,7,7,'#b7ffe0')
 }else if(jam){glow(0,0,74,'#ff160080')}
 oval(0,0,7,7,'#d1e8df');label('你',-23,29,17,'#afc5bf');c.restore();c=film;
 show('meters',jam||d>g.range?'— —':d.toFixed(1));show('gate',jam?'信号中断':d>g.range?'超出范围':now-lightAt<1450?'探照灯已开':d<=1?'就在窗外':d<12?'已越过铁门':g.power?'铁门已打开':'铁门关着')
}



// 收音机逐段解码。无音频设备时，正放和静态检查都保留相同的逐字稿。
const decoded=new Map();
let speaking,voiceToken=0,dropTimer=0;
function hush(){
 clearTimeout(dropTimer);
 voiceToken++;
 if(speaking){speaking.stop();speaking=null}
}
async function speak(id,pan=0,offset=0,delay=0){
 hush();
 if(!sound||!audio||!id||typeof radioClips==='undefined'||!radioClips[id])return;
 const token=voiceToken;
 try{
  if(!decoded.has(id)){
   const bytes=Uint8Array.from(atob(radioClips[id]),v=>v.charCodeAt(0));
   decoded.set(id,audio.decodeAudioData(bytes.buffer))
  }
  const buf=await decoded.get(id);
  if(token!==voiceToken||!sound||offset>=buf.duration)return;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter();
  src.buffer=buf;filter.type='lowpass';filter.frequency.value=3550;
  src.connect(filter);wire(filter,1.85,pan,false);src.start(audio.currentTime+delay,Math.max(0,offset));speaking=src;
  if(id==='memory'||id==='call'){
   dropTimer=setTimeout(()=>{
    if(token!==voiceToken)return;
    for(const [ms,pitch,strength] of bowl){
     voice(pitch,pitch*.988,.19,.051*strength,-.32,ms/1000);
     noise(3900,1650,.095,.096*strength,-.34,ms/1000)
    }
   },(id==='memory'?1900:1200)+delay*1000)
  }
 }catch{msg('放不出声音了。可以看字幕或「我的证据」里的文字。')}
}
// 两条音轨中同一只碗落地时的各次撞击。间距和强弱也是波形比对的依据。
const bowl=[[0,1365,1],[63,2544,.4],[174,1720,.76],[388,2230,.55],[470,1810,.35],[770,3230,.28]];
function syncAudio(){
 if(sound){
  try{
   if(!audio)initAudio();
   audio.resume().catch(()=>{});master.gain.setTargetAtTime(.62,audio.currentTime,.04)
  }catch{sound=false}
 }
 if(!sound&&audio){hush();master.gain.setTargetAtTime(0,audio.currentTime,.02)}
}
// 每个事件包含起止读头位置、对白、音频片段与声像。正放会经过事件，拖带只预览字幕。
function cue(){
 const lines=[
  [[3,5.05,'[ 副驾右手垂在车窗外 ]']],
  [[4.9,7.1,'贺成　“林雁，上车啊！”','driver',.5],
   [7.7,10,'林雁　“先送她走，别停！”','hurry',-.4],
   [10.2,11.4,'[ 两下拍门声 ]','tap']],
  [[3.0,7.9,zoom?'泵房　“我是林雁。伤员走了，我还在泵房。”':'[ 电泵轰鸣，隐约听到一个名字 ]',zoom?'b3':'pump',-.3],
   [8.6,11.2,'[ 话筒撞到水泥墙上 ]']],
  g.tool[3]===1?[[4,8.1,'周岚　“等泵房回话，没问清楚别撤！”','check',-.75]]:
   g.tool[3]===2?[[10,14.5,'7 号桌　“车上两人都出来了。搜救组，撤回来。我确认。”','order',.74],
   [14.51,16.1,'搜救组　“收到。”','ack',.61]]:
   [[4,6,'[ 有杂音，听不清 ]','pump'],[6,7.7,'周岚　“……撤。”','mix'],[10,14.5,'7 号桌　“……搜救组，撤回来。我确认。”','order',.25]]
 ];
 return lines[g.reel].find(a=>t>=a[0]&&t<a[1])
}
let lastCue='';
function playCue(force=false){
 const a=cue(),id=a?.[3];
 if(!force&&lastCue===id)return;
 lastCue=id;hush();
 if(!id)return;
 if(id==='tap'){knock(.57);knock(.6,.25)}
 else if(id==='pump')noise(220,115,2.2,.23,-.46,.27,true,4);
 else speak(id,a[4],force?0:t-a[0])
}
function drawFull(key){c.drawImage(art[key],0,0,W,H)}
function reelB(now){
 // 检修道使用间隔抓拍的两张原始图，灯光和水面按录像时钟变化。
 const next=t>=9;
 c.save();
 if(zoom){c.translate(452,320);c.scale(1.62,1.62);c.translate(-415,-326)}
 drawFull(next?'depart':'exchange');
 spot(836,22,266,192,'#e37d214b');
 if(t>4.4&&t<7.65){
  c.strokeStyle='#f6dd999e';c.lineWidth=1.6;c.strokeRect(314,286,88,95)
 }
 c.restore();
 if(t<3.7||t>12.8){
  c.save();fxAlpha(.76);box(0,0,W,H,'#030705');c.restore();
  label('这几秒没拍到',405,297,26,'#b9c8ba')
 }
 if(t>=10.2&&t<10.85){const phase=(t-10.2)*25;spot(685,311,44+16*Math.sin(phase),40,'#f7e0a74d')}
 if(fear&&Math.abs(t-9)<.14)roll(now,.42);
 rain(t)
}
function reelC(now){
 drawFull(t<8.6?'pump':'empty');
 const r=rand(188);
 for(let i=0;i<285;i++){
  const x=r()*W,y=407+r()*218;
  if(x>724&&y<565)continue;
  const p=Math.sin(t*(2+r())+r()*8);
  box(x+p*6,y,1+r()*23,1,p>0?'#befff81c':'#0513175d')
 }
 if(t>9.7&&t<13.6&&fear){
  c.save();fxAlpha(.38*smooth(9.7,10.8,t)*(1-smooth(12.6,13.6,t)));
  person(113,389,176,4,.3);c.restore()
 }
 if(zoom){spot(956,154,182,208,'#fbb43b48');label('B3 泵房　·　已消除杂音',43,135,24,'#b6eed6')}
 if(fear&&Math.abs(t-8.6)<.2)roll(now,.52)
}
function mixer(){
 box(0,0,W,H,'#061315');
 for(let x=96;x<1040;x+=29)box(x,101,1,371,'#162a2c');
 for(let i=0;i<2;i++){
  const active=!g.tool[3]||g.tool[3]===i+1,base=194+199*i;
  const color=active?(i?'#fac480':'#83dcb7'):'#324140';
  label(i?'7 号桌':'值班长 周岚',95,base-74,21,color);
  const r=rand(912+i);
  for(let j=0;j<465;j++){
   const u=j/465*16,signal=i?u>10&&u<15.85:u>4&&u<7.6;
   let h=signal?(16+Math.abs(Math.sin(u*5))*36)*r()+6:3+r()*6;
   if(!g.tool[3]&&u<6.5)h+=r()*34;
   box(96+j*2,base-h,1.5,h*2,color)
  }
 }
 const x=96+t*930/16;
 box(x,101,2,370,'#fff5d1');path('#fff5d1',[x-10,90,x+10,90,x,105]);
 for(let j=0;j<=4;j++)label(':'+String(20+j*4),82+j*232.5,498,17,'#adbaaf')
}
function paint(now){
 c=film;box(0,0,W,H,'#020505');
 const age=effectStart===null?-1:now-effectStart;
 const s=now-lightAt,lit=smooth(0,130,s)*(1-smooth(770,1580,s));
 if(scene==='call'&&fear)attack(now,age*.79);
 else if(scene==='chief'){
  drawFull(fear&&age>2300?'chief':'normal');
  if(fear&&age>2190&&age<2510)roll(now,1.2)
 }else if(scene==='swap'){
  if(age<1640||age>3000||!fear)drawFull('station');else drawFull('other');
  if(fear&&age>1600&&age<1930)roll(now,1.45)
 }else if(scene==='glass'){drawFull('glass')}
 else if(scene==='call'||s<1630||g.reel===0&&!zoom){
  const cursor=t;
  if(s<1630)t=g.pos[0];
  wide(now,-1,lit);t=cursor;
  if(d<12&&d>0&&!g.covered){
   const h=460+(12-d)*74;
   person(140,175+h*.92,h,4,g.lights.at(-1)==='右'?0:lit)
  }
  if(lit>0)spot(g.lights.at(-1)==='右'?860:168,201,220,342,'#dbfcca40')
 }else if(!g.reel)cabin(now);
 else if(g.reel===1)reelB(now);
 else if(g.reel===2)reelC(now);
 else mixer();
 if(!scene&&now-cutAt<136&&fear)roll(now,.5*(1-(now-cutAt)/136));
 beads(now,.54);dirt(now);
}
