import {drawStride,stridePose} from './stride.js';
import {ease,energyFocus,moves} from './fighters.js';
import {light} from './element-art.js';

// All coordinates are measured in the original cropped idle cells in enemies.png.
// Overlap the painted muscles at each pivot. Never stretch a hand, glove or blade.
const sword={
 hip:65,shoulder:[48,65],elbow:[67,86],wrist:[95,91],
 body:[[0,0],[103,0],[101,59],[102,65],[99,76],[92,83],[86,102],[103,116],[215,121],[215,195],[0,195]],
 upper:[[31,61],[38,55],[47,54],[56,58],[62,68],[75,74],[67,92],[54,102],[48,94],[35,83],[30,73]],
 lower:[[59,90],[66,80],[73,77],[88,82],[98,84],[98,96],[85,95],[69,95]],
 grip:[[72,108],[88,99],[87,85],[98,83],[106,81],[109,73],[116,72],[121,77],[179,39],[215,12],[215,27],[198,49],[124,87],[126,96],[119,99],[115,96],[104,104],[95,105],[75,114]]
};
const karato={
 hip:67,shoulder:[48,55],elbow:[59,80],wrist:[91,69],
 body:[[0,0],[120,0],[118,52],[104,52],[94,61],[89,69],[95,78],[90,91],[95,105],[144,112],[144,194],[0,194]],
 upper:[[30,55],[34,44],[42,40],[53,39],[62,45],[66,53],[65,58],[70,65],[68,77],[66,87],[60,92],[49,87],[39,78],[33,67]],
 lower:[[51,79],[58,72],[70,66],[84,65],[91,61],[97,67],[95,77],[87,80],[80,86],[69,91],[58,93],[53,89]],
 fist:[[86,64],[90,59],[99,52],[107,54],[111,59],[111,69],[103,76],[93,78],[86,74]],
 palm:[[125,71],[121,66],[120,56],[123,52],[127,53],[127,49],[131,45],[138,48],[144,57],[144,72],[140,77],[132,78]]
};
const boxer={
 hip:64,shoulder:[36,60],elbow:[50,86],wrist:[75,81],
 body:[[0,0],[111,0],[106,55],[83,56],[79,64],[75,73],[85,90],[79,99],[84,109],[137,110],[137,195],[0,195]],
 upper:[[17,65],[21,54],[27,49],[39,46],[47,49],[54,57],[54,63],[60,70],[56,83],[54,96],[47,99],[31,88],[21,80]],
 lower:[[44,83],[54,76],[66,73],[77,74],[82,88],[69,94],[59,98],[48,99],[42,94]],
 glove:[[69,73],[76,71],[79,64],[86,56],[94,54],[103,58],[110,68],[111,78],[106,85],[91,89],[81,91],[75,90]]
};
const cells={2:sword,3:karato,4:boxer},rigs=new WeakMap();
function cut(image,outline){
 const canvas=document.createElement('canvas');
 canvas.width=image.width;canvas.height=image.height;
 const c=canvas.getContext('2d');
 c.beginPath();for(const [x,y] of outline)c.lineTo(x,y);
 c.closePath();c.clip();c.drawImage(image,0,0);
 return canvas;
}
function rig(image,row){
 if(rigs.has(image))return rigs.get(image);
 const cell=cells[row],parts={...cell};
 for(const name of ['body','upper','lower','palm','fist','glove','grip']){
  if(cell[name])parts[name]=cut(image,cell[name]);
 }
 // Fill the small areas normally hidden behind the grip and elbows with
 // adjacent folds of the same tunic, belt or side of the torso.
 const c=parts.body.getContext('2d');
 c.globalCompositeOperation='source-atop';
 if(cell===sword){
  c.drawImage(image,41,54,21,38,50,60,47,36);
  c.drawImage(image,36,93,16,20,72,94,23,20);
 }else{
  const x=cell===karato?63:49;
  c.drawImage(image,x,54,20,11,x-9,62,37,29);
 }
 rigs.set(image,parts);return parts;
}

function place(c,piece,pivot,x,y,turn=0,mirror=1){
 c.save();c.translate(x,y);c.rotate(turn);c.scale(1,mirror);
 c.drawImage(piece,-pivot[0],-pivot[1]);c.restore();
}
function bone(c,piece,from,to,x,y,ex,ey){
 const a=Math.atan2(to[1]-from[1],to[0]-from[0]);
 const ratio=Math.hypot(ex-x,ey-y)/Math.hypot(to[0]-from[0],to[1]-from[1]);
 c.save();c.translate(x,y);c.rotate(Math.atan2(ey-y,ex-x));c.scale(ratio,1);
 c.rotate(-a);c.drawImage(piece,-from[0],-from[1]);c.restore();
}
function arm(c,r,x,y,far=false){
 const sx=r.shoulder[0]+(far?40:0),sy=r.shoulder[1]+(far?8:0);
 const dx=x-sx,dy=y-sy,length=Math.max(1,Math.hypot(dx,dy));
 const bend=Math.sqrt(Math.max(0,35*35-length*length*.25))*.78;
 const ex=sx+dx*.46-dy/length*bend,ey=sy+dy*.46+dx/length*bend;
 bone(c,r.upper,r.shoulder,r.elbow,sx,sy,ex,ey);
 bone(c,r.lower,r.elbow,r.wrist,ex,ey,x,y);
}

const pulse=(t,at,inTime,outTime)=>ease((t-at+inTime)/inTime)*(1-ease((t-at)/outTime));
const mix=(from,to,t)=>from+(to-from)*t;
function swordPose(a){
 const t=a.age,{beats,end}=moves[a.kind],first=beats[0];
 const prepare=ease(t/(first-.14)),down=ease((t-first+.14)/.24);
 const up=beats.length===2?ease((t-beats[1]+.14)/.24):0;
 const rest=ease((t-beats.at(-1)-.1)/(end-beats.at(-1)-.1));
 const swing=pulse(t,first,.14,.17)-(beats.length===2?pulse(t,beats[1],.14,.17):0);
 return {x:98+37*Math.abs(swing),y:91+(-24*prepare+38*(down-up))*(1-rest),
  turn:(-.91*prepare+2.18*(down-up))*(1-rest),swing};
}

function castHand(e,pose,hip,height,side){
 const a=e.attack,t=a.age,release=moves.energy.beats[0];
 const gather=ease(t/.24)*(1-ease((t-release-.14)/.24));
 // Invert the hip and shoulder transforms so both wrists cup the same
 // world-space projectile even as the torso rotates into the release.
 const p=energyFocus(e);
 const dx=((p.x-e.x)*e.facing/e.h-pose.lunge)*height,dy=((p.y-e.y)/e.h-pose.y)*height;
 const cs=Math.cos(pose.lean),sn=Math.sin(pose.lean);
 const x=hip+dx*cs+dy*sn,y=height*.526+dy*cs-dx*sn;
 const angle=Math.atan2(Math.sin(a.angle),Math.abs(Math.cos(a.angle)))-pose.lean;
 const push=ease((t-release+.16)/.16);
 const radius=10+ease(t/.85)*18+push*5,back=21+push*18;
 return {x:mix(side<0?132:91,x-back*Math.cos(angle)-side*radius*Math.sin(angle),gather),
  y:mix(side<0?74:69,y-back*Math.sin(angle)+side*radius*Math.cos(angle),gather),
  turn:mix(side<0?-Math.PI:0,1.27*side+angle,gather),gather};
}

function drawArm(c,e,r,pose,hits,height,far,reduced){
 const a=e.attack,t=a.age;
 if(r.grip){
  const {x,y,turn,swing}=swordPose(a);
  arm(c,r,x-(far?11:3),y+(far?5:0),far);
  if(far)return;
  if(!reduced&&Math.abs(swing)>.04){
   c.save();c.translate(x,y);c.rotate(turn-.57);
   c.strokeStyle=a.kind==='crosscut'?'#e8c6ff':'#ffe7a0';
   for(let i=0;i<8;i++){
    c.globalAlpha=.8*Math.abs(swing)*(1-i/8);c.lineWidth=5-i*.52;
    c.beginPath();c.arc(0,0,135,-swing*(i+1)*.12,-swing*i*.12,swing<0);c.stroke();
   }
   c.restore();
  }
  place(c,r.grip,[98,91],x,y,turn);
 }else if(a.kind==='energy'){
  const {x,y,turn,gather}=castHand(e,pose,r.hip,height,far?-1:1);
  arm(c,r,x,y,far);
  if(!far&&gather<.24)place(c,r.fist,r.wrist,x,y);
  else place(c,r.palm,[133,72],x,y,turn,far?-1:1);
 }else if(r.glove){
  const reach=far?hits[1]:Math.max(hits[0],hits[2]);
  const x=far?105+44*reach:75+66*reach,y=far?80-4*reach:81+5*hits[0]-17*hits[2];
  arm(c,r,x,y,far);
  place(c,r.glove,r.wrist,x,y,far?.16:.27*hits[0]-.28*hits[2]);
  if(reach>.4&&!reduced)light(c,x+32,y-6,35,'#ffbd58',reach*.72,.65);
 }else{
  const reach=far?0:hits[0],x=far?132-28*hits[0]:91+57*reach,y=far?74-10*hits[0]:69+10*reach;
  arm(c,r,x,y,far);
  if(far||reach>.2)place(c,r.palm,[133,72],x,y,.34*reach);
  else place(c,r.fist,r.wrist,x,y);
  if(reach>.4&&!reduced)light(c,x+6,y-12,35,'#ffbd58',reach*.7,.65);
 }
}

export function drawFighter(c,e,image,reduced){
 const a=e.attack,w=e.h*image.width/image.height;
 if(!a){drawStride(c,image,e,stridePose(e),w,e.h);return;}
 const r=rig(image,e.enemyRow),{beats,end}=moves[a.kind],t=a.age;
 const hits=beats.map(at=>pulse(t,at,.14,.17));
 const wind=ease(t/Math.min(.24,beats[0]))*(1-ease((t-beats[0]+.18)/.16));
 const drive=a.kind==='energy'?ease((t-beats[0]+.16)/.16)*(1-ease((t-end+.22)/.22)):Math.max(...hits);
 const pose=stridePose(e,.055*drive-.028*wind,.045*wind);
 pose.lean+=.18*drive-.16*wind;
 for(const far of [true,false]){
  if(!far)drawStride(c,r.body,e,pose,w,e.h);
  c.save();c.translate(e.x,e.y);c.scale(e.facing*e.h,e.h);
  c.translate(pose.lunge,pose.y);c.rotate(pose.lean);
  c.scale(1/image.height,1/image.height);c.translate(-r.hip,-.526*image.height);
  drawArm(c,e,r,pose,hits,image.height,far,reduced);
  c.restore();
 }
}
