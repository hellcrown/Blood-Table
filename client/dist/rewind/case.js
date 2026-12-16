'use strict';
// 纯案件规则。时间全部按卷内秒数计算，界面和音频均以此为准。
const Rewind = (() => {
  const tapes = [
    { title:'出口监控', start:68, length:12, tool:'放大副驾', note:'看副驾驶伸出窗外的那只手。' },
    { title:'检修道监控', start:48, length:16, tool:'放大袖口', note:'留意黄雨衣换了主人时，谁的袖子上有补丁。' },
    { title:'泵房监控', start:70, length:14, tool:'消除杂音', note:'水泵太吵了，试试消除杂音，听清打电话的人是谁。' },
    { title:'调度录音', start:80, length:16, note:'分别点「值班长」和「7 号桌」，听听他们各自说了什么。' },
  ];
  const files = {
    cuff:['副驾的腕带','出口监控　02:17:12','副驾穿着黄雨衣。右手缠着绷带，腕带上写着 061。','wrist'],
    slip:['急救站登记单','姚禾寄来的信','姚禾，右手腕受伤，腕带编号 061。送她来的是 17 号车。那晚每个人的编号都不一样。',''],
    coat:['递雨衣的照片','检修道监控　02:16:54','司机喊了声“林雁”。右袖打着斜补丁的女人把黄雨衣披给了伤员。车开走了，她还站在原地。','exchange'],
    pump:['泵房的电话','泵房监控　02:17:14','“我是林雁。伤员走了，我还在泵房。”她用的是 B3 泵房的座机，右袖上有块斜补丁。','pump'],
    order:['叫搜救队回来的录音','7 号桌　02:17:31','“车上两人都出来了。搜救组，撤回来。我确认。”随后搜救队回了句“收到”。',''],
    check:['值班长的录音','周岚　02:17:25','“等泵房回话，没问清楚别撤！”最后那个“撤”字前面，还有一个“别”。',''],
    log:['7 号桌的值班记录','当晚的值班记录','林舟整晚都坐在 7 号桌。02:17:26 把泵房电话标为重复来电，两秒后照抄了出发名单，02:17:31 通知搜救队撤回。','']
  };
  // 取证、操作提示和进度条使用同一组时间与工具，避免刚提示可保存却取不到。
  const spots={cuff:[0,4,1],coat:[1,6,1],pump:[2,4,1],check:[3,5,1],order:[3,11,2]};
  const near=(a,b)=>Math.abs(a-b)<=1.001;
  function lead(g){
    const missing=k=>!g.evidence.includes(k);
    if(missing('cuff'))return 'cuff';
    if(missing('slip'))return 'slip';
    if(!g.phone)return 'call';
    return ['coat','pump','log','check','order'].find(missing)||'form'
  }
  // 当玩家先去别处调查时，工具提示跟着实际打开的录像走。
  function target(g){
    if(g.reel!==3)return ['cuff','coat','pump'][g.reel];
    if(g.tool[3]===2||(!g.tool[3]&&near(g.pos[3],11)))return 'order';
    if(g.tool[3]===1||near(g.pos[3],5))return 'check';
    return g.evidence.includes('order')?'check':'order'
  }
  const questions=[
    ['谁坐在副驾？',['林雁','姚禾','周岚'],'姚禾',['cuff','slip'],'对照副驾的腕带和急救站的登记单。'],
    ['林雁最后在哪里？',['西出口','检修道','B3 泵房'],'B3 泵房',['coat','pump'],'看看谁把雨衣给了伤员，再听她最后打来的电话。'],
    ['谁让搜救队撤了？',['周岚','林舟','贺成'],'林舟',['order','check','log'],'两段调度录音都要听。再查查当晚谁坐在 7 号桌。']
  ];
  const names=['照旧','交替','待查','全员登记'];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function initial(){
    return {version:1,seat:false, reel:0, pos:tapes.map(r=>r.length),distance:36, power:false,
      inbox:false, phone:false,chief:false, compared:false,wrongSide:false,folded:false,
      window:false,knocks:0,lights:[],range:50, scans:0, evidence:[], seen:[],
      tool:[0,0,0,0], draft:['','',''], pins:[[],[],[]], list:'', share:false, signed:false,
      closure:null,covered:false,leak:false};
  }
  function restore(data){
    if(!data||data.version!==1)return null;
    const g=initial(),keys=Object.keys(files);
    for(const k of Object.keys(g))if(typeof g[k]==='boolean')g[k]=data[k]===true;
    for(const k of ['reel','distance','knocks','scans','range'])if(Number.isFinite(data[k]))g[k]=data[k];
    if(!Number.isInteger(g.reel)||!tapes[g.reel]||g.reel===3&&!g.power)g.reel=0;
    if(![3,15,50].includes(g.range))g.range=50;
    g.distance=clamp(g.distance,g.window?0:1,36);
    g.pos=g.pos.map((v,i)=>Number.isFinite(data.pos?.[i])?clamp(data.pos[i],0,v):v);
    g.tool=g.tool.map((v,i)=>Number.isInteger(data.tool?.[i])?clamp(data.tool[i],0,i===3?2:1):v);
    const clean=(a,choices)=>Array.isArray(a)?[...new Set(a.filter(x=>choices.includes(x)))]:[];
    g.evidence=clean(data.evidence,keys);g.seen=clean(data.seen,['driver','injured','chief','memory','prior','trace','manual']);
    g.pins=g.pins.map((_,i)=>clean(data.pins?.[i],g.evidence));
    g.draft=g.draft.map((v,i)=>questions[i][1].includes(data.draft?.[i])?data.draft[i]:v);
    if(['old','replace','add'].includes(data.list))g.list=data.list;
    if(Number.isInteger(data.closure)&&names[data.closure])g.closure=data.closure;
    g.lights=Array.isArray(data.lights)?data.lights.filter(x=>x==='左'||x==='右').slice(-2):[];
    return g;
  }
  function seek(g,target,last=false){
    if(!Number.isFinite(target)||g.reel===3&&!g.power)return;
    const i=g.reel, next=clamp(target,0,tapes[i].length);
    // 卷门重新落下时，不会把已经穿门的回声推回去。余量不补扣。
    const floor=g.distance>=12&&!g.power?12:last&&g.window?0:1;
    const difference=Math.max(0,g.pos[i]-next);
    g.distance=Math.min(g.distance,Math.max(floor,g.distance-difference));
    if(g.distance<.00001)g.distance=0;
    g.pos[i]=next;
  }
  function capture(g){
    if(g.reel===3&&!g.power)return '先给录音机通电。';
    const key=target(g), [i,at,mode]=spots[key];
    if(!near(g.pos[i],at))return '把时间拖到 '+files[key][1].slice(-8)+' 附近再试。';
    if(g.tool[i]!==mode)return '先点「'+(i===3?(mode===1?'值班长':'7 号桌'):tapes[i].tool)+'」。';
    return key;
  }
  function valid(g,i){
    const [, ,answer,needed]=questions[i];
    return g.draft[i]===answer&&g.pins[i].length===needed.length&&needed.every(k=>g.evidence.includes(k)&&g.pins[i].includes(k));
  }
  function problem(g,i){
    const required=questions[i][3];
    if(!g.draft[i])return '还没选答案。';
    if(g.pins[i].length<required.length)return '还差 '+(required.length-g.pins[i].length)+' 条证据。';
    return valid(g,i)?'':questions[i][4]
  }
  function result(g){
    if(!g.seat)return '请先开始调查。';
    if(!g.list)return '请先选好名单上要写谁。';
    if(g.list==='old')return 0;
    if(!valid(g,0))return '第 1 题　'+problem(g,0);
    if(g.list==='replace')return 1;
    if(!valid(g,1))return '第 2 题　'+problem(g,1);
    if(!g.share)return 2;
    if(!valid(g,2))return '第 3 题　'+problem(g,2);
    return g.signed?3:'要交出录音，还得签上你的名字。';
  }
  return {tapes,files,questions,names,initial,restore,seek,capture,valid,result,lead,target,spots,near,problem};
})();
