'use strict';
function artwork(key){return 'art/'+key+'.webp'}
const Cinema = (()=>{
 const places=['放映室','观众席','银幕后面'];
 // 横坐标和纵坐标用整幅场景的百分比。最后一项是站位，留出查看物件的空间。
 const spots=[
  [['photo','合照',7,77,13],['edit','接片台',20,57,25],['lock','抽屉',26,86,33],['port','观察窗',37,33,43],['machine','放映机',62,39,56],['red','红门',89,45,84]],
  [['up','回放映室',8,49,14],['seats','找座位',26,72,32],['screen','看银幕',48,35,42],['lamps','脚灯开关',60,61,55],['man','黑衣人',76,57,70],['side','侧幕',89,37,86]],
  [['down','回观众席',6,42,11],['tape','录音机',21,71,27],['green','绿门',54,44,48],['hand','幕上的手',84,36,75]]
 ];
 const films=[['●','★'],['★','■'],['▲','●']];
 const lit=()=>[true,true,false,true,false,true];
 const titles=['替身','跟我回家的那个人','一个人散场','两张票'];
 const flags=['picture','back','spliced','projected','key','cassette','heard','flipped','reel','reverse','stare','visited','doorKnock','screenKnock'];
 function fresh(){
  const g={version:1,room:0,x:78,lamps:lit(),end:-1,code:'',frame:0};
  for(const k of flags)g[k]=false;
  return g
 }
 function load(data){
  if(!data||data.version!==1)return null;
  const g=fresh();
  for(const k of flags)g[k]=data[k]===true;
  if(Array.isArray(data.lamps)&&data.lamps.length===6&&data.lamps.every(v=>typeof v==='boolean'))g.lamps=data.lamps.slice();
  if(Number.isFinite(data.x))g.x=Math.max(5,Math.min(data.x,95));
  if([1,2].includes(data.room)&&g.key)g.room=data.room===2&&g.lamps.some(Boolean)?1:data.room;
  if(Number.isInteger(data.end)&&titles[data.end])g.end=data.end;
  if(typeof data.code==='string'&&/^\d{0,4}$/.test(data.code))g.code=data.code;
  if(Number.isInteger(data.frame)&&data.frame>=0&&data.frame<=12)g.frame=data.frame;
  return g
 }
 function splice(order){
  let prev='▲';
  for(const i of order){
    if(films[i]?.[0]!==prev)return false;
    prev=films[i][1]
  }
  return order.length===3&&prev==='■'
 }
 function toggle(row,n){
  if(!Number.isInteger(n)||n<0||n>=row.length||!row.some(Boolean))return row;
  return row.map((on,i)=>Math.abs(i-n)<=1?!on:on)
 }
 // 开关按两次还原。穷举六只开关，提示跟着玩家当前的灯光走。
 function solution(row){
  let best=null;
  for(let bits=0;bits<64;bits++){
   const moves=row.map((_,i)=>i).filter(i=>bits&(1<<i));
   if(best&&moves.length>=best.length)continue;
   if(row.every((on,i)=>on===!!(moves.filter(j=>Math.abs(j-i)<=1).length%2)))best=moves
  }
  return best||[]
 }
 function unlock(g){return g.code==='0407'}
 function reply(site,n){return site==='green'?n+1:n}
 function matches(call,replyCount){return Number.isInteger(replyCount)&&replyCount>0&&reply('green',replyCount)===call}
 function seat(row,num){return row===4&&num===7?'reel':row===3&&num===8?'cassette':''}
 function goal(g){
  if(!g.key)return !g.spliced?'找把钥匙，离开放映室':!g.projected?'放一放刚接好的胶片':'找出抽屉的四位数密码';
  if(!g.visited)return '用钥匙打开红门';
  if(g.reverse)return '回到银幕后面，看看绿门';
  if(g.room===0&&g.reel)return '用放映机看看座椅下的胶片';
  if(g.lamps.some(Boolean))return '想办法从侧幕绕到银幕后面';
  if(!g.cassette||!g.reel)return '去银幕后面找出口，或查查兄弟俩的座位';
  return '找出哥哥被困在哪儿，带他走'
 }
 function help(g){
  if(!g.spliced)return ['门从外面锁了。工作台的抽屉上写着“备用钥匙”。','抽屉上还写着“老座位”。哥喜欢把电影票拍进片头。去看看接片台。','把胶片两头一样的记号接在一起。从三角开始，依次选 ▲ ●、● ★、★ ■。'];
  if(!g.projected)return ['桌上接好的胶片要放出来才能看清。','去放映机，按“开始放映”。'];
  if(!g.key)return ['哥把我们常坐的位子当成了密码。排号在前，座号在后。','在放映机上慢慢拖动胶片，分别停在第 4 格和第 9 格。','票上是 04 排 07 座，抽屉输入 0407，再拉开。'];
  if(!g.visited)return ['拿着抽屉里的钥匙，去右边开红门。'];
  if(g.reverse)return ['放映机正在倒着放。回到银幕后面。','在绿门那边，有人伸手出来了。试着拉他，再想想你俩小时候的暗号。'];
  if(g.lamps.some(Boolean))return ['观众席最右边有条侧幕。旁边的开关管着台口的六盏灯。','每次会一起切换按下的那盏灯和左右邻灯。可以从左边开始一盏盏灭。','照现在的灯光，从左数，依次按第 '+solution(g.lamps).map(i=>i+1).join('、')+' 个开关。'];
  if(!g.reel)return ['侧幕后面可以离开。想找哥哥，就先查查电影票上那个位子。','在观众席点“找座位”，去 04 排 07 座，翻开椅面。'];
  if(!g.cassette)return ['还有一个人常坐的位子。看看 04 排 07 座椅背的刻字。','往银幕方向一排，再跨到过道另一边。','哥哥坐在 03 排 08 座，椅子下面有盒磁带。'];
  if(!g.flipped)return ['用银幕后面的录音机听磁带。','磁带有两面，翻过来听一听。'];
  if(!g.back||!g.doorKnock||!g.screenKnock)return ['想分清谁在求你，可以试试你们小时候的暗号。','放映室合照的背面有暗号。对绿门和幕布各敲几下，听谁多回一声。','回放映室。把座位下的胶片装进放映机，往回摇。'];
  return ['录音里的门跟你面前这扇门一模一样。','回放映室，把座位下的胶片装进放映机。','沿逆时针转手轮一整圈，或按六次“往回摇”。']
 }
 return {places,spots,films,titles,fresh,load,splice,lit,toggle,solution,unlock,reply,matches,seat,goal,help}
})();
