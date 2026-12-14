import {avoidFinisher} from './counters.js';
// Contact times drive the pose, collision and sound together. Only the
// unarmed master can switch from a palm strike to a ranged charge.
export const moves={
 lunge:   {beats:[.56],scale:[1.2],end:.86,step:106},
 crosscut:{beats:[.34,.76],scale:[.7,.86],end:1.03},
 flurry:  {beats:[.22,.43,.8],scale:[.5,.5,1],end:1.06},
 palm:    {beats:[.33],scale:[1],end:.61},
 energy:  {beats:[1.08],lock:.76,end:1.49}
};
export function ease(t){
 t=Math.max(0,Math.min(1,t));
 return t*t*(3-2*t);
}

// The renderer puts both palms around this same point. The master's
// shoulders settle back, then drive forward over the last 0.16 seconds.
export function energyFocus(e,age=e.attack.age){
 const launch=moves.energy.beats[0],a=e.attack.angle;
 const push=ease((age-launch+.16)/.16);
 const draw=ease(age/.34)*(1-push);
 const length=e.h*(.31-.115*draw+.235*push);
 return {x:e.x+e.facing*e.h*.13+length*Math.cos(a),
         y:e.y-e.h*(.62-.075*draw)+length*Math.sin(a)};
}

function energyAim(e,p){
 const dx=p.x-e.x-e.facing*e.h*.13,dy=p.y-p.h*.52-(e.y-e.h*.62);
 return Math.atan2(dy,dx);
}
function release(g,e){
 const a=e.attack,origin=energyFocus(e,moves.energy.beats[0]);
 g.addBullet({...origin,angle:a.angle,speed:405,range:690,team:e.team,lane:e.lane,
  kind:'spiritBall',casterId:e.id,shooter:'unit',r:12,damage:e.damage*1.32*g.difficulty.damage});
 g.soundAt('energyLaunch',e);
 e.chargeCooldown=3.5;
}
export function breakEnergy(g,b){
 g.impacts.push({x:b.x,y:b.y,kind:b.kind,age:0,dir:Math.sign(b.vx)});
 g.soundAt('energyBreak',b);
}

function strike(g,e,move){
 const {target,beat,kind}=e.attack;
 const finish=beat===move.beats.length-1;
 g.soundAt('fighterStrike',e,{kind,finish});
 if(finish&&avoidFinisher(g,e,target,kind))return;
 if(!g.canEngage(e,target)||(target.x-e.x)*e.facing<-target.w*.3)return;
 const dealt=g.hit(target,e.damage*g.difficulty.damage*move.scale[beat],
  {team:e.team,shooter:'unit',kind:'melee',vx:e.facing,lane:e.lane});
 if(dealt>0&&target.type==='player'&&finish&&(kind==='flurry'||kind==='palm')){
  target.push=e.facing*(kind==='flurry'?235:165);
 }
 g.spark(target.x,target.y-target.h*.55,kind==='palm'?'#aff4ff':'#ffdca0',6);
}

export function updateFighter(g,e,targets,dt){
 e.chargeCooldown=Math.max(0,(e.chargeCooldown||0)-dt);
 const p=g.player;
 if(!e.attack){
  const distance=Math.abs(p.x-e.x);
  if(e.melee==='palm'&&p.alive&&p.lane===e.lane&&distance>=135&&distance<=560&&
     e.chargeCooldown===0&&e.cooldown<=0&&targets.includes(p)){
   e.facing=Math.sign(p.x-e.x);
   e.attack={kind:'energy',age:0,beat:0,angle:energyAim(e,p)};
   g.soundAt('energyGather',e,{duration:moves.energy.beats[0]});
   return;
  }
  const step=moves[e.melee].step||0;
  let target=null,nearest=Infinity;
  for(const t of targets){
   if(t.type==='hazard'||!g.canEngage(e,t,step))continue;
   const d=Math.abs(t.x-e.x);
   if(d<nearest){nearest=d;target=t;}
  }
  if(!target){
   if(e.frozenUntil>g.time)return;
   e.facing=e.team;e.vx=e.speed*e.facing;e.x+=e.vx*dt;e.y=g.ground(e.x,e.lane);
   if(e.x<-140)e.hp=0;
   return;
  }
  e.facing=target.x>=e.x?1:-1;
  if(e.cooldown<=0){
   const travel=Math.min(step,Math.max(0,nearest-target.w*.35-34));
   e.attack={kind:e.melee,age:0,beat:0,target,travel,start:e.x};
  }
  return;
 }
 const a=e.attack,move=moves[a.kind];
 a.age+=dt;
 if(a.kind==='energy'&&!a.beat){
  if(!p.alive||p.lane!==e.lane){
   e.attack=null;e.cooldown=.35;return;
  }
  if(a.age<move.lock&&(p.x-e.x)*e.facing>70)a.angle=energyAim(e,p);
 }
 if(a.travel){
  const distance=a.travel*ease((a.age-move.beats[0]+.18)/.18);
  const x=a.start+e.facing*distance;
  e.vx=dt?(x-e.x)/dt:0;e.x=x;e.y=g.ground(x,e.lane);
 }
 if(a.beat<move.beats.length&&a.age>=move.beats[a.beat]){
  if(a.kind==='energy')release(g,e);
  else strike(g,e,move);
  a.beat++;
 }
 if(a.age>=move.end){e.attack=null;e.cooldown=e.rate;}
}
