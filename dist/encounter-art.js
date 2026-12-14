import {cropSprite,drawSprite} from './assets.js';
import {PHASES,actionCue,bladeLine,breathLine,unit,isRecovering} from './boss-actions.js';
import {light,puff,flight,iceBurst,shard,firePlume,grain} from './element-art.js';
import {drawHeatShield,rubble} from './boss-art.js';
import {heatShield} from './boss-motion.js';
import {counterPrompt} from './counter-art.js';

const colors=['#ffcd71','#78e8ff','#a1ffff','','','#ff915d','#eda6ff'];
const roman=['I','II','III'];
function line(c,x,y,xx,yy){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
}

// Extract the actual painted blade and brass guard from the sword fighter.
// The glowing tang anchors it to the mask's levitating side plates.
let edge;
function steel(){
 if(edge)return edge;
 edge=document.createElement('canvas');edge.width=139;edge.height=34;
 const c=edge.getContext('2d');
 c.translate(12,19);c.rotate(.58);c.translate(-117,-83);
 c.beginPath();
 for(const [x,y] of [[110,73],[118,71],[121,76],[179,39],[215,12],[215,27],
  [198,49],[124,87],[126,96],[118,99],[114,95],[111,86]])c.lineTo(x,y);
 c.closePath();c.clip();c.drawImage(cropSprite('enemies',8),0,0);
 return edge;
}
function sword(c,e,i,reduced){
 const b=e.encounter,a=b.action,s=bladeLine(e,i);
 if(s.length<3)return;
 const tint=b.phase===3?'#ff683f':'#66e1ff';
 if(a?.kind==='swords'&&s.reach>.2&&!reduced){
  // A ribbon follows the actual sequence of cutting edges. It stays
  // behind the leading blade even when the second cut reverses direction.
  c.save();c.globalCompositeOperation='lighter';
  let prior=s;
  for(let j=1;j<13;j++){
   const prev=bladeLine(e,i,a.age-j*.013);
   c.globalAlpha=(1-j/13)*.44*s.reach;
   c.fillStyle=tint;c.beginPath();c.moveTo(s.x,s.y);
   c.lineTo(prior.ex,prior.ey);c.lineTo(prev.ex,prev.ey);c.closePath();c.fill();
   c.strokeStyle='#ffffff';c.lineWidth=3;line(c,prior.ex,prior.ey,prev.ex,prev.ey);
   prior=prev;
  }
  c.restore();
 }
 c.save();c.translate(s.x,s.y);c.rotate(s.angle);
 if(e.facing<0)c.scale(1,-1);
 const k=s.length/121;c.scale(k,k);
 c.shadowColor=tint;c.shadowBlur=8;
 c.fillStyle='#281e29';c.strokeStyle='#cca35b';c.lineWidth=1.2;
 c.fillRect(-27,-3,31,6);c.strokeRect(-27,-3,31,6);
 for(let j=-24;j<0;j+=5)line(c,j,-3,j+3,3);
 c.drawImage(steel(),-12,-19);
 c.shadowBlur=0;
 light(c,0,0,15,tint,.88);light(c,115,-3,10,tint,.62);
 c.restore();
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
 if(b.phase>=2&&e.duel){
  sword(c,e,1,reduced);sword(c,e,0,reduced);
 }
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
 const name=e.name.toUpperCase(),cue=roman[b.phase-1]+'   /   '+label;
 r.text(name,x+13,y+21,16,'#f2ead8','left',800);
 const space=w-39-c.measureText(name).width;
 c.font='800 14px "Barlow Condensed",Arial,sans-serif';
 c.textAlign='right';c.fillStyle=color;c.fillText(cue,x+w-12,y+21,space);
 c.fillStyle='#4c3834';c.fillRect(x+13,y+29,w-25,7);
 c.fillStyle='#ee7856';c.fillRect(x+13,y+29,(w-25)*unit(e.hp/e.maxHp),7);
 c.fillStyle='#101619';
 for(const threshold of [.34,.68])c.fillRect(x+12+(w-25)*threshold,y+28,3,9);
 if(charge!=null){c.fillStyle=color;c.fillRect(x,y+43,w*charge,3);}
 c.restore();
}
