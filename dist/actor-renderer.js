import {PANELS} from './weapon-styles.js';
import {light,puff} from './element-art.js';
import {reaction} from './battlefield.js';
import {sapperPack} from './counters.js';
import {drawStride,stridePose} from './stride.js';
import {art,cropSprite,frameFor,drawSprite,drawCell,shade} from './assets.js';
import {firingProfile} from './weapon-effects.js';
import {weaponPose} from './combat-geometry.js';
import {deathFrame} from './death-animation.js';
const cap=(n,a,b)=>Math.max(a,Math.min(b,n));

const fallen=(image,dark)=>dark?shade(image,.72,.55):image;
function limb(c,row,column,start,end,atlas='infantry-rig',outfit,dark){
 const image=fallen(cropSprite(atlas,row*6+column,0,outfit),dark),meta=frameFor(atlas,row*6+column);
 if(!image)return;
 const p=meta.proximal||{x:.1,y:.5},d=meta.distal||{x:.9,y:.5};
 const ax=p.x*image.width,ay=p.y*image.height,dx=(d.x-p.x)*image.width,dy=(d.y-p.y)*image.height;
 const scale=Math.hypot(end.x-start.x,end.y-start.y)/Math.hypot(dx,dy);
 c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(end.y-start.y,end.x-start.x)-Math.atan2(dy,dx));c.scale(scale,scale);c.drawImage(image,-ax,-ay);c.restore();
}
function arm(c,row,shoulder,wrist,h,facing,atlas='infantry-rig',outfit,dark){
 const dx=wrist.x-shoulder.x,dy=wrist.y-shoulder.y,l1=h*.23,l2=h*.26,d=cap(Math.hypot(dx,dy),1,l1+l2-.1);
 const a=Math.atan2(dy,dx),bend=Math.acos(cap((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));
 const elbow={x:shoulder.x+Math.cos(a+facing*bend)*l1,y:shoulder.y+Math.sin(a+facing*bend)*l1};
 limb(c,row,4,shoulder,elbow,atlas,outfit,dark);limb(c,row,5,elbow,wrist,atlas,outfit,dark);
}
// A hot core expands first, then separates into streaks and a cooling rim.
export function muzzleFlash(c,x,y,angle,kind,life=.08,size=1,duration=.12){
 if(!(life>0))return;
 const u=cap(1-life/duration,0,1),energy=['electric','plasma','orb'].includes(kind);
 const heavy=['rocket','cannon','shell','shotgun'].includes(kind);
 const length=(kind==='pistol'?17:heavy?34:kind==='flame'?39:24)*(1+.24*Math.sin(u*5));
 const width=heavy?13:8;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
 c.globalAlpha*=Math.min(1,(1-u)*2.4);
 if(kind==='grenade'){
  c.fillStyle='#e6dfc299';
  for(let i=0;i<5;i++){
   c.beginPath();c.arc(3+i*3+u*14,Math.sin(i*4)*u*9-u*5,3+i*.83+u*4,0,Math.PI*2);c.fill();
  }
 }else{
  const glow=c.createRadialGradient(3,0,0,3,0,length*.8);
  glow.addColorStop(0,'#fffbdcad');glow.addColorStop(.36,energy?'#68ceff99':'#ffb34899');
  glow.addColorStop(1,energy?'#5398ff00':'#e7711500');
  c.fillStyle=glow;c.fillRect(-length,-length,length*2,length*2);
  if(energy){
   c.strokeStyle='#e1f5ff';c.lineWidth=1.5;
   for(let i=0;i<4;i++){
    const side=i%2?-1:1;c.beginPath();c.moveTo(0,0);
    for(let k=1;k<=5;k++)c.lineTo(k*(4+i),side*(3+Math.sin(k*9+i+u*12)*4+k*.5));
    c.stroke();
   }
  }else{
   for(const scale of [1,.63]){
    c.fillStyle=scale===1?'#ffad39':'#fffbdc';c.beginPath();c.moveTo(-2,0);
    for(let i=0;i<=12;i++){
     const a=(i/12-.5)*Math.PI,r=i%2?.39:.85+.15*Math.cos(i*2+u*8);
     c.lineTo(3+Math.cos(a)*length*r*scale,Math.sin(a)*width*r*scale);
    }
    c.closePath();c.fill();
   }
  }
  c.strokeStyle=energy?'#c9f8ff':'#ffda87';c.lineWidth=1.3;
  for(let i=-2;i<=2;i++){
   const dx=length*(.61+u*.82+.14*Math.sin(i*3.4)),dy=width*i*(.3+.58*u);
   c.beginPath();c.moveTo(dx,dy);c.lineTo(dx+6*(1-u),dy*1.2);c.stroke();
  }
 }
 c.restore();
}

function followThrough(c,e,w,p){
 const age=e.shotAge??10;
 if(w.kind==='melee'&&age<.21){
  const t=age/.21;
  c.save();c.translate(p.grip.x,p.grip.y);c.rotate(p.angle);c.scale(1,e.facing);
  c.globalAlpha*=Math.sin(Math.PI*t)*.77;
  c.strokeStyle='#fff4d8';c.lineWidth=3;
  c.beginPath();c.arc(0,0,p.width*.6,-1.08,0);c.stroke();c.restore();
 }else if(['shotgun','pistol','rifle','shell','rocket','hybrid'].includes(w.kind)&&age<.28){
  const t=age/.28;
  c.save();c.translate(p.muzzle.x,p.muzzle.y);
  c.globalAlpha*=Math.sin(t*Math.PI)*.3;
  c.fillStyle='#e2d9bf';
  for(let i=0;i<3;i++){
   const d=(6+i*8)*t;
   c.beginPath();c.arc(Math.cos(p.angle)*d,Math.sin(p.angle)*d-15*t*t+Math.sin(i*4+t*5)*3,1+t*(3+i),0,Math.PI*2);c.fill();
  }
  c.restore();
 }
}

// Existing painted loot cells supply the spent and fresh props. Both hands
// are jointed sprites. The prop travels with the free wrist until seated.
function transferArt(c,e,w,p){
 const patch=PANELS[w.id],{wrist,seat,heavy,t}=p.transfer,d=p.facing,h=e.h,cell=w.kind==='electric';
 if(t<.18||t>=.752)return;
 const part=(x,y,turn,alpha,empty)=>{
  c.save();c.translate(x,y);c.scale(d,1);c.rotate(turn);c.globalAlpha*=alpha;
  if(patch){
   const img=cropSprite('weapons',w.sprite,0,e.look?.finish),[sx,sy,sw,sh]=patch;
   const width=sw*p.width,height=sh*p.height;
   c.drawImage(img,sx*img.width,sy*img.height,sw*img.width,sh*img.height,-width/2,-height/2,width,height);
  }else if(heavy||w.kind==='shotgun')drawSprite(c,'siege-effects',0,0,h*.038,h*(heavy?.27:.16),h*(heavy?.092:.068));
  else{
   const image=cropSprite('loot',4);
   c.drawImage(image,image.width*.525,0,image.width*.475,image.height,
    -h*.055,-h*.094,h*.11,h*.188);
   if(cell&&!empty)light(c,0,-h*.04,h*.14,'#59cbff',.83);
  }
  c.restore();
 };
 const fall=(t-.18)/.41;
 if(fall<1&&!heavy)part(seat.x-d*h*.24*fall,seat.y+h*(.08*fall+.54*fall*fall),
  -(1-fall)*.45+fall*4.6,Math.min(1,(1-fall)*2),true);
 if(t>=.43){
  const u=Math.min(1,(t-.43)/.32),shine=Math.sin(Math.PI*u);
  part(wrist.x,wrist.y,heavy?-.85+.64*u:-.51*shine-.45*u,Math.min(1,u*5),false);
 }
 if(t>=.69)light(c,seat.x,seat.y,h*.13,cell?'#82daff':'#ffe6a3',.5*Math.sin(Math.PI*(t-.69)/.12));
}

export function drawHeldWeapon(c,e,weapon,p=weaponPose(e,weapon,undefined,true)){
 const v=weapon.visual,image=cropSprite('weapons',weapon.sprite,0,e.look?.finish);if(!image)return p;
 c.save();c.translate(p.grip.x,p.grip.y);c.rotate(p.angle);c.scale(1,p.facing);
 const patch=PANELS[weapon.id];
 if(patch&&p.transfer?.t>=.18&&p.transfer.t<.752){
  const [x,y,w,h]=patch;
  c.beginPath();c.rect(-p.width,-p.height,p.width*2,p.height*2);
  c.rect((x-v.gx)*p.width,(y-v.gy)*p.height,w*p.width,h*p.height);
  c.clip('evenodd');
 }
 c.drawImage(image,-p.width*v.gx,-p.height*v.gy,p.width,p.height);c.restore();
 if(p.transfer){transferArt(c,e,weapon,p);return p;}
 if(e.draw)return p;
 const signature=firingProfile(weapon);
 if(e.type==='player'&&e.flash>0&&signature.color&&weapon.kind!=='melee'){
  const hot=e.perk==='hot',energy=Math.min(1,e.flash/signature.flash);
  light(c,p.muzzle.x,p.muzzle.y,e.h*(hot?.4:.27),signature.color,energy*(hot?.87:.59));
  if(weapon.kind==='shell'||hot)puff(c,'flame',p.muzzle.x,p.muzzle.y,hot?55:81,hot?18:31,p.angle,energy);
 }
 followThrough(c,e,weapon,p);
 if(!['melee','drill'].includes(weapon.kind))muzzleFlash(c,p.muzzle.x,p.muzzle.y,p.angle,e.role==='flamer'?'flame':weapon.kind,e.flash,1,e.type==='player'?firingProfile(weapon).flash:.09);
 if(weapon.kind==='rocket'&&e.flash>0){const rear=p.fromGrip(-p.width*.35);muzzleFlash(c,rear.x,rear.y,p.angle+Math.PI,'flame',e.flash*.55,.45);}
 if(weapon.kind==='drill'&&e.flash>0){c.save();c.translate(p.muzzle.x,p.muzzle.y);c.rotate(p.angle);c.strokeStyle='#c9d0bc';c.lineWidth=1.5;for(let j=0;j<3;j++){c.beginPath();for(let i=0;i<15;i++){const x=i-15,y=Math.sin(i*.7+(e.shotAge||0)*95+j*2.1)*(15-i)*.38;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}c.restore();}
 return p;
}
export function drawInfantry(c,e,weapon,row=0,time=0,deadAge=null,reduced=false){
 if(deadAge!==null){drawInfantryDeath(c,e,row,time);return;}
 const bob=Math.sin(time*2+e.id)*.5;
 const atlas=e.rigAtlas||'infantry-rig',index=e.crouch||e.role==='raider'&&!e.boostTime?3:0;
 const meta=frameFor(atlas,row*6+index);if(!meta)return;
 const b=meta.bounds,scale=e.h/art[atlas+'Bounds'].rowReferenceHeight[row],w=(b[2]-b[0])*scale,h=(b[3]-b[1])*scale;
 const shoulder={x:e.x+e.facing*(meta.shoulder.x-(b[0]+b[2])/2)*scale,y:e.y+(meta.shoulder.y-b[3])*scale-bob};
 const p=weaponPose(e,weapon,undefined,true);
 const k=reduced||e.roll?0:reaction(e,time);
 const pose=index===0&&!e.air&&(k||e.running>0||e.grounded===false||e.landing>0||e.type==='player')?
  stridePose(e,0,k*(e.flinch?.blast?.085:.045)):null;
 if(pose&&k)pose.lean+=k*e.flinch.dir*e.facing*.205;
 if(pose&&e.type==='player'){
  pose.lean+=Math.min(0,Math.sin(e.aim||0))*.31*(1-p.cradle)+p.cradle*.163;
  if(!reduced&&!e.roll)pose.lean-=p.lift*(firingProfile(weapon).push||0)*.93;
 }
 if(pose){
  const dx=(shoulder.x-e.x)*e.facing,dy=(meta.shoulder.y-b[1])*scale-.605*h;
  shoulder.x=e.x+e.facing*(dx*Math.cos(pose.lean)-dy*Math.sin(pose.lean));
  shoulder.y=e.y+pose.y*h+dx*Math.sin(pose.lean)+dy*Math.cos(pose.lean);
 }
 const body=()=>pose?drawStride(c,cropSprite(atlas,row*6,0,e.look?.outfit),e,pose,w,h):drawSprite(c,atlas,row*6+index,e.x,e.y-bob,w,h,e.facing<0,0,1,e.look?.outfit);
 if(!p.transfer&&weapon.kind==='shotgun'&&(e.shotAge||0)>.1&&(e.shotAge||0)<.38){const pump=Math.sin((e.shotAge-.1)/.28*Math.PI)*e.h*.09;p.support.x-=p.axis.x*pump;p.support.y-=p.axis.y*pump;}const s2={x:shoulder.x+e.facing*e.h*.06,y:shoulder.y+2};
 if(e.roll){
  p.grip={x:e.x+e.facing*e.h*.19,y:e.y-e.h*.31};
  p.support={x:p.grip.x+e.facing*6,y:p.grip.y-7};
 }
 if(e.planting){const reach=1-e.planting.timer/.9;p.grip={x:e.x+e.facing*e.h*(.2+reach*.16),y:e.y-e.h*(.25-reach*.1)};p.support={x:p.grip.x+e.facing*8,y:p.grip.y+3};}
 c.save();
 if(e.role==='raider'){
  const power=e.boostTime>0?1.5:1,jetX=e.x-e.facing*e.h*.31,jetY=e.y-e.h*(index===3?.28:.48);
  muzzleFlash(c,jetX,jetY,Math.PI/2,'flame',.04+Math.sin(time*55)*.012,.45*power);
  muzzleFlash(c,jetX+e.facing*9,jetY+1,Math.PI/2,'flame',.04+Math.cos(time*52)*.012,.33*power);
 }
 c.save();c.globalAlpha*=.89;arm(c,row,s2,p.support,e.h,e.facing,atlas,e.look?.outfit);c.restore();
 // Heavy weapons rest on the far shoulder, leaving the face visible as
 // the commando tracks a target overhead. The trigger arm stays in front.
 const shoulderFire=e.type==='player'&&!['melee','drill','pistol'].includes(weapon.kind);
 if(!shoulderFire)body();
 if(e.planting){
  const pack=sapperPack(e);if(pack)drawSprite(c,'enemy-reinforcements',18,pack.x,pack.y+9,29,18);
 }
 else if(!e.roll)drawHeldWeapon(c,e,weapon,p);
 if(shoulderFire)body();
 arm(c,row,shoulder,p.grip,e.h,e.facing,atlas,e.look?.outfit);
 if(e.guard)drawSprite(c,'fortifications',7,e.x+e.facing*e.w*.47,e.y-3,e.h*.42,e.h*.75,e.facing<0);
 if(e.hurt>0){c.save();c.globalAlpha=(e.type==='player'?.55:.25)*Math.min(1,e.hurt/(e.type==='player'?.2:.14));c.globalCompositeOperation='screen';body();c.restore();}
 c.restore();
}

export function drawInfantryDeath(c,e,row,time){
 const d=e.death;if(!d)return;
 const age=time-e.deadAt,frame=deathFrame(e,time);
 const impact=d.landedAt!=null?Math.min(.46,time-d.landedAt):0;
 if(impact){
  const dust=Math.sin(impact/.46*Math.PI);
  c.save();c.globalAlpha*=.22*dust;c.fillStyle='#c9bc9d';
  for(const side of [-1,1]){
   c.beginPath();c.ellipse(d.x+side*impact*80,d.y-3-impact*9,7+impact*34,4+impact*8,side*-.26,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
 // The generated sheet has six complete identities. Keep the original rig for the
 // hooded grenadier and medic so a death never changes the character's uniform.
 const atlasRow=e.rigAtlas?null:row===7?6:row<5?row:null;
 c.save();c.globalAlpha*=cap(6-age,0,1);
 if(atlasRow!==null&&art['infantry-deaths']){
  const index=atlasRow*5+frame,b=frameFor('infantry-deaths',index).bounds;
  const scale=e.h/art['infantry-deathsBounds'].rowReferenceHeight[atlasRow];
  c.save();c.translate(d.x,d.y);
  const settle=Math.sin(impact*28)*Math.exp(-impact*9);
  c.rotate(d.angle+d.dir*settle*.15);
  const cell=cropSprite('infantry-deaths',index,0,e.look?.outfit);
  drawCell(c,fallen(cell,age>1),0,0,(b[2]-b[0])*scale,(b[3]-b[1])*scale,e.facing<0);c.restore();
 }else drawArticulatedDeath(c,e,row,time);
 if(d.kind==='electric'&&age<.4){
  c.strokeStyle='#b4f1ff';c.lineWidth=1.7;c.shadowColor='#43b8ff';c.shadowBlur=8;c.beginPath();
  for(let i=0;i<9;i++){const x=d.x+(i%2?-1:1)*(8+Math.sin(age*91+i)*8),y=d.y-e.h*.12-i*e.h*.09;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
 }
 c.restore();
}

// Bend separately at the hips and shoulders for identities without a matching
// death sheet. These are pieces of the existing painted sprite, never a new silhouette.
export function drawArticulatedDeath(c,e,row,time,legacy=false){
 const d=e.death;if(!d)return;const age=time-e.deadAt,t=cap((age-.08)/.48,0,1),fall=t*t*(3-2*t);
 const atlas=e.rigAtlas||'infantry-rig';
 const image=fallen(legacy?cropSprite('enemies',e.enemyRow*4):cropSprite(atlas,row*6,0,e.look?.outfit),age>1);
 if(!image)return;
 const h=e.h,w=h*image.width/image.height,cut=image.height*.59,hipY=-h*(.41*(1-fall)+.13*fall),angle=d.dir*fall*1.49+d.angle;
 c.save();c.translate(d.x,d.y);c.scale(e.facing<0?-1:1,1);
 const localDir=d.dir*e.facing,tilt=angle*e.facing;
 for(let leg=0;leg<2;leg++){
  c.save();c.translate((leg?1:-1)*w*.13,hipY);c.rotate(localDir*fall*(leg?1.4:1.72));
  c.drawImage(image,leg*image.width/2,cut,image.width/2,image.height-cut,-w*.18,-2,w*.5,h*.41+2);c.restore();
 }
 c.save();c.translate(0,hipY);c.rotate(tilt);c.drawImage(image,0,0,image.width,cut,-w/2,-h*.59,w,h*.59);c.restore();
 if(!legacy){
  const shoulder={x:Math.sin(tilt)*h*.38,y:hipY-Math.cos(tilt)*h*.38};
  arm(c,row,{x:shoulder.x-w*.09,y:shoulder.y},{x:shoulder.x-localDir*h*.17,y:-h*.08-(1-fall)*h*.12},h,1,atlas,e.look?.outfit,age>1);
  arm(c,row,shoulder,{x:shoulder.x+localDir*h*.12,y:-h*.055-(1-fall)*h*.16},h,1,atlas,e.look?.outfit,age>1);
 }
 c.restore();
}
