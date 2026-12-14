import {STYLES} from './weapon-styles.js';
// Effects stay independent of the musical clock so cues land on the frame
// of the corresponding movement, strike or opening.
export function position(offset=0){
 return Math.sign(offset)*(Math.abs(offset)<90?0:Math.abs(offset)<340?.3:.6);
}
function distanceGain(offset=0){return 1-Math.min(.72,Math.abs(offset)/1100);}

// The attack and decay of each shot are timed to its animation. Signature
// layers belong only to the commander so nearby squads cannot mask them.
function signature(a,e,t,g,pan){
 const bus=a.fxBus;
 const ring=(hz,len,v,vol,at,to,p=pan)=>a.tone(hz,len,v,vol*g,t+at,bus,to,p);
 switch(e.weapon){
  case 'sg200':ring(470,.047,'steel',.1,.041,186);break;
  case 'stingfire':ring(935,.061,'triangle',.12,.018,1410);break;
  case 'catcher':ring(292,.089,'pluck',.16,.024,104);break;
  case 'mk150':ring(106,.155,'sine',.25,.013,49);break;
  case 'avenger':ring(118+Math.min(e.sequence||0,8)*18,.06,'drive',.12,.006,385);break;
  case 'double':ring(117,.165,'bass',.32,.039,39);a.hiss(.15,.36*g,1160,t+.036,bus);break;
  case 'pa4514':ring(342,.08,'steel',.24,.115,116);break;
  case 'desert':ring(84,.21,'triangle',.31,.011,41);break;
  case 'cult':ring(691,.046,'steel',.15,.05,497);break;
  case 'defender':ring(393,.08,'sine',.13,.042,811);break;
  case 'dragon':
   ring(93,.55,'drive',.26,.017,31);
   a.hiss(.71,.46*g,320,t+.03,bus,'bandpass',pan,2450);break;
  case 'marrugo':
   for(const side of [-.6,.6])ring(540+110*side,.27,'triangle',.17,.047+side*.06,1190,side);
   break;
  case 'dominator':
   for(const side of [-.6,0,.6])ring(97+25*side,.17,'bass',.23,.086+.097*side,51,side);
   break;
  case 'maisto':ring(68,.48,'sine',.32,.018,35);break;
  case 'moonshadow':ring(239,.19,'pluck',.31,.011,72);break;
  case 'lester':
   ring(e.perk==='hot'?237:161,.095,'drive',.24,.028,73,e.sequence%2?.3:-.3);break;
  case 'precision':
   ring(1480,e.perk==='focus'?.48:.125,'glass',.16,.021,e.perk==='focus'?93:458);break;
  case 'terminator':
   ring(330,.11,'drive',.135,.017,910);
   if(e.perk==='emp'){
    ring(822,.37,'lead',.33,.057,82);ring(151,.51,'bass',.42,.045,45);
   }
 }
 if(e.perk==='last'||e.perk==='third'||e.perk==='sting')ring(708,.119,'steel',.14,.018,910);
}

export function surfaceSound(a,e,t,gain){
 const pan=position(e.offset),bus=a.fxBus,g=gain*distanceGain(e.offset);
 const tap=(hz,voice,len,f,amount,offset=0)=>a.tone(hz,len,voice,amount*g,t+offset,bus,f,pan);
 if(e.material==='steel'){
  tap(1780,'steel',.091,1020,.165);tap(837,'sine',.08,677,.09,.016);
 }else if(e.material==='shield'){
  tap(550,'lead',.177,1590,.155);tap(425,'triangle',.155,307,.14);
 }else if(e.material==='ice'){
  for(const [i,f] of [1750,2420,1370].entries())tap(f,'glass',.062,f*.87,.114,i*.024);
 }else{
  const [hz,f,d]=({soil:[530,114,.14],stone:[1450,181,.108],cloth:[395,96,.069],basalt:[2800,75,.203]})[e.material];
  a.hiss(d,.25*g,hz,t,bus,'bandpass',pan,hz*.35);
  tap(f,'triangle',d,f*.57,.137);
 }
}
export function shot(a,e,t,gain){
 const bus=a.fxBus,pan=position(e.offset);
 const g=e.player?gain:gain*.43*distanceGain(e.offset);
 const style=STYLES[e.weapon];
 const pitch=(style?.pitch??182)*(.96+Math.random()*.08);
 if(e.player&&style)signature(a,e,t,g,pan);
 if(['rocket','cannon','grenade','shell','bomb'].includes(e.kind)){
  a.hiss(.25,.96*g,1700,t,bus,'lowpass',pan,390);
  a.tone(e.player?pitch:137,e.player&&style?style.tail:.36,'triangle',.56*g,t,bus,42,pan);
  if(e.kind==='rocket')a.hiss(.68,.58*g,790,t+.06,bus,'bandpass',pan,4100);
  else a.tone(74,.38,'sine',.36*g,t+.015,bus,41,pan);
 }else if(['electric','plasma','orb'].includes(e.kind)){
  a.tone(820,.22,'lead',.26*g,t,bus,93,pan);
  a.tone(410,.16,'triangle',.32*g,t,bus,1510,pan);
  for(let i=0;i<3;i++)a.hiss(.085,.42*g,4300,t+i*.052,bus,'highpass',pan);
 }else if(e.kind==='flame'){
  a.hiss(.23,.65*g,1240,t,bus,'lowpass',pan);
 }else{
  const wide=e.kind==='shotgun'||e.kind==='spread',long=wide||e.kind==='sniper'||e.weapon==='precision';
  const sidearm=e.kind==='pistol';
  // A short crack, a lower pitched body, then a quieter mechanical return.
  a.hiss(long?.24:.09,(wide?.84:.56)*g,sidearm?4700:3350,t,bus,'lowpass',pan,840);
  a.tone(pitch,style?.tail??(long?.29:sidearm?.18:.125),'triangle',.41*g,t,bus,pitch*.29,pan);
  a.hiss(long?.37:.145,.51*g,wide?850:1250,t+.007,bus,'bandpass',pan,430);
  if(!e.player)return;
  const r=t+(wide?.19:.036);
  a.hiss(.048,.17*g,5900,r,bus,'bandpass',.3);
  a.tone(1130,.04,'triangle',.075*g,r+.006,bus,590,.3);
  if(long)a.hiss(.3,.24*g,2300,t+.105,bus,'lowpass',-.6);
  if(e.kind==='hybrid')a.tone(480,.08,'sine',.17*g,t,bus,1060);
 }
}

export function blast(a,e,t,gain=1){
 const bus=a.fxBus,pan=position(e.offset),g=gain*distanceGain(e.offset)*(e.large?1:.63);
 a.hiss(.18,.7*g,3200,t,bus,'lowpass',pan);
 a.hiss(.89,1.08*g,850,t+.018,bus,'lowpass',pan,270);
 a.tone(146,.28,'triangle',.46*g,t,bus,45,pan);
 a.tone(77,.94,'sine',.53*g,t+.026,bus,29,pan);
 if(e.type==='vehicleDeath'||e.type==='bossDeath'){
  for(let i=0;i<3;i++){
   const at=t+.11+i*.14,side=i%2?.3:-.3;
   a.hiss(.17,.29*g,2320,at,bus,'bandpass',side);
   a.tone(590+i*193,.19,'triangle',.18*g,at,bus,173,side);
  }
 }
 if(e.type==='bossDeath'){
  a.duckMusic(.75);
  a.tone(97,.75,'horn',.31,t,bus,62);
  a.hiss(1.6,.96,1280,t+.41,bus,'lowpass',-.3,170);
  a.tone(105,1.65,'sine',.71,t+.42,bus,28);
 }
}

function gong(a,t,base,g){
 // Inharmonic, slowly beating partials give the strike a metallic tail.
 for(const [ratio,level] of [[1,.29],[1.013,.15],[1.48,.19],[2.34,.13],[3.71,.1],[5.2,.06]]){
  a.tone(base*ratio,2.4/Math.sqrt(ratio),'sine',level*g,t,a.fxBus,base*ratio*.94);
 }
 a.hiss(.37,.4*g,2300,t,a.fxBus,'bandpass');
}

export function windup(a,kind,t,duration,pan){
 const bus=a.fxBus;
 if(kind==='helicopter'){
  for(let i=0;i<8;i++){
   const at=t+i*duration/8;
   a.tone(94,.14,'triangle',.3,at,bus,60,pan);
   a.hiss(.19,.54,720,at,bus,'lowpass',pan);
  }
 }else if(kind==='sling'){
  a.tone(487,duration*.85,'glass',.22,t,bus,536,pan);
  for(let i=0;i<3;i++)a.tone(1090+i*370,.35,'sine',.13,t+i*.19,bus,null,pan);
 }else if(kind==='doom'){
  for(let i=0;i<3;i++){
   const at=t+i*duration*.31;
   a.tone(86,.27,'drum',.39,at,bus,null,pan);
   a.hiss(.15,.57,1450,at,bus,'lowpass',pan);
  }
 }else if(kind==='hell'){
  a.hiss(1.35,.82,840,t,bus,'lowpass',pan,2300);
  a.tone(61,duration*.91,'horn',.36,t,bus,76,pan);
  a.tone(90,duration*.78,'drive',.22,t+.08,bus,109,pan);
 }else if(kind==='samurai'){
  gong(a,t,151,1.18);
  a.tone(109,duration*.83,'horn',.29,t+.06,bus,115,pan);
  a.hiss(.83,.45,5300,t+.09,bus,'bandpass',pan,1020);
 }
}

export function arrival(a,kind,t){
 const bus=a.fxBus;
 // Double alarm pulse above a low, detuned horn section.
 for(const at of [t,t+1.04]){
  a.tone(587,.24,'reed',.14,at,bus,593);
  a.tone(87,.34,'horn',.36,at,bus,85);
 }
 a.tone(74.1,1.24,'horn',.34,t+.23,bus,72,-.6);
 a.tone(72.8,1.24,'horn',.34,t+.24,bus,71,.6);
 a.hiss(1.18,.71,1450,t,bus,'lowpass',0,370);
 a.tone(62,1.5,'drum',.6,t,bus);
 windup(a,kind,t+.13,1.26,.3);
}

export function strike(a,e,t){
 const bus=a.fxBus,pan=position(e.offset);
 if(e.kind==='sling'){
  a.hiss(.36,.52,4800,t,bus,'bandpass',pan,1400);
  a.tone(190,.29,'triangle',.43,t,bus,53,pan);
  for(const f of [960,1430,2280])a.tone(f*(1+e.shot*.085),.24,'glass',.11,t,bus,null,pan);
 }else if(e.kind==='doom'){
  blast(a,{large:true,offset:e.offset},t);
  if(e.shot===0)a.tone(87,.78,'bass',.28,t,bus,39);
 }else if(e.kind==='hell'){
  a.hiss(.79,.95,1200,t,bus,'lowpass',pan,370);
  a.tone(125,.43,'triangle',.38,t,bus,44,pan);
  if(e.shot===1)a.tone(87,.44,'horn',.25,t,bus,69,pan);
 }else if(e.kind==='helicopter'){
  a.tone(159,.27,'triangle',.56,t,bus,40,pan);
  a.hiss(.18,.56,1700,t,bus,'lowpass',pan);
  a.tone(630,.09,'triangle',.16,t+.06,bus,185,pan);
 }else if(e.kind==='samurai'){
  const index=e.phase===2&&e.shot>=5?9-e.shot:e.shot;
  a.tone(257*2**(index/12),.094,'glass',.17,t,bus,218,pan);
  a.tone(108,.139,'drum',.36,t,bus,null,pan);
  a.hiss(.21,.31,2800,t,bus,'bandpass',pan,720);
 }
}

export function phaseChange(a,t){
 a.duckMusic(.59);
 gong(a,t,107,1.25);
 a.tone(79,.55,'horn',.31,t,a.fxBus,67);
 a.hiss(.63,.61,1200,t+.16,a.fxBus);
}
