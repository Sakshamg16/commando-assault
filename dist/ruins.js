import {forwardPost} from './squads.js';
import {hole} from './fronts.js';
import {cropSprite,drawSprite} from './assets.js';
import {fortificationPieces,towerPose} from './fortification-rig.js';
import {grain,light,puff,saturate} from './element-art.js';

const tau=Math.PI*2;
const marks=new WeakMap(),ruins=new WeakMap();
function cache(canvasMap,key,w,h,paint){
 let im=canvasMap.get(key);
 if(!im){
  im=document.createElement('canvas');im.width=Math.ceil(w);im.height=Math.ceil(h);
  const c=im.getContext('2d');c.translate(w*.5,h*.68);paint(c);
  canvasMap.set(key,im);
 }
 return im;
}
function splinter(c,x,y,r,a,ice=false){
 c.save();c.translate(x,y);c.rotate(a);
 c.fillStyle=ice?'#92adbd':'#443831';
 c.beginPath();c.moveTo(-r,-r*.59);c.lineTo(.2*r,-.81*r);
 c.lineTo(r,0);c.lineTo(.5*r,r*.51);c.lineTo(-.68*r,.45*r);c.closePath();c.fill();
 c.fillStyle=ice?'#ebffff':'#8f826d';
 c.beginPath();c.moveTo(-r,-.59*r);c.lineTo(.2*r,-.81*r);c.lineTo(r,0);c.lineTo(-.56*r,-.1*r);
 c.closePath();c.fill();c.restore();
}
function crater(c,seed,snow){
 const glow=c.createRadialGradient(0,0,10,0,0,100);
 glow.addColorStop(0,'#131112ee');glow.addColorStop(.44,'#272022d7');glow.addColorStop(1,'#19151600');
 c.save();c.scale(1,.23);c.fillStyle=glow;c.fillRect(-100,-100,200,200);c.restore();
 drawSprite(c,'siege-effects',15,0,34,164,56,false,0,.89);
 for(let i=0;i<22;i++){
  const sign=i%2?-1:1,k=grain(seed+i);
  const x=sign*(34+68*k),y=grain(seed-i-2)*9-2;
  splinter(c,x,y,1.8+grain(i*3+seed)*(snow?6:4.6),k*tau,snow);
 }
 if(snow)for(const side of [-1,1]){
  c.save();c.beginPath();c.rect(-126,-22,252,27);c.clip();
  drawSprite(c,'structures',5,side*79,19,68,31,side<0);
  c.restore();
 }
}
function groundBurst(c,b,t){
 const n=b.snow?27:13,r=b.r;
 for(let i=0;i<n;i++){
  const k=b.seed+i*31,vx=(i%2?-1:1)*(32+grain(k)*r*2.5);
  const vy=67+grain(k+3)*Math.min(268,r*4.3);
  const y=-vy*t+392*t*t;
  if(y>3)continue;
  splinter(c,b.x+t*vx,b.y+y,1+grain(k+2)*4.8,k+t*9,b.snow);
 }
 for(const sign of [-1,1]){
  for(let i=0;i<3;i++){
   const u=saturate(t*(1.19+i*.17)),width=r*(.65+1.4*u);
   const x=b.x+sign*r*(.25+u*(1.3-i*.32)),y=b.y-r*(.16+Math.sin(u*2.6)*(.25+.26*i));
   puff(c,b.snow?'mist':'dust',x,y,width,width*.54,sign*(-.25-i*.23-u*.52),(1-u)*.77);
  }
 }
}

// Distant fragments from the caldera always travel behind terrain and
// silhouettes. Their curved tails fade before they reach the combat lane.
export function fallingRock(c,g,reduced){
 if(reduced||g.mission.id!==3)return;
 c.save();
 for(let i=0;i<8;i++){
  const t=(g.time/(4.8+grain(i+3)*4)+grain(i*6))%1;
  if(t>.53)continue;
  const u=t/.53;
  const x=((grain(i+47)*1320+g.camera.x*.13+72*i+1320)%1320)-90-u*142;
  const y=88+400*u*u+64*u,r=3+grain(i*21)*6;
  c.globalAlpha=.68*Math.min(1,u*9,(1-u)*5);
  for(let j=0;j<6;j++){
   const v=u-.014*j;
   puff(c,'flame',x+j*2,88+400*v*v+64*v,r*3.7,r*4.3,u+j,.72-j*.11);
  }
  light(c,x,y,r*2.1,'#ff5e29',.38);
  c.save();c.translate(x,y);c.rotate(i+u*6);drawSprite(c,'specialist-effects',i%3,0,r,r*2,r*2);c.restore();
 }
 c.restore();
}

// The two sides of the wall split along the same jagged fault. Their
// foundations remain planted until the upper blocks land on the rubble.
function collapse(c,item,age){
 const {index,w,h,dir,team,aim,seed}=item;
 const p=towerPose({x:0,y:0,team,w,h,type:index<4?'turret':'base',tier:index,fortSprite:index,aim});
 const {base,gun}=fortificationPieces(index,cropSprite);
 const u=saturate(age/.81),jolt=Math.sin(age*33)*(1-u)*Math.min(age*12,1);
 const bounce=u<1?0:Math.sin((age-.81)*21)*Math.exp(-10*(age-.81));
 const split=-h*.22;
 c.save();c.beginPath();c.rect(-2*w,-2*h,w*4,2*h+6);c.clip();
 c.filter='saturate('+(1-u*.63)+') brightness('+(1-.45*u)+')';
 function masonry(){c.scale(team,1);c.drawImage(base,-w*.5,-h,w,h);}
 c.save();c.beginPath();c.rect(-w,split-2,w*2,h);c.clip();masonry();c.restore();
 for(const side of [-dir,dir]){
  const t=saturate((age-(side===dir?.07:.18))/(side===dir?.71:.64));
  const pivot=side*w*.23,fall=t*t;
  const angle=side*(fall*(side===dir?1.19:.89)+jolt*.034-bounce*.11);
  c.save();c.translate(pivot+side*fall*w*.14,split+fall*h*.15-bounce*7);
  c.rotate(angle);c.translate(-pivot,-split);
  c.beginPath();c.moveTo(w*side,split);
  for(let i=0;i<=8;i++)c.lineTo((grain(seed+i)-.5)*w*.13,split-i*h*.1);
  c.lineTo(w*side,-h*1.02);c.closePath();c.clip();masonry();c.restore();
 }
 // Detached mount carries its original bearing into a ballistic arc.
 const t=saturate((age-.11)/.74);
 const drop=-p.origin.y-h*.098;
 c.save();c.translate(p.origin.x+dir*t*w*.64,p.origin.y+drop*t*t-58*t*(1-t)-Math.abs(bounce)*14);
 c.scale(team,1);c.rotate(p.rotation+dir*team*(2.81*t+.11*bounce));
 c.drawImage(gun,-p.rig.pivot[0]*p.sx,-p.rig.pivot[1]*p.sy,p.rig.size[0]*p.sx,p.rig.size[1]*p.sy);c.restore();
 c.restore();
 if(u>.36)for(let i=0;i<23;i++){
  const r=grain(i+seed),t=saturate((age-.29-r*.2)/.56);
  const side=i%2?1:-1;
  const x=side*(r*w*.38+t*grain(i*92+seed)*w*.68);
  const y=-(1-t*t)*h*(.28+r*.44)-t*(1-t)*58;
  splinter(c,x,y,2+r*7,t*5+i);
 }
}
function vehicle(c,item,age){
 const {atlas,index,dir,w,h,facing}=item;
 const image=cropSprite(atlas,index);
 if(!image)return;
 const u=saturate(age/.46),split=-h*(item.air?.54:.42);
 c.save();
 c.beginPath();c.rect(-w,-h*1.2,2*w,h*1.2+3);c.clip();
 c.translate(0,h*.085*u);c.scale(facing,1);
 c.filter='brightness('+( .68-.22*u)+') saturate(.35)';
 c.save();c.rotate(.09*u*facing);c.beginPath();c.rect(-w,split,2*w,h);c.clip();
 c.drawImage(image,-w*.5,-h,w,h);c.restore();
 // Peel a separate panel away from the chassis. Crews leave the bike.
 if(index!==1||atlas!=='vehicles'){
  const spin=dir*facing;
  c.save();c.translate(spin*w*.19*u,split+h*.23*u-66*u*(1-u));
  c.rotate(spin*u*(item.air?.85:.46));c.translate(0,-split);
  c.beginPath();c.rect(-w,-h,2*w,h+split+2);c.clip();
  c.drawImage(image,-w*.5,-h,w,h);c.restore();
 }
 c.restore();
}
function burned(c,item,t){
 const {w,h}=item;
 if(item.fort)collapse(c,item,t);
 else vehicle(c,item,t);
 const a=saturate(t*1.6);
 drawSprite(c,'siege-effects',15,0,2,w*.7,h*.53,false,0,a*.84);
}
function smoke(c,w,t,reduced){
 const fade=saturate((34-t)/16),fire=saturate((8-t)/5);
 if(!fade||t<.1)return;
 const h=w.h,r=Math.min(w.w*.45,95),x=w.dir*r*.26;
 const age=reduced?.36:t;
 if(fire){
  drawSprite(c,'specialist-effects',5,x,-h*.1,r*.8,r*.58,false,0,fire*.87);
  light(c,x,-h*.22,r*.6,'#ff731a',fire*(.28+Math.sin(age*9)*.1));
 }
 for(let j=0;j<5;j++){
  const f=(age*.39+j/5)%1;
  if(t<f*1.8)continue;
  const size=r*(.45+f*.88);
  c.save();c.translate(x+f*42+Math.sin(w.seed+f*8)*6,-h*.28-f*98);
  c.rotate(w.seed+f*1.93+j);
  drawSprite(c,'siege-effects',11,0,size/2,size,size,false,0,fade*(1-f)*.48);
  c.restore();
 }
}
export function crashTrail(c,g,e,reduced){
 const d=e.death;
 if(!d?.aircraft||d.recorded||reduced)return;
 const t=g.time-e.deadAt;
 for(let i=0;i<8;i++){
  const delay=i*.038;
  if(t<delay)break;
  const x=d.x-delay*d.vx,y=d.y-delay*d.vy+490*delay*delay-e.h*.42;
  const size=Math.min(134,e.w*.5+i*6);
  if(i<3)puff(c,'flame',x,y,size,size,t*9+i*.8,.92);
  else drawSprite(c,'siege-effects',11,x,y+size*.5,size,size,false,0,(8-i)*.11);
 }
}
// The green pennant marks the actual reinforcement point, coming down
// when an enemy gets behind it or the commander changes fronts.
function pennant(c,w,t,reduced){
 const z=reduced?0:t*6;
 c.save();c.translate(-w.w*.27,-w.h*.64);
 c.fillStyle='#253634';c.fillRect(-2,-5,5,w.h*.51);
 c.fillStyle='#d4daa7';c.fillRect(-1,-4,1.5,w.h*.43);
 c.beginPath();c.arc(0,-5,3,0,tau);c.fill();
 // Weave a chevron into the cloth. Displace both edges and the
 // embroidery together as the pennant streams away from the mast.
 for(let i=0;i<36;i++){
  const u=i/36,angle=z-7*u,y=3*u*Math.sin(angle);
  const h=22*(1-u*.75),top=y+9*u;
  c.fillStyle='#142f20';c.fillRect(i+1,top-1,1.5,h+2);
  c.fillStyle='hsl(139 51% '+(37+9*Math.cos(angle))+'%)';c.fillRect(i+1,top,1.5,h);
  c.fillStyle='#abeda3';c.fillRect(i+1,top,1.5,1);
  if(i>=6&&i<15){
   c.fillStyle='#f1ffd0';
   const d=(14-i)*.6;
   for(const side of [-1,1])c.fillRect(i+1,top+h*.5+side*d-1.4,1.5,3);
  }
 }
 c.restore();
}
export function drawRuins(c,g,visible,reduced){
 const post=forwardPost(g,g.player.lane);
 const state=g.battlefield,snow=g.mission.id===1||g.mission.id===4;
 for(const m of state.marks){
  const y=g.ground(m.x,m.lane);
  if(!visible(m.x,y,135)||hole(g,m.x,m.lane))continue;
  const im=cache(marks,m,256,120,b=>crater(b,m.seed,snow));
  const f=m.r/100;
  c.drawImage(im,m.x-128*f,y-81.6*f,256*f,120*f);
 }
 for(const w of state.wrecks){
  if(!visible(w.x,w.y,w.w*1.4)||hole(g,w.x,w.lane))continue;
  const t=g.time-w.at;
  c.save();c.translate(w.x,w.y);
  if(t<1.36&&!reduced)burned(c,w,t);
  else{
   const width=w.w*2.8,height=w.h*1.8;
   const im=cache(ruins,w,width,height,b=>burned(b,w,2));
   c.drawImage(im,-width*.5,-height*.68);
  }
  smoke(c,w,t,reduced);
  if(w===post)pennant(c,w,t,reduced);
  c.restore();
 }
 if(!reduced)for(const b of state.bursts)if(visible(b.x,b.y,180))groundBurst(c,b,g.time-b.at);
}
