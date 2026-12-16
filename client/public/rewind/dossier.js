'use strict';
// 桌面上的纸张与内线。每个证据的原文独立于复核草稿。
function archive(){
 sheet('档案室　/　事故夜',textP('出口记录和急救站各有一份名单。案卷里还有几条当时被系统自动折叠的操作。')+
 '<div class="tiles">'+[
  ['prior','旧签退单','出勤与签退名单'],
  ['slip','外来信件','雨衣口袋里的接车单'],
  ['logs','操作流水','07 席　·　含合并项'],
  ['manual','设备手册','接线图与倒带批注']
 ].map(([k,h,n])=>btn(k,'<b>'+h+'</b><small>'+n+'</small>')).join('')+'</div>'+
 line(btn('book','打开证物册'),btn('phone','调阅口供')),'archive')
}
function slip(){
 g.inbox=true;
 sheet('从城南急救站寄来',textP('林先生，我收拾搬家的东西时，在一件雨衣的领子里找到你姐姐的名字。三年前我失温，戴着编号腕带被送到急救站。他们说，送我去的是辆养护车。')+
 paper('转运联　／　急救站当夜登记','姓名　姚禾　　右腕扭伤，已包扎<br>腕带　061　　当日号码不重复使用<br>送达　02:43　　车辆　养护 17<br><span class="seal">左手指印</span>')+
 line(btn('fileSlip',has('slip')?'查看已存接车单':'固定接车单','','primary'),btn('archive','返回目录')),'slip')
}
function logs(){
 sheet('操作流水　／　07 席',
 paper('领用簿　·　22:00 至 06:00','操作员　林舟　　　复核　周岚<br>22:03　工牌签入　　无换班记录<br>02:17:26　归并重复来电　　3 条<br>'+(g.folded?'└　B3　02:17:14　持续 12 秒<br>02:17:28　沿用出勤名单　林雁、贺成<br>02:17:31　本席主动发令　撤回搜救组':'└　已合并　／　内容隐藏'))+
 (g.folded?textP('你没有检查那通电话。你只想听见姐姐平安的消息。')+btn('fileLog','固定完整流水','','primary'):btn('expand','＋　展开合并项'))+
 btn('archive','返回目录'),'logs')
}
function book(){
 sheet('证物册　／　'+g.evidence.length+' 件',textP('点击原件可以复查或回听，不消耗距离。复核时要为每一项推断单独附证。')+
 (g.evidence.length?'<div class="tiles">'+g.evidence.map(k=>{
  const [name,src,,pic]=files[k];
  return btn('item',(pic?imageTag(pic):'')+'<b>'+name+'</b><small>'+src+'</small>',k)
 }).join('')+'</div>':paper('空白卷宗','先用监控截帧或到档案室找原件。'))+
 line(btn('archive','档案室'),btn('form','填写复核单','','primary')),'book')
}
function item(k){
 const [name,source,note,pic]=files[k];
 const clip={coat:'driver',pump:'b3',order:'order',check:'check'}[k];
 sheet(name,(pic?imageTag(pic):'')+paper(source,note)+
 line(btn('book','返回证物册'),clip?btn('audio','回听原声',clip):'',btn('phone','找证人核对')),'item')
}
function phone(){
 sheet('内线与听证存档',
 (incoming()?section('<h3 class="amber">未登记分机来电</h3>',textP('听筒里有水滴声。'),btn('call','接听内线','','primary')):'')+
 '<div class="tiles">'+[['driver','贺成','17 号车司机'],['injured','姚禾','送医伤员'],['chief','周岚','当班值班长'],['memory','家属留言','林雁　／　出勤前']].map(([k,h,v])=>btn('witness','<b>'+h+'</b><small>'+v+(g.seen.includes(k)?'　已调阅':'')+'</small>',k)).join('')+'</div>'+
 (g.phone?section('<h3>来电复原</h3>',textP('“小舟，别再往回拉了。你要看的人，坐在车里。” 她说自己能看见你点亮左灯。'),
 line(btn('audio','重听来电','call'),btn('compare','与出勤前留言对照')),
 g.wrongSide?paper('扫灯记录','你开的是右灯，她却说看见左灯亮了。'):textP('可在监控桌点亮另一侧的探照灯，核实她的位置。'),
 g.compared?paper('比对异常','两次碎瓷落地的声音完全重合。她借走了姐姐的声音。'):''):'')+
 btn('book','查看已固定证物'),'phone')
}
let alignment=0;
function compare(){
 sheet('环境声比对　／　内线',
  textP('两个“小舟”后面都有瓷器落地的声音。拖动来电的位置，把两排尖峰对齐。下方按键可以分别试听。')+
  '<canvas id="tracks" width="800" height="220" aria-label="两段背景声的撞击时间"></canvas>'+
  '<label>来电延迟　<output id="offset"></output><input style="display:block;width:100%" type="range" min="0" max="1400" step="25" value="'+alignment+'" id="alignment"></label>'+
  line(btn('listen','出勤留言','memory'),btn('listen','可疑来电','call'),btn('match','检验重合','','primary'))+
  '<p id="matchNote" role="status"></p>'+btn('phone','返回内线'),'compare');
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
 driver:['贺成','“上来一个，我拉出去一个。连我，两个人。”',
  [['cuff','你看清是谁了吗？','“看清了，是那个伤员。你只问我人数。你那天要是这么问，我就知道你看错了。”','witness'],
   ['coat','为什么把她留在检修道？','“她让我先送人。后来她拍了两下门。我每次要停车，就想起那两声。”<br>现场原声　林雁 “先送她走，别停！”','hurry']]],
 injured:['姚禾','“我没见过你姐。那会儿我睁不开眼，只记得车里有一股橡胶味。”',
  [['slip','为什么用左手按指印？','“她把我的手包好了。她自己留在下面。右手包着纱布，她给我系上一条白色的带子，念了三位数，叫我不要摘。”','injured'],
   ['coat','雨衣是你的吗？','“她把兜帽翻给我，手臂上有块斜补丁。我想道谢，门已经关了。”']]],
 chief:['周岚','“我说过那个字。你听完全句了吗？”',
  [['log','为什么没有重新核实？','“那天潮位到红线了。你说人都齐了，我就签了字。我也没再问。”'],
   ['check','你有没有下令撤搜？','“听右边那条轨，第二个声音是你自己。”','check']]],
 memory:['林雁 · 私人留言','“小舟，记得带钥匙。今天我值夜班。”',
  [['pump','最后一次听见她的声音','“我是林雁。伤员走了，我还在泵房。”','b3']]]
};
function witness(k,slot=-1){
 if(!g.seen.includes(k))g.seen.push(k);save();
 const [name,quote,queries]=testimony[k],reply=queries[slot];
 const buttons=queries.map(([key,q],i)=>has(key)?btn('ask',q,k+'-'+i):'<small>需出示「'+files[key][0]+'」</small>');
 sheet('听证存档　／　'+name,textP(quote)+
 (reply?paper(files[reply[0]][0],reply[2]):'')+
 section('<h3>出示证物追问</h3>',...buttons)+
 line(btn('phone','返回内线'),k==='memory'?btn('audio','播放留言','memory'):'',k==='chief'?btn('video',g.chief?'重看影像':'请求视频核实'):''),
 'witness');
 if(reply?.[3])speak(reply[3]);else if(k==='memory')speak('memory')
}
function power(wantsD=false){
 let note=g.distance>1?'卷门在 12 米处。1 米处是值班室的传声窗。':g.distance===0?'玻璃上的十字还没有干。':'外面有人在敲。普通倒带已经拉不动它了。';
 sheet('备用电源　/　传声窗',
 textP('录音机和西卷门共用电源。录音机通电，卷门就会抬起。切回后读头原位保留，已通过卷门的回波不会后退。')+
 section('<h3>'+(g.power?'D 盘通电　·　西卷门升起':'西卷门关闭　·　D 盘断电')+'</h3>',
 btn('switch',g.power?'切回卷门，关闭 D 盘':'抬起卷门，接通 D 盘',wantsD?'open':'',g.power?'':'bad'),
 g.power?btn('useD','进入调度台','','primary'):'')+
 section('<h3>窗外　'+g.distance.toFixed(1)+' m</h3>',textP(note),
 line(btn('blind',g.covered?'升起遮光板':'放下遮光板'),g.distance===1?btn('openWindow',g.window?'合上传声窗':'打开传声窗'):''),
 g.window&&g.distance===1?btn('last','倒完最后一米','','bad'):'',
 g.distance===0&&!g.covered?imageTag('glass')+textP('“别把她划掉。往下添一行。”')+
 (has('coat')?(g.knocks>=2?textP('她收回了手，安静地等你填完。'):btn('knock','回敲　'+g.knocks+' / 2')):''):'',
 g.distance===0&&g.covered?textP('遮光板后面传来一声叹息。'):''),
 textP('关窗也能查清案情。最后一米只改变尾声。'),'power')
}
function hint(){
 const i=g.reel;
 const detail=[
  '把 A 卷拖至 02:17:12 左右。放大副驾后截帧。接车单在档案室的外来信件中。',
  '在 02:16:54 左右放大右侧袖口，截下雨衣交接的瞬间。正放可听到两声拍门。',
  '把时间调到 02:17:14，滤除泵声，截取报位录音。白色补丁能与检修道画面互证。',
  '点击声道按钮循环切换。右轨 02:17:31 固定发令者，左轨 02:17:25 核实原话。别忘了展开操作流水。'
 ][i];
 sheet('留给下一班的便签',paper(tapes[i].title,detail)+
 textP('回退一秒，人影靠近一米。只要西卷门还挡在前面，就可以反复查带。拖过头了就正放，它不会再靠近。')+
 textP('档案室和内线随时可用。证物可以重复查看。用复核单底部的小按钮补充遗漏的人，像接班时那样。')+
 btn('close','我知道了'),'hint')
}

function review(tip='',focus=''){
 const oldScroll=modal==='form'?panel.scrollTop:0;
 const fields=questions.map(([label,opts,,required],i)=>{
  const choices=['',...opts].map(x=>'<option '+(x===g.draft[i]?'selected':'')+' value="'+x+'">'+(x||'尚未确认')+'</option>').join('');
  return section('<div class="line"><h3>'+label+'</h3><select aria-label="'+label+'" data-field="'+i+'">'+choices+'</select></div>',
    '<small>附证　'+g.pins[i].length+' / '+required.length+'</small>',
    line(...g.evidence.map(k=>toggle('attach',files[k][0],i+'-'+k,g.pins[i].includes(k)))),
    !g.evidence.length?'<small>暂无证物。可先沿用旧单，或返回桌面调查。</small>':'')
 }).join('');
 let rows='贺成　　司机　　　　西出口　／　已撤离<br>';
 if(g.list!=='replace')rows+='林雁　　随车养护员　'+(g.list==='old'?'西出口　／　已撤离':(g.draft[1]||'待填')+'　／　失联')+'<br>';
 if(g.list!=='old')rows+='姚禾　　临时搭乘　　西出口　／　已撤离<br>';
 sheet('人员复核单　／　签字前可修改',
 textP('选择推断，再点选对应原件作证。附交双轨需要核实全部三项。不附交可只复核人员去向。'),
 'form');
 $('sheet').insertAdjacentHTML('beforeend',fields+paper('出勤　／　'+(g.list==='add'?'撤离 2 人，登记 3 人':'撤离 2 人，登记 2 人'),rows)+
 line(toggle('list','沿用旧单','old',g.list==='old'),toggle('list','用姚禾覆盖林雁','replace',g.list==='replace'),toggle('list','＋ 补登一行','add',g.list==='add'))+
 (g.list==='add'?line(toggle('share',g.share?'✓ 附交完整双轨':'仅交人员单 · 点击附交双轨','',g.share),g.share?toggle('sign',g.signed?'✓ 林舟已署名':'签字　林舟','',g.signed):''):'')+
 '<p id="tip" class="amber" role="status">'+tip+'</p>'+
 line(btn('validate','核对附件'),btn('seal','预览盖章','','primary'),btn('close','继续调查')));
 panel.scrollTop=oldScroll;
 if(focus==='bottom')panel.scrollTop=panel.scrollHeight;
}
function validate(){
 const notes=questions.map((q,i)=>Rewind.valid(g,i)?'✓ '+q[0]:'第 '+(i+1)+' 项　'+q[4]);
 review(notes.join('<br>'),'bottom')
}
function seal(){
 const id=Rewind.result(g);
 if(typeof id==='string'){review(id,'bottom');return}
 const warnings=[
  '仍记载林雁已撤离。所有新材料都不会归档。你要维持三年前的结论吗？',
  '旧记录中的林雁将被姚禾替换。名单只有两行，无法保留姐姐的名字。',
  '提交三人名单，登记林雁失联。你保留了自己发令的那卷原声。',
  '以林舟的名字承认当晚的撤搜令。三人名单和完整调度原声将一并移交。'
 ];
 sheet('封档前核对',paper('07 席　／　移交联',warnings[id]),'seal');
 $('sheet').insertAdjacentHTML('beforeend',textP('签字前的草稿会保留。看完结局可以回来改写。')+
 line(btn('form','返回草稿'),btn('confirm','确认盖章','','primary')))
}
function ending(id,first){
 stop();panel.close();inGame=false;
 if(first){g.closure=id;save();if(!album.includes(id))album.push(id);write(ALBUM,album)}
 const [pic,last,content,clip]=[
  ['portal','03:11　　西出口','雨停了。监控循环播放那辆车出洞的十二秒。<br>次日，你又印了两百张寻人启事。<br>地图上，搜索范围还是从出口以外开始。',''],
  ['empty','06:04　　未登记来电','“请问，林雁是谁？”<br>姚禾说，家里的旧照片多了个弟弟。<br>她读出你的名字。你翻开相册，姐姐的位置空了。','lost'],
  ['pump','05:52　　重新立案','搜救线第一次画进了隧道。<br>你把录音机带回家。按下播放，在听见自己说“我确认”之前，拇指又落在了停止键上。',''],
  ['station','06:18　　搜救组回执','“收到。三号泵房，还有一人。”<br>你没能把三年前的那句话收回去。<br>这次，林雁有了自己的一行。','search']
 ][id];
 $('home').hidden=$('station').hidden=true;$('ending').hidden=false;
 $('ending').style.backgroundImage='linear-gradient(90deg,#030807f5 0%,#050b0ade 36%,#07101333 100%),url(art/'+pic+'.png)';
 const extra=g.distance===0?'<p>交班物品　／　录音机一台，已归还。'+(g.knocks>=2?'<br>天亮前，玻璃上有人轻轻地回敲了两下。':'')+'</p>':'';
 $('epilogue').innerHTML='<div class="code">白潮隧道　 /　结局 0'+(id+1)+'</div><h1>'+names[id]+'</h1><small>'+last+'</small><p>'+content+'</p>'+extra+
 line(btn('resume','回到盖章前','','primary'),btn('album','结局档案　'+album.length+' / 4'),btn('home','主菜单'));
 window.scrollTo(0,0);speak(clip)
}
function deskAction(key,id){
 switch(key){
  case 'menu':
   save();sheet('暂停　／　07 席',textP('案件已暂停。切到后台也会停止读带。')+line('<button data-do="sound" class="sound"></button>','<button data-do="fear" class="fear"></button>')+
   textP('声音含左右声道和敲击。关闭强惊吓可避开突脸及图像撕裂。全部证据提供字幕。')+
   line(btn('close','继续调查','','primary'),btn('manual','设备手册'),btn('home','保存并回主菜单')),'menu');break;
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
  case 'prior':sheet('三年前的签退单',paper('养护车 17　／　02:17:28','01　贺成　驾驶员　　已撤离<br>02　林雁　养护员　　已撤离<br>登记方式　沿用出勤名单<br><span class="seal">07 席确认</span>')+textP('两个人出去，不代表进来的人全都回来了。')+btn('archive','返回目录'));break;
  case 'manual':sheet('设备手册',paper('一、旧录像','倒带靠近，正放不退。长按连续倒带，点击退一秒。每卷独立记忆位置。用 ← → 逐帧。')+
   paper('二、备用电源','卷门在 12 米处，通电时落下，断电时升起。1 米处是传声窗。D 盘只在卷门断电时工作。')+
   paper('三、调度复核','选择 F 切换设备或声道，S 固定当前证物。调阅证物原件不回退录像。人员表可以额外补行。')+btn('archive','档案室'));break;
  case 'witness':witness(id);break;
  case 'ask':{const [k,n]=id.split('-');witness(k,+n);break}
  case 'audio':speak(id);break;
  case 'compare':compare();break;
  case 'listen':speak(id,0,0,id==='call'?alignment/1000:0);break;
  case 'match':
   if(Math.abs(alignment-700)<=25){
    g.compared=true;
    show('matchNote','六次撞击全部重合。连碎片落地的次序都一样。有人把厨房里的旧留言剪进了这通电话。')
   }else show('matchNote',alignment<700?'来电的第一声还早了些。':'来电的第一声已经晚了。');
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
    review('打印机空走两行。两张证件照瞬间交换了位置。','bottom')
   }else review('','bottom');
   break
  }
  case 'attach':{
   const [i,k]=id.split('-'),p=g.pins[i],j=p.indexOf(k);
   if(j>=0)p.splice(j,1);else if(p.length<questions[i][3].length)p.push(k);
   else{msg('请先撤下一件附件。');show('tip','先点已选附件取消，再换上一件。');break}
   review();break
  }
  case 'share':g.share=!g.share;review('','bottom');break;
  case 'sign':g.signed=!g.signed;review('','bottom');break;
  case 'hint':hint();break;
  case 'validate':validate();break;
  case 'seal':seal();break;
  case 'confirm':{const value=Rewind.result(g);if(typeof value==='number')ending(value,true);break}
  case 'album':sheet('结局档案　／　'+album.length+' of 4',names.map((name,i)=>paper('档案 0'+(i+1),album.includes(i)?name:'尚未解封')).join('')+
   textP('原始名单、替换姓名和补登第三人会留下不同记录。是否交出双轨也由你决定。')+btn('close','返回'));break;
 }
 if(inGame)save()
}
panel.addEventListener('change',e=>{
 const i=e.target.dataset.field;
 if(i===undefined)return;
 g.draft[i]=e.target.value;save();review()
});
