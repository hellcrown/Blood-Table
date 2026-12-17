'use strict';
// 图标都附带文字或可访问名称，离线版不依赖字体或网络。
const paths={
 folder:'M3 19V5h7l2 3h9v11zM3 11h18',
 phone:'M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q-1 2-5 1Q4 18 3 6q0-3 1-3Z',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 book:'M5 3h14v18H5zM9 3v18M12 8h4M12 12h3',
 pen:'M3 21l1-5L17 3l4 4-13 13zM14 6l4 4',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7M12 17v.2',
 pause:'M7 5v14M17 5v14',play:'M6 4v16l13-8Z',rewind:'M12 5 3 12l9 7zm9 0-9 7 9 7z',
 video:'M2 6h13v12H2zM15 10l6-3v10l-6-3',
 zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5M7 10h6M10 7v6',
 camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 audio:'M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 check:'M4 12l5 5L20 6'
};
function icon(name){
 return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
}
function labelButton(id,key,label){
 const el=$(id);
 if(el.dataset.icon===key&&el.textContent===label)return;
 el.dataset.icon=key;el.innerHTML=icon(key)+label
}
for(const el of document.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));

let prologue=0,startedAt=0,recap=false;
const flash=$('flashback').getContext('2d',{alpha:false});
function onboard(page=1,replay=recap){
 if(panel.open)panel.close();
 stop();syncAudio();prologue=page;recap=replay;startedAt=performance.now();
 $('home').hidden=$('station').hidden=true;$('opening').hidden=false;
 const skip=document.querySelector('.openingBar [data-do="begin"]');
 skip.textContent=recap?'继续调查　›':'跳过开场　›';
 $('opening').classList.toggle('letter',page===2);
 $('story').innerHTML=page===1?
  '<div class="narration"><small>三年前　·　白潮隧道西出口</small><h2>那件黄雨衣，我认得。</h2>'+
  textP('我叫林舟。那晚隧道进了水，我守着监控。我姐林雁跟司机贺成坐 17 号车进去救人。')+
  textP('车开出来时，我看见副驾那件黄雨衣，就在我姐名字后面勾了“已撤离”。')+
  textP('那天我等到天亮，她也没回家。')+btn('letter','拆开今天收到的信　→','','primary')+'</div>':
  '<div class="mail"><div class="letterPaper"><small>收件人　林舟</small>'+
  textP('林先生，')+textP('我看到了你贴的寻人启事。照片上那件黄雨衣，现在还挂在我家阳台上。')+
  textP('那天坐副驾驶的是我。我右手受了伤，手腕上系着一条写了号码的带子。')+
  textP('急救站的单子我也寄来了。你找找那天的录像，看看号码能不能对上。')+'<p>姚禾</p></div>'+
  '<div class="decision"><small>今晚　·　隧道值班室</small><h2>我得再看一遍。</h2>'+
  textP('先找到 17 号车，拍下副驾手腕上的号码。要是姚禾说的是真的，我姐当时在哪儿？')+
  btn('begin',recap?'回去继续调查　→':'打开出口监控　→','','primary')+btn('intro','再看一遍开场','','link')+'</div></div>';
 if(page===2)noise(2700,360,.36,.1);
 else {pastFrame(startedAt);voice(76,42,4,.085,-.6,0,'sine',true)}
 window.scrollTo(0,0)
}
function pastFrame(now){
 // 单独绘制当年的录像。重看开场不会挪动玩家的进度条或改变雷达。
 // 点击和动画回调可能在同一帧，回调时间戳会略早于点击。
 const elapsed=Math.max(0,now-startedAt)/1000,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const seconds=still?7:Math.min(10,elapsed*1.22+1.2);
 const previous=c,reflection=shadow;c=flash;shadow=false;
 try{
  drawFull('portal');car(seconds,-1);rain(still?7:elapsed);beads(still?500:now,.65);dirt(still?0:now)
 }finally{shadow=reflection;c=previous}
}

const leads={
 cuff:['谁坐在副驾？','姚禾说她的右手受了伤。去出口监控里找 17 号车，看看她手腕上的号码。','打开出口监控','tape','0'],
 slip:['061 是谁的号码？','右手缠着绷带，腕带上写着 061。姚禾寄来的急救站登记单上，应该也有这个号码。','看信里的登记单','slip'],
 call:['电话响了','来电显示上没号码。奇怪，这部电话三年前就停用了。','接电话','call'],
 coat:['谁把雨衣给了她？','司机贺成说，上车前有人把黄雨衣披在了伤员身上。看看检修道那边拍到了什么。','看检修道监控','tape','1'],
 pump:['姐姐后来去哪儿了？','留在检修道的人，右袖上有一块斜补丁。泵房里也有人穿着这件衣服。','看泵房监控','tape','2'],
 log:['谁接到了这通电话？','电话打到了值班室。翻翻那晚的值班记录，看看有没有人接。','查值班记录','logs'],
 check:['值班长说了什么？','当时太吵了，我只听清一个“撤”字。把值班长那句话从头听一遍。','听调度录音','tape','3'],
 order:['谁叫搜救队回来的？','找到 7 号桌那个人的原话。对照值班记录，就能知道是谁说的。','听调度录音','tape','3'],
 form:['该怎么写这份名单？','证据都在了。想想谁出了隧道、姐姐最后在哪儿，还有谁让搜救队撤了。','填写调查表','form']
};
function objective(){
 const key=Rewind.lead(g),[heading,note,action,doKey,id]=leads[key];
 const spot=Rewind.spots[key],here=spot&&spot[0]===g.reel;
 const first=key==='cuff'&&here, onTime=here&&Rewind.near(t,spot[1]);
 const chosen=here&&g.tool[g.reel]===spot[2],ready=onTime&&chosen;
 const guideTime=here&&(first||reveal===key||g.reel===3);
 const step=onTime?(chosen?2:1):0;
 const next=here?(ready?'pin':step===0?'slider':g.reel===3?'channels':'tool'):'';
 const text=here?[
   guideTime?(t>spot[1]?'往左拖进度条':'往右拖进度条')+'，在黄色标记处停下。时间是 '+stamp(spot[1]).slice(0,8)+'。':
    [null,'拖动进度条，找到递雨衣的那一刻。留意那个人的袖口。','拖动进度条，找到泵房里有人打电话的那几秒。'][g.reel],
   ['看，车窗外伸出来一只手。点「放大副驾」看清腕带。','点「放大袖口」，看递雨衣的人右手有什么特征。','点「消除杂音」，听清打电话的人说了什么。','点「'+(key==='check'?'值班长':'7 号桌')+'」，单独听这边说的话。'][g.reel],
   ['点「保存截图」。待会儿要拿这个号码和急救站的单子对一对。','看见袖子上的补丁了。点「保存截图」留个底。','点「保存录音」，记下她打电话的地方。','点「保存录音」，记下这句话。'][g.reel]
 ][step]:note;
 const chapter=first?'新手引导　'+(step+1)+' / 3':key==='call'?'有电话打进来':key==='form'?'最后一步':'接下来查什么';
 show('chapter',chapter);show('heading',heading);show('note',scene?'':text);
 const steps=$('steps'),task=$('task');
 steps.hidden=!first||!!scene;
 if(first&&steps.dataset.step!==String(step)){
  steps.dataset.step=step;
  steps.innerHTML=['找时间','放大','截图'].map((s,i)=>'<span class="'+(i===step?'current':i<step?'done':'')+'">'+(i<step?'✓':i+1)+' '+s+'</span>').join('')
 }
 task.hidden=!!here||!!scene;
 if(!here){show('task',action+'　→');task.dataset.do=doKey;task.dataset.id=id||''}
 const band=$('band');
 band.hidden=!guideTime||!!scene;
 if(guideTime){
  const len=tapes[g.reel].length;
  band.style.left=(spot[1]-1)/len*100+'%';band.style.width=200/len+'%'
 }
 for(const el of [$('timeline'),$('tool'),$('pin'),$('channels')]){
  const chosen=el.id===(next==='slider'?'timeline':next);
  el.classList.toggle('guide',!!chosen&&!scene);
 }
 for(const el of $('channels').children)el.classList.toggle('suggest',next==='channels'&&Number(el.dataset.id)===spot[2]);
 const hereKey=Rewind.capture(g);
 $('pin').classList.toggle('ready',!!files[hereKey]&&!has(hereKey)&&!scene);
 if(scene){
  show('chapter','现在');show('heading',{call:'电话接通了',glass:'窗外有人',chief:'周岚接了视频',swap:'打印机自己动了'}[scene])
 }
}
let reveal='';
function hint(){
 const key=Rewind.lead(g),slot=Rewind.spots[key];
 const [,note,action,doKey,id]=leads[key];
 if(!slot){
  const tip={slip:'打开姚禾的来信，点「保存登记单」。',call:'这通电话没有号码。点「接电话」听听是谁，想跳过就按 Esc。',log:'点「展开被合并的电话」，再把完整记录保存下来。',form:'先回答问题，选出能证明每个答案的证据。最后决定名单上写谁。'}[key];
  sheet(leads[key][0],textP(tip)+btn('follow',action,'','primary'),'hint');return
 }
 const [i,at,mode]=slot;
 const when=files[key][1].slice(-8),tool=i===3?(mode===1?'值班长':'7 号桌'):tapes[i].tool;
 const here=g.reel===i;
 const detail=!g.power&&i===3?'录音机没电了。接通电源会打开铁门，你可以先去查别的。':note;
 sheet(leads[key][0],textP(detail)+paper(tapes[i].title,'把进度条拖到 '+when+' 附近。<br>点「'+tool+'」，再点「'+(i<2?'保存截图':'保存录音')+'」。')+
 line(btn('follow',here?'标出这几秒':action,'','primary'),here?btn('locate','帮我拖到这里'):'')+
 textP('倒带一秒，那个人就走近一米。往右拖和看已保存的证据都不会让他靠近。'),'hint')
}
function follow(locate=false){
 const key=Rewind.lead(g),slot=Rewind.spots[key];
 const [,,,action,id]=leads[key];
 closeSheet();
 if(!slot){dispatch(action,id);return}
 reveal=key;
 if(g.reel!==slot[0])tape(slot[0]);
 if(g.reel!==slot[0])return;
 if(locate)seek(slot[1]);update()
}
function manual(){
 sheet('怎么玩',textP('你是隧道值班员林舟。三年前，姐姐林雁进了隧道，再没回家。先查清坐车出来的人是谁，再找姐姐最后出现的地方。')+
 '<ol class="lesson"><li><b>拖进度条，找那只手</b>点「出口监控」，把进度条拖到 02:17:12。拖过头了就往右拉。画面停着也能操作。</li>'+
 '<li><b>看清号码，存下证据</b>点「放大副驾」，再点「保存截图」。到「查资料」打开姚禾的信，看看登记单上的号码。</li>'+
 '<li><b>接着查，再决定怎么写</b>按提示换监控、听录音。点「问证人」可以拿证据追问。最后去「填调查表」，为答案挑选证据，决定名单上写谁。</li></ol>'+
 section('<h3>门外那个人是怎么回事？</h3>',textP('你看的是三年前的录像，雷达上的人却在你门外。每倒带一秒，他就走近一米。铁门能挡住他，但要听调度录音，就得把门打开。'))+
 line(btn('close',inGame?'回去调查':'知道了','','primary'),inGame?btn('hint','下一步怎么做？'):'',g?.seat&&g.closure===null?btn('recap','重看开场'):''),
 'manual')
}
