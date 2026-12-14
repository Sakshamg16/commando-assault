import {evading,perfectDodge} from './movement.js';

export const COUNTERS={
 reflect:'ENERGY RETURNED',lunge:'LUNGE EVADED',crosscut:'SLASH INTERRUPTED',duck:'HOOK DUCKED',
 break:'SHIELD BROKEN',flank:'GUARD FLANKED',medic:'HEAL CANCELLED',freeze:'COOLANT RUPTURE',
 pack:'PACK DETONATED',rider:'CHARGE STOPPED',field:'BARRIER DOWN',slag:'SHELL INTERCEPTED',sniper:'AIM BROKEN'
};
export function counter(g,e,kind,opening=0){
 if(opening){
  e.attack=null;e.stunUntil=g.time+opening;
  e.exposedUntil=e.stunUntil+.42;e.cooldown=Math.max(.4,e.cooldown||0);
 }
 g.stats.counters[kind]=(g.stats.counters[kind]||0)+1;
 if(e.lane!==g.player.lane||Math.abs(e.x-g.player.x)>800)return;
 g.counterCue={kind,until:g.time+1.06};
 g.counterFlashes.push({kind,x:e.x,y:e.y-(e.h||55)*.51,time:g.time});
 g.spark(e.x,e.y-(e.h||55)*.51,kind==='freeze'?'#c0fcff':'#fff0ac',8);
 g.emit('counterSuccess',{kind,offset:e.x-g.player.x});
}

export function avoidFinisher(g,e,target,kind){
 if(target!==g.player||!target.alive||target.lane!==e.lane||target.climbing)return false;
 if(kind==='flurry'&&target.crouch&&Math.abs(target.x-e.x)<e.range+target.w*.4){
  counter(g,e,'duck',1.05);return true;
 }
 if(kind==='lunge'&&(evading(target)||!g.canEngage(e,target)||(target.x-e.x)*e.facing<-target.w*.3)){
  if(evading(target)&&target.roll.age<.17)perfectDodge(g,{kind:'melee'});
  counter(g,e,'lunge',.93);return true;
 }
 return false;
}

export function sapperPack(e){
 if(e.role!=='sapper'||e.packGone||e.hp<=0)return null;
 const u=e.planting?1-e.planting.timer/.9:0;
 return {x:e.x+e.facing*(e.w*.45+u*14),y:e.y-e.h*(e.planting?.43-u*.24:.7),radius:13};
}
export function punish(g,e,shot,amount){
 if(shot.shooter!=='player'||e.team>0)return amount;
 if(e.exposedUntil>g.time)return amount*1.8;
 if(e.attack?.kind==='crosscut'&&e.attack.beat===1&&e.attack.age>=.4&&e.attack.age<.76){
  counter(g,e,'crosscut',1.12);
 }
 if(e.role==='medic'&&e.healing){
  e.healing=null;e.healCooldown=5.5;
  counter(g,e,'medic');
 }
 if(e.role==='marksman'&&e.attack?.shot===0){
  e.attack=null;e.cooldown=1.2;counter(g,e,'sniper');
 }
 if(e.role==='shield'&&e.guard&&shot.vx*e.facing>0){
  e.guard=false;e.shieldBroken=2.6;counter(g,e,'flank',.7);return amount*1.6;
 }
 const pack=sapperPack(e);
 if(pack&&Math.hypot(shot.x-pack.x,shot.y-pack.y)<=pack.radius+.5&&shot.kind!=='mine'){
  e.packGone=true;e.planting=null;e.crouch=false;
  counter(g,e,'pack',.66);
  g.explode(pack.x,pack.y,138,320,1,false,{team:1,shooter:'player',lane:e.lane,kind:'mine',structure:.1});
 }
 return amount;
}

export function parry(g,b){
 const p=g.player;
 if(!p.alive||!p.parryUntil||p.parryUntil<g.time||p.lane!==b.lane||b.team>0||
    b.kind!=='spiritBall'||b.vx*p.parryDir>=0)return false;
 const reach=(b.x-p.x)*p.parryDir;
 if(reach<0||reach>84||Math.abs(b.y-p.y+p.h*(p.crouch?.41:.58))>43)return false;
 const from=g.entities.find(e=>e.id===b.casterId&&e.hp>0&&e.lane===b.lane);
 const angle=from?Math.atan2(from.y-from.h*.55-b.y,from.x-b.x):Math.atan2(-b.vy,-b.vx);
 p.parryUntil=0;
 Object.assign(b,{vx:Math.cos(angle)*685,vy:Math.sin(angle)*685,shooter:'player',team:1,age:0,
  travel:0,range:820,life:1.5,reflected:true,damage:740,hitIds:[],damagedIds:[],trail:[]});
 counter(g,{...p,x:b.x,y:b.y+5,h:10},'reflect');
 return true;
}

export function counterHint(e){
 if(e.attack?.kind==='crosscut'&&e.attack.beat===1)return 'INTERRUPT';
 if(e.attack?.kind==='flurry'&&e.attack.beat>=1)return 'DUCK';
 if(e.attack?.kind==='lunge'&&e.attack.beat===0)return 'EVADE';
 if(e.attack?.kind==='energy'&&!e.attack.beat)return 'V  ·  DEFLECT';
 if(e.healing)return 'STOP HEAL';
 if(e.planting)return 'HIT PACK';
 return null;
}
