'use strict';
// 纯案件规则。时间全部按卷内秒数计算，界面和音频均以此为准。
const Rewind = (() => {
  const tapes = [
    { title:'西出口', device:'04 号机', start:68, length:12, tool:'放大副驾', note:'旧单上写着姐姐的名字。确认副驾右手腕带上的号码。' },
    { title:'检修道', device:'02 号机', start:48, length:16, tool:'放大袖口', note:'检查换乘时的两件衣服。谁把雨衣交给了谁？' },
    { title:'泵房', device:'B 区分机', start:70, length:14, tool:'滤除泵声', note:'泵声掩盖了分机通话。找出报位的那个人。' },
    { title:'调度台', device:'双轨磁带', start:80, length:16, tool:'切换声道', note:'分开听两条录音，分别保留原始指令和发令回执。' },
  ];
  const files = {
    cuff:['车窗外的手','A　02:17:12','17 号车副驾伸出右手。黄雨衣下有白绷带，腕带编号 061。','wrist'],
    slip:['急救站接车单','来信　附件一','姚禾，右腕伤。随车腕带 061，当夜唯一。送医车为养护 17。',''],
    coat:['雨衣交接','B　02:16:54','贺成喊“林雁”。右袖有斜补丁的养护员把黄雨衣披给伤员，自己留在检修道。','exchange'],
    pump:['最后的报位','C　02:17:14','带斜补丁的养护员用 B3 固定分机报了姓名。她还在泵房时，17 号车已驶出。','pump'],
    order:['七号席发令','D　右轨　02:17:31','“车上两人都出来了，搜救组，撤回来。我确认。”搜救组随后确认收到。',''],
    check:['值班长原话','D　左轨　02:17:25','周岚说“等泵房回话，没问清楚别撤”。只听见最后一个字，会把意思听反。',''],
    log:['本席操作流水','机房　07 席','当班签领人林舟。02:17:26 合并泵房来电，:28 沿用出勤名单，:31 本席主动发令。','']
  };
  const questions=[
    ['谁坐在副驾？',['林雁','姚禾','周岚'],'姚禾',['cuff','slip'],'把车窗上的编号与送医车辆对一遍。'],
    ['林雁最后在哪里？',['西出口','检修道','B3 泵房'],'B3 泵房',['coat','pump'],'衣服可以换人。看右袖的补丁，再核对分机。'],
    ['谁决定撤回搜救组？',['周岚','林舟','贺成'],'林舟',['order','check','log'],'分清两句指令，再去找发令席位的签领人。']
  ];
  const names=['照旧','交替','待查','全员登记'];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function initial(){
    return {version:1,seat:false, reel:0, pos:tapes.map(r=>r.length),distance:36, power:false,
      inbox:false, phone:false,chief:false, compared:false,wrongSide:false,folded:false,
      window:false,knocks:0,lights:[],range:50, scans:0, evidence:[], seen:[],
      tool:[0,0,0,0], draft:['','',''], pins:[[],[],[]], list:'old', share:false, signed:false,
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
    const i=g.reel,t=g.pos[i],mode=g.tool[i],near=n=>Math.abs(t-n)<=1.001;
    if(i===0)return !near(4)?'在 02:17:12 前后检查副驾的右手。':mode?'cuff':'先放大副驾，确认腕带编号。';
    if(i===1)return !near(6)?'衣服交接发生在 02:16:54 前后。':mode?'coat':'请先放大袖口，辨认斜补丁。';
    if(i===2)return !near(4)?'报位开始于 02:17:14，前后各一秒可摘录。':mode?'pump':'先滤除泵声，听清固定分机的自报姓名。';
    if(!g.power)return '先给双轨录音机供电。';
    if(!mode)return '混音听不清原话。选择左轨或右轨。';
    return mode===1?(near(5)?'check':'把左轨停在 02:17:25 前后。'):(near(11)?'order':'把右轨停在 02:17:31 前后。');
  }
  function valid(g,i){
    const [, ,answer,needed]=questions[i];
    return g.draft[i]===answer&&g.pins[i].length===needed.length&&needed.every(k=>g.evidence.includes(k)&&g.pins[i].includes(k));
  }
  function result(g){
    if(!g.seat)return '请完成交接。';
    if(g.list==='old')return 0;
    if(!valid(g,0))return questions[0][4];
    if(g.list==='replace')return 1;
    if(!valid(g,1))return questions[1][4];
    if(!g.share)return 2;
    if(!valid(g,2))return questions[2][4];
    return g.signed?3:'附交双轨须由当班人林舟实名签字。';
  }
  return {tapes,files,questions,names,initial,restore,seek,capture,valid,result};
})();
