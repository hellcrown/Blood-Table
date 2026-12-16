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
 show('autosave',write(SAVE,g)?'已自动保存':'本次未存盘')
}
function settings(){
 for(const el of document.querySelectorAll('.fear'))el.textContent='强惊吓　'+(fear?'开':'关');
 for(const el of document.querySelectorAll('.sound'))el.textContent='声音　'+(sound?'开':'关');
 show('warning',fear?'含突然贴脸、画面干扰和敲击声。可关闭强惊吓。':'减弱模式已开启。所有线索均有字幕。')
}
function stop(){
 playing=false;held=null;lastCue='';hush();
 if(inGame)show('play','▶　正放')
}
function sheet(title,html,key='',close=true){
 stop();modal=key;
 $('sheet').innerHTML='<div class="line"><h2>'+title+'</h2>'+(close?btn('close','返回　×'):'')+'</div>'+html;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;settings()
}
function closeSheet(){
 hush();modal='';panel.close();
 if(inGame){update();save()}
}
function home(){
 stop();inGame=false;scene='';effectStart=null;panel.close();$('home').hidden=false;
 $('station').hidden=$('ending').hidden=true;
 $('start').innerHTML=(g?.seat?btn('continue',g.closure!==null?'查看结案':'继续调查','','primary'):'')+
  btn('new','开始新夜班','',g?.seat?'':'primary');
 show('status',g?.seat?'本机存档　·　证物 '+g.evidence.length+' / 7　·　已见结局 '+album.length+' / 4':'单人案件　·　进度保存在当前浏览器');
 if(location.protocol==='file:')document.querySelector('a.exit').hidden=true;
 settings();window.scrollTo(0,0)
}
function onboard(added=false){
 sheet('夜班交接　/　07 席',
  '<span class="code">白潮隧道　·　拆除前一夜</span>'+
  textP('我是林舟。三年前的暴雨夜，司机贺成和我姐林雁开着养护车进洞。我在监控里看见两个人出来，签了全员撤离。')+
  textP('我找了她三年。今天，一个陌生女人寄来一张急救站的单子。她说，那天坐在车里的人是她。')+
  paper('留守物品　／　移交前逐件核验','监控终端一套　　内线电话一部<br>调度磁带四卷'+(added?'<br>双轨录音机一台　　✓ 补录':'<br>__________________________'))+
  textP(added?'出站名单也能补行。核实副驾、姐姐的去向和撤搜令，最后由你签字。':'桌角那台双轨录音机又被漏掉了。先把它补到表里。')+
  line(added?btn('begin','签收，打开监控','','primary'):btn('addRecorder','＋　补登录音机','','primary'),btn('home','暂不接班')),'intro',false);
 if(!added){syncAudio();speak('shift')}
}
function enter(fresh){
 if(fresh){g=Rewind.initial();g.seat=true;lastShock=-1e6;footAt=-10000;alignment=0}
 inGame=true;panel.close();modal='';$('home').hidden=$('ending').hidden=true;$('station').hidden=false;
 syncAudio();syncHead();update();save();paint(performance.now());sweep(performance.now());window.scrollTo(0,0);
 if(fresh){
  g.pos[0]=8.5;syncHead();startPlay();
  msg('向左拖动时间轴或长按倒带。留意左侧路肩和实时雷达。')
 }else msg('已恢复本机记录。查看证物册可免费复查原件。')
}
function syncHead(){
 t=g.pos[g.reel];d=g.distance;zoom=Boolean(g.tool[g.reel]);stage=has('cuff')?1:0;shadow=g.phone;
}
function stamp(x){
 const sec=tapes[g.reel].start+x;
 return '02:'+String(16+Math.floor(sec/60)).padStart(2,'0')+':'+(Math.floor(sec*100+.0001)%6000/100).toFixed(2).padStart(5,'0')
}
function readout(){
 $('slider').value=t;
 show('time',stamp(t));show('stamp',stamp(t));
 show('state',(g.reel===3?'REC 07':'CAM 0'+[4,2,3][g.reel])+(playing?'　▶':'　Ⅱ'));
 if(!scene)show('caption',cue()?.[2]||'');
 show('gate',g.power?'西卷门升起':'西卷门关闭')
}
function nextTask(){
 if(!has('cuff'))return ['谁坐在副驾？','副驾披着姐姐的黄雨衣。急救站按腕带编号登记，先看清那只伸出车窗的右手。','查看 A 卷','tape','0'];
 if(!has('slip'))return ['061 是谁？','腕带压在绷带上。去档案室拆开陌生女人寄来的附件。','拆开来信','slip'];
 if(incoming())return ['内线响了','来电没有分机号。线路另一头传来很轻的水声。','接听内线','call'];
 if(!has('coat'))return ['雨衣是谁的？','司机说，车门关上之前有人拍了两下。检修道留下了两张抓拍。','看检修道','tape','1'];
 if(!has('pump'))return ['还有人在呼叫','检修员的袖口有一块斜补丁。听一下被泵声盖住的分机。','看泵房','tape','2'];
 if(!has('log'))return ['是谁按的键？','档案室的操作流水里有一条合并记录。看一下当班签领人。','查操作流水','logs'];
 if(!has('order')||!has('check'))return ['听完全句','双轨录音机与卷门共用备用电。可以继续查清责任，也可先交人员复核单。','查看双轨','tape','3'];
 return ['最后一张表','原件已齐。为每条推断附上证物，核对名单后盖章。你也可以再去看看传声窗。','填写复核单','form']
}
function update(){
 if(!inGame)return;
 syncHead();const i=g.reel,r=tapes[i];
 show('cam',r.title+'　/　'+r.device);show('reel','ABCD'[i]+' 卷　·　三年前');
 $('tapes').innerHTML=tapes.map((a,j)=>toggle('tape','ABCD'[j]+'　'+a.title,j,j===i)).join('');
 $('slider').max=r.length;show('left',stamp(0).slice(0,8));show('right',stamp(r.length).slice(0,8));
 show('play',playing?'Ⅱ　暂停':'▶　正放');
 show('tool',i===3?['混音 → 左轨','左轨 → 右轨','右轨 → 混音'][g.tool[3]]:zoom?['返回广角','返回全景','恢复泵声'][i]:r.tool);
 $('tool').setAttribute('aria-pressed',zoom);show('lens',i===3?['合并声道','L　值班长','R　07 席'][g.tool[3]]:zoom?['副驾　×4.6','袖口　×1.6','B3　净音'][i]:'');
 show('pin',i<2?'截帧取证':'截取录音');
 show('range',g.range+' m 档');show('book','打开证物册　'+g.evidence.length+' / 7');
 show('phone',incoming()?'● 来电':'内线');$('phone').classList.toggle('bad',incoming());
 const [h,n,b,key,id]=nextTask();show('heading',h);show('note',n);show('task',b);
 $('task').dataset.do=key;$('task').dataset.id=id||'';
 $('paper').innerHTML=g.distance<=1?'观察窗外有动静。<br>传声窗　'+(g.window?'已打开':'已关闭'):
  g.distance<12?'有人走过了卷门。<br>切断电源也没用。':
  g.distance<=32?'值班批注　／　退一秒，近一米。<br>西卷门在十二米处。':'旧档　／　养护 17<br>贺成　林雁　　已撤离';
 readout()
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
 if(d<=1&&prev>1){knock(.75);knock(.58,.29);msg('它停在一米外。配电与窗里还有一只独立的开关。')}
 if(Math.floor(prev)!==Math.floor(d))update();else readout();
 clearTimeout(saveTimer);saveTimer=setTimeout(save,280)
}
function startPlay(){
 if(playing){stop();readout();return}
 if(t>=tapes[g.reel].length){msg('读头已到片尾。先倒带或将时间轴向左拖。');return}
 playing=true;lastPlay=performance.now();update();playCue();msg('正放不改变回波距离。暂停后可取证。')
}
function pin(){
 stop();const k=Rewind.capture(g);
 if(!files[k]){msg(k);return}
 if(k==='cuff'&&!has(k)){cutAt=performance.now();exhale(.72)}
 collect(k);if(g.reel>=2)playCue(true)
}
function collect(k){
 if(!has(k)){g.evidence.push(k);noise(2610,630,.17,.18);ringDue=0}
 msg('已固定「'+files[k][0]+'」。可在证物册中复查。');update();save()
}
function scan(side){
 stop();lightAt=performance.now();g.scans++;g.lights=[...g.lights,side].slice(-2);
 g.reel=0;g.tool[0]=0;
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
 show('reel',key==='glass'?'观察窗　/　今夜':'内线　/　号码未知');
 $('skip').hidden=false;save();
 if(innerWidth<=980)$('film').scrollIntoView({block:'center'})
}
function finishScene(){
 if(!scene)return;
 const key=scene;scene='';effectStart=null;beat=0;hush();
 document.body.classList.remove('glitch');$('skip').hidden=true;
 update();save();
 if(key==='swap'){review();return}
 if(key==='glass'){power();return}
 if(key==='chief'){phone();return}
 msg('线路中断。点亮左右探照灯，或者去内线核实来电。')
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
  show('caption',ms<3000?'周岚　“你看见的，是这样吗？”':'[ 线路离线　／　最后登录于三年前 ]')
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
 if(!inGame||!active||panel.open||now-lastFrame<30)return;
 lastFrame=now;
 if(held!==null&&now-held>245){
  if(!dragging){dragging=true;dragTick=now;noise(1300,450,.32,.09)}
  if(t>0&&now>dragTick)seek(t-Math.min(100,now-dragTick)*.0024);
  dragTick=now
 }
 if(playing){
  const v=t+Math.min(.17,(now-lastPlay)/1000);lastPlay=now;
  seek(v);playCue();
  if(v>=tapes[g.reel].length){playing=false;update();save()}
 }
 if(scene)sequence(now);
 ambient(now);paint(now);sweep(now)
}
function dispatch(key,id){
 if(scene){if(key==='skip'||key==='menu')finishScene();return}
 switch(key){
  case 'new':
   if(g?.seat)sheet('重新接班',textP('确认签收新夜班后，将替换这次调查的证据与进度。已见结局仍然保留。')+btn('intro','准备新交接单'),'restart');
   else onboard();break;
  case 'intro':onboard();break;
  case 'addRecorder':onboard(true);break;
  case 'begin':enter(true);break;
  case 'continue':if(g.closure!==null)ending(g.closure,false);else enter(false);break;
  case 'home':home();break;
  case 'resume':g.closure=null;enter(false);break;
  case 'close':closeSheet();break;
  case 'sound':case 'fear':
   if(key==='sound'){sound=!sound;syncAudio();if(sound)voice(322,145,.16,.13)}
   else fear=!fear;
   write(SET,{sound,fear});settings();break;
  case 'tape':tape(+id);break;
  case 'play':startPlay();break;
  case 'tool':
   stop();g.tool[g.reel]=(g.tool[g.reel]+1)%(g.reel===3?3:2);
   cutAt=performance.now();noise(1050,230,.16,.056);update();save();
   msg(tapes[g.reel].note);playCue(true);break;
  case 'pin':pin();break;
  case 'range':
   g.range=g.range===50?15:g.range===15?3:50;update();save();
   msg(g.range<d?'回波在本档量程外。再点一次可以换档。':'量程已切换。位置固定的横线是卷门或观察窗。');break;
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
$('slider').oninput=e=>{if(scene){e.target.value=t;return}stop();seek(+e.target.value)};
$('radar').onclick=e=>{if(!scene)scan(e.offsetX<$('radar').clientWidth/2?'左':'右')};
panel.addEventListener('cancel',e=>{e.preventDefault();if(modal==='intro')home();else closeSheet()});
document.addEventListener('keydown',e=>{
 if(!inGame||panel.open||e.ctrlKey||e.metaKey||e.altKey)return;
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
   show('status','正在装带　'+(++n)+' / '+keys.length)
  }));
  grainInit();home();requestAnimationFrame(animate)
 }catch{show('status','有画面尚未载入，请确认 art 素材目录完整后刷新。')}
}
boot();
