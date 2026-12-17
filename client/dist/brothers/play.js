'use strict';
const $=id=>document.getElementById(id),C=Cinema;
const saveKey='jinxing.last-show.1',pop=$('pop'),movie=$('movie');
const btn=(id,label,style='',arg='')=>`<button class="${style}" data-act="${id}" data-arg="${arg}">${label}</button>`;
const big=(id,s,arg='')=>btn(id,s,'gold',arg);
const row=(...buttons)=>`<div class="row">${buttons.join('')}</div>`;
const paper=t=>`<article class="paper">${t}</article>`;
const img=(key,alt)=>`<img class="still" alt="${alt}" src="${artwork(key)}">`;
const p=t=>`<p>${t}</p>`;
let g=null,album=[],prefs={audio:true,fear:true},storage=true,modal='',seq=[],cursor=0,after=null;
let timer,sceneTimer,subTimer,shockTimer,hints=0,pieces=[],chosenSeat=[1,1],side=0,turn=0,knocks=0;
try{
 const old=JSON.parse(localStorage.getItem(saveKey)||'{}');
 g=C.load(old?.game);
 if(Array.isArray(old?.album))album=[...new Set(old.album.filter(i=>Number.isInteger(i)&&C.titles[i]))];
 prefs.audio=old?.audio!==false;
 prefs.fear=old?.fear??!matchMedia('(prefers-reduced-motion: reduce)').matches
}catch{storage=false}
function save(){
 try{localStorage.setItem(saveKey,JSON.stringify({game:g,album,...prefs}))}catch{storage=false}
}
const available=()=>!$('play').hidden&&!pop.open&&movie.hidden&&$('shock').hidden;
const settings=()=>btn('audio',prefs.audio?'声音 · 开':'声音 · 关')+btn('fear',prefs.fear?'强惊吓 · 开':'强惊吓 · 关');
function homeUI(){
 $('options').innerHTML=settings();
 $('start').innerHTML=g?big('resume',g.end>=0?'查看上次结局　›':'继续游戏　›')+btn('new','重新开始'):big('new','检票入场　 ›');
 $('links').innerHTML=btn('how','怎么玩')+btn('album',`已看结局　${album.length} / 4`);
 $('notice').textContent=!storage?'当前浏览器不允许存档。请在关闭之前玩完。':prefs.fear?'含突然贴脸和敲击声，可在右上角关闭强惊吓。':'已关闭强惊吓。所有对白和敲击都有字幕。'
}
function home(){
 dismiss();Walk.stop();Sound.ambience(false);save();
 $('home').hidden=false;$('play').hidden=true;homeUI()
}
function info(t){
 clearTimeout(subTimer);$('line').textContent=t;
 if(t)subTimer=setTimeout(()=>$('line').textContent='',4700)
}
function update(){
 if(g)$('goal').textContent=C.goal(g);
 save()
}
function scene(room,x,text=''){
 dismiss();$('home').hidden=true;$('play').hidden=false;
 g.room=room;g.x=x;if(room===1)g.visited=true;
 $('place').textContent=C.places[room];
 $('nav').innerHTML=btn('book','随身物品')+btn('hint','提示')+btn('menu','暂停');
 Walk.init(g,inspect,available);info(text);
 Sound.ambience(true);update();
 $('stage').focus({preventScroll:true})
}
function dismiss(){
 clearTimeout(timer);Sound.hush();modal='';
 if(pop.open)pop.close()
}
function panel(id,title,body,tag='',locked=false){
 const y=modal===id?pop.scrollTop:0;
 clearTimeout(timer);Sound.hush();Walk.stop();modal=id;
 $('inside').innerHTML=`<div class="heading"><div><small>${tag||(!$('play').hidden?C.places[g.room]:'金星电影院')}</small><h2 id="heading">${title}</h2></div>
 ${locked?'':btn('close','返回　×','close')}</div>${body}`;
 if(!pop.open)pop.showModal();
 pop.scrollTop=y;update()
}
function entry(){
 panel('how','从放映室出去',img('booth','放映室里有一张桌子、一台放映机和一扇红门')+
 p('你是许宁。七年前哥哥失踪了，今晚有人用他的名字给你寄了张票。你被锁在老电影院里，先找红门的备用钥匙。')+
 p('点画面上的圆圈，许宁会走过去查看。也可以按住左右箭头走，按 E 或空格查看最近的东西。点「随身物品」能重看线索。')+
 p('卡住了就点「提示」。第一次只给个方向，继续点才会告诉你答案。没有倒计时，结局可以重选。')+row(big('close','知道了')))
}
function menu(){
 panel('menu','暂停',row(settings())+p(prefs.fear?'会有突然出现的人脸和近距离音效。':'已关闭贴脸和突然的强音。')+
 row(btn('how','怎么玩'),btn('recap','重看开场'),btn('home','回到标题'),big('close','继续游戏'))+
 p(storage?'进度已存在本机浏览器。':'无法写入存档，本次进度只在页面打开时有效。'))
}
function hint(){
 const list=C.help(g);
 panel('hint',C.goal(g),list.slice(0,hints+1).map((s,i)=>`<p class="${i===hints?'bright':''}">${s}</p>`).join('')+
 row(hints<list.length-1?btn('more',hints===list.length-2?'直接告诉我':'再说一点'):'',big('close','回去试试')))
}
function book(){
 const items=[
 [g.picture,'兄弟合照',g.back?'小时候我敲墙，哥总比我多敲一下。':'右边穿黑夹克的是我。照片背后有字。'],
 [g.spliced,'接好的片头','胶片上有几格是电影票，可以用放映机慢慢找。'],
 [g.key,'黄铜钥匙','开红门的备用钥匙。抽屉密码是我们的老座位，04 排 07 座。'],
 [g.reel,'一小卷胶片','藏在 04 排 07 座底下。最外面那一格拍到了哥哥的手。'],
 [g.cassette,'旧磁带','哥哥塞在 03 排 08 座下的。两面都能听。'],
 [g.heard,'录音 · 有人坐在第四排','他把门锁上那晚，外面还有一个穿黑衣服的我。'],
 [g.flipped,'录音 · 头一回拍电影','小时候我把胶片倒着放，哥哥就从那扇绿门里退了出来。'],
 [g.screenKnock,'银幕的回声','我敲几声，它就学几声。'],
 [g.doorKnock,'门里的回声','门里总多响一下。'],
 [g.reverse,'停住的画面','哥伸出来的手停在了门外。']
 ].filter(t=>t[0]);
 panel('book','随身物品与笔记',paper('金星电影院　　7 月 14 日　夜场<br>寄件人　许远　　收件人　许宁<br><small>票上的座位号被水泡掉了。</small>')+
 items.map(([,k,v])=>`<h3>${k}</h3>${p(v)}`).join('')+row(g.picture?btn('photo','看合照'):'',big('close','收起来')))
}
const intro=[
 ['photo','七年前　·　金星电影院','我是许宁。七年前，我和我哥在这儿放电影。','first',4700],
 ['door','哥哥　许远','“小宁，待在里面。别开门。”','lock',3900,'door'],
 ['booth','1992 年夏天','那晚，他把我锁在放映室。后来，就再也没人见过他。','stop',5700],
 ['hall','今晚　·　最后一场','明早这儿就拆了。今晚，我得进去看一眼。','now',4600],
 ['booth','放映室　·　门锁响了','我刚跨进来，门就在背后锁上了。跟七年前一样。','',3800,'door']
];
function cut(list,done){
 dismiss();Walk.stop();seq=list;after=done;cursor=-1;
 movie.hidden=false;$('home').hidden=true;next()
}
function next(skip=false){
 clearTimeout(sceneTimer);Sound.hush();
 if(skip||++cursor>=seq.length){
  movie.hidden=true;const cb=after;after=null;cb?.();return
 }
 const [pic,small,msg,voice,delay,sfx]=seq[cursor];
 const still=$('still');still.style.backgroundImage=`url('${artwork(pic)}')`;
 still.className='';void still.offsetWidth;still.className='expose';
 $('sub').innerHTML=`<small>${small}</small><div>${msg}</div>`;
 if(sfx)Sound.fx(sfx);Sound.say(voice);sceneTimer=setTimeout(next,delay)
}
function scare(done){
 dismiss();Walk.stop();
 if(!prefs.fear){done();return}
 $('shock').hidden=false;Sound.fx('shock');
 clearTimeout(shockTimer);shockTimer=setTimeout(()=>{$('shock').hidden=true;done()},840)
}
function begin(){
 g=C.fresh();save();Sound.ambience(true);
 cut(intro,()=>scene(0,78,'先找备用钥匙。点圆圈就能走过去查看。'))
}
function resume(){
 $('home').hidden=true;Sound.ambience(true);scene(g.room,g.x);
 if(g.end!==-1)finalCard()
}
function photo(flip=false){
 g.picture=true;if(flip)g.back=true;
 panel('photo',flip?'哥写在照片背后的话':'那年我二十四岁',flip?paper('小宁，搬去县里以后别怕黑。<br><br>要是睡不着，还跟小时候一样，隔着墙敲。我就住你隔壁。<br>谁先敲都一样。你敲几下，我总比你多一下。<br><br>哥　　九二年七月')+
 p('有一次我敲了四十下。哥真回了四十一下。'):img('photo','穿白衬衣的哥哥搂着穿黑夹克的许宁')+p('我在右边，穿黑夹克。左边是我哥，许远。老说自己不上相，一拍照就乐。'),
 '金星电影院　/　留念');
 $('inside').insertAdjacentHTML('beforeend',row(big(flip?'photo':'flip',flip?'看正面':'翻到背面'),btn('close','收好')))
}
function edit(err=''){
 if(g.spliced)return panel('edit','接好的胶片',p('三截片头已经接好了。举到灯下能看见电影票的边。')+row(big('go','去放映机','machine')));
 const card=(i,j)=>btn('piece',C.films[i].join('　'),'strip',j);
 const order=[0,1,2].map(i=>pieces[i]===undefined?'<span class="empty">＋</span>':card(pieces[i],i)).join('');
 panel('edit','三截断开的胶片',p('哥怕把片子接反，在断口两边各画了一个相同的记号。第一截从 ▲ 开始，最后一截到 ■ 结束。')+
 `<div class="join">▲ ${order} ■</div><div class="parts">${[0,1,2].filter(n=>!pieces.includes(n)).map(i=>btn('add',C.films[i].join('　'),'strip',i)).join('')}</div>`+
 p(err||'点下排的胶片，按顺序放上去。点上排可以取下。')+
 row(btn('clear','全部取下'),pieces.length===3?big('splice','压下接片杆'):''))
}
function lock(msg=''){
 if(g.key)return panel('lock','空抽屉',p('红门钥匙已经在我手里。抽屉底写着“04 排 07 座”。')+row(big('go','去开红门','red')));
 panel('lock','抽屉上有把密码锁',paper('备用钥匙　／　老座位<br>先排，后座。各两位。')+
 `<div class="digits">${g.code.padEnd(4,'·').split('').join(' ')}</div>
 <div class="pad">${[1,2,3,4,5,6,7,8,9,0].map(n=>btn('num',n,'',n)).join('')}</div>`+
 row(btn('del','退一位'),big('unlock','拉开抽屉'))+
 p(msg||'哥喜欢把我们的电影票拍进片头。桌上那段胶片还在吗？'))
}
function openLock(){
 if(!C.unlock(g)){Sound.fx('knock');g.code='';lock('拉不动。看清片头的排号和座号了吗？');return}
 g.key=true;Sound.fx('chime');panel('key','一把黄铜钥匙',paper('04 排 07 座　　许宁<br><br>小宁，钥匙拿好。别去坐第四排。')+p('哥的字。纸背粘着一把钥匙。')+
 row(big('go','去开红门','red'),btn('close','再找找')))
}
function red(){
 panel('red',g.key?'钥匙插进去了':'门从外面锁上了',img('door','七年前哥哥隔着门上的玻璃看着我')+
 p(g.key?'玻璃上没人。门外，一把椅子吱呀一声翻了下来。':'七年前哥就是这么看着我的。门把上挂着一张纸条。')+
 (g.key?row(big('hall','开门，去观众席')):paper('备用钥匙在工作台抽屉里。')+row(big('go','去看抽屉','lock'))))
}
function machine(){
 if(!g.spliced&&!g.reel)return panel('machine','空转的放映机',p('齿轮还在转，片头断了。桌上有台接胶片的机器。')+row(big('go','去接片台','edit')));
 panel('machine','放映机',p(g.reel?'座位底下这卷胶片一放进去，机器就不转了。好在旁边还有只手轮。':'片头只有短短几秒。开机以后，可以拖着胶片一格格看。')+
 row(g.reel?big('crank','装入座位下的胶片'):'',g.spliced?btn('project',g.projected?'再看片头':'开始放映',g.reel?'':'gold'):''))
}
function showFrame(n){
 g.frame=n;const box=$('negative');
 box.className='negative';
 const ticket=n===4||n===9;
 if(ticket){
  box.innerHTML=`<div class="stub">金星电影院 <b>${n===4?'04 排':'07 座'}</b> 末场票</div>`
 }else if(n===12)box.innerHTML='<div>小宁，放我出去。</div>';
 else if(n===7){if(prefs.fear)box.classList.add('blink');box.textContent=prefs.fear?'':'有人在看我。'}
 else box.innerHTML=`<div class="count">${Math.max(1,3-Math.floor(n/4))}</div>`;
 $('pos').textContent='第 '+n+' 格　/　12';
 $('frames').value=n
}
function project(){
 const again=g.projected;g.projected=true;
 panel('project','放映机 · 片头',`<div id="negative" class="negative"></div><div class="range"><button data-act="frame" data-arg="-1" aria-label="上一格">‹</button>
 <input type="range" min="0" max="12" id="frames" aria-label="拖动胶片"><button data-act="frame" data-arg="1" aria-label="下一格">›</button></div>
 <small id="pos"></small>`+
 p('有张电影票闪过去了。拖动胶片，或者点左右箭头慢慢找。')+
 row(btn('roll','重放'),big('go','去看抽屉','lock')));
 $('frames').oninput=e=>{clearTimeout(timer);Sound.hush();showFrame(+e.target.value);Sound.fx();save()};
 if(again)showFrame(g.frame);else roll()
}
function roll(){
 clearTimeout(timer);Sound.hush();Sound.fx('film');let n=0;
 function tick(){
  showFrame(n);
  if(n++<12)timer=setTimeout(tick,210);
  else{Sound.say('open');save()}
 }
 tick()
}
function port(){
 const body=()=>panel('port','观察窗',img('hall','观众席里有个男人背对着我')+
 p('整场就坐了一个人。黑夹克，右边肩膀上有道白线。我低头看了看自己的衣服。')+row(btn('close','退后一步')));
 if(g.projected&&!g.stare){g.stare=true;scare(body)}else body()
}
function change(room,x,s=''){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('stage').animate([{opacity:0},{opacity:1}],{duration:520});
 Sound.fx('door');scene(room,x,s)
}
function seatMap(msg=''){
 const line=n=>`<div class="seatrow"><small>${n}排</small>${[1,3,5,7,8,6,4,2].map(i=>btn('seat',i,chosenSeat[0]===n&&chosenSeat[1]===i?'pick':'',n*10+i)).join('')}</div>`;
 panel('seats','木椅底下',`<div class="seating"><small>银　幕</small>${[1,2,3,4,5].map(line).join('')}</div>`+
 p(msg||'面朝银幕，越往前排数越小。中间有条过道。')+
 row(big('lift',`翻开 ${chosenSeat[0]} 排 ${chosenSeat[1]} 座`),btn('book','看座位线索')))
}
function lift(){
 const item=C.seat(...chosenSeat);Sound.fx('knock');
 if(!item){seatMap('座板下都是灰。只有两把椅子底下有新鲜的划痕。');return}
 g[item]=true;Sound.fx('chime');
 if(item==='reel'){
  panel('found','我的座位 · 一卷旧胶片',p('胶片装在扁铁盒里，最外头那格上有只伸出来的手。椅背上还刻着我的字。')+
  paper('哥，你的东西别再往我这儿塞。<br>往前一排，过道正对面，才是你的位子！')+
  row(big('seats','再找找'),btn('close','带上胶片')))
 }else panel('found','哥的座位 · 一盒磁带',paper('许远　录　　1992.07.14<br>两面都有，别洗掉。')+p('银幕后头，哥常年搁着一台录音机。')+row(btn('seats','再找找'),big('close','带上磁带')))
}
function lampPanel(){
 if(!g.lamps.some(Boolean))return panel('dark','灯灭了',p('侧幕慢慢滑开，里面透出一线红光。')+row(big('go','走到侧幕边','side')));
 panel('lamps','台口的六盏灯',p('灯全灭了，侧幕才会打开。线路串了，按一个开关，左右紧挨着的灯也会跟着变。')+
 `<div class="switchboard">${g.lamps.map((v,i)=>`<button data-act="lamp" data-arg="${i}" aria-label="第${i+1}盏灯" aria-pressed="${v}"><i></i>${i+1}<small>${v?'亮':'灭'}</small></button>`).join('')}</div>`+
 row(btn('resetlamps','复原开关'),btn('hint','给点提示')))
}
function man(){
 panel('man','他拍了拍旁边的空座',img('hall','一个穿着跟我一样的男人坐在最后几排')+p('“来。坐我旁边。”')+
 p('声音是我哥的。他的手却跟我的手一起抬了起来。')+
 row(btn('close','离他远点'),btn('sit','坐下看完这场电影','danger')));Sound.say('sit')
}
function screen(){
 panel('screen','银幕上有我的名字',img(g.reverse?'lost':'door','旧片里的哥哥')+
 p(g.reverse?'画面停在哥哥伸手的那一格。幕布在动，后面有人。':'“放我出去。小宁，我就在这儿。”')+
 p('银幕边缘有一条窄缝，隔着厚厚的侧幕。')+row(big('go','过去看看','side')));
 if(!g.reverse)Sound.say('open')
}
function curtain(){
 if(g.lamps.some(Boolean))panel('side','侧幕拉不动',paper('散场后，熄灭全部脚灯。侧幕自动收起。')+row(big('go','去关脚灯','lamps')));
 else panel('side','后面有扇门',p('有人在那边不停地喊我的名字。')+row(big('backstage','钻到银幕后面')))
}
function cassette(){
 if(!g.cassette)return panel('tape','录音机里是空的',paper('小宁，磁带我搁在自己椅子底下了。<br>你说得对，老占你的地方不好。')+row(big('close','回头找找')));
 panel('tape',side?'翻面 · 头一次拍电影':'正面 · 关门以后',`<div class="cass"><i class="reel"></i><b>许　远　　/　　${side?'背面':'正面'}</b><i class="reel"></i></div>`+
 p('磁带有两面。按下播放键，录音里有人说话。')+row(big('hear','按下播放键'),btn('sideB','把磁带翻过来')))
}
function hear(){
 if(side)g.flipped=true;else g.heard=true;save();
 cut(side?[
  ['back','录音带　/　背面','“你还记得咱们头一回拍电影吗？我进了那扇绿门。”','spool',5700,'film'],
  ['photo','录音带　/　背面','“你把片子倒着放，我就退出来了。你在底下笑得椅子都翻了。”','spool2',7200]
 ]:[
  ['door','七年前　/　红门外','“小宁，待在里面。别开门。”','lock',3700,'door'],
  ['hall','录音里的声音还没停','“外头还有一个你。它坐在第四排，等你过去换它。”','run',6100],
  ['lost','录音里一阵撕扯声','然后是我自己的声音。“换你也一样。”','',4500,'knock']
 ],()=>{cassette();$('inside').insertAdjacentHTML('beforeend',p(side?'我记起来了。倒着摇手轮，画面就往回走。':'哥把我锁在放映室，自己去了第四排。'))})
}
function surface(id){
 const door=id==='green';knocks=0;
 panel(id,door?'通向后巷的绿门':'银幕上伸出一只手',
 (door&&g.reverse?img('lost','一只手正穿过门板伸向我'):p(door?'门没锁。门板里有声音，像谁在用指甲轻轻抓木头。':'“小宁，拉我一把。快点啊！”　那只手贴在布上，跟我的一样大。'))+
 `<div class="knock"><div>我　<span id="mine">—</span></div><div>${door?'门里':'幕上'}　<span id="echo">—</span></div></div>`+
 row(btn('tap',door?'敲一下门':'敲一下幕布'),btn('wait','停下，听一听'))+
 `<p id="listen" role="status">敲几下，再停下来听。一口气最多敲八下。</p>`+
 row(door?(g.reverse?big('take','握住伸出门的手'):btn('close','先不走')):btn('close','缩回手'),
 door?btn('alone','推开门，自己走','danger'):btn('pull','拉他出来','danger')));
 if(!door)Sound.say('hand')
}
function tap(){
 if(!['green','hand'].includes(modal))return;
 clearTimeout(timer);Sound.hush();
 if(knocks===8){listen();return}
 $('mine').textContent='● '.repeat(++knocks);$('echo').textContent='—';
 $('listen').textContent='我敲了 '+knocks+' 下。';Sound.fx('knock');timer=setTimeout(listen,1400)
}
function listen(){
 if(!knocks||!['green','hand'].includes(modal))return;
 clearTimeout(timer);
 const n=C.reply(modal,knocks),door=modal==='green';let count=0;knocks=0;
 function echo(){
  Sound.fx('answer');$('echo').textContent='● '.repeat(++count);
  if(count<n)timer=setTimeout(echo,365);
  else{
   g[door?'doorKnock':'screenKnock']=true;save();
   $('listen').textContent='对面回了 '+count+' 下。'+(door&&g.back?'我一下就想起了小时候那堵薄墙。':'')
  }
 }
 timer=setTimeout(echo,310)
}
function crank(){
 if(g.reverse)return panel('crank','这格不能再动了',img('lost','哥哥伸手求救')+p('手已经伸到门外。去银幕后头看看。')+row(big('go','去红门','red')));
 turn=0;
 panel('crank','胶片绕成了一个圈',`<div class="crank"><div id="lost">${img('lost','放映机里的哥哥正被拖进绿门')}</div>
 <div class="knob" id="wheel" role="img" aria-label="放映机的手轮"><i></i></div></div>
 <p id="windText" role="status">正着放，哥一次又一次被拖进那扇绿门。</p>`+
 row(btn('wind','↶ 往回摇','','-1'),btn('wind','往前摇 ↷','','1'))+
 p('可以用手指绕圈转动手轮，也可以按上面的按钮。'));
 let last=null,degrees=0;
 const knob=$('wheel');
 const angle=e=>{const r=knob.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
 knob.onpointerdown=e=>{knob.setPointerCapture(e.pointerId);last=angle(e)};
 knob.onpointermove=e=>{
  if(last===null||modal!=='crank')return;
  const a=angle(e);degrees+=(a-last+540)%360-180;last=a;
  if(Math.abs(degrees)>=60){const dir=Math.sign(degrees);degrees-=dir*60;wind(dir)}
 };
 knob.onlostpointercapture=()=>last=null
}
function wind(d){
 turn=Math.min(0,turn+d);
 Sound.fx('film');
 $('wheel').style.transform='rotate('+turn*60+'deg)';
 $('lost').style.setProperty('--n',-turn);
 $('windText').textContent=turn===0?'转了一圈，他又被拽进去了。':`倒回了 ${-turn} 格。${turn<-3?'他的手指已经碰到了门框。':'缠在他脖子上的胶片正在松开。'}`;
 if(turn<=-6){
  g.reverse=true;update();
  cut([['lost','绿门　/　最后一格','哥的手穿过了门板。就在这一格，机器卡住了。','',3400,'door'],
   ['back','声音从银幕后面传来','咚。咚。','',2300,'answer']],()=>scene(0,g.x,'回到银幕后面，别让他再掉回去。'))
 }
}
const endings=[
 [['hall','第四排','我坐下的时候，旁边那人站起来，穿着我的衣服走了。'],
  ['booth','七年后','有人寄来一张电影票。背面，写着我的名字。']],
 [['back','我一把攥住他','手是凉的。绿门里的人拼命地敲，我没回头。'],
  ['photo','第二天','隔着卧室的墙，我敲了一下。他也敲了一下。'],
  ['door','墙那边','我把手放下。墙里有个声音跟着我咽了口唾沫。']],
 [['back','天快亮了','我推开门，一路跑回了家。'],
  ['photo','隔天早上','拆楼的师傅给我送来一块门板。说里面卡了张照片。'],
  ['lost','照片背面','一排排的指甲印。隔着门板，我敲了一下。里头回了两下。']],
 [['lost','我抓住那只手，使劲往外拽','七年前，我哥把我锁在屋里，替我坐了那个位子。今天总算轮到我拽他一把。'],
  ['back','隔了好久，他才开口','“你小子，怎么才来啊？”','late'],
  ['dawn','金星电影院　/　清晨','“哥，走了。妈还给你留着门呢。”','saved'],
  ['dawn','我问他，怎么想起寄张票给我','哥停了下来。“我刚把你锁进去，哪儿来的工夫寄信？”'],
  ['dawn','过马路的时候','他还跟以前一样，伸手把我往里边拽了拽。']]
];
function finish(n){
 g.end=n;if(!album.includes(n))album.push(n);save();
 const run=()=>cut(endings[n].map(([a,b,c,d])=>[a,b,c,d,4900]),finalCard);
 if(n<2)scare(run);else{if(n===3)Sound.fx('chime');run()}
}
function finalCard(){
 const n=g.end;
 panel('final',C.titles[n],img(endings[n].at(-1)[0],'结局画面')+
 p(endings[n].at(-1)[2])+
 row(big('retry','回到选择前'),btn('replay','再看一遍'),btn('album','其他结局'),btn('home','回到标题')),
 `散场　/　结局 ${n+1}　　已看 ${album.length} / 4`,true)
}
function gallery(){
 panel('album','散场记录',C.titles.map((v,i)=>album.includes(i)?btn('watch',`0${i+1}　${v}　›`,'record',i):
 `<p class="record">0${i+1}　尚未看过</p>`).join('')+row(big('close','返回')))
}

let question=0,response=0;
function rescue(repeat=false){
 if(!repeat)question=3+Math.floor(Math.random()*4);
 response=0;
 panel('response','这回是他先敲',p('那只手刚伸出门板，立刻又缩了回去。他也在等我证明，我是他弟弟。')+
 `<div class="knock"><div>门里　<span id="ask">—</span></div><div>我　　<span id="reply">—</span></div></div>
 <p id="hearBack" role="status">我把耳朵贴在门板上。</p>`+
 row(btn('beat','敲一下'),big('confirm','伸手接他'),btn('again','再听一遍'))+
 row(btn('secret','想想小时候')));
 let n=0;
 function beat(){
  $('ask').textContent='● '.repeat(++n);Sound.fx('answer');
  if(n<question)timer=setTimeout(beat,415);
  else $('hearBack').textContent=`门里一共敲了 ${n} 下，停了。轮到我了。`
 }
 timer=setTimeout(beat,260)
}
function answerBeat(){
 if(response>=8)response=0;
 $('reply').textContent='● '.repeat(++response);Sound.fx('knock')
}
function confirmBeat(){
 if(C.matches(question,response)){
   Sound.fx('chime');finish(3);return
 }
 clearTimeout(timer);Sound.fx('door');
 $('ask').textContent='● '.repeat(question);
 $('hearBack').textContent=response===question?'我一声不差地学了一遍。身后的幕布也跟着响了。门里的手躲开了。':'他没握住我的手。小时候，哥总要多敲一下。';
 response=0;$('reply').textContent='—'
}

function inspect(k){
 hints=0;
 const fn={edit:()=>{pieces=[];edit()},photo,lock,port,machine,red,up:()=>change(0,84),seats:()=>seatMap(),man,screen,lamps:lampPanel,side:curtain,down:()=>change(1,85),tape:()=>{side=0;cassette()},hand:()=>surface(k),green:()=>surface(k)};
 fn[k]?.()
}
function back(){
 if(modal==='final')return;
 if(modal==='album'&&g?.end>=0&&$('home').hidden){finalCard();return}
 dismiss();if(!$('play').hidden)$('stage').focus({preventScroll:true})
}
const commands={
 new:()=>g?panel('new','从头开始？',p('本次调查进度会清空。已经看过的结局会保留。')+row(btn('close','取消'),big('begin','重新入场'))):begin(),
 resume,begin,home,how:entry,menu,book,album:gallery,close:back,
 audio:()=>{prefs.audio=!prefs.audio;Sound.start(prefs.audio);save();homeUI();if(modal==='menu')menu()},
 fear:()=>{prefs.fear=!prefs.fear;save();homeUI();if(modal==='menu')menu()},
 recap:()=>cut(intro,()=>scene(g.room,g.x)),skip:()=>next(true),next:()=>next(),
 use:()=>Walk.use(),go:id=>{dismiss();Walk.aim(id)},
 hint:()=>{hints=0;hint()},more:()=>{hints++;hint()},
 photo:()=>photo(),flip:()=>photo(true),
 piece:n=>{pieces.splice(+n,1);edit()},add:n=>{if(!pieces.includes(+n))pieces.push(+n);edit()},
 clear:()=>{pieces=[];edit()},
 splice:()=>{
  if(!C.splice(pieces)){edit('有两个记号没对上。取下那一截，换个位置试试。');return}
  g.spliced=true;Sound.fx('chime');edit()
 },
 num:n=>{if(g.code.length<4)g.code+=n;lock()},
 del:()=>{g.code=g.code.slice(0,-1);lock()},unlock:openLock,
 project,roll,frame:n=>{clearTimeout(timer);Sound.hush();showFrame(Math.min(12,Math.max(0,g.frame+Number(n))));save()},
 hall:()=>change(1,14,'前面坐着个人。那件夹克，怎么跟我的一样？'),
 seats:()=>seatMap(),seat:n=>{chosenSeat=[Math.floor(n/10),n%10];seatMap()},lift,
 resetlamps:()=>{g.lamps=C.lit();lampPanel()},
 lamp:n=>{
  g.lamps=C.toggle(g.lamps,+n);Sound.fx('knock');
  if(!g.lamps.some(Boolean)){
   Sound.fx('door');dismiss();update();
   cut([['hall','最后一盏灯灭了','刚才那影子呢？','',2250,'answer']],()=>scare(lampPanel))
  }else lampPanel()
 },
 backstage:()=>change(2,11,'幕布后头有人伸出了手。'),
 hear,sideB:()=>{side=1-side;cassette()},tap,wait:listen,crank,wind:n=>wind(+n),
 sit:()=>finish(0),pull:()=>finish(1),alone:()=>finish(2),take:()=>rescue(),beat:answerBeat,confirm:confirmBeat,again:()=>rescue(true),
 secret:()=>{clearTimeout(timer);$('ask').textContent='● '.repeat(question);$('hearBack').textContent='哥说过，谁先敲都一样。他总要比我多敲一下。今天他敲了 '+question+' 下。'},
 retry:()=>{g.end=-1;scene(g.room,g.x)},replay:()=>finish(g.end),
 watch:n=>{
  const title=!$('home').hidden;
  cut(endings[+n].map(([a,b,c,d])=>[a,b,c,d,4900]),()=>{if(title)home();gallery()})
 }
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');
 if(!b||!$('shock').hidden)return;
 const key=b.dataset.act;
 if(key!=='audio'&&!$('home').hidden)Sound.start(prefs.audio);
 if(key!=='tap')Sound.fx();
 commands[key]?.(b.dataset.arg)
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 const key=e.key.toLowerCase();
 if(!movie.hidden){
  if(key==='escape'||key===' '||key==='enter'){e.preventDefault();if(!e.repeat)next(key==='escape')}
  return
 }
 if(pop.open){
  if(modal==='lock'&&!g.key){
   if(/^\d$/.test(key)){commands.num(key);e.preventDefault()}
   if(key==='backspace'){commands.del();e.preventDefault()}
  }
  return
 }
 if(!available())return;
 if(key==='escape')menu();
 else if(key==='arrowleft'||key==='a'){e.preventDefault();Walk.hold(-1)}
 else if(key==='arrowright'||key==='d'){e.preventDefault();Walk.hold(1)}
 else if(key==='e'||key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)Walk.use()}
});
document.addEventListener('keyup',e=>{
 if(available()&&['a','d','arrowleft','arrowright'].includes(e.key.toLowerCase()))Walk.hold(0)
});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){save();Sound.start(false);if(available())menu()}
 else Sound.start(prefs.audio)
});
pop.addEventListener('cancel',e=>{e.preventDefault();back()});
pop.addEventListener('click',e=>{
 if(e.target===pop){const r=pop.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)back()}
});
homeUI();
for(const k of ['photo','booth','door','face','back','lost','dawn']){
 const image=new Image();
 image.fetchPriority=['photo','booth','door'].includes(k)?'auto':'low';
 image.src=artwork(k)
}
