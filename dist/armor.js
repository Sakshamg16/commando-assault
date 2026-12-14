import {samuraiPort} from './samurai.js';
import {light} from './element-art.js';

// A plate has its own durability and collision point. No hull damage quota
// depends on which team member fired. The uncovered socket remains a target.
export function plateFor(e){
 const hp=e.type==='base'?640+e.sector*155:[570,740,980,0,0,1250,1460][e.bossIndex];
 return hp?{hp,max:hp,flash:0}:null;
}
export function weakPoint(e){
 if(!e.plating)return null;
 if(e.duel)return samuraiPort(e);
 const hq=e.type==='base',dir=hq?e.team:e.facing;
 const height=hq?.54:[.5,.34,.54,0,0,.49][e.bossIndex];
 return {x:e.x+dir*e.w*(hq?.46:.42),y:e.y-e.h*height,radius:hq?20:Math.max(16,e.h*.096)};
}
export function plateDamage(g,e,amount,shot){
 const plate=e.plating;
 if(!plate)return amount;
 const port=weakPoint(e),aimed=Number.isFinite(shot.x)&&Number.isFinite(shot.y);
 const focused=aimed&&Math.hypot(shot.x-port.x,shot.y-port.y)<=port.radius+.5;
 if(!plate.hp){
  if(!focused||shot.shooter!=='player')return amount;
  if(g.time>=(plate.chimeAt||0)){
   g.soundAt('coreHit',e);plate.chimeAt=g.time+.32;
   g.spark(port.x,port.y,'#aafffb',5);
  }
  plate.flash=g.time+.09;
  return amount*(e.type==='base'?2.35:e.duel?.stage==='recovery'?1:1.45);
 }
 const player=shot.shooter==='player';
 // Center-mass fire wears down the casing slowly. A hit on the bright bolt
 // transfers damage to the entire mounting. Explosions also stress it.
 const wear=amount*(focused?2.6:shot.splash?.52:.29)*(player?1:.22);
 plate.hp=Math.max(0,plate.hp-wear);
 if(focused||!plate.hp){
  plate.flash=g.time+.1;
  g.spark(port.x,port.y,'#abedff',plate.hp?4:15);
 }
 if(!plate.hp){
  plate.broken=g.time;
  if(player)g.stats.platesBroken++;
  g.soundAt('launcherJam',e);
  g.toast('CORE EXPOSED',port.x,port.y-42,'#aaffea');
 }
 return amount*(focused?.72:player?.41:.13);
}

function hex(c,r){
 c.beginPath();
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3;
  c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
 }
 c.closePath();
}
export function drawPlate(c,g,e,reduced){
 const p=e.plating,port=weakPoint(e);
 if(!port||e.hp<=0||e.submerged)return;
 c.save();c.translate(port.x,port.y);
 const r=port.radius,alive=p.hp>0,contact=p.flash>g.time;
 const t=reduced?0:g.time*5;
 // Rolled steel bevel with a ceramic fastener. Struck plates splinter at the
 // fastener, then fall away as two halves to reveal the pulsing core.
 const metal=c.createLinearGradient(0,-r,0,r);
 for(const [i,color] of [[0,'#e8f5f9'],[.28,'#93a5ad'],[.4,'#4a575e'],[.75,'#26383e'],[1,'#65787d']])metal.addColorStop(i,color);
 // Anchor the mounting to the leading edge of the hull, including the
 // recessed fronts of the scorpion and aircraft.
 c.save();c.scale(e.type==='base'?-e.team:-e.facing,1);
 c.strokeStyle='#171d20';c.lineWidth=2;c.fillStyle=metal;
 const span=e.type==='base'?r*1.7:r*2.75;
 c.beginPath();c.moveTo(0,-r*.68);c.lineTo(span,-r*.46);
 c.lineTo(span,r*.58);c.lineTo(0,r*.68);c.closePath();c.fill();c.stroke();
 for(let i=0;i<3;i++){
  c.fillStyle='#29373b';c.fillRect(span-8-i*5,-r*.27,3,r*.52);
 }
 c.restore();
 c.lineWidth=2.7;c.strokeStyle='#20262d';c.fillStyle='#182126';
 hex(c,r*1.08);c.fill();c.stroke();
 const age=g.time-p.broken;
 const glow=contact?'#ffffff':alive?'#ffba52':'#6dffee';
 if(!alive){
  light(c,0,0,r*(1.8+.1*Math.sin(t)),glow,.72);
  c.lineWidth=2;c.strokeStyle=glow;
  for(let i=0;i<3;i++){
   c.beginPath();c.arc(0,0,r*.78,t*.3+i*2.09,t*.3+i*2.09+1.67);c.stroke();
  }
 }
 if(alive||age<.58&&!reduced){
  for(const side of [-1,1]){
   c.save();
   if(!alive){
    c.translate(side*age*85,470*age*age-110*age);c.rotate(side*age*4);c.globalAlpha=1-age/.58;
   }
   hex(c,r);c.clip();c.fillStyle=metal;
   c.fillRect(side<0?-r:0,-r, r,2*r);
   c.fillStyle='#111c22';c.fillRect(side*r*.66-2,-2,4,4);
   if(p.hp<p.max*.65){
    c.strokeStyle='#13232a';c.lineWidth=2;
    c.beginPath();c.moveTo(0,0);c.lineTo(side*r*.33,-side*5);c.lineTo(side*4,-side*11);c.lineTo(side*r*.72,-side*r);c.stroke();
   }
   c.restore();
  }
 }
 c.fillStyle='#142128';hex(c,r*.53);c.fill();
 c.fillStyle=glow;hex(c,r*.35);c.fill();light(c,0,0,r,glow,.47);
 if(alive){
  c.beginPath();c.arc(0,0,r+2,-Math.PI/2,-Math.PI/2+2*Math.PI*p.hp/p.max);
  c.strokeStyle=glow;c.lineWidth=2;c.stroke();
 }
 c.restore();
}
