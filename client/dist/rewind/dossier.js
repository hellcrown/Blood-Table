'use strict';

function archive(){
 sheet('查资料',textP('抽屉里有我当年签过的名单、值班记录，还有姚禾寄来的信。')+
 '<div class="tiles">'+[
  ['slip','姚禾的来信',has('slip')?'已保存登记单':'信封里有张急救站的登记单'],
  ['logs','值班记录',has('log')?'已保存完整记录':'看看当晚谁接了电话'],
  ['prior','当年的撤离名单','当时我以为他们都出来了'],
  ['book','我的证据','已经找到 '+g.evidence.length+' 条']
 ].map(([k,h,n])=>btn(k,'<b>'+h+'</b><small>'+n+'</small>')).join('')+'</div>','archive')
}
function slip(){
 g.inbox=true;
 sheet('姚禾的来信',textP('“林先生，雨衣领子上缝着你姐的名字。那天我右手受了伤，急救站让我用左手按的手印。你看看这张单子。”')+
 paper('城南急救站　·　伤员登记单','姓名　姚禾　　　腕带编号　<b class="number">061</b><br>伤情　右手腕扭伤，已包扎<br>送医车辆　17 号养护车　　　到达时间　02:43<br><span class="seal">左手指印</span>')+
 textP(has('cuff')?'我又看了一眼截图。车窗外那只手上的号码，也是 061。':'先把单子收好，等看清副驾手上的号码再核对。')+
 line(btn('fileSlip',has('slip')?'查看已存的登记单':'保存登记单','','primary'),btn('archive','返回资料')),'slip')
}
function logs(){
 sheet('值班记录',textP('我记得，那晚我坐在 7 号桌。接过的电话，按过的键，电脑都会记下来。')+
 paper('7 号桌　·　夜班','值班员　林舟　　　值班长　周岚<br>22:03:00　林舟上岗，整晚未换班<br>02:17:26　三通电话被标为重复来电'+(g.folded?'<br>　　　　其中一通来自 B3 泵房<br>　　　　02:17:14 打入，响了 12 秒<br>02:17:28　照抄出发名单，勾选两人已撤离<br>02:17:31　通知搜救队撤回':'<br>后面的记录被折叠了。'))+
 (g.folded?textP('十二秒。那通电话响了十二秒，我没接。')+btn('fileLog',has('log')?'查看已存的记录':'保存完整记录','','primary'):btn('expand','展开被合并的电话','','primary'))+
 btn('archive','返回资料'),'logs')
}
function book(){
 sheet('我的证据　'+g.evidence.length+' / 7',textP('点开照片或录音可以再看一遍。门外的人不会因此靠近。')+
 (g.evidence.length?'<div class="tiles">'+g.evidence.map(k=>{
  const [name,src,,pic]=files[k];
  return btn('item',(pic?imageTag(pic):'')+'<b>'+name+'</b><small>'+src+'</small>',k)
 }).join('')+'</div>':paper('还没找到证据','先去看出口监控，找找副驾驶的手腕。'))+
 line(btn('hint','下一步查什么？'),btn('form','填调查表','','primary')),'book')
}
function item(k){
 const [name,source,note,pic]=files[k];
 const clip={coat:'driver',pump:'b3',order:'order',check:'check'}[k];
 sheet(name,(pic?imageTag(pic):'')+paper(source,note)+
 (incoming()?textP('桌上的电话突然响了。')+btn('call','接电话','','primary'):
  k==='log'&&Rewind.lead(g)==='check'?btn('follow','去听调度录音','','primary'):'')+
 line(btn('book','我的证据'),clip?btn('audio','重听录音',clip):'',btn('phone','问证人')),'item')
}
function phone(){
 sheet('问证人',textP('选一个人，看看他怎么说。找到新证据后，可以回来接着问。')+
 (incoming()?section('<h3 class="amber">有电话打进来，没有号码。</h3>',btn('call','接电话','','primary')):'')+
 '<div class="tiles">'+[['driver','贺成','17 号车的司机'],['injured','姚禾','给你写信的伤员'],['chief','周岚','那晚的值班长'],['memory','姐姐的留言','林雁出门前留下的语音']].map(([k,h,v])=>btn('witness','<b>'+h+'</b><small>'+v+(g.seen.includes(k)?'　✓':'')+'</small>',k)).join('')+'</div>'+
 (g.phone?section('<h3>刚才那通电话</h3>',textP('“小舟，别再往回拉了。你要看的人，坐在车里。”'),
 line(btn('audio','重听来电','call'),btn('compare','对比两段录音')),
 g.wrongSide?paper('有件事说不通','我明明开的右灯，她却说左灯亮了。'):textP('电话里的人说她看得见我开灯。试试开右灯。'),
 g.compared?paper('两段录音里有同一个声音','连碗摔碎的声音都一模一样。有人把姐姐的留言放给我听。'):''):'')+
 btn('book','看看我手头的证据'),'phone')
}
let alignment=0;
function compare(){
 sheet('那只碗怎么摔碎了两次？',
  textP('姐姐的留言里有只碗摔碎了。刚才那通电话里也有。拖动滑块，试试能不能让两排尖峰对齐。')+
  '<canvas id="tracks" width="800" height="220" aria-label="两段背景声的撞击时间"></canvas>'+
  '<label>来电延迟　<output id="offset"></output><input style="display:block;width:100%" type="range" min="0" max="1400" step="25" value="'+alignment+'" id="alignment"></label>'+
  line(btn('listen','姐姐的留言','memory'),btn('listen','可疑来电','call'),btn('match','对比一下','','primary'))+
  '<p id="matchNote" role="status"></p>'+btn('phone','返回证人列表'),'compare');
 const draw=()=>{
  const ctx=$('tracks').getContext('2d');
  alignment=Number($('alignment').value);show('offset',alignment+' ms');
  ctx.fillStyle='#061113';ctx.fillRect(0,0,800,220);
  for(let x=100;x<800;x+=40){ctx.fillStyle='#253835';ctx.fillRect(x,4,1,202)}
  for(const [i,base,label] of [[0,1900,'留言'],[1,1200+alignment,'来电']]){
   const y=56+110*i;ctx.fillStyle=i?'#e8bc84':'#8ad4ba';ctx.font='19px sans-serif';ctx.fillText(label,16,y+5);
   for(let x=100;x<795;x+=2){
    const ms=(x-100)*5-base;
    let h=1.8+Math.abs(Math.sin(x*(i+.87)))*2;
    for(const [at,,amp] of bowl)if(ms>=at)h+=amp*44*Math.exp(-(ms-at)/28);
    ctx.fillRect(x,y-h,1.5,h*2)
   }
  }
 };
 $('alignment').oninput=()=>{hush();show('matchNote','');draw()};draw()
}
const testimony={
 driver:['贺成','“你那晚问我车上几个人。我说俩，算上我自己。”',
  [['cuff','你看清是谁了吗？','“看清了，是那个伤员。你只问我人数。你那天要是这么问，我就知道你看错了。”','witness'],
   ['coat','为什么把她留在检修道？','“她让我先送人。后来她拍了两下门。我每次要停车，就想起那两声。”<br>现场原声　林雁 “先送她走，别停！”','hurry']]],
 injured:['姚禾','“我没看清她的脸。那会儿我睁不开眼，只记得车里有一股橡胶味。”',
  [['slip','为什么用左手按指印？','“她把我的手包好了。她自己留在下面。右手包着纱布，她给我系上一条白色的带子，念了三位数，叫我不要摘。”','injured'],
   ['coat','雨衣是你的吗？','“她把兜帽给我戴上，手臂上有块斜补丁。我想道谢，门已经关了。”']]],
 chief:['周岚','“我说了个“撤”字。前面几个字，你听见了吗？”',
  [['log','为什么没有重新核实？','“那天潮位到红线了。你说人都齐了，我就签了字。我也没再问。”'],
   ['check','是你让搜救队回来的吗？','“你听听 7 号桌的录音。自己的声音总认得吧？”','check']]],
 memory:['林雁 · 私人留言','“小舟，记得带钥匙。今天我值夜班。”',
  [['pump','最后一次听见她的声音','“我是林雁。伤员走了，我还在泵房。”','b3']]]
};
function witness(k,slot=-1){
 if(!g.seen.includes(k))g.seen.push(k);save();
 const [name,quote,queries]=testimony[k],reply=queries[slot];
 const buttons=queries.map(([key,q],i)=>has(key)?btn('ask',q,k+'-'+i):'<small>找到「'+files[key][0]+'」后可以'+(k==='memory'?'再听一段':'追问')+'。</small>');
 sheet(name,textP(quote)+
 (reply?paper(files[reply[0]][0],reply[2]):'')+
 section('<h3>'+(k==='memory'?'其他录音':'你想问什么？')+'</h3>',...buttons)+
 line(btn('phone','返回证人列表'),k==='memory'?btn('audio','播放留言','memory'):'',k==='chief'?btn('video',g.chief?'再打一次视频电话':'给周岚打视频电话'):''),
 'witness');
 if(reply?.[3])speak(reply[3]);else if(k==='memory')speak('memory')
}
function power(wantsD=false){
 const far=g.distance>1;
 const note=far?'铁门离这里 12 米。门外的人走到窗边时，你可以选择要不要开窗。':g.distance===0?'玻璃上有个湿漉漉的手印。':'有人在敲窗。只要不开窗，他就只能站在外面。';
 sheet(wantsD?'听录音得先开门':'电源和门窗',
 textP('备用电只够带动一台设备。给录音机通电，铁门就会打开。他要是走过了那道门，再关门也挡不住他。')+
 section('<h3>'+(g.power?'铁门开着，录音机有电':'铁门关着，录音机没电')+'</h3>',
 line(btn('switch',g.power?'关上铁门，关掉录音机':wantsD?'开门，听调度录音':'打开铁门，给录音机通电',wantsD?'open':'',g.power?'':'bad'),
 g.power?btn('useD','听调度录音','','primary'):btn('close','先不开门')))+
 section('<h3>窗外的人离你 '+g.distance.toFixed(1)+' 米</h3>',textP(note),
 line(btn('blind',g.covered?'拉开窗帘':'拉上窗帘'),g.distance===1?btn('openWindow',g.window?'关上小窗':'打开小窗'):''),
 g.window&&g.distance===1?btn('last','再倒一秒，让他靠近','','bad'):'',
 g.distance===0&&!g.covered?imageTag('glass')+textP('“别把她划掉。往下添一行。”')+
 (has('coat')?(g.knocks>=2?textP('她收回了手，安静地等你填完。'):btn('knock','敲一下玻璃回应她　'+g.knocks+' / 2')):''):'',
 g.distance===0&&g.covered?textP('窗帘后面传来一声叹息。'):''),
 textP('不开窗也能查清那晚的事。'),'power')
}

function review(tip='',focus=''){
 const oldScroll=modal==='form'?panel.scrollTop:0;
 const fields=questions.map(([label,opts,,required],i)=>{
  const choices=['',...opts].map(x=>'<option '+(x===g.draft[i]?'selected':'')+' value="'+x+'">'+(x||'选一个答案')+'</option>').join('');
  const selected=g.pins[i],complete=Rewind.valid(g,i);
  return section('<div class="line"><h3>'+(i+1)+'　'+label+'</h3><select aria-label="'+label+'" data-field="'+i+'">'+choices+'</select></div>',
   '<small id="count'+i+'" class="'+(complete?'done':'')+'">'+(complete?'✓ 证据和答案对得上':'选 '+required.length+' 条证据，已选 '+selected.length+' 条')+'</small>',
   line(...g.evidence.map(k=>toggle('attach',(selected.includes(k)?'✓ ':'')+files[k][0],i+'-'+k,selected.includes(k)))),
   !g.evidence.length?'<small>还没找到证据。可以先返回监控，或直接交原来的名单。</small>':'')
 }).join('');
 const list=g.list;
 let rows='贺成　　司机　　　已撤离<br>';
 if(list!=='replace')rows+='林雁　　养护员　　'+(list==='add'?'失联　'+(g.draft[1]||'位置待查'):'已撤离')+'<br>';
 if(list==='replace'||list==='add')rows+='姚禾　　伤员　　　已撤离';
 const plan={
  old:'你将照抄当年的名单，刚才填的答案和证据都不会交出去。',
  replace:'用姚禾替换林雁，需要答对第 1 题并选好证据。名单里会没有林雁。',
  add:g.share?'交出完整录音，需要答对三道题、选好证据，再签上自己的名字。':'保留林雁，加上姚禾。只交名单需要答对前两题并选好证据。'
 };
 sheet('调查表',textP('每题选一个答案，再点能证明它的证据。点第二次可以取消。最后决定要交哪份名单。')+
  fields+'<h3>你想怎么改名单？</h3>'+
  line(toggle('list','照抄原名单','old',list==='old'),toggle('list','把林雁换成姚禾','replace',list==='replace'),toggle('list','保留林雁，加上姚禾','add',list==='add'))+
  (list==='add'?line(toggle('share',g.share?'✓ 交出调度录音':'同时交出调度录音','',g.share),g.share?toggle('sign',g.signed?'✓ 已签名　林舟':'签上我的名字','',g.signed):''):'')+
  paper(list?'准备提交的名单':'三年前的名单',rows)+textP(plan[list]||'请在上面选一种做法。提交后可以回到这里改。')+
  '<p id="tip" class="amber" role="status">'+tip+'</p>'+
  line(btn('validate','检查答案'),btn('seal','提交前看一眼','','primary'),btn('close','继续调查')),'form');
 panel.scrollTop=focus==='bottom'?panel.scrollHeight:oldScroll
}
function validate(){
 const notes=questions.map((q,i)=>Rewind.valid(g,i)?'✓ '+q[0]+'　已核实':'第 '+(i+1)+' 题　'+Rewind.problem(g,i));
 review(notes.join('<br>'),'bottom')
}
function seal(){
 const id=Rewind.result(g);
 if(typeof id==='string'){review(id,'bottom');return}
 const warnings=[
  '名单上依然写着林雁已经出去了。你查到的事，一件也不会交出去。',
  '你会把林雁的名字划掉，写上姚禾。以后查这张表，没人会知道你姐进过隧道。',
  '你会把林雁列为失联，写上姚禾已经获救。那段调度录音，你决定自己留着。',
  '你会在名单上登记三个人，交出完整录音。搜救队是谁叫回来的，所有人都会听见。'
 ];
 sheet('就这样交上去吗？',paper('你做的决定',warnings[id])+textP('看完结局后，还可以回来改这张表。')+
 line(btn('form','回去改改'),btn('confirm','确认提交','','primary')),'seal')
}
function ending(id,first){
 stop();panel.close();inGame=false;
 if(first){g.closure=id;save();if(!album.includes(id))album.push(id);write(ALBUM,album)}
 const [pic,last,content,clip]=[
  ['portal','03:11　　西出口','第二天，我又印了两百张寻人启事。<br>我沿着隧道出口往外贴。<br>和前三年一样，一张也没往隧道里贴。',''],
  ['empty','06:04　　陌生来电','“请问，林雁是谁？”<br>姚禾说，她那本旧相册里多了个弟弟。<br>她把照片翻过来，念出了我的名字。<br>我赶紧去翻我家的。和我一起吹蜡烛的那个人，变成了姚禾。','lost'],
  ['pump','05:52　　重新立案','天亮前，搜救队进了隧道。<br>我把录音机带回了家。<br>每次快放到我说“我确认”的地方，我都忍不住按停。',''],
  ['station','06:18　　搜救队回电','“收到。三号泵房，还有一人。”<br>我在电话这头等了好久。<br>直到对方叫了两遍“林舟”，我才发现，自己一直攥着那张纸。','search']
 ][id];
 $('home').hidden=$('station').hidden=true;$('ending').hidden=false;
 $('ending').style.backgroundImage='linear-gradient(90deg,#030807f5 0%,#050b0ade 36%,#07101333 100%),url(art/'+pic+'.png)';
 const extra=g.distance===0?'<p>我走的时候，窗户还开着。'+(g.knocks>=2?'<br>天亮前，玻璃上有人轻轻地回敲了两下。':'')+'</p>':'';
 $('epilogue').innerHTML='<div class="code">白潮隧道　 /　结局 0'+(id+1)+'</div><h1>'+names[id]+'</h1><small>'+last+'</small><p>'+content+'</p>'+extra+
 line(btn('resume','重填调查表','','primary'),btn('album','我的结局　'+album.length+' / 4'),btn('home','主菜单'));
 window.scrollTo(0,0);speak(clip)
}
function offerSound(){
 const el=$('soundNotice');
 if(el){el.scrollIntoView({block:'nearest'});return}
 $('sheet').insertAdjacentHTML('beforeend','<div class="row" id="soundNotice">声音已关闭。'+btn('sound','打开声音后再点播放')+'</div>');
 $('soundNotice').scrollIntoView({block:'nearest'})
}
function deskAction(key,id){
 switch(key){
  case 'menu':
   save();sheet('已暂停',textP($('autosave').textContent)+line('<button data-do="sound" class="sound"></button>','<button data-do="fear" class="fear"></button>')+
   textP('关掉强惊吓能避开突然出现的人脸。录音都有字幕，静音也能玩。')+
   line(btn('close','继续调查','','primary'),btn('manual','怎么玩'),btn('home','保存并回主菜单')),'menu');break;
  case 'archive':archive();break;
  case 'book':book();break;
  case 'item':item(id);break;
  case 'form':review();break;
  case 'phone':phone();break;
  case 'call':beginScene('call');break;
  case 'video':beginScene('chief');break;
  case 'slip':slip();break;
  case 'logs':logs();break;
  case 'expand':g.folded=true;logs();break;
  case 'fileSlip':collect('slip');item('slip');break;
  case 'fileLog':if(g.folded){collect('log');item('log')}break;
  case 'prior':sheet('当年的撤离名单',paper('养护车 17　／　02:17:28','01　贺成　驾驶员　　已撤离<br>02　林雁　养护员　　已撤离<br>登记方式　照抄出发名单<br><span class="seal">林舟签字</span>')+textP('那晚我只问了车上有几个人。我怎么就没问一句，坐在边上的是谁？')+btn('archive','返回目录'));break;
  case 'manual':manual();break;
  case 'witness':witness(id);break;
  case 'ask':{const [k,n]=id.split('-');witness(k,+n);break}
  case 'audio':if(!sound){offerSound();break}speak(id);break;
  case 'compare':compare();break;
  case 'listen':if(!sound){offerSound();break}speak(id,0,0,id==='call'?alignment/1000:0);break;
  case 'match':
   if(Math.abs(alignment-700)<=25){
    g.compared=true;
    show('matchNote','连碗碴落地的六声轻响都一模一样。电话那头放的是姐姐以前的留言。')
   }else show('matchNote',alignment<700?'来电里的声音偏早。往右拖一点。':'来电里的声音偏晚。往左拖一点。');
   break;
  case 'power':power();break;
  case 'switch':
   g.power=!g.power;knock(-.6,0,.82);noise(630,120,1.4,.18,-.47);
   if(!g.power&&g.reel===3)g.reel=0;
   update();save();if(g.power&&id==='open'){closeSheet();tape(3)}else power();break;
  case 'useD':closeSheet();tape(3);break;
  case 'blind':g.covered=!g.covered;power();break;
  case 'openWindow':g.window=!g.window;power();break;
  case 'last':
   if(!g.window||g.distance!==1)break;
   if(g.pos[g.reel]<1)g.pos[g.reel]=1;
   Rewind.seek(g,g.pos[g.reel]-1,true);save();update();knock(.61);knock(.64,.28);
   if(g.covered)power();else beginScene('glass');break;
  case 'knock':g.knocks=Math.min(2,g.knocks+1);knock(0);power();break;
  case 'list':{
   g.list=id;save();
   if(id==='replace'&&!g.leak){
    g.leak=true;
    if(fear&&performance.now()-lastShock>90000){beginScene('swap');return}
    review('打印机响了两声。纸上两个人的照片换了位置。','bottom')
   }else review('','bottom');
   break
  }
  case 'attach':{
   const [i,k]=id.split('-'),p=g.pins[i],j=p.indexOf(k);
   if(j>=0)p.splice(j,1);else if(p.length<questions[i][3].length)p.push(k);
   else{show('count'+i,'已经选满了。再点一次打勾的证据，就能换一条。');break}
   review();break
  }
  case 'share':g.share=!g.share;review('','bottom');break;
  case 'sign':g.signed=!g.signed;review('','bottom');break;
  case 'hint':hint();break;
  case 'validate':validate();break;
  case 'seal':seal();break;
  case 'confirm':{const value=Rewind.result(g);if(typeof value==='number')ending(value,true);break}
  case 'album':sheet('我的结局　／　'+album.length+' / 4',names.map((name,i)=>paper('档案 0'+(i+1),album.includes(i)?name:'还没看到这个结局')).join('')+
   textP('名单上写了谁，调度录音有没有交出去，都会影响结局。')+btn('close','返回'));break;
 }
 if(inGame)save()
}
panel.addEventListener('change',e=>{
 const i=e.target.dataset.field;
 if(i===undefined)return;
 g.draft[i]=e.target.value;save();review()
});
