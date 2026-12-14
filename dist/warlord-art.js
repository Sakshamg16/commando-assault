import {cropSprite} from './assets.js';
import {bladeLine,unit} from './boss-actions.js';
import {grain,light,puff} from './element-art.js';

// Keep the brass guard at the collision segment's origin. The wrist fastens
// fourteen painted pixels behind it. Two telescoping links fold away from
// the jaw, so neither hand can detach or flip when the grips cross.
const bladeSize=121,grip=14;
export function bladeRig(e,index,s=bladeLine(e,index)){
 const side=e.facing*(index?-1:1),scale=s.length/bladeSize;
 const shoulder={x:e.x+side*e.w*.396,y:e.y-e.h*.46};
 const wrist={x:s.x-Math.cos(s.angle)*grip*scale,y:s.y-Math.sin(s.angle)*grip*scale};
 const dx=side*(wrist.x-shoulder.x),dy=wrist.y-shoulder.y;
 const span=Math.hypot(dx,dy),link=Math.max(e.w*.181,span*.535);
 const bend=Math.sqrt(link*link-span*span*.25)/Math.max(42,span);
 const elbow={x:shoulder.x+side*(dx*.5+dy*bend),y:shoulder.y+dy*.5-dx*bend};
 return {shoulder,elbow,wrist,side};
}

let kit;
function pieces(){
 if(kit)return kit;
 const mech=cropSprite('vehicles',12),fighter=cropSprite('enemies',8);
 // Crop along painted seams, then rotate the source to its local hinge
 // axis once. The two joints and pistons follow that axis at runtime.
 function cut(image,width,height,x,y,turn,dx,dy,outline){
  const part=document.createElement('canvas');part.width=width;part.height=height;
  const c=part.getContext('2d');
  c.translate(dx,dy);c.rotate(-turn);c.translate(-x,-y);
  c.beginPath();for(const [u,v] of outline)c.lineTo(u,v);
  c.closePath();c.clip();c.drawImage(image,0,0);
  return part;
 }
 kit={
  edge:cut(fighter,139,34,117,83,-.58,12,19,
   [[110,73],[118,71],[121,76],[179,39],[215,12],[215,27],[198,49],[124,87],[126,96],[118,99],[114,95],[111,86]]),
  tang:cut(fighter,29,11,73,107,-.45,2,6,
   [[71,104],[89,95],[93,103],[75,112]]),
  bearing:cut(mech,65,64,71,87,0,32,32,
   [[40,90],[44,74],[55,63],[72,58],[84,60],[96,72],[101,91],[98,107],[85,115],[64,116],[51,111],[43,104]]),
  housing:cut(mech,106,66,93,144,.45,20,33,
   [[75,148],[82,127],[98,120],[115,119],[126,129],[149,137],[167,153],[173,161],[160,183],[136,190],[110,187],[86,173]]),
  piston:cut(mech,93,31,157,171,.51,10,15,
   [[151,180],[158,161],[170,161],[193,173],[225,197],[229,212],[220,219],[182,194],[167,185]]),
 };
 return kit;
}
function link(c,cell,from,to,width,flip){
 const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
 c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(dy,dx));c.scale(1,flip);
 c.drawImage(cell,-width*.24,-width/2,d+width*.5,width);
 c.restore();
}
function hub(c,point,side,size){
 c.save();c.translate(point.x,point.y);c.scale(-side,1);
 c.drawImage(pieces().bearing,-size/2,-size/2,size,size);c.restore();
}
function arm(c,e,index,s){
 const {shoulder,elbow,wrist,side}=bladeRig(e,index,s),kit=pieces();
 const k=unit(s.length/105);
 c.save();c.globalAlpha*=k;
 link(c,kit.housing,shoulder,elbow,43,side);
 hub(c,shoulder,side,55);
 link(c,kit.piston,elbow,wrist,24,side);
 hub(c,elbow,side,38);
 hub(c,wrist,side,37*k);
 c.restore();
}

function steel(c,tint){
 const {edge,tang}=pieces();
 c.save();c.shadowColor=tint;c.shadowBlur=8;c.drawImage(edge,-12,-19);c.restore();
 c.drawImage(tang,0,0,23,11,-28,-5,31,10);
 c.drawImage(edge,0,0,18,34,-12,-19,18,34);
 light(c,0,0,15,tint,.83);light(c,115,-3,10,tint,.62);
}
export function fallingSword(c,x,y,scale,turn){
 c.save();c.translate(x,y);c.rotate(turn);c.scale(scale,scale);
 c.translate(0,-164);c.rotate(Math.PI/2);c.scale(164/bladeSize,1.46);
 steel(c,'#d687ff');c.restore();
}

function trail(c,e,i,s,tint){
 // The trail sweeps the previous positions of the blade and its guard.
 c.save();c.globalCompositeOperation='lighter';
 let prior=s;
 for(let j=1;j<13;j++){
  const prev=bladeLine(e,i,e.encounter.action.age-j*.013);
  c.globalAlpha=(1-j/13)*.36*s.reach;
  c.fillStyle=tint;c.beginPath();c.moveTo(prior.x,prior.y);
  c.lineTo(prior.ex,prior.ey);c.lineTo(prev.ex,prev.ey);c.lineTo(prev.x,prev.y);c.closePath();c.fill();
  c.strokeStyle='#ffffff';c.lineWidth=3;
  c.beginPath();c.moveTo(prior.ex,prior.ey);c.lineTo(prev.ex,prev.ey);c.stroke();
  prior=prev;
 }
 c.restore();
}

// The last arena has a shallow slope. Find where the descending stroke
// meets it instead of emitting sparks from a buried blade tip.
export function groundContact(g,e,s){
 if(s.ey<g.ground(s.ex,e.lane))return null;
 let lo=0,hi=1;
 const dx=s.ex-s.x,dy=s.ey-s.y;
 for(let i=0;i<10;i++){
  const t=(lo+hi)/2;
  if(s.y+dy*t<g.ground(s.x+dx*t,e.lane))lo=t;else hi=t;
 }
 const x=s.x+dx*hi;
 return {x,y:g.ground(x,e.lane)};
}
function scrape(c,g,e,s,reduced){
 const hit=groundContact(g,e,s);
 if(!hit)return;
 const {x,y}=hit;
 light(c,x,y-3,41,'#ffab51',.95,.46);
 if(reduced)return;
 puff(c,'mist',x,y-8,108,39,0,.75);
 for(let j=0;j<17;j++){
  const u=(grain(j+7)+g.time*3.9)%1,dx=(grain(j+3)-.5)*134;
  const h=12+grain(j+17)*47;
  c.strokeStyle=j%3?'#fff4b7':'#ff9950';c.lineWidth=2;
  c.beginPath();
  for(const t of [u,Math.min(1,u+.095)])c.lineTo(x+dx*t,y-2-h*t*(1-t)*3.55);
  c.stroke();
 }
}

export function drawBlades(c,g,e,reduced){
 const b=e.encounter,a=b.action,tint=b.phase===3?'#ff683f':'#66e1ff';
 const poses=[bladeLine(e,1),bladeLine(e,0)];
 if(poses[0].length<3)return;
 c.save();
 c.beginPath();c.moveTo(e.x-620,e.y-720);c.lineTo(e.x+620,e.y-720);
 for(let x=e.x+620;x>=e.x-620;x-=20)c.lineTo(x,g.ground(x,e.lane)+2);
 c.closePath();c.clip();
 for(const [j,s] of poses.entries())arm(c,e,1-j,s);
 for(const [j,s] of poses.entries()){
  if(!reduced&&a?.kind==='swords'&&s.reach>.2)trail(c,e,1-j,s,tint);
  const k=s.length/bladeSize;
  c.save();c.translate(s.x,s.y);c.rotate(s.angle);c.scale(k,k*e.facing);
  steel(c,tint);
  c.drawImage(pieces().bearing,-20,-7,12,14);
  c.restore();
  if(s.reach>.1)scrape(c,g,e,s,reduced);
 }
 c.restore();
}
