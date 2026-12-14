import {handlingSpeed} from './streaks.js';

// Loaded rounds are part of the existing ammunition pool. Holstering or
// picking up ammo never duplicates rounds. Sidearms retain unlimited reserve.
const sizes={
 barreti:12,cult:15,defender:16,desert:10,sg200:32,stingfire:35,catcher:40,
 mk150:45,avenger:64,poncho:6,pa4514:8,double:2,nayberg:4,maisto:4,
 alx:10,moonshadow:8,dragon:5,marrugo:6,dominator:6,lester:50,precision:20,terminator:54
};
const reloads={pistol:.56,rifle:.82,shotgun:.78,rocket:1.03,shell:1.17,hybrid:1.01,grenade:.92,electric:.81};
const specific={double:.51,precision:.7,lester:1.1,sg200:.66,stingfire:.74};
export const capacity=w=>sizes[w.id]??Infinity;
export function loaded(g,w=g.weapon){
 return Math.max(0,Math.min(capacity(w),g.rounds[w.id]??Infinity,g.ammo[w.id]??Infinity));
}
export function chamber(g,w){
 if(Number.isFinite(capacity(w)))g.rounds[w.id]=Math.min(capacity(w),g.ammo[w.id]??0);
}
export function readyWeapons(g){
 g.rounds={};
 g.player.reload=g.player.draw=g.player.discard=null;
 g.player.lastWeapon=null;g.player.lens=0;g.player.perk=null;
 chamber(g,g.weapon);
}
export function beginReload(g,manual=true){
 const p=g.player,w=g.weapon,count=loaded(g,w);
 if(!p.alive||g.phase!=='playing'||g.stage==='entrance'||p.reload||p.draw||
   !Number.isFinite(capacity(w))||count>=capacity(w)||count>=g.ammo[w.id])return false;
 const duration=(specific[w.id]??reloads[w.kind]??.8)/handlingSpeed(g);
 p.reload={id:w.id,age:0,duration,manual};
 g.emit('reload',{id:w.id,kind:w.kind,duration});
 return true;
}
export function drawWeapon(g,slot){
 if(!g.loadout[slot]||slot===g.weaponSlot)return false;
 const p=g.player;
 p.reload=p.discard=null;p.lastWeapon=p.perk=null;p.lens=0;g.weaponSlot=slot;
 const w=g.weapon;
 const time=w.kind==='melee'?0:w.kind==='pistol'?.11:w.kind==='rifle'?.17:.22;
 p.draw=time?{id:w.id,duration:time/handlingSpeed(g),age:0}:null;
 p.recoil=p.flash=0;p.shotAge=10;
 g.emit('switch');return true;
}
export function updateHandling(g,dt){
 const p=g.player;
 if(p.draw){
  p.draw.age+=dt;
  if(p.draw.age>=p.draw.duration)p.draw=null;
 }
 if(p.reload){
  const a=p.reload;
  if(a.id!==g.weapon.id){p.reload=null;return;}
  a.age+=dt;
  if(a.age>=a.duration){
   chamber(g,g.weapon);p.reload=null;
   g.emit('loaded',{id:a.id});
  }
 }
 if(!p.draw&&!p.reload&&loaded(g)===0&&g.ammo[g.weapon.id]>0)beginReload(g,false);
}
export function spendRound(g,w){
 const remaining=loaded(g,w);
 if(remaining<=0){if(w.id===g.weapon.id)beginReload(g,false);return false;}
 if(Number.isFinite(remaining))g.rounds[w.id]=remaining-1;
 if(Number.isFinite(g.ammo[w.id]))g.ammo[w.id]--;
 return true;
}

// Hold once to discard the specific gun equipped on key-down. Swapping,
// pausing, releasing early or going down never drops a different gun.
export const DISCARD_TIME=.48;
export function updateDiscard(g,down,dt){
 const p=g.player;
 if(!down){p.discard=null;g.discardHeld=false;return;}
 if(!g.discardHeld){
  g.discardHeld=true;
  if(g.weaponSlot<2){g.toast('STANDARD ISSUE');return;}
  p.discard={id:g.weapon.id,age:0};
 }
 const a=p.discard;
 if(!a)return;
 if(a.id!==g.weapon.id||g.weaponSlot<2||!p.alive||g.stage==='entrance'){
  p.discard=null;return;
 }
 a.age+=dt;
 if(a.age<DISCARD_TIME)return;
 const x=p.x+p.facing*28,id=a.id;
 g.pickups.push({type:'weapon',weapon:id,x,y:g.ground(x,p.lane)-22,lane:p.lane,
   discarded:true,ammo:g.ammo[id],rounds:loaded(g),life:40,delay:.4});
 g.loadout[g.weaponSlot]=null;delete g.ammo[id];delete g.rounds[id];
 const next=g.loadout.findIndex((w,i)=>i>=2&&w&&g.ammo[w]>0);
 drawWeapon(g,next>=2?next:1);
 g.discovery=null;g.stats.discards++;g.emit('discard');
}
