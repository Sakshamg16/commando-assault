import {WORLD_WIDTH,DOUBLE_TAP_WINDOW} from './data.js';

export const ROLL_TIME=.42,ROLL_RECOVERY=1.6;
export const BONUS_TIME=2.15,SLOW_TIME=.43;
export const focusDamage=g=>g.player.focusUntil>g.time?1.36:1;
export const evading=p=>!!p.roll&&p.roll.age>=.03&&p.roll.age<=.32;
const danger=new Set(['spiritBall','frost','ram','iceShard','melee','sniper','rocket','grenade','bomb','cannon','mine','satchel','ember','flame','charge','orb','plasma']);
const threatening=shot=>shot.shooter==='boss'||shot.shooter==='hazard'||shot.splash>0||danger.has(shot.kind);

export function directionTap(last,dir,now){
 if(last?.dir===dir&&now>last.time&&now-last.time<=DOUBLE_TAP_WINDOW)return {queued:dir,last:null};
 return {queued:0,last:{dir,time:now}};
}

export function secured(g){
 const p=g.player;
 if(g.arenaLeft||!p.grounded||p.frozenUntil>g.time||p.crouch)return false;
 let limit=WORLD_WIDTH;
 for(const e of g.entities){
  if(e.team>=0||e.hp<=0||e.lane!==p.lane)continue;
  if(e.type==='base'||e.type==='turret')limit=Math.min(limit,e.x-e.range-55);
  if(Math.abs(e.x-p.x)<(e.type==='boss'?e.range+85:345))return false;
 }
 return p.x<limit;
}

export function startMotion(g,p,input,dt){
 p.rollCooldown=Math.max(0,(p.rollCooldown||0)-dt);
 if(!p.roll&&p.rollCooldown<=0&&input.roll&&p.grounded&&!(p.frozenUntil>g.time)){
  p.roll={age:0,dir:Math.sign(input.roll)};
  p.rollCooldown=ROLL_RECOVERY;p.push=0;p.flash=0;p.hurt=0;p.hitReaction=null;
  g.emit('roll');g.stats.rolls++;
 }
 if(p.roll){
  p.roll.age+=dt;
  if(p.roll.age>=ROLL_TIME){p.roll=null;p.landing=.16;}
 }
 p.crouch=!!input.down&&p.grounded&&!p.roll;
 p.sprint=!!input.sprint&&!!(input.left!==input.right)&&!p.roll&&!input.fire&&!input.jump&&secured(g);
}
export function rollSpeed(p){
 return p.roll.dir*(225+335*Math.sin(Math.PI*p.roll.age/ROLL_TIME));
}

export function perfectDodge(g,shot){
 const p=g.player;
 if(!p.alive||p.invulnerable>0||p.focusUntil>g.time||!threatening(shot))return false;
 p.focusUntil=g.time+BONUS_TIME;g.slowRemaining=SLOW_TIME;
 g.stats.perfectDodges++;g.emit('perfectDodge');
 g.spark(p.x,p.y-26,'#a9fffb',7);
 return true;
}
export function rollThrough(g,shot){
 if(!evading(g.player))return false;
 if(g.player.roll.age<=.165)perfectDodge(g,shot);
 return true;
}

// A narrowly missed projectile must actually pass the commando on their
// front and clear their head or boots. Splash hits resolve before this check.
export function nearMiss(g,b){
 const p=g.player;
 if(!p.alive||p.roll||b.team>=0||b.splash||b.lane!==p.lane||!threatening(b)||
    (p.x-b.px)*(p.x-b.x)>0||b.px===b.x||b.dodged||p.climbing)return;
 const y=b.py+(b.y-b.py)*(p.x-b.px)/(b.x-b.px);
 const radius=b.kind==='spiritBall'?b.r:0;
 const margin=p.crouch?p.y-p.h*.74-y-radius:!p.grounded?y-radius-p.y:Infinity;
 if(margin>0&&margin<=18)b.dodged=perfectDodge(g,b);
}

export function motionClock(g,dt){
 if(!g.slowRemaining)return dt;
 const slow=Math.min(g.slowRemaining,dt);
 g.slowRemaining-=slow;
 return dt-slow*.62;
}

export function drawRoll(c,p,reduced){
 if(!p.roll)return p;
 const u=p.roll.age/ROLL_TIME,t=Math.min(1,u*5,(1-u)*5);
 const dir=p.roll.dir;
 const angle=dir*(2*Math.PI*(u-Math.sin(2*Math.PI*u)*.068));
 // Keep the rolling contact point on the ground as it travels from boots
 // to shoulder to back. Smooth measured offsets across the painted pose.
 const contact=[0,0,0,0,-.03,.115,.145,.04,-.075,-.176,-.172,-.086,-.022,0,0];
 const frame=Math.min(13,Math.floor(u*14)),k=u*14-frame;
 const y=contact[frame]+(contact[frame+1]-contact[frame])*k*k*(3-2*k);
 const height=p.h*(.5-.14*t+(reduced?-.08*t:y));
 if(!reduced){
  c.save();c.translate(p.x,p.y-height);
  c.globalAlpha*=t*.59;c.strokeStyle='#e1edcd';c.lineWidth=1.5;
  for(let i=0;i<3;i++){
   c.beginPath();c.moveTo(-dir*(52+i*11),i*9-8);c.lineTo(-dir*18,i*9-8);c.stroke();
  }
  c.restore();
 }
 c.translate(p.x,p.y-height);
 c.rotate(reduced?.15*dir*t:angle);
 c.translate(-p.x,-p.y+p.h*(.5-.1*t));
 return {...p,facing:dir,tuck:t,running:0,crouch:false,aim:dir>0?0:Math.PI};
}
export function motionHud(r,g){
 const p=g.player,c=r.ctx,active=p.focusUntil>g.time;
 c.save();
 if(active){
  const strength=Math.min(1,(p.focusUntil-g.time)*5);
  const remaining=Math.max(0,g.slowRemaining/SLOW_TIME);
  const glow=c.createRadialGradient(512,350,130,512,350,560);
  glow.addColorStop(0,'#3fa5aa00');glow.addColorStop(1,'#1bd7ef');
  c.globalAlpha=strength*(.095+(r.reducedMotion?0:.29*remaining));
  c.fillStyle=glow;c.fillRect(0,112,1024,536);c.globalAlpha=strength;
  c.fillStyle='#102629e5';c.fillRect(390,596,244,31);
  r.text('PERFECT DODGE   +36% DAMAGE',512,617,14,'#affff0','center',800);
  c.fillStyle='#8cfdf1';c.fillRect(390,625,244*(p.focusUntil-g.time)/BONUS_TIME,2);
 }
 const ready=!(p.rollCooldown>0),fill=ready?1:1-p.rollCooldown/ROLL_RECOVERY;
 c.fillStyle='#121a14';c.fillRect(106,96,147,5);
 c.fillStyle=ready?'#a8dfb9':'#7bb1b3';c.fillRect(106,96,147*fill,5);
 r.text(p.sprint?'SPRINT':ready?'ROLL READY':'ROLL '+p.rollCooldown.toFixed(1),320,102,10,ready?'#b6e7be':'#bdd8db','right',800);
 c.restore();
}
