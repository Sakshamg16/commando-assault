import {drawSprite} from './assets.js';
import {drawBlades} from './warlord-art.js';
import {PHASES,actionCue,breathLine,unit,isRecovering} from './boss-actions.js';
import {light,puff,flight,iceBurst,shard,firePlume,grain} from './element-art.js';
import {drawHeatShield,rubble} from './boss-art.js';
import {heatShield,tailPose} from './boss-motion.js';
import {counterPrompt} from './counter-art.js';

const colors=['#ffcd71','#78e8ff','#a1ffff','','','#ff915d','#eda6ff'];
const roman=['I','II','III'];
function line(c,x,y,xx,yy){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
}

function breath(c,e,a,reduced){
 const beam=breathLine(e),t=a.age-a.warn;
 const jaw=heatShield(e);
 if(jaw&&t<a.live)drawHeatShield(c,e,jaw,reduced);
 c.save();c.translate(beam.x,beam.y);c.rotate(beam.angle);
 if(t<0){
  c.strokeStyle='#ffbc63';c.lineWidth=1.7;c.setLineDash([8,6]);line(c,0,0,beam.length,0);
  light(c,0,0,24+38*unit(a.age/a.warn),'#ff751a',.83);
 }else if(t<a.live){
  const reach=beam.reach;
  c.globalAlpha=unit((a.live-t)*6);
  for(let i=0;i<46;i++){
   const f=(i/46+(reduced?0:t*1.8))%1,z=f*reach;
   const radius=13+f*18+8*grain(i);
   const drift=Math.sin(f*11+t*17)*7+(grain(i+7)-.5)*radius;
   puff(c,'flame',z,drift,radius*4,radius*2,drift*.01,.81);
   if(i%3===0)light(c,z,drift,radius,'#ff8012',.69);
   if(i%2===0)puff(c,'dust',z,drift-14,90,36,0,.29*f);
  }
  const fire=c.createLinearGradient(0,0,reach+1,0);
  fire.addColorStop(0,'#fffed3');fire.addColorStop(.55,'#ffdb7f');fire.addColorStop(1,'#ff711300');
  c.lineWidth=7;c.lineCap='round';c.strokeStyle=fire;c.beginPath();
  for(let i=0;i<46;i++)c.lineTo(i*reach/45,Math.sin(i*.28+t*22)*5);
  c.stroke();light(c,0,0,38,'#ff6f1f',.9);
 }
 c.restore();
}

function lineUpShard(c,e,a,reduced){
 const pin=a.pin,from=tailPose(e).tip();
 const charge=unit((a.age-pin.start)/pin.warning);
 const dx=pin.x-from.x,dy=pin.y-from.y;
 const angle=Math.atan2(dy,dx);
 c.save();c.strokeStyle='#245277';c.lineWidth=3.5;
 c.setLineDash([11,6]);line(c,from.x,from.y,pin.x,pin.y);
 c.strokeStyle='#e1ffff';c.lineWidth=1.7;line(c,from.x,from.y,pin.x,pin.y);
 c.setLineDash([]);
 c.beginPath();c.arc(pin.x,pin.y,10+9*(1-charge),-Math.PI*.5,Math.PI*(charge*2-.5));c.stroke();
 for(let i=0;i<8;i++){
  const u=(grain(7+i)+(reduced?0:charge*1.6))%1;
  const r=(1-u)*32;
  puff(c,'mist',from.x+Math.cos(i*2.4)*r,from.y+Math.sin(i*2.4)*r,32,18,angle,u*.74);
 }
 light(c,from.x,from.y,19+26*charge,'#5bdcff',.83);
 shard(c,from.x,from.y,angle+Math.PI/2,6+charge*7,9+charge*23,2);
 c.restore();
}
function field(c,f,reduced){
 const ice=f.kind==='ice',t=f.age-.59;
 if(t<0){
  flight(c,{from:f.from,to:f,age:f.age,duration:.59,lift:ice?112:95,index:f.index},ice,reduced);
  return;
 }
 c.save();c.globalAlpha=unit((f.life-f.age)*2);
 if(ice){
  if(t<.69)iceBurst(c,f.x,f.y,t,1.1,reduced);
  light(c,f.x,f.y-3,72,'#55bfff',.84,.17);
  for(let i=0;i<12;i++){
   const dx=(i-5.5)*8,angle=dx*.017;
   shard(c,f.x+dx,f.y+4,angle,13+grain(i)*9,12+grain(9+i)*26,i);
   if(i%3===0)puff(c,'mist',f.x+dx,f.y-12,76,24,t*.62,.47);
  }
 }else{
  drawSprite(c,'specialist-effects',5,f.x,f.y,93,30);
  const h=39+156*unit((.79-t)/.25);
  firePlume(c,f.x,f.y,t,80,h,reduced);
  light(c,f.x,f.y,83,'#ff562c',.6,.34);
 }
 c.restore();
}
function smoke(c,e,g,t,reduced){
 for(let i=0;i<8;i++){
  const z=(grain(5+i)+(reduced?0:t*.76))%1;
  const x=e.x-e.facing*e.w*.2-e.vx*z*.15+Math.sin(i)*18,y=e.y-e.h*.65-74*z;
  puff(c,'dust',x,y,40+66*z,43+41*z,i+z,.72*(1-z));
  if(i<4)puff(c,'flame',x,y+8,20+19*z,34+21*z,i,.9*(1-z));
 }
}

export function drawEncounter(r,g,e){
 const b=e.encounter,a=b.action,c=r.ctx,reduced=r.reducedMotion;
 c.save();
 const color=colors[e.bossIndex];
 if(b.phase>=2&&e.duel)drawBlades(c,g,e,reduced);
 if(b.phase===3&&!e.submerged){
  if(e.flight||e.bossIndex===2)smoke(c,e,g,g.time,reduced);
  if(e.duel){
   for(const i of [-1,0,1]){
    const x=e.x+i*e.w*.08,y=e.y-e.h*.09;
    puff(c,'flame',x,y,31,75+15*Math.sin(g.time*23+i),0,.88);
   }
  }
 }
 if(e.bossIndex===2&&b.phase===2){
  for(const d of g.entities){
   if(d.droneOf!==e.id||d.hp<=0)continue;
   const x=d.x,y=d.y-d.h*.5;
   c.strokeStyle='#7bfcff';c.lineWidth=1;c.setLineDash([8,4]);
   c.lineDashOffset=reduced?0:-g.time*58;
   line(c,e.x,e.y-e.h*.65,x,y);c.setLineDash([]);
   light(c,x,y,54,'#20ddff',.44);
   c.strokeStyle='#7af9ff';c.lineWidth=3;
   c.beginPath();const dir=e.facing<0?Math.PI:0;c.arc(x,y,48,dir-1.25,dir+1.25);c.stroke();
  }
 }
 if(b.deflectUntil>g.time&&!e.submerged&&!e.duel){
  c.save();c.translate(e.x,e.y-e.h*.5);c.scale(e.facing,1);c.strokeStyle=color;c.lineWidth=2;
  c.globalAlpha=unit(b.guard*.8);c.beginPath();c.ellipse(0,0,e.w*.46,e.h*.55,0,-1.08,1.08);c.stroke();c.restore();
 }
 for(const f of b.fields)field(c,f,reduced);
 if(a){
  const t=a.age-a.warn;
  if(a.kind==='breath')breath(c,e,a,reduced);
  if(a.pin&&!a.pin.fired)lineUpShard(c,e,a,reduced);
  if(a.kind==='tunnel'&&t<.65){
   const y=g.ground(e.x,e.lane);
   rubble(c,e.x,y,a.dir,g.time,reduced);
   for(let i=0;i<8;i++){
    const f=(i*.381+(reduced?0:a.age*1.8))%1;
    puff(c,'mist',e.x-a.dir*130*f,y-20*Math.sin(f*3),78,36,i,.84*(1-f));
   }
   if(t>=0)iceBurst(c,a.endX,g.ground(a.endX,e.lane),t,1.52,reduced);
  }
  if(a.kind==='charge'&&t>=0&&t<a.live){
   for(let i=0;i<6;i++){
    const f=(grain(i+7)+(reduced?0:t*2))%1;
    puff(c,'flame',e.x-a.dir*e.w*(.11+f*.79),e.y-37-i*26,112,40,i*.22,1-f);
   }
   rubble(c,e.x-a.dir*92,e.y,a.dir,g.time,reduced);
  }
  if(t<0){
   if(a.kind==='tunnel')r.targetRing(g,a.endX,g.ground(a.endX,e.lane),105,-1,'tracking');
   else if(['missiles','icefield','barrage','eruption'].includes(a.kind)){
    for(const x of a.marks)r.targetRing(g,x,g.ground(x,e.lane),a.kind==='eruption'?33:50,-1,'tracking');
   }else if(['pass','overload','charge','dive','strafe'].includes(a.kind)){
    const h=a.kind==='pass'?76:a.kind==='dive'?33:24;
    c.strokeStyle=color;c.lineWidth=2;c.setLineDash([12,9]);
    c.lineDashOffset=reduced?0:-g.time*90;
    line(c,e.x,g.ground(e.x,e.lane)-h,a.endX,g.ground(a.endX,e.lane)-h);
    c.setLineDash([]);
    light(c,a.x,a.floor-h,28,color,unit(a.age/a.warn));
   }
  }
 }
 c.restore();
}
export function showEncounter(g,e){
 return e.encounter&&e===g.missionBoss&&g.stage!=='entrance'&&e.lane===g.player.lane&&Math.abs(e.x-g.player.x)<=900;
}
// One cue occupies the boss bar. A follow-up can overlap the recovery
// window of the main attack. Give the immediate escape route priority.
export function encounterPrompt(g,e){
 const b=e.encounter,a=b.action,color=colors[e.bossIndex];
 const counter=counterPrompt(g,e);
 if(counter)return counter;
 if(a?.pin&&!a.pin.fired){
  return {color,label:'DODGE  ·  TAIL SHARD',charge:unit((a.age-a.pin.start)/a.pin.warning)};
 }
 if(e.bossIndex===1&&g.bullets.some(s=>s.tailShard&&s.lane===e.lane)){
  return {color,label:'DODGE  ·  TAIL SHARD',charge:1};
 }
 if(a&&a.age<a.warn+a.live){
  return {color,label:actionCue[a.kind],charge:unit(a.age/a.warn)};
 }
 const volley=e.formationStrike,inFlight=g.bullets.some(s=>s.formationStrike&&s.lane===e.lane);
 if(volley||inFlight)return {color,label:'SCATTER  ·  SQUAD VOLLEY',charge:volley?unit(volley.age/.95):1};
 if(g.banner?.bossArrival&&!a&&!b.actions.length)return null;
 if(!e.counter&&!e.submerged&&isRecovering(e)){
  return {color:'#9af5cf',label:e.plating?.hp?'OPENING  ·  BREAK THE BOLT':'OPENING  ·  HIT THE CORE'};
 }
 return {color,label:PHASES[e.bossIndex][b.phase-1].toUpperCase()};
}
export function encounterLabel(r,e,prompt){
 const b=e.encounter,c=r.ctx,{label,color,charge}=prompt;
 const y=120,x=279,w=466;
 c.save();
 c.fillStyle='#101619ec';c.fillRect(x,y,w,46);
 c.fillStyle=color;c.fillRect(x,y,3,46);
 const name=e.name.toUpperCase(),cue=(e.opening?'REPEL':roman[b.phase-1])+'   /   '+label;
 r.text(name,x+13,y+21,16,'#f2ead8','left',800);
 const space=w-39-c.measureText(name).width;
 c.font='800 14px "Barlow Condensed",Arial,sans-serif';
 c.textAlign='right';c.fillStyle=color;c.fillText(cue,x+w-12,y+21,space);
 c.fillStyle='#4c3834';c.fillRect(x+13,y+29,w-25,7);
 c.fillStyle=e.opening?'#f4c464':'#ee7856';c.fillRect(x+13,y+29,(w-25)*unit(e.hp/e.maxHp),7);
 c.fillStyle='#101619';
 if(!e.opening)for(const threshold of [.34,.68])c.fillRect(x+12+(w-25)*threshold,y+28,3,9);
 if(charge!=null){c.fillStyle=color;c.fillRect(x,y+43,w*charge,3);}
 c.restore();
}
