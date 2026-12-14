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

export function stridePose(e,lunge=0,dip=0){
 const phase=e.stride||0,run=e.running||0,air=e.grounded===false;
 const rise=clamp(.5-(e.vy||0)/950,0,1);
 const load=Math.sin(Math.PI*(e.landing||0)/.16);
 const y=air?-.377:(e.melee?-.446:-.397)+.035*run*Math.cos((phase-.17)*4*Math.PI)+.047*load+dip;
 const lean=(air?.055:run*(e.sprint?.24:.105))*Math.sign(e.vx*e.facing||1)-(e.recoil||0)*.049;
 const legs=[1,-1].map(side=>{
  const hip={x:side*.058+lunge,y};
  const ankle=foot((phase+(side===1?.5:0))%1,side,run,air,rise);
  if(e.tuck){
   const t=e.tuck;
   hip.y+=.11*t;
   ankle.x+=(side*.065+.045-ankle.x)*t;
   ankle.y+=(-.145-ankle.y)*t;
  }
  const dx=ankle.x-hip.x,dy=ankle.y-hip.y,d=Math.hypot(dx,dy);
  // Two equal bones with a forward-facing knee. Clamp at full extension.
  const length=e.melee?.215:.187;
  const bend=Math.sqrt(Math.max(0,length**2-d*d/4))/Math.max(.01,d);
  const knee={x:hip.x+dx/2+dy*bend,y:y+dy/2-dx*bend};
  return {hip,knee,ankle,side};
 });
 return {legs,y:y+(e.tuck||0)*.11,lean:lean+(e.tuck||0)*.53,lunge};
}

// Round the joints once, in atlas space. Adjacent pieces overlap beneath
// the knee pad and belt, and each boot rotates independently at the ankle.
const pieces=new WeakMap();
function split(image,center){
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
 const melee=center!==.5;
 const result={torso:cut(0,0,1,melee?.572:.621,.085)};
 for(const side of [-1,1]){
  const x=side===1?center:0;
  result[side]=melee?{
   thigh:cut(x,.505,center,.264,.125),
   shin:cut(x,.678,center,.234,.109),
   boot:cut(x,.878,center,.122,.041)
  }:{thigh:cut(x,.56,center,.247,.101),shin:cut(x,.709,center,.201,.08),boot:cut(x,.84,center,.16,.038)};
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
 // On the swordsman atlas the blade extends well past the lead foot.
 // The other infantry sheets are centered on the belt buckle.
 const center=e.melee?[65/215,67/144,64/137][e.enemyRow-2]:.5;
 const parts=split(image,center),iw=image.width*center*2,ih=image.height;
 c.save();c.translate(e.x,e.y);c.scale(e.facing*h,h);
 if(e.melee){
  c.fillStyle=['#211e26','#dbc6ba','#281f20'][e.enemyRow-2];c.beginPath();
  c.ellipse(pose.lunge||0,pose.y,.131,.073,0,0,Math.PI*2);c.fill();
 }
 for(const {hip,knee,ankle,side} of pose.legs){
  if(e.melee){
   c.fillStyle=e.enemyRow===3?'#975435':'#211e26';
   c.beginPath();c.arc(ankle.x-side*.017,ankle.y-.031,.039,0,Math.PI*2);c.fill();
  }
  const {thigh,shin,boot}=parts[side];
  const ax=iw*(.5+side*(e.melee?.30:.282)),kx=iw*(.5+side*(e.melee?.235:.214));
  const ky=ih*(e.melee?.724:.758),ay=ih*(e.melee?.94:.924);
  c.save();c.translate(ankle.x,ankle.y);
  const lift=clamp((-ankle.y-.076)/.13,0,1);
  c.rotate(lift*(.39-ankle.x*1.6));
  c.drawImage(boot.canvas,(boot.x-ax)/ih,e.melee?-.071:-.084,boot.canvas.width/ih,e.melee?.147:.16);
  c.restore();
  bone(c,shin,kx,ky,ax,ay,knee,ankle,ih);
  bone(c,thigh,iw*(.5+side*.119),ih*(e.melee?.552:.605),kx,ky,hip,knee,ih);
 }
 c.translate(pose.lunge||0,pose.y);c.rotate(pose.lean);
 c.drawImage(parts.torso.canvas,-w/h*center,e.melee?-.526:-.605,w/h,e.melee?.572:.621);
 c.restore();
}
