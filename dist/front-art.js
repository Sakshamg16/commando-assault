import {cropSprite,drawSprite,drawCell,shade} from './assets.js';
import {firePlume,grain,light,puff,saturate,shard} from './element-art.js';
import {inTrench,slippery} from './fronts.js';
import {SERVICES} from './stronghold.js';

export function clipPlatforms(c,g,lane){
 c.save();
 if(g.front.id!==1||lane===0)return;
 c.beginPath();c.rect(g.camera.x-300,g.camera.y-1000,1800,2400);
 for(const s of g.front.features)if(s.lane===lane&&s.broken){
  c.rect(s.x-s.w/2+7,s.y-20,s.w-14,110);
 }
 c.clip('evenodd');
}
function durability(c,x,y,k,color){
 if(!(k>0&&k<1))return;
 c.fillStyle='#0d181c';c.fillRect(x-27,y,54,5);
 c.fillStyle=color;c.fillRect(x-26,y+1,52*k,3);
}

function grass(c,g,visible){
 for(const t of g.front.trenches){
  const y=g.ground(t.x);
  if(!visible(t.x,y,180))continue;
  // A timber revetment follows the actual cut in the earth.
  for(let i=-4;i<=4;i++){
   const x=t.x+i*23,floor=g.ground(x),h=6+.71*Math.max(0,floor-g.ground(t.x-128));
   const image=cropSprite('structures',2);
   c.save();c.translate(x,floor);c.rotate(Math.PI/2);
   c.drawImage(image,image.width*.2,image.height*.26,image.width*.32,image.height*.33,-h,-12,h,24);
   c.restore();
  }
  drawSprite(c,'structures',4,t.x-149,g.ground(t.x-149)+3,91,46);
 }
 for(const s of g.front.features){
  if(!visible(s.x,s.y,96))continue;
  const integrity=s.hp/s.maxHp;
  c.save();c.translate(s.x,s.y+3);
  if(s.hp<=0){c.globalAlpha=.73;c.translate(1,5);c.rotate(.08);}
  const body=cropSprite('structures',7);
  drawCell(c,s.hp?body:shade(body,.49),0,0,s.w+10,s.hp?s.h:20);
  if(integrity<.7)drawSprite(c,'siege-effects',14,0,-1,66,s.hp?48:16);
  c.restore();
  durability(c,s.x,s.y-s.h-9,integrity,'#f2d489');
 }
}

function ice(c,g,s,reduced){
 const {x,y,w}=s;
 c.save();c.translate(x,y);
 if(s.broken){
  if(s.lane===0){
   const water=c.createLinearGradient(0,0,0,28);
   water.addColorStop(0,'#72afdbb0');water.addColorStop(.5,'#296184');water.addColorStop(1,'#152d43');
   c.fillStyle=water;c.beginPath();c.moveTo(-84,0);c.lineTo(84,0);c.lineTo(51,27);c.lineTo(-51,27);c.fill();
   for(let i=0;i<7;i++){
    c.fillStyle='#b3ecffcc';
    c.fillRect(-70+20*i+(reduced?0:Math.sin(g.time*3+i)*8),i%3*4,14,1.6);
   }
  }
  const grow=saturate(1-(s.restoreAt-g.time)/1.2);
  for(const side of [-1,1]){
   for(let i=0;i<6;i++){
    const k=grain(i+1);
    shard(c,side*(86+7*k),4+i*6,-side*(1.34+k*.8),8+6*k,6+14*k+grow*72,i);
   }
   puff(c,'mist',side*73,7,72,43,side*.2,.56);
  }
  c.restore();return;
 }
 const grad=c.createLinearGradient(0,-7,0,43);
 for(const [p,v] of [[0,'#f1ffff'],[.17,'#89e5ff'],[.55,'#327dab'],[1,'#1b3d5c00']])grad.addColorStop(p,v);
 c.fillStyle=grad;c.fillRect(-w/2,-6,w,48);
 for(let i=0;i<15;i++){
  const k=grain(i+3);
  shard(c,-w/2+(i+.5)*w/15,5,3.04+.32*k,17+12*k,15+24*k,i);
 }
 c.strokeStyle='#d3f4ff';c.lineWidth=2;
 c.beginPath();c.moveTo(-w/2,-5);c.lineTo(w/2,-5);c.stroke();
 const glint=((reduced?.5:g.time*.56)%1-.5)*w;
 light(c,glint,-5,30,'#97f1ff',.6,.14);
 // Show a head-on target for shots low enough to fracture the surface.
 for(let i=0;i<3;i++)shard(c,-17+i*17,2,(i-1)*.44,14,17+i*2,i);
 drawSprite(c,'siege-effects',s.hp===s.maxHp?12:14,0,30,w*.79,46,false,0,s.hp===s.maxHp?.37:.86);
 if(s.cracking){
  c.strokeStyle='#ffbe71';c.lineWidth=3;c.setLineDash([13,5]);
  c.beginPath();c.moveTo(-w/2,-6);c.lineTo(w/2,-6);c.stroke();
  light(c,0,2,w*.48,'#ff8d35',saturate((g.time-s.breakAt+.7)*1.5),.23);
 }
 c.restore();
}

function power(r,g,s,visible){
 const c=r.ctx,on=s.hp>0,t=r.reducedMotion?0:g.time;
 const color=on?'#61eff7':'#7f9a9c',y=s.y;
 c.save();
 c.strokeStyle='#0c141a';c.lineWidth=6;c.beginPath();c.moveTo(s.x,y+9);c.lineTo(s.sentries[1].x,y+9);c.stroke();
 c.strokeStyle=on?'#43c9d6':'#586565';c.lineWidth=2;
 c.setLineDash([24,11]);c.lineDashOffset=-t*37;c.stroke();c.setLineDash([]);
 if(visible(s.x,y,153)){
  c.save();c.translate(s.x,y);
  const body=cropSprite('structures',0);
  drawCell(c,on?body:shade(body,.45,0),0,0,123,87);
  if(on){
   // Three lit coils and a high-voltage warning over the painted housing.
   for(let i=-1;i<=1;i++){
    c.fillStyle='#111e27';c.fillRect(i*18-8,-47,16,35);
    for(let j=0;j<6;j++){
     c.fillStyle=j===Math.floor(t*7+i+7)%6?'#f3ffff':'#40b4be';
     c.fillRect(i*18-6,-44+j*5,12,3);
    }
   }
   light(c,0,-36,52,color,.42);
   c.fillStyle='#16232df2';c.fillRect(-50,-114,100,20);
   r.text('GENERATOR',0,-99,13,color,'center',800);
   durability(c,0,-92,s.hp/s.maxHp,color);
  }else drawSprite(c,'siege-effects',15,0,-4,79,60);
  c.restore();
 }
 for(const gun of s.sentries){
  if(!visible(gun.x,gun.y,640))continue;
  const m=gun.lock;
  c.save();c.translate(gun.x,gun.y);
  const sentry=cropSprite('specialist-effects',3);
  const face=(m?.x??g.player.x)<gun.x?-1:1;
  c.scale(face,1);
  drawCell(c,on?sentry:shade(sentry,.46,0),-18,54,63,71);
  if(on)light(c,0,0,m?30:21,m?'#ff6842':color,gun.flash>g.time?1:.41+.15*Math.sin(t*7));
  c.restore();
  if(m){
   const locked=m.at-g.time<.38||m.round>0;
   c.lineWidth=locked?2.2:1.2;c.setLineDash(locked?[12,6]:[5,8]);c.lineDashOffset=-t*95;
   c.strokeStyle=locked?'#ff6646':'#ffc077';
   c.beginPath();c.moveTo(gun.x,gun.y);c.lineTo(m.x,m.y);c.stroke();c.setLineDash([]);
   c.beginPath();c.arc(m.x,m.y,13,0,Math.PI*2);c.stroke();
  }
 }
 c.restore();
}
function vent(r,g,v){
 const c=r.ctx,y=g.ground(v.x,v.lane),active=v.stage==='fire',warn=v.stage==='warning';
 const f=warn?saturate(v.age/1.43):active?1:.18;
 c.save();c.translate(v.x,y);
 drawSprite(c,'structures',6,0,32,v.w,38);
 drawSprite(c,'siege-effects',14,0,26,v.w*.95,40,false,0,.64);
 light(c,0,-1,86,'#ff6012',.36+f*.53,.27);
 if(active)firePlume(c,0,0,g.time,111,v.height,r.reducedMotion);
 if(warn){
  c.strokeStyle='#ffb85e';c.lineWidth=2;c.setLineDash([10,4]);c.lineDashOffset=r.reducedMotion?0:-v.age*71;
  c.beginPath();c.ellipse(0,-7,v.w*.4,9,0,0,Math.PI*2);c.stroke();c.setLineDash([]);
  for(let i=0;i<6;i++){
   const rise=(i*.77+(r.reducedMotion?0:g.time*.88))%1;
   puff(c,'dust',-64+26*i,-7-rise*56,36,48,i+rise,(1-rise)*.8);
  }
  c.fillStyle='#ffeab1';c.fillRect(-55*f,-8,110*f,3);
 }
 c.restore();
}

export function frontTerrain(r,g,visible){
 const f=g.front,c=r.ctx;
 if(f.id===0)grass(c,g,visible);
 if(f.id===1)for(const s of f.features)if(visible(s.x,s.y,129))ice(c,g,s,r.reducedMotion);
 if(f.id===2)for(const s of f.features)if(visible(s.x,s.y,1710))power(r,g,s,visible);
 if(f.id===3)for(const v of f.vents)if(visible(v.x,g.ground(v.x,v.lane),165))vent(r,g,v);
}
export function frontCue(r,g){
 const p=g.player,f=g.front,c=r.ctx;
 if(!p.alive||g.stage==='entrance')return;
 let text,color='#d5e9ab';
 if(inTrench(g,p))text=p.crouch?'IN COVER':'S  ·  TAKE COVER';
 if(f.id===1&&slippery(g,p)){
  color='#a1eaff';
  const s=f.features.find(t=>t.lane===p.lane&&Math.abs(t.x-p.x)<=t.w/2);
  text=s?.cracking?'JUMP CLEAR':'S  ·  BRAKE';
 }
 if(f.id===3&&f.vents.some(v=>v.lane===p.lane&&v.stage==='warning'&&Math.abs(p.x-v.x)<113)){
  text='ERUPTION';color='#ffc16f';
 }
 if(!text)return;
 const y=p.y+32;
 c.save();c.font='bold 12px Arial';const w=c.measureText(text).width+18;
 c.fillStyle='#0f1d22e0';c.fillRect(p.x-w/2,y-13,w,19);r.text(text,p.x,y+1,12,color,'center');c.restore();
}
export function linksOnMap(r,g,x,groundY,mx){
 const c=r.ctx;
 if(g.stage==='stronghold')for(let lane=0;lane<3;lane++){
  const online=g.front.links[lane],y=groundY(0,lane)-16;
  c.fillStyle=online?'#462a27':'#1a3429';c.fillRect(x-54,y,55,16);
  const label=lane===0?'ARTY':SERVICES[lane].toUpperCase();
  r.text((online?'• ':'✓ ')+label,x-27,y+12,11,online?'#ffb387':'#b3e5aa','center',800);
 }
 if(g.mission.id===2)for(const unit of g.front.features){
  const x=mx(unit.x),y=groundY(unit.x,unit.lane)-9;
  c.fillStyle=unit.hp>0?'#66e9f6':'#718a83';
  c.beginPath();c.moveTo(x,y-6);c.lineTo(x+5,y);c.lineTo(x,y+6);c.lineTo(x-5,y);c.fill();
 }
}
