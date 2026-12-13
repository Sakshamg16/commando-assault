// Joint coordinates are local to the runner, in units of standing height.
// Travel, rather than a timer, drives contact so boots plant even when
// changing speed or backing away while aiming in the opposite direction.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const cycle=1.42;
export function advanceStride(e,distance,dt){
 const walking=e.grounded!==false&&!e.air&&!e.crouch&&Math.abs(distance)>.02;
 if(walking)e.stride=((e.stride??0)+distance*e.facing/(cycle*e.h)+1)%1;
 e.running=clamp((e.running||0)+(walking?1:-1)*dt*10,0,1);
 e.landing=Math.max(0,(e.landing||0)-dt);
}

function foot(phase,side,run,air,rise){
 if(air)return {x:side*(.14+rise*.065),y:side===1?-.11-rise*.115:-.125-rise*.025};
 const support=.38;
 // During stance the foot travels back at exactly the body's forward speed.
 const swing=clamp((phase-support)/(1-support),0,1);
 const x=phase<support?(support/2-phase)*cycle:-support*cycle*.5*Math.cos(swing*Math.PI);
 const lift=.145*Math.sin(swing*Math.PI)**1.5;
 return {x:side*.15*(1-run)+run*x,y:-.076-lift*run};
}

export function stridePose(e){
 const phase=e.stride||0,run=e.running||0,air=e.grounded===false;
 const rise=clamp(.5-(e.vy||0)/950,0,1);
 const load=Math.sin(Math.PI*(e.landing||0)/.16);
 const y=air?-.377:-.397+.035*run*Math.cos((phase-.17)*4*Math.PI)+.047*load;
 const lean=(air?.055:run*.105)*Math.sign(e.vx*e.facing||1)-(e.recoil||0)*.049;
 const legs=[1,-1].map(side=>{
  const hip={x:side*.058,y};
  const ankle=foot((phase+(side===1?.5:0))%1,side,run,air,rise);
  const dx=ankle.x-hip.x,dy=ankle.y-hip.y,d=Math.hypot(dx,dy);
  // Two equal bones with a forward-facing knee. Clamp at full extension.
  const bend=Math.sqrt(Math.max(0,.187**2-d*d/4))/Math.max(.01,d);
  const knee={x:hip.x+dx/2+dy*bend,y:y+dy/2-dx*bend};
  return {hip,knee,ankle,side};
 });
 return {legs,y,lean};
}

// Round the joints once, in atlas space. Adjacent pieces overlap beneath
// the knee pad and belt, and each boot rotates independently at the ankle.
const pieces=new WeakMap();
function split(image){
 if(pieces.has(image))return pieces.get(image);
 const w=image.width,h=image.height;
 function cut(left,top,width,height,radius){
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*width);canvas.height=Math.ceil(h*height);
  const c=canvas.getContext('2d');
  c.beginPath();c.roundRect(0,0,canvas.width,canvas.height,h*radius);c.clip();
  c.drawImage(image,-left*w,-top*h);
  return {canvas,x:left*w,y:top*h};
 }
 const result={torso:cut(0,0,1,.621,.085)};
 for(const side of [-1,1]){
  const x=side===1?.5:0;
  result[side]={thigh:cut(x,.56,.5,.247,.101),shin:cut(x,.709,.5,.201,.08),boot:cut(x,.84,.5,.16,.038)};
 }
 pieces.set(image,result);return result;
}

function bone(c,piece,ax,ay,bx,by,a,b,h){
 const angle=Math.atan2(b.y-a.y,b.x-a.x)-Math.atan2(by-ay,bx-ax);
 const scale=Math.hypot(b.x-a.x,b.y-a.y)/Math.hypot(bx-ax,by-ay);
 c.save();c.translate(a.x,a.y);c.rotate(angle);
 c.drawImage(piece.canvas,(piece.x-ax)/h,(piece.y-ay)*scale,piece.canvas.width/h,piece.canvas.height*scale);
 c.restore();
}

export function drawStride(c,image,e,pose,w,h){
 const parts=split(image),iw=image.width,ih=image.height;
 c.save();c.translate(e.x,e.y);c.scale(e.facing*h,h);
 for(const {hip,knee,ankle,side} of pose.legs){
  const {thigh,shin,boot}=parts[side];
  const ax=iw*(.5+side*.282),kx=iw*(.5+side*.214);
  c.save();c.translate(ankle.x,ankle.y);
  const lift=clamp((-ankle.y-.076)/.13,0,1);
  c.rotate(lift*(.39-ankle.x*1.6));
  c.drawImage(boot.canvas,(boot.x-ax)/ih,-.084,boot.canvas.width/ih,.16);
  c.restore();
  bone(c,shin,kx,ih*.758,ax,ih*.924,knee,ankle,ih);
  bone(c,thigh,iw*(.5+side*.119),ih*.605,kx,ih*.758,hip,knee,ih);
 }
 c.translate(0,pose.y);c.rotate(pose.lean);
 c.drawImage(parts.torso.canvas,-w/h/2,-.605,w/h,.621);
 c.restore();
}
