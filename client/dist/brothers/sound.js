'use strict';
const Sound=(()=>{
 let ctx,mix,bed,voice,air,on=true,active=false,count=0;
 const at=()=>ctx.currentTime;
 function node(source,gain,dest=mix){
  const g=ctx.createGain();g.gain.value=gain;source.connect(g);g.connect(dest);return g
 }
 function start(enabled=true){
  on=enabled;
  if(!on){if(mix)mix.gain.value=0;hush();return}
  try{
   if(!ctx){
    ctx=new AudioContext();mix=ctx.createGain();mix.connect(ctx.destination);
    bed=node(ctx.createGain(),0);air=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const buf=air.getChannelData(0);
    for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1;
    for(let f of [54,54.32,81.2,162.2]){
     let o=ctx.createOscillator();o.frequency.value=f;node(o,f<80?.058:.014,bed);o.start()
    }
    let n=ctx.createBufferSource();n.buffer=air;n.loop=true;
    let filter=ctx.createBiquadFilter();filter.frequency.value=510;n.connect(filter);node(filter,.09,bed);n.start()
   }
   mix.gain.value=.74;ambience(active);
   if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }catch{on=false}
 }
 function ambience(v){active=v;if(bed)bed.gain.setTargetAtTime(v?.84:0,at(),.18)}
 function hit(f,end,sec,level,delay=0,white=false){
  if(!on||!mix)return;
  const t=at()+delay,src=white?ctx.createBufferSource():ctx.createOscillator();
  let stream=src;
  if(white){src.buffer=air;stream=ctx.createBiquadFilter();stream.type='bandpass';src.connect(stream)}
  stream.frequency.setValueAtTime(f,t);stream.frequency.exponentialRampToValueAtTime(end,t+sec);
  const g=node(stream,0);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+sec);
  src.start(t);src.stop(t+sec+.01)
 }
 function fx(type){
  switch(type){
   case 'step':hit(100,42,.2,.12);hit(750,300,.17,.08,.025,true);break;
   case 'door':hit(520,80,1,.27,0,true);hit(132,32,1,.34,.28);hit(920,82,.33,.24,.27,true);break;
   case 'knock':hit(201,94,.21,.34);hit(940,532,.13,.29,0,true);break;
   case 'answer':hit(142,99,.32,.33);hit(770,260,.3,.24,0,true);hit(89,67,.5,.11,.07);break;
   case 'shock':hit(70,30,1.2,.48);hit(1710,214,.98,.49,0,true);hit(690,406,.42,.09,.05);hit(801,402,.77,.065,.08);break;
   case 'film':for(let i=0;i<18;i++)hit(950,530,.05,.087,i*.074,true);break;
   case 'chime':[293.66,440,659.25].forEach((f,i)=>hit(f,f*.998,1.85,.11-i*.023,i*.16));break;
   default:hit(900,420,.06,.09);hit(1970,870,.08,.1,0,true)
  }
 }
 function hush(){count++;if(voice){voice.stop();voice=null}}
 async function say(id){
  // 先让玩家入场。配音尚未下载完的台词用字幕呈现，不追播过时的对白。
  hush();if(!id||!on||!ctx||typeof Voices==='undefined'||!Voices[id])return;
  const seq=count;
  try{
   const clip=await ctx.decodeAudioData(Uint8Array.from(atob(Voices[id]),c=>c.charCodeAt(0)).buffer);
   if(seq!==count||!on)return;
   voice=ctx.createBufferSource();voice.buffer=clip;
   const inside=['first','stop','now','saved'].includes(id);
   voice.playbackRate.value=inside?1:['hand','open','sit'].includes(id)?.82:.91;
   const band=ctx.createBiquadFilter();band.frequency.value=inside?5500:2600;
   voice.connect(band);node(band,.92);
   if(!inside){const echo=ctx.createDelay();echo.delayTime.value=.148;band.connect(echo);node(echo,.21)}
   voice.start()
  }catch{/* 声音不可用时保留字幕 */}
 }
 return {start,ambience,fx,say,hush}
})();
