import {RARE} from './weapon-styles.js';
import {loaded} from './handling.js';

export const FOCUS_TIME=.42;
export function updateFocus(g,dt){
 const p=g.player;
 const active=g.weapon.id==='precision'&&p.crouch&&p.grounded&&!p.roll&&!p.draw&&!p.reload;
 const before=p.lens??0;
 p.lens=active?Math.min(1,before+dt/FOCUS_TIME):0;
 if(p.lens===1&&before<1)g.emit('focusReady');
}

export function weaponReward(g,special){
 const pool=g.mission.loadout.slice(2);
 if(special)return RARE[Math.min(3,g.mission.id)];
 const fresh=id=>!g.loadout.includes(id)&&!g.pickups.some(p=>p.type==='weapon'&&p.weapon===id);
 // Leave the first few caches dependable. Later, stagger a rare find about
 // every seven drops, independently of combat accuracy and enemy AI.
 const cycle=Math.floor(g.weaponDrops/7);
 const seed=(Math.imul(g.lootSeed+cycle,1664525)+1013904223)>>>0;
 if(g.weaponDrops%7===3+(seed%4)){
  const choices=RARE.slice(0,Math.min(4,g.mission.id+1));
  const preferred=choices.filter(fresh);
  const eligible=preferred.length?preferred:choices;
  return eligible[(seed>>>8)%eligible.length];
 }
 return pool.find(fresh)||pool[g.weaponDrops%pool.length];
}

// Called once per trigger, after the shot was paid for. No bonus is
// granted by scrolling, dropping, or topping up a partially used clip.
export function trigger(g,w){
 const p=g.player,now=g.time,id=w.id;
 const n=p.lastWeapon===id&&now-p.firedAt<=Math.max(w.rate*1.65,.21)?p.runLength+1:1;
 p.lastWeapon=id;p.runLength=n;p.firedAt=now;
 const serial=g.triggers[id]=(g.triggers[id]||0)+1;
 let spread=g.playerSpread(w),pierce=w.pierce||0,range=w.range,damage=w.damage,
  splash=w.splash||0,structure=w.structure,perk=null;
 switch(id){
  case 'barreti':if(!loaded(g,w)){perk='last';damage*=2;}break;
  case 'cult':if(serial%3===0){pierce=2;perk='third';}break;
  case 'desert':pierce=2;break;
  case 'stingfire':if(serial%4===0){splash=57;structure=.33;perk='sting';}break;
  case 'nayberg':structure=.92;break;
  case 'avenger':if(n<=6)p.cooldown*=1.59-.089*n;break;
  case 'double':if(loaded(g,w)===0){spread*=.56;perk='narrow';}break;
  case 'lester':
   if(n>=8){perk='hot';spread*=.68;pierce=3;damage*=1.18;structure=.24;}
   break;
  case 'precision':
   if(p.lens>=1){perk='focus';p.lens=0;range+=165;pierce=5;damage*=3.4;structure=.61;}
   break;
  case 'terminator':if(serial%9===0)perk='emp';break;
 }
 p.perk=perk;
 if(perk==='focus'||perk==='emp'||perk==='hot'&&n===8)g.stats.specialShots++;
 return {damage,range,pierce,spread,splash,perk,structure};
}

export function onContact(g,e,shot){
 if(shot.shooter!=='player'||e.hp<=0||e.type==='boss'||e.type==='player')return;
 const infantry=e.type==='unit'&&e.sprite<0&&!e.air;
 const near=Math.abs(g.player.x-e.x)<235;
 if(shot.perk==='empBurst'&&(e.sprite>=2||e.type==='turret'||e.type==='base')){
  e.stunUntil=Math.max(g.time+.85,e.stunUntil||0);
  e.blackoutUntil=g.time+.85;
  return;
 }
 if(!infantry||e.recoverBy>g.time)return;
 let hold=0;
 if(shot.weapon==='catcher'&&Math.abs(e.vx)>0)hold=.38;
 if(shot.weapon==='defender'&&near)hold=.24;
 if(shot.weapon==='pa4514'&&near)hold=.29;
 if(shot.weapon==='maisto')hold=.33;
 if(shot.perk==='pulse')hold=.48;
 if(hold){
  e.stunUntil=Math.max(e.stunUntil||0,g.time+hold);
  e.recoverBy=g.time+hold+1.15;
 }
}

export function drillContact(g,p,touched){
 p.drillHits=touched&&p.runLength>1?(p.drillHits||0)+1:touched?1:0;
 if(p.drillHits<6)return;
 p.drillHits=0;p.perk='pulse';g.stats.specialShots++;
 const x=p.x+p.facing*70,y=p.y-9;
 g.impacts.push({x,y,kind:'pulse',life:.42,age:0});
 for(const e of g.entities){
  if(e.team>0||e.hp<=0||e.lane!==p.lane||e.air||Math.abs(e.x-x)>162+e.w*.35)continue;
  g.hit(e,185,{team:1,kind:'drill',weapon:'driller',perk:'pulse',structure:.91,shooter:'player',x,y});
 }
 g.emit('aftershock');g.screenShake=Math.max(g.screenShake,2.1);
}
