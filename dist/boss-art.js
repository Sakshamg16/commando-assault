import {RETREAT_SECONDS} from './campaign.js';
import {drawSprite} from './assets.js';
import {supportArmor} from './boss-patterns.js';
import {dragonMouth,heatShield,maskFocus,tailJoints,tailPose} from './boss-motion.js';
import {light,puff,flight,iceBurst,firePlume,saturate,grain} from './element-art.js';

// Animate a copy of the last live pose. It can no longer take hits, launch
// attacks or keep allies aiming at empty ground.
export function drawWithdrawal(r,g){
 const {pose,dir,start}=g.withdrawal;
 const age=g.time-start,t=saturate(age/RETREAT_SECONDS);
 const e={...pose},c=r.ctx;
 const accel=t*t,lift=t*t*(3-2*t),ground=g.ground(e.x,e.lane);
 c.save();
 c.globalAlpha*=r.reducedMotion?1-lift:saturate((1-t)*4);
 if(!r.reducedMotion){
  if(e.air){
   e.x+=dir*325*accel;
   e.y-=lift*520-22*Math.sin(t*Math.PI*2);
   if(e.flight)e.flight={...e.flight,bank:e.flight.bank*(1-lift)+dir*.19*Math.sin(t*Math.PI),
    phase:e.flight.phase+age*1.45};
   if(e.duel)light(c,e.x,e.y-e.h*.4,220,'#67caff',Math.sin(t*Math.PI)*.8);
   else for(let i=0;i<5;i++){
    const u=(age*2+i*.2)%1;
    puff(c,e.flight?'dust':'flame',e.x-dir*95*u,e.y+u*110,40+58*u,28+68*u,dir*u,.53*(1-u));
   }
  }else if(e.bossIndex===1){
   e.sink=true;e.y+=lift*e.h*1.2;
  }else{
   e.x+=dir*680*accel;e.y=g.ground(e.x,e.lane);
   e.motion=1;e.travel=(e.travel||0)-680*accel;
   rubble(c,e.x-dir*e.w*.35,e.y,dir,age,false);
  }
 }
 r.entity(g,e);
 if(!r.reducedMotion&&e.sink){
  for(const side of [-1,1]){
   const x=e.x+side*e.w*.22;
   rubble(c,x,ground,-side,age,false);
   puff(c,'mist',x+side*t*64,ground-17,180,65+t*38,side*.13,.92*Math.sin(t*Math.PI));
  }
 }
 c.restore();
}

const colors={sling:'#b7f5ff',doom:'#ffe69b',hell:'#ff974e'};
function mark(c,x,y,r,color,next){
 c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=next?3:2;
 if(!next)c.setLineDash([6,5]);
 c.beginPath();c.ellipse(0,-3,r,8,0,0,Math.PI*2);c.stroke();
 c.globalAlpha=next?.24:.09;c.fill();c.restore();
}

export function rubble(c,x,y,dir,t,reduced){
 c.save();c.translate(x,y);c.scale(dir,1);
 drawSprite(c,'siege-effects',9,0,0,64,49);
 for(let i=0;i<23;i++){
  const u=(i*.271+(reduced?0:t*2.9))%1;
  const xx=10-u*(50+grain(i)*81),yy=-4*u*(1-u)*(16+42*grain(i+11));
  if(i%3===0)puff(c,'dust',xx,yy*.48,74*u+35,50+u*26,u*2,.85*(1-u));
  else{
   c.save();c.translate(xx,yy);c.rotate(u*9+i);
   c.fillStyle='#342923';c.fillRect(-4,-3,8,6);
   c.fillStyle='#b09766';c.fillRect(-4,-3,7,2);c.restore();
  }
 }
 light(c,0,-5,33,'#ff9926',.78,.6);c.restore();
}

function trackStrike(c,g,e,s,reduced){
 const color=colors.doom;
 if(s.stage==='warn'){
  c.strokeStyle=color;c.lineWidth=2;c.setLineDash([12,11]);c.lineDashOffset=reduced?0:-g.time*90;
  c.beginPath();for(const x of s.marks)c.lineTo(x,g.ground(x,e.lane)-6);c.stroke();c.setLineDash([]);
  light(c,s.marks[0],e.y-12,40,'#ff982a',1-s.timer/.95,.6);
 }else if(s.stage==='fire'){
  rubble(c,s.waveX,g.ground(s.waveX,e.lane),e.facing,g.time,reduced);
  if(e.recoil>0){
   const m=g.muzzle(e);
   for(let i=0;i<5;i++)puff(c,'dust',m.x+e.facing*(1-e.recoil)*(48+i*8),
    m.y-8*(1-e.recoil)*i,74,49,i,e.recoil*.57);
  }
 }
}

export function drawHeatShield(c,e,port,reduced){
 const h=e.h,r=port.radius;
 const time=reduced?0:e.frame*.068;
 const power=reduced?1:Math.min(1,(e.encounter?.action?.age??e.patternFight.elapsed??0)*6);
 c.save();c.translate(port.x,port.y);c.scale(e.facing,1);
 c.globalCompositeOperation='lighter';
 // Heat rolls backward along the scales, leaving the open jaw clear.
 for(const side of [-1,1]){
  c.save();c.scale(1,side);
  // Lay the long axis along the curve. Stagger the tongues of flame
  // across two streams so that the shield reads as flowing heat.
  for(let i=0;i<32;i++){
   const u=(i*.618+time)%1,seed=grain(i+side*3);
   const x=-u*e.w*.85,y=r+h*.24*Math.sin(u*Math.PI);
   const angle=-.5*Math.cos(u*Math.PI)+.36*(seed-.5);
   const opacity=power*(1-u)*(.22+.37*seed);
   const drift=(seed-.4)*32*Math.sin(u*Math.PI);
   puff(c,'flame',x,y+drift,70+seed*38,21+grain(i+12)*23,angle,opacity);
   c.fillStyle='#ffba4a';c.globalAlpha=opacity;
   c.fillRect(x,y+drift+grain(i)*19,4+seed*6,1.6);c.globalAlpha=1;
  }
  c.globalAlpha=power;c.strokeStyle='#ffbd64';c.lineWidth=2;
  c.beginPath();c.arc(0,0,r,.56,2.55);c.stroke();c.restore();
 }
 c.restore();
}

export function drawBossPattern(c,g,e,reduced=false){
 const s=e.patternFight,color=colors[s.kind],active=s.stage==='warn'||s.stage==='fire';
 c.save();
 if(supportArmor(e)<1){
  c.save();c.translate(e.x,e.y);c.scale(e.facing,1);c.strokeStyle=color;c.lineWidth=2;
  c.globalAlpha=.45+e.hurt*3;
  for(let i=0;i<3;i++){
   const xx=e.w*(.04+i*.08),yy=-e.h*(s.kind==='doom'?.28:.49)+i*2;
   c.beginPath();c.moveTo(xx-11,yy-7);c.lineTo(xx,yy);c.lineTo(xx+10,yy-9);c.stroke();
  }
  c.restore();
 }
 if(s.kind==='doom'){trackStrike(c,g,e,s,reduced);c.restore();return;}
 const ice=s.kind==='sling',charging=active||e.counter||e.encounter?.action?.kind==='icefield';
 if(charging){
  const power=saturate(1-(s.sinceLaunch??1)/.23),shine=.45+.38*Math.sin(g.time*9)**2;
  if(ice){
   const pose=tailPose(e);
   for(let i=0;i<3;i++){
    const p=pose.tip(i),f=i===s.port?power:0;
    light(c,p.x,p.y,13+f*26,'#53dfff',shine+f);
    if(!reduced)puff(c,'mist',p.x+e.facing*13,p.y-6+4*i,36+f*30,19,i*.18,.6);
   }
  }else{
   const m=dragonMouth(e),shield=heatShield(e);
   if(shield)drawHeatShield(c,e,shield,reduced);
   light(c,m.x,m.y,32+power*29,'#ff791c',shine+power);
   puff(c,'flame',m.x,m.y,50+power*47,40,.2,shine);
  }
 }
 if(active)for(let i=s.shot;i<s.marks.length;i++){
  const x=s.marks[i];mark(c,x,g.ground(x,e.lane),ice?52:45,color,i===s.shot);
 }
 for(const cast of s.casts){
  const {x,y}=cast.to,age=cast.age-cast.duration;
  if(!cast.landed){flight(c,cast,ice,reduced);continue;}
  if(ice)iceBurst(c,x,y,age,1,reduced);
  else{
   const size=.4+.6*Math.sin(saturate(age/.65)*Math.PI)**.55;
   c.save();c.globalAlpha*=saturate((.66-age)*4);
   firePlume(c,x,y,age,96,186*size,reduced);
   drawSprite(c,'specialist-effects',5,x,y,91,36);c.restore();
  }
 }
 c.restore();
}

// Articulated cut lines run through the circular bearings and along the
// negative space below the tail. Overlapping bearings hide rotating seams.
const masks={
 sling:{
  base:[[0,76],[60,82],[84,82],[127,119],[130,146],[110,163],[82,154],[0,117]],
  elbow:[[0,0],[107,0],[110,44],[76,70],[85,94],[48,106],[0,104]],
  pod:[[96,0],[228,0],[228,99],[132,99],[106,48],[89,36]],
 },
 hell:{
  wing:[[0,0],[200,0],[169,92],[178,121],[194,137],[170,154],[133,144],[0,151]],
  jaw:[[252,123],[266,126],[286,149],[308,149],[308,183],[277,173],[253,145]]
 }
};
const cache=new Map();
function pieces(kind,image){
 if(cache.has(kind))return cache.get(kind);
 const copy=()=>{
  const layer=document.createElement('canvas');
  layer.width=image.width;layer.height=image.height;return layer;
 };
 const result={body:copy()},base=result.body.getContext('2d');
 base.drawImage(image,0,0);base.globalCompositeOperation='destination-out';
 for(const [name,points] of Object.entries(masks[kind])){
  const piece=result[name]=copy(),c=piece.getContext('2d');
  for(const ctx of [base,c]){
   ctx.beginPath();for(const p of points)ctx.lineTo(...p);ctx.closePath();
  }
  base.fill();c.clip();c.drawImage(image,0,0);
 }
 cache.set(kind,result);return result;
}
function rotate(c,[x,y],angle){
 c.translate(x,y);c.rotate(angle);c.translate(-x,-y);
}
export function drawBossHinge(c,g,e,image,reduced){
 const s=e.patternFight,layers=pieces(s.kind,image);
 c.save();c.translate(-e.w/2,-e.h);c.scale(e.w/image.width,e.h/image.height);
 if(s.kind==='sling'){
  const {angles}=tailPose(e);c.save();
  for(const [i,name] of ['base','elbow','pod'].entries()){
   rotate(c,tailJoints[i],angles[i]);
   c.drawImage(layers[name],0,0);
  }
  c.restore();
 }else{
  const casting=s.stage==='warn'||s.stage==='fire'||e.counter||e.encounter?.action;
  const diving=e.encounter?.action?.kind==='dive';
  const wing=reduced?0:diving?.32*Math.sin(g.time*9)-.21:.155*Math.sin(g.time*4.2)+.03*Math.sin(g.time*8.4);
  c.save();rotate(c,[169,142],wing);c.drawImage(layers.wing,0,0);c.restore();
  c.save();rotate(c,[261,129],casting?.13+.19*saturate(1-(s.sinceLaunch??1)/.25):0);
  c.drawImage(layers.jaw,0,0);c.restore();
 }
 c.drawImage(layers.body,0,0);c.restore();
}

// A pair of hot eyes feeds the firing point on the forward cheek.
export function drawMaskCharge(c,e,reduced){
 const state=e.duel;
 if(!['sweep','brace'].includes(state.stage))return;
 const end=maskFocus(e),f=e.facing;
 const power=state.stage==='brace'?1-state.timer/(state.phase===2?1.05:1.35):.72;
 c.save();c.globalCompositeOperation='lighter';
 for(const px of [172,207]){
  const x=e.x+f*e.w*(px/268-.5),y=e.y+4-e.h*.96*(1-158/309);
  light(c,x,y,20+14*power,'#ff5023',.7,.58);
  for(let i=0;i<3;i++){
   c.strokeStyle=i?'#ff9f5166':'#ff642483';c.lineWidth=i?1:3;
   c.beginPath();c.moveTo(x,y);
   c.quadraticCurveTo(x+f*33,y-24+(reduced?0:Math.sin(e.frame*3+i)*15),end.x,end.y);c.stroke();
  }
 }
 light(c,end.x,end.y,10+22*power,'#ff7a17',.87);c.restore();
}
