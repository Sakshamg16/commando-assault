import {STYLES} from './weapon-styles.js';
import {light,puff,shard} from './element-art.js';
import {drawDoorGrenade} from './helicopter-art.js';
// Timing and silhouettes follow the observed Flash weapon families. These are
// original Canvas effects, not frames copied from the reference recording.
import {art,drawSprite,rectFor} from './assets.js';
const profiles={
 melee:{flash:.12,recovery:.24,kick:.28},drill:{flash:.08,recovery:.08,kick:.015},
 pistol:{flash:.045,recovery:.15,kick:.11,length:12,width:2},
 rifle:{flash:.032,recovery:.10,kick:.045,length:18,width:1.5},
 shotgun:{flash:.065,recovery:.30,kick:.20,length:7,width:1.6},
 rocket:{flash:.10,recovery:.30,kick:.14},grenade:{flash:.07,recovery:.29,kick:.18},
 electric:{flash:.07,recovery:.25,kick:.17},shell:{flash:.10,recovery:.40,kick:.23},
 hybrid:{flash:.04,recovery:.12,kick:.06,length:20,width:2.2},
};
const overrides={
 barreti:{length:9},cult:{length:11},defender:{length:15},desert:{length:19},
 sg200:{length:14},stingfire:{length:17},catcher:{length:21},mk150:{length:23},avenger:{length:24},
 lester:{length:20,width:2.4},precision:{length:35,width:1.2},double:{flash:.075},
};
const cache=new Map();
export function firingProfile(w){const key=w.id||w.kind;if(!cache.has(key))cache.set(key,{...(profiles[w.kind]||profiles.rifle),...overrides[w.id],...STYLES[w.id]});return cache.get(key);}

export function drawDischarge(c,b){
 const alpha=Math.max(0,1-b.age/.11),length=b.length;c.save();c.translate(b.x,b.y);c.rotate(b.angle);c.globalAlpha=alpha;
 c.shadowColor='#9bdcff';c.shadowBlur=7;c.lineJoin='round';
 for(let strand=0;strand<3;strand++){
  c.beginPath();const steps=Math.max(1,Math.ceil(length/8));
  for(let i=0;i<=steps;i++){const x=i/steps*length,taper=Math.sin(i/steps*Math.PI),noise=Math.sin(i*127.1+strand*311.7+b.seed+Math.floor(b.age*45)*58.2)*43758.5453,jitter=((noise-Math.floor(noise))-.5)*17*taper;
   const y=jitter+Math.sin(i*.6+strand*2.1)*3*taper;i?c.lineTo(x,y):c.moveTo(x,y);
  }
  c.strokeStyle=strand===0?'#82ccef':'#f1faff';c.lineWidth=strand===0?2.4:1.2;c.stroke();
 }
 // Small forked sparks at the ends, without an orb or a moving tracer head.
 c.strokeStyle='#e4f9ff';c.lineWidth=1.2;for(const x of [0,length])for(let i=0;i<4;i++){
  const a=i*Math.PI*.5+b.seed;c.beginPath();c.moveTo(x,0);c.lineTo(x+Math.cos(a)*7,Math.sin(a)*7);c.lineTo(x+Math.cos(a+.25)*12,Math.sin(a+.25)*12);c.stroke();
 }c.restore();
}

export function drawImpact(c,hit){
 if(!hit)return;
 if(hit.feedback){
  const breach=hit.feedback==='breach', duration=breach?.36:.18;
  if(hit.age>=duration)return;
  const t=hit.age/duration;
  c.save();c.translate(hit.x,hit.y);c.scale(hit.dir,1);c.globalAlpha=1-t;
  if(breach){
   c.fillStyle='#59493b';c.strokeStyle='#ecd49c';c.lineWidth=1;
   for(let i=0;i<5;i++){
    const x=(12+i*6)*t,y=-(i%3+1)*13*t+40*t*t, size=(5-i*.5)*(1-t*.5);
    c.save();c.translate(x,y);c.rotate(i+t*4);c.beginPath();c.moveTo(-size,-size*.5);c.lineTo(size,0);c.lineTo(0,size);c.closePath();c.fill();c.stroke();c.restore();
   }
  }else{
   c.strokeStyle='#d9edff';c.lineWidth=1.5;
   for(const dy of [-13,-5,8]){c.beginPath();c.moveTo(2+10*t,dy*t);c.lineTo(8+18*t,dy*(t+.55));c.stroke();}
  }
  c.restore();return;
 }
 if(hit.age>=.18)return;const life=1-hit.age/.18,r=4+hit.age*55;
 c.save();c.translate(hit.x,hit.y);c.globalAlpha=life*.85;c.strokeStyle=hit.kind==='electric'?'#d1f3ff':'#ffe7b6';c.lineWidth=1.8;
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5+.3;c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);c.lineTo(Math.cos(a)*(r+4*life),Math.sin(a)*(r+4*life));c.stroke();}
 c.restore();
}

export function drawProjectile(c,b){
 if(b.doorGrenade){drawDoorGrenade(c,b);return;}
 if(b.trail?.length>1&&['iceShard','ember','orb','plasma','shell'].includes(b.kind)){
  c.save();c.lineCap='round';c.strokeStyle=b.spirit||['iceShard','plasma'].includes(b.kind)?'#8edbff':'#ffac43';
  for(const [i,pos] of b.trail.entries()){
   const next=b.trail[i+1]||b,t=(i+1)/b.trail.length;
   c.globalAlpha=.5*t*t;c.lineWidth=1+t*(b.kind==='shell'?19:9);
   c.beginPath();c.moveTo(pos.x,pos.y);c.lineTo(next.x,next.y);c.stroke();
  }
  c.restore();
 }
 const age=b.age||0,a=Math.atan2(b.vy,b.vx),friendly=b.team>0;c.save();c.translate(b.x,b.y);c.rotate(a);
 if(b.perk==='empBurst'||b.perk==='focus'){
  const color=b.perk==='focus'?'#7bfeff':'#de84ff';
  light(c,-12,0,42,color,.82,.38);
  c.strokeStyle=color;c.lineWidth=1.5;
  for(const k of [-1,1]){
   c.beginPath();c.moveTo(0,0);
   for(let i=1;i<14;i++)c.lineTo(-i*6,k*(4+Math.sin(i*1.1+age*48)*4)*(1-i/14));
   c.stroke();
  }
 }
 if(b.kind==='iceShard'||b.kind==='ember'){
  if(b.kind==='iceShard'){
   puff(c,'mist',-19,0,61,20,0,.66);
   light(c,-10,0,22,'#6edfff',.65);
   shard(c,-26,0,Math.PI/2,12+Math.sin(age*24)*2,32,2);
  }else{
   puff(c,'flame',-17,0,56,28,Math.sin(age*24)*.12,1);
   light(c,-7,0,19,'#ff7528',.86);
  }
  c.restore();return;
 }
 if(art['siege-effects']&&(['rocket','cannon','bomb'].includes(b.kind)||b.kind==='grenade'&&b.projectileSprite!=null)){
  const index=b.projectileSprite??(b.kind==='cannon'?0:b.kind==='bomb'?3:b.weapon==='marrugo'?1:2);
  const width=[32,29,43,53][index],r=rectFor('siege-effects',index),height=width*(r[3]-r[1])/(r[2]-r[0]);
  if(b.kind==='rocket'){
   const frame=4+Math.floor(age*26)%4,tail=width*(1.4+Math.sin(age*45)*.16),tr=rectFor('siege-effects',frame),th=tail*(tr[3]-tr[1])/(tr[2]-tr[0]);
   drawSprite(c,'siege-effects',frame,-width-tail/2+2,th/2,tail,th);
  }
  // The painted nose ends exactly at the collision point.
  drawSprite(c,'siege-effects',index,-width/2,height/2,width,height);
 }else if(b.kind==='satchel'){
  c.rotate(age*3);drawSprite(c,'enemy-reinforcements',23,0,10,23,23);
 }else if(b.kind==='rocket'||b.kind==='bomb'||b.kind==='grenade'){
  const grenade=b.kind==='grenade',bomb=b.kind==='bomb',size=b.weapon==='maisto'?1.22:b.weapon==='marrugo'?.8:b.weapon==='dominator'?.88:1;
  c.scale(size,size);
  if(!grenade&&!bomb){const tail=20+Math.sin(age*87)*5;c.fillStyle='#f9802a';c.beginPath();c.moveTo(-10,-4);c.lineTo(-tail-13,0);c.lineTo(-10,4);c.fill();c.fillStyle='#fff2aa';c.beginPath();c.moveTo(-10,-2);c.lineTo(-tail-4,0);c.lineTo(-10,2);c.fill();}
  if(grenade){c.rotate(age*4);c.fillStyle='#b6b89b';c.strokeStyle='#323730';c.lineWidth=1.6;c.beginPath();c.roundRect(-8,-4.5,16,9,3);c.fill();c.stroke();c.fillStyle='#ede6b5';c.fillRect(3,-4,3,8);c.fillStyle='#686a54';c.fillRect(-6,-4,2,8);}
  else{c.fillStyle=friendly?'#aeb18c':'#929c82';c.strokeStyle='#252d26';c.lineWidth=1.5;c.beginPath();c.moveTo(-12,-4);c.lineTo(5,-4);c.quadraticCurveTo(13,-3,14,0);c.quadraticCurveTo(13,3,5,4);c.lineTo(-12,4);c.closePath();c.fill();c.stroke();c.fillStyle='#e6d584';c.fillRect(3,-3.5,3,7);c.fillStyle='#737e63';c.beginPath();c.moveTo(-7,-3);c.lineTo(-14,-8);c.lineTo(-14,8);c.lineTo(-7,3);c.fill();}
 }else if(b.kind==='shell'){
  // Dragon Destructor: a large round orange fireball with a rolling, ragged edge.
  const r=17+Math.sin(age*44)*1.5;c.shadowColor='#e76016';c.shadowBlur=9;
  for(let layer=0;layer<3;layer++){c.fillStyle=['#ec611a','#ffa934','#fff0a7'][layer];c.beginPath();for(let i=0;i<25;i++){const t=i/24*Math.PI*2,rr=r*(1-layer*.25)*(1+Math.sin(i*4.2+age*36)*.08);i?c.lineTo(Math.cos(t)*rr,Math.sin(t)*rr):c.moveTo(Math.cos(t)*rr,Math.sin(t)*rr);}c.fill();}
 }else if(b.spirit){
  light(c,0,0,30,'#4caeff',.92);
  c.fillStyle='#d5faff';c.shadowColor='#60eaff';c.shadowBlur=7;
  c.beginPath();c.arc(0,0,6,0,2*Math.PI);c.fill();
  for(let i=0;i<3;i++){
   const x=12-i*15,r=19-i*3+Math.sin(age*18+i)*1.4;
   c.globalAlpha=1-i*.32;c.beginPath();c.moveTo(x-13,-r);
   c.bezierCurveTo(x+9,-6,x+9,6,x-13,r);c.quadraticCurveTo(x+6,0,x-13,-r);c.fill();
  }
 }else if(['plasma','orb','flame','cannon'].includes(b.kind)){
  const blue=b.kind==='plasma',flame=b.kind==='flame',r=flame?12+Math.min(10,age*22):b.kind==='cannon'?6:8;
  c.shadowColor=blue?'#508dff':'#ff9133';c.shadowBlur=7;c.fillStyle=blue?'#5676ea':'#f39732';c.beginPath();c.ellipse(0,0,r*(flame?1.6:1),r,0,0,Math.PI*2);c.fill();
  c.strokeStyle=blue?'#a7d7ff':'#ffdf7f';c.lineWidth=1.5;c.stroke();c.fillStyle='#fff4c2';c.beginPath();c.arc(1,-1,r*.38,0,Math.PI*2);c.fill();
 }else if(b.kind==='electric'){
  c.restore();drawDischarge(c,{x:b.x-100*Math.cos(a),y:b.y-100*Math.sin(a),angle:a,length:100,age:age%.11,seed:3});return;
 }else{
  const heavy=b.kind==='heavy-bullet'||b.kind==='hybrid',p=firingProfile({id:b.weapon,kind:b.kind}),length=b.kind==='sniper'?56:p.length||17,width=b.kind==='sniper'?1.3:p.width||(heavy?2.5:1.5);
  const color=b.shooter==='player'?p.color:null;
  if(b.perk==='hot'||b.perk==='last'||b.perk==='sting'||b.perk==='third'){
   puff(c,'flame',-14,0,52,8,0,.8);light(c,-3,0,20,color||'#ffaf4e',.51,.48);
  }
  c.fillStyle=friendly?color||'#e8c35c':'#f6a158';c.beginPath();c.ellipse(-length*.4,0,length*.58,width,0,0,Math.PI*2);c.fill();c.fillStyle='#fff4c4';c.fillRect(-length*.65,-.55,length*.8,1.1);
 }c.restore();
}

export function drawPaintedBlast(c,p){
 const progress=clamp01(1-p.life/p.max),stage=progress*3;
 const frame=Math.floor(stage),fraction=stage-frame;
 const size=p.r*(.86+1.25*(1-(1-progress)**3));
 c.save();c.translate(p.x,p.y);
 c.globalAlpha*=Math.min(1,(1-progress)*3);
 if(progress<.48){
  const shock=progress/.48;
  c.save();c.globalAlpha*=.7*(1-shock);c.strokeStyle='#ffe3a2';c.lineWidth=2.5;
  c.beginPath();c.arc(0,0,p.r*(.41+.97*shock),0,Math.PI*2);c.stroke();c.restore();
 }
 drawSprite(c,'siege-effects',8+frame,0,size/2,size,size,false,0,1-fraction);
 if(frame<3)drawSprite(c,'siege-effects',9+frame,0,size/2,size,size,false,0,fraction);
 c.restore();
}
function clamp01(x){return Math.max(0,Math.min(1,x));}
