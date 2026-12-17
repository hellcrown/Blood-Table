'use strict';
const {tapes,files,questions,names}=Rewind;
const SAVE='blood.rewind.case.1', SET='blood.rewind.options.1', ALBUM='blood.rewind.endings.1';
const panel=$('panel');
function read(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function write(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
let g=Rewind.restore(read(SAVE,null)), album=read(ALBUM,[]),prefs=read(SET,{});
if(!Array.isArray(album))album=[];
fear=typeof prefs.fear==='boolean'?prefs.fear:!matchMedia('(prefers-reduced-motion: reduce)').matches;
sound=prefs.sound===true;
let inGame=false,scene='',active=true,saveTimer=0,beat=0,modal='',held=null,dragging=false,dragTick=0,lastPlay=0,lastFrame=0;
let lastShock=-1e6,footAt=-10000;
const has=k=>g.evidence.includes(k);
const incoming=()=>has('cuff')&&has('slip')&&!g.phone;
const btn=(key,label,id='',style='')=>'<button data-do="'+key+'" data-id="'+id+'" class="'+style+'">'+label+'</button>';
const toggle=(key,label,id,on)=>'<button data-do="'+key+'" data-id="'+id+'" aria-pressed="'+on+'">'+label+'</button>';
const imageTag=key=>'<img src="./art/'+key+'.png" alt="">';
const paper=(label,body)=>'<div class="paper"><b>'+label+'</b>'+body+'</div>';
const line=(...nodes)=>'<div class="row">'+nodes.join('')+'</div>';
const section=(...nodes)=>'<section>'+nodes.join('')+'</section>';
const textP=s=>'<p>'+s+'</p>';
function save(){
 clearTimeout(saveTimer);
 if(!g?.seat)return;
 show('autosave',write(SAVE,g)?'已自动保存':'浏览器无法保存进度')
}
function settings(){
 for(const el of document.querySelectorAll('.fear'))el.textContent='强惊吓　'+(fear?'开':'关');
 for(const el of document.querySelectorAll('.sound'))el.textContent='声音　'+(sound?'开':'关');
 show('warning',fear?'会有突然出现的人脸和敲击声。可以关掉强惊吓。':'已关闭突然贴脸的画面。关掉声音也能靠字幕玩。')
}
function stop(){
 playing=false;held=null;lastCue='';hush();
 if(inGame)labelButton('play','play','播放')
}
function sheet(title,html,key='',close=true){
 stop();modal=key;
 $('sheet').innerHTML='<div class="line"><h2 id="dialogTitle" tabindex="-1">'+title+'</h2>'+(close?btn('close','返回　×'):'')+'</div>'+html;
 if(!panel.open)panel.showModal();
 $('dialogTitle').focus({preventScroll:true});panel.scrollTop=0;settings()
}
function closeSheet(){
 hush();modal='';panel.close();
 if(inGame){update();save()}
}
function home(){
 stop();prologue=0;recap=false;$('opening').hidden=true;inGame=false;scene='';effectStart=null;panel.close();$('home').hidden=false;
 $('station').hidden=$('ending').hidden=true;
 $('start').innerHTML=(g?.seat?btn('continue',g.closure!==null?'看上次的结局':'继续调查','','primary'):'')+
  btn('new',g?.seat?'重新开始':'开始调查','',g?.seat?'':'primary');
 show('status',g?.seat?'已找到证据 '+g.evidence.length+' / 7　·　已看过的结局 '+album.length+' / 4':'进度会自动保存在这个浏览器里。');
 if(location.protocol==='file:')document.querySelector('a.exit').hidden=true;
 settings();window.scrollTo(0,0)
}
function enter(fresh){
 if(fresh){g=Rewind.initial();g.seat=true;g.pos[0]=9;lastShock=-1e6;footAt=-10000;alignment=0}
 stop();prologue=0;recap=false;reveal='';lightAt=-10000;$('opening').hidden=true;
 inGame=true;panel.close();modal='';$('home').hidden=$('ending').hidden=true;$('station').hidden=false;
 syncAudio();update();save();paint(performance.now());sweep(performance.now());window.scrollTo(0,0);
 msg(fresh?'也可以按住「倒带」，看到那只手时会自动停下。':'已恢复上次的进度。点「怎么玩」可以重看开场。')
}
function syncHead(){
 t=g.pos[g.reel];d=g.distance;zoom=Boolean(g.tool[g.reel]);stage=has('cuff')?1:0;shadow=g.phone;
}
function stamp(x){
 const sec=tapes[g.reel].start+x;
 return '02:'+String(16+Math.floor(sec/60)).padStart(2,'0')+':'+(Math.floor(sec*100+.0001)%6000/100).toFixed(2).padStart(5,'0')
}
function readout(){
 if(scene)return;
 $('slider').value=t;
 show('time',stamp(t));show('stamp',stamp(t).slice(0,8));
 show('state','三年前　·　'+(playing?'播放中':'已暂停'));
 show('caption',cue()?.[2]||'');
 objective()
}
function update(){
 if(!inGame)return;
 syncHead();const i=g.reel,r=tapes[i];
 const tabs=$('tapes'),lock=!g.power;
 if(tabs.dataset.lock!==String(lock)){
  tabs.dataset.lock=lock;
  tabs.innerHTML=tapes.map((a,j)=>toggle('tape',icon(j===3?(lock?'lock':'audio'):'video')+a.title,j,j===i)).join('')
 }
 for(const [j,el] of Array.from(tabs.children).entries()){
  el.setAttribute('aria-pressed',i===j);
  el.classList.toggle('complete',j===3?has('order')&&has('check'):has(['cuff','coat','pump'][j]))
 }
 $('slider').max=r.length;show('left',stamp(0).slice(0,8));show('right',stamp(r.length).slice(0,8));
 labelButton('play',playing?'pause':'play',playing?'暂停':'播放');
 $('channels').hidden=i!==3;$('tool').hidden=i===3;
 if(i===3){
  if(!$('channels').childElementCount)$('channels').innerHTML=['全部','值班长','7 号桌'].map((s,j)=>toggle('channel',s,j,j===g.tool[3])).join('');
  for(const el of $('channels').children)el.setAttribute('aria-pressed',Number(el.dataset.id)===g.tool[3]);
 }else{
  labelButton('tool',i===2?'audio':'zoom',zoom?['返回全景','返回全景','恢复原声'][i]:r.tool);
  $('tool').setAttribute('aria-pressed',zoom)
 }
 show('lens',i===3?['全部声音','只听值班长','只听 7 号桌'][g.tool[3]]:zoom?['副驾特写','袖口特写','已消除杂音'][i]:'');
 labelButton('pin',i<2?'camera':'audio',i<2?'保存截图':'保存录音');
 show('range','范围 '+g.range+' 米');show('book',g.evidence.length+'/7');
 show('ring',incoming()?'有来电':'问证人');$('phone').classList.toggle('bad',incoming());
 show('paper',d>g.range?'那个人还在更远的地方。点「范围」看远一点。':
  d===0?'玻璃上有一只手。':d<=1?'他就在窗外。不开窗也能继续查。':
  d<12?'他已经过了铁门。再关门也挡不住他了。':
  g.power?'铁门开了。再倒带，他就能走进来。':
  d===12?'铁门把他挡住了。你可以放心倒带。':
  d<36?'你每倒带一秒，他就走近一米。铁门能把他挡在 12 米外。':'绿点是门外的人。试着倒带，看看他会不会动。');
 readout()
}
function setTool(mode){
 stop();lightAt=-10000;
 g.tool[g.reel]=mode;cutAt=performance.now();
 noise(1050,230,.16,.056);update();save();playCue(true);
 msg(g.reel===3?['现在能听到两边的声音。','只听值班长说话。','只听 7 号桌的人说话。'][mode]:mode?tapes[g.reel].note:'已恢复原来的录像。')
}
function tape(i){
 if(i===3&&!g.power){power(true);return}
 stop();g.reel=i;lightAt=-10000;cutAt=performance.now();update();
 msg(tapes[i].note);noise(1200,290,.13,.09);save()
}
function seek(target,last=false){
 const prev=g.distance,now=performance.now();Rewind.seek(g,target,last);syncHead();
 if(Math.floor(prev+.00001)>Math.floor(d+.00001)&&now-footAt>150){foot();footAt=now}
 if(d<=12&&prev>12&&!g.power){knock(-.73);msg('铁门挡住了它。你还可以继续倒带。')}
 if(d<=1&&prev>1){knock(.75);knock(.58,.29);msg('他停在窗外了。你可以去「电源和门窗」看看。')}
 if(prev!==d&&[36,12,1,g.range].some(x=>prev>=x&&d<=x))update();else readout();
 clearTimeout(saveTimer);saveTimer=setTimeout(save,280)
}
function startPlay(){
 if(playing){stop();readout();msg('已暂停。现在可以慢慢看。');return}
 if(t>=tapes[g.reel].length){msg('已经到结尾了。往左拖进度条，或者按住「倒带」。');return}
 playing=true;lastPlay=performance.now();update();playCue();msg('播放时他不会靠近。再点一次就能暂停。')
}
function pin(){
 stop();update();const k=Rewind.capture(g);
 if(!files[k]){msg(k);return}
 if(k==='cuff'&&!has(k)){cutAt=performance.now();exhale(.72)}
 collect(k);if(g.reel>=2)playCue(true)
}
function collect(k){
 if(!has(k)){g.evidence.push(k);noise(2610,630,.17,.18);ringDue=0}
 msg('已保存「'+files[k][0]+'」。点「我的证据」可以再看。');update();save()
}
function scan(side){
 stop();lightAt=performance.now();g.scans++;g.lights=[...g.lights,side].slice(-2);

 noise(1840,370,.14,.19);voice(930,830,.18,.038);
 msg(side+'灯亮了。'+(g.phone?'听筒里响起一句话，“你开了左灯。”':'光柱掠过路肩，雷达上还是只有一个人。'));
 if(side==='右'&&g.phone)g.wrongSide=true;
 update();save()
}

function beginScene(key){
 stop();if(panel.open)closeSheet();
 effectStart=performance.now();scene=key;beat=0;lightAt=-10000;
 if(key==='call'){g.phone=true;stage=1;shadow=true;lastShock=effectStart;speak('call',.45)}
 if(key==='chief'){g.chief=true;speak('chief',.2)}
 if(key==='glass')speak('window',-.2);
 show('caption','');show('state','');show('stamp','');show('lens','');
 $('station').classList.add('interrupted');objective();
 $('skip').hidden=false;save();
 if(innerWidth<=980)$('film').scrollIntoView({block:'center'})
}
function finishScene(){
 if(!scene)return;
 const key=scene;scene='';effectStart=null;beat=0;hush();
 document.body.classList.remove('glitch');$('station').classList.remove('interrupted');$('skip').hidden=true;
 update();save();
 if(key==='swap'){review();return}
 if(key==='glass'){power();return}
 if(key==='chief'){phone();return}
 msg('电话断了。想查这个声音，点「问证人」里的「对比两段录音」。')
}
function sequence(now){
 const ms=now-effectStart;
 if(scene==='call'){
  if(ms>8250){finishScene();return}
  if(!beat&&ms>2620){beat++;exhale(.75);knock(.75,0,.56);knock(.74,.25,.53)}
  if(beat===1&&ms>=4620){beat++;if(fear&&ms<5700){impact();document.body.classList.add('glitch')}}
  show('caption',ms<2400?'“小舟，别再往回拉了。”':ms<4190?'“你要看的人，坐在车里。”':ms<4600?'[ 右侧玻璃响了两下 ]':ms>7040?'[ 通话中断 ]':'')
 }else if(scene==='chief'){
  if(ms>4400){finishScene();return}
  if(!beat&&ms>2310){beat++;noise(2500,280,.39,.24)}
  show('caption',ms<3000?'周岚　“你看见的，是这样吗？”':'[ 通话断了。上次上线是三年前。 ]')
 }else if(scene==='glass'){
  if(ms>6100){finishScene();return}
  show('caption',ms>840?'“别把她划掉。往下添一行。”':'[ 袖口擦过玻璃 ]')
 }else{
  if(ms>3820){finishScene();return}
  if(!beat&&ms>1640){beat++;impact()}
  show('caption',ms<1310?'[ 打印机空走了两行 ]':'')
 }
}
function animate(now){
 requestAnimationFrame(animate);
 if(!active||panel.open||now-lastFrame<30)return;
 if(prologue===1){lastFrame=now;pastFrame(now);return}
 if(!inGame||prologue)return;
 lastFrame=now;
 if(held!==null&&now-held>245){
  if(!dragging){dragging=true;dragTick=now;noise(1300,450,.32,.09)}
  if(t>0&&now>dragTick){
   const first=g.reel===0&&!has('cuff')&&t>4;
   const target=t-Math.min(100,now-dragTick)*.0024;
   if(first&&target<=4){seek(4);held=null;msg('就在这儿。点「放大副驾」看那只手。')}
   else seek(target)
  }
  dragTick=now
 }
 if(playing&&now>lastPlay){
  const v=t+Math.min(.17,(now-lastPlay)/1000);lastPlay=now;
  seek(v);playCue();
  if(v>=tapes[g.reel].length){playing=false;update();save();msg('播放完了。按住「倒带」或拖动进度条回看。')}
 }
 if(scene)sequence(now);
 ambient(now);paint(now);sweep(now)
}
function dispatch(key,id){
 if(scene){if(key==='skip'||key==='menu')finishScene();return}
 switch(key){
  case 'new':
   if(g?.seat)sheet('要从头开始吗？',textP('开始新的调查会替换上次的进度。看过的结局会保留。')+line(btn('intro','从头开始','','primary'),btn('close','先不重来')),'restart');
   else onboard(1,false);break;
  case 'recap':onboard(1,true);break;
  case 'intro':onboard();break;
  case 'letter':onboard(2);break;
  case 'begin':enter(!recap);break;
  case 'continue':if(g.closure!==null)ending(g.closure,false);else enter(false);break;
  case 'home':home();break;
  case 'resume':g.closure=null;enter(false);break;
  case 'close':closeSheet();break;
  case 'sound':case 'fear':
   if(key==='sound'){sound=!sound;syncAudio();if(sound)voice(322,145,.16,.13)}
   else fear=!fear;
   write(SET,{sound,fear});settings();
   if($('soundNotice')&&sound)$('soundNotice').remove();
   break;
  case 'tape':tape(+id);break;
  case 'play':startPlay();break;
  case 'tool':setTool((g.tool[g.reel]+1)%(g.reel===3?3:2));break;
  case 'channel':setTool(+id);break;
  case 'follow':follow();break;
  case 'locate':follow(true);break;
  case 'pin':pin();break;
  case 'range':
   g.range=g.range===50?15:g.range===15?3:50;update();save();
   msg(g.range<d?'范围太小，看不到他了。再点一下切换范围。':'现在能看到 '+g.range+' 米内的动静。');break;
  case 'beam':scan(id);break;
  default:deskAction(key,id)
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-do]');
 if(button)dispatch(button.dataset.do,button.dataset.id)
});
$('back').onpointerdown=e=>{
 if(scene||e.button!==0)return;
 stop();e.currentTarget.setPointerCapture(e.pointerId);held=performance.now();dragging=false
};
$('back').onpointerup=$('back').onpointercancel=$('back').onlostpointercapture=()=>{held=null};
$('back').onclick=e=>{
 if(!scene&&(!dragging||!e.detail)){stop();seek(t-1)}
 dragging=false
};
$('slider').oninput=e=>{
 if(scene){e.target.value=t;return}
 stop();seek(+e.target.value);
 if(!has('cuff')&&!g.reel&&d>12)msg(Rewind.near(t,4)?(zoom?'可以保存截图了。':'就是这里。现在放大副驾。'):t>4?'再往左一点，找到 02:17:12。':'拖过了，往右回一点。')
};
$('radar').onclick=e=>{if(!scene)scan(e.offsetX<$('radar').clientWidth/2?'左':'右')};
panel.addEventListener('cancel',e=>{e.preventDefault();if(modal==='intro')home();else closeSheet()});
document.addEventListener('keydown',e=>{
 if(panel.open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(prologue){
  if(e.key==='Escape')home();
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'&&!e.repeat){e.preventDefault();dispatch(prologue===1?'letter':'begin')}
  return
 }
 if(!inGame)return;
 if(e.key==='Escape'){e.preventDefault();dispatch('menu');return}
 if(scene)return;
 if(e.key.startsWith('Arrow')&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();stop();seek(t+(e.key==='ArrowLeft'?-.05:.05));return
 }
 if(e.repeat)return;
 if(e.target===$('radar')&&['Enter','Space'].includes(e.code)){e.preventDefault();scan('左');return}
 if(e.code==='Space'){e.preventDefault();startPlay()}
 if(e.code==='KeyF')dispatch('tool');
 if(e.code==='KeyS')pin()
});
function suspend(){
 active=false;stop();if(scene)finishScene();
 if(inGame)save();if(audio)audio.suspend()
}
function resumeAudio(){active=!document.hidden;if(active&&audio&&sound)audio.resume().catch(()=>{})}
window.addEventListener('blur',suspend);
window.addEventListener('focus',resumeAudio);
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',resumeAudio);
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resumeAudio());
async function boot(){
 settings();const keys=['portal','unit17','walker','wrist','visitor','station','pump','exchange','empty','depart','normal','chief','other','glass'];
 let n=0;
 try{
  await Promise.all(keys.map(async key=>{
   const im=new Image();im.src='./art/'+key+'.png';await im.decode();art[key]=im;
   show('status','正在载入画面　'+(++n)+' / '+keys.length)
  }));
  grainInit();home();requestAnimationFrame(animate)
 }catch{show('status','有画面没能打开，请刷新页面。离线游玩时要先完整解压游戏包。')}
}
boot();
