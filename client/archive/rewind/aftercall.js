'use strict';
// 与正篇共用雨幕、灯光、人物分帧和收音机混音，不读写正篇存档。
(() => {
 const sides={walk:'检修道灯',road:'车道灯'};
 const request='小舟，是姐。我找不着路了。你把车道灯开一下。';
 const answer='看见了。车道灯亮了。';
 const delays={walk:1050,road:350};
 const lab=$('lab'),cadence=[0,225,855];
 let phase='load',probed=[],challenged=false,lamp='',changed=0,lastFrame=0,started=0,found=false,clues=0,busy=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const timers=new Set();
 function later(delay,action){
  const id=setTimeout(()=>{timers.delete(id);action()},delay);timers.add(id)
 }
 function clearSounds(){
  for(const id of timers)clearTimeout(id);
  timers.clear();hush()
 }
 function text(phase,title,note){
  show('phase',phase);show('title',title);show('note',note)
 }
 function button(label,act,kind=''){
  const b=document.createElement('button');
  b.textContent=label;b.className=kind;b.onclick=act;$('actions').append(b)
 }
 function setSound(on){
  sound=on;syncAudio();
  show('volume',sound?'声音 开':'声音 关');
  if(on&&!sound)msg('声音没能打开，请看字幕。')
 }
 function reset(){
  clearSounds();if(lab.open)lab.close();
  phase='ring';probed=[];challenged=false;found=false;busy=false;lamp='';started=performance.now();
  setSound(false);show('volume','');show('subtitle','');show('finish','有敲击声和近距离人影');show('closeLab','回到监控　×');
  $('offset').value=0;$('log').replaceChildren();$('actions').replaceChildren();
  $('hint').hidden=$('assist').hidden=$('switches').hidden=true;
  show('location','白潮隧道　·　西出口');show('channel','CAM 04');
  text('来电　 /　 未知号码','值班室的电话响了。','我叫林舟。我姐林雁三年前进了这条隧道，后来就失踪了。今晚，我又回到了这间值班室。');
  msg('电话线早就拆了。插头还在我脚边。');
  button('接电话，打开声音',()=>pickUp(true),'go');
  button('静音接听',()=>pickUp(false),'soft')
 }
 function pickUp(audible){
  phase='call';setSound(audible);
  if(audible){callBell();later(450,()=>speak('ask',.3))}
  show('subtitle','“'+request+'”');msg('检修道在左，车道在右。两盏灯每次只能亮几秒。');
  text('正在通话','是我姐的声音。','她说她就在出口。监控上怎么连个人影都没有？');
  $('actions').replaceChildren();$('switches').hidden=false;enableSwitches(true);resetHint()
 }
 function enableSwitches(enabled){
  for(const id of Object.keys(sides)){
   $(id).disabled=!enabled;$(id).classList.toggle('on',id===lamp)
  }
 }
 function resetHint(){
  clues=0;$('hint').hidden=false;$('assist').hidden=true;show('hint','给点提示')
 }
 function hint(){
  const list=probed.length===2&&!challenged?['先别听声音像谁。对照你开的灯，她说对了几次？','点开检修道灯那次。她说亮的却是车道灯。']:!probed.length?['她想让你照亮哪条路？','试试车道灯。开错也没事。']:
   probed.length===1?['她说的，和你刚才按的开关对得上吗？','换一盏灯试试。听听她怎么回答。']:
   ['说同一句话不难。要是连中间停了多久都一样呢？','点「对比两次回话」，把两段录音的开头对齐。'];
  $('assist').hidden=false;show('assist',list[clues++]);
  $('hint').hidden=clues>=list.length;show('hint','再给点提示')
 }
 function test(id){
  if(phase!=='call'||busy)return;
  clearSounds();busy=true;lamp=id;changed=performance.now();enableSwitches(false);
  $('actions').replaceChildren();$('assist').hidden=$('hint').hidden=true;
  noise(2100,220,.15,.17,id==='road'?.5:-.5);show('subtitle','');
  text('正在通话',sides[id]+'亮了。',id==='road'?'车道上空荡荡的。':'栏杆边站着一个人。');
  msg('我把听筒贴到耳边。');
  later(delays[id],()=>{
   speak('reply',.3);show('subtitle','“'+answer+'”')
  });
  later(delays[id]+(sound?3260:1250),()=>{
   const again=probed.includes(id);
   if(!again)probed.push(id);
   lamp='';busy=false;enableSwitches(true);
   $('log').innerHTML=probed.map((side,i)=>'<div><b>第 '+(i+1)+' 次 · '+sides[side]+'</b><br>“'+answer+'”</div>').join('');
   if(probed.length===1){
    if(id==='road'){
     text('正在通话','她在哪儿？',again?'那人的衣角刚才又动了一下。':'车道上没人。倒是左边的栏杆旁，好像有块衣角在动。');
     msg('左边那条窄路是给检修工走的。')
    }else{
     text('正在通话','车道灯？','我低头看了看开关。上头写着“检修道”。');
     msg('她真能看见我开的灯吗？')
    }
    if(again)msg('我又按了一次同一个开关。她连回话都没变。');
    button('再听她刚才怎么说',()=>playBack(id),'soft')
   }else{
    text('两次试灯','哪次她说错了？','点一下那条记录。');
    msg('左边那个人还在。电话里没人再说话了。');
    $('switches').hidden=true;
    $('log').replaceChildren();
    for(const [i,side] of probed.entries()){
     const entry=document.createElement('button');
     entry.dataset.lamp=side;
     entry.innerHTML='<b>第 '+(i+1)+' 次 · '+sides[side]+'</b><br>“'+answer+'”';
     entry.onclick=()=>question(side);$('log').append(entry)
    }
   }
   resetHint()
  })
 }
 function question(side){
  if(side==='road'){
   show('note','这次我确实开了车道灯。另一次呢？');
   $('log').querySelector('[data-lamp=road]').classList.add('checked');return
  }
  challenged=true;
  text('通话中','那次，车道根本没亮。','“姐？你再说一遍。你现在在哪儿？”');
  msg('听筒里只剩下雨声。');
  $('log').innerHTML='<div><b>检修道灯亮起时</b><br>“'+answer+'”</div>';
  button('挂断电话',disconnect,'go');
  button('对比两次回话（可选）',compare);
  resetHint()
 }
 function playBack(id){
  if(!sound)setSound(true);
  const shift=lab.open&&id===probed[1]?offset():0;
  const start=lab.open?1000:0;
  speak('reply',id==='road'?.32:-.32,0,(start+delays[id]+shift)/1000);
  if(!lab.open)show('subtitle','“'+answer+'”')
 }
 // 取实际回话的 WAV 样本求峰值，静音时可直接从波形推断。
 function waveform(){
  const bytes=Uint8Array.from(atob(radioClips.reply),v=>v.charCodeAt(0));
  const data=new DataView(bytes.buffer),rate=data.getUint32(24,true);
  let at=12;
  while(data.getUint32(at,false)!==0x64617461){
   const size=data.getUint32(at+4,true);at+=8+size+(size%2)
  }
  const samples=data.getUint32(at+4,true)/2;
  const peaks=new Float32Array(Math.ceil(samples/rate*100));
  for(let j=0;j<samples;j++){
   const i=Math.floor(j/rate*100);
   peaks[i]=Math.max(peaks[i],Math.abs(data.getInt16(at+8+j*2,true)))
  }
  const max=Math.max(...peaks);
  return peaks.map(amp=>Math.sqrt(amp/max)*43)
 }
 const peaks=waveform();
 const offset=()=>Number($('offset').value);
 function compare(){
  hush();lab.showModal();draw();
  show('report',found?'刚才两段回话的波形完全对上了。':'试着让两排尖峰上下重合。静音也能看。')
 }
 function draw(){
  const ctx=$('chart').getContext('2d');
  show('value',(offset()>0?'+':'')+offset()+' 毫秒');
  ctx.fillStyle='#050f10';ctx.fillRect(0,0,820,244);
  for(let x=154;x<810;x+=29){ctx.fillStyle='#182a26';ctx.fillRect(x,8,1,228)}
  for(const [i,id] of probed.entries()){
   const y=62+120*i,start=delays[id]+(i?offset():0);
   ctx.fillStyle=i?'#f8bd77':'#82dabb';ctx.fillRect(150,y,658,1);
   ctx.font='22px "Microsoft Yahei",sans-serif';ctx.fillText(sides[id],13,y+6);
   for(let j=0;j<peaks.length;j++){
    const x=150+(start+1000+j*10)*.099;
    ctx.fillRect(x,y-peaks[j],1,2*peaks[j])
   }
  }
 }
 function match(){
  const delta=delays[probed[1]]+offset()-delays[probed[0]];
  if(Math.abs(delta)>25){
   show('report',delta>0?'第二段晚了点，往左挪。':'第二段早了点，往右挪。');return
  }
  found=true;
  show('report','连换气时的颤音都对上了。两次放的都是同一段录音。');
  show('closeLab','回到监控　✓');
  show('finish','额外发现　·　重复播放的录音');
  $('assist').hidden=$('hint').hidden=true;
  if(phase==='call')text('录音已核对','有人在放录音。','要是我姐在外面，谁在电话那头放她的声音？');
  if(!$('log').querySelector('.found'))$('log').insertAdjacentHTML('beforeend','<div class="found">两次回话的波形完全重合。</div>')
 }
 function disconnect(){
  clearSounds();phase='silent';$('actions').replaceChildren();
  $('switches').hidden=$('assist').hidden=$('hint').hidden=true;
  text('通话结束','我放下听筒。','');show('subtitle','');msg('电话那头安静了。');
  noise(430,60,.18,.3,.38);
  later(1270,()=>{
   phase='glass';changed=performance.now();
   show('channel','');show('location','值班室　·　观察窗');
   for(const delay of cadence)knock(-.42,delay/1000,.52);
   msg('有人在敲窗户。两下。停了一会儿，又一下。');
   show('subtitle','[ 窗外传来敲击声 ]')
  });
  later(3070,()=>{
   show('subtitle','“小舟，别开门。”');speak('wake',-.6);
   text('窗外','还是我姐的声音。',found?'我盯着桌上的电话。刚才那段录音里，她可没说这句。':'我低头看了一眼。听筒好好地搁在座机上。')
  });
  later(5540,()=>{
   msg('她挪开手。玻璃左边，雾里留了两道印子。');
   show('phase','片段结束');
   show('finish',found?'额外发现　·　重复播放的录音':'另有一条线索可以调查');
   button('再试一次',reset,'go');
   button('回看两次录音',compare,'soft')
  })
 }
 function shine(left,power){
  const x=left?198:854,y=left?132:88,ground=left?251:762;
  const color=left?'#c4f9ee':'#ffe1a9';
  c.save();fxAlpha(power);c.globalCompositeOperation='screen';
  const cone=fade(y,592,color+'86',color+'04');
  path(cone,[x-10,y,x+10,y,ground+286,561,ground-287,561]);
  glow(x,y,84,color+'d8');oval(x,y,14,5,'#fffce7');
  spot(ground,516,302,81,color+'4d');
  roadLight(ground,470,284,152,color,.66,135);
  c.restore()
 }
 function render(now){
  requestAnimationFrame(render);
  if(document.hidden||now-lastFrame<33||phase==='load')return;
  lastFrame=now;
  const elapsed=Math.max(0,now-started),age=Math.max(0,now-changed);
  const motion=reduced.matches?0:elapsed,sec=137+Math.floor(elapsed/1000);
  show('time','02:'+String((15+Math.floor(sec/60))%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'));
  c=film;
  if(phase!=='glass'){
   drawFull('portal');
   box(0,0,W,H,'#0206074e');
   const light=lamp?smooth(0,160,age):0;
   if(lamp)shine(lamp==='walk',light);
   const lit=lamp==='walk'?light:0;
   c.save();
   fxAlpha(lit>.1?.98:probed.includes('walk')?.73:.21);
   person(227,470,209,lit>.35?5:4,lit);
   c.restore();
   rain(motion/1000);
  }else{
   drawFull('glass');
   if(age<300&&!reduced.matches)roll(now,.28*(1-age/300));
   // 窗上的记号已在原画中。凝结的雾慢慢散开，露出原来的笔画。
   const mist=1-smooth(2350,4700,age);
   if(mist>0){
    c.save();fxAlpha(mist);
    spot(287,264,338,378,'#345859ff');
    spot(281,264,235,261,'#35595aff');
    c.restore()
   }
  }
  beads(motion,.6);dirt(motion,.85)
 }
 $('volume').onclick=()=>setSound(!sound);
 $('reset').onclick=reset;
 $('hint').onclick=hint;
 for(const id of Object.keys(sides))$(id).onclick=()=>test(id);
 $('closeLab').onclick=()=>lab.close();lab.onclose=hush;
 $('offset').oninput=()=>{hush();draw();show('report','')};
 $('match').onclick=match;
 $('listenA').onclick=()=>playBack(probed[0]);$('listenB').onclick=()=>playBack(probed[1]);
 $('reset').disabled=true;
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)audio?.suspend().catch(()=>{});
  else if(sound)audio?.resume().catch(()=>{})
 });
 Promise.all(['portal','walker','glass'].map(async key=>{
  const img=new Image();img.src='./art/'+key+'.png';await img.decode();art[key]=img
 })).then(()=>{
  grainInit();reset();$('reset').disabled=false;requestAnimationFrame(render)
 }).catch(()=>msg('画面没有加载好。请完整解压试玩包，再打开 index.html。'))
})();
