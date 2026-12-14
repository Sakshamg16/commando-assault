import {pathToFileURL} from 'node:url';
import {weakPoint} from '../dist/armor.js';
import {launcherOpen,launcherPort} from '../dist/fortification-rig.js';
import {Game} from '../dist/simulation.js';
import {WEAPON_MAP,UNITS,WORLD_WIDTH,FORT_LAYOUT} from '../dist/data.js';

export function playPassiveArmy(mission,{difficulty='regular',seed=91,maxTime=1200}={}){
 const g=new Game(seed).start(mission,difficulty);g.dispatch();const remainingFunds=g.money;
 for(let frame=0;frame<60*maxTime&&g.phase==='playing';frame++)g.update(1/60);
 return {difficulty,army:true,passive:true,remainingFunds,...g.snapshot(),mission:mission+1,lives:g.lives};
}

export function playMission(mission,{difficulty='regular',army=true,seed=91,maxTime=1200,onStep=null,interruptAim='body',evade=true}={}){
 const g=new Game(seed).start(mission,difficulty);let lastDeploy=-10,lastJump=-10,lastFront=0,focusLane=0;const dt=1/60;let samurai;
 const headquarters=g.entities.filter(e=>e.type==='base'&&e.team<0);
 let healthLost=0,lowHealthSeconds=0;
 for(let frame=0;frame<60*maxTime&&g.phase==='playing';frame++){
  const p=g.player;
  const living=g.entities.filter(e=>e.hp>0),allies=living.filter(e=>e.team>0&&e.type==='unit');
  const currentBase=living.find(e=>e.type==='base'&&e.team<0&&e.lane===p.lane);
  if(army&&p.grounded&&g.time-lastFront>18){
   const fronts=living.filter(e=>e.type==='base'&&e.team<0).map(base=>({lane:base.lane,advance:Math.max(0,...allies.filter(e=>e.lane===base.lane&&!e.air).map(e=>e.x))+allies.filter(e=>e.lane===base.lane).length*60}));
   fronts.sort((a,b)=>b.advance-a.advance);focusLane=fronts[0]?.lane||0;lastFront=g.time;
  }
  const bossOnly=g.missionBoss?.hp>0&&!living.some(e=>e.type==='base'&&e.team<0);
  const desiredLane=bossOnly||g.missionBoss?.hp>0?g.missionBoss.lane:!currentBase?(living.find(e=>e.type==='base'&&e.team<0)?.lane||0):army?focusLane:p.lane;
  let enemy=living.filter(e=>e.team<0&&e.lane===p.lane&&Math.abs((e.y-e.h*.5)-(p.y-35))<260).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
  if(army&&g.time-lastDeploy>3){
   let chosen=-1;
   const airThreat=living.filter(e=>e.team<0&&e.air).length,airCover=allies.filter(e=>e.air).length;
   const budget=g.stats.deployments===0&&g.money>=75000?75000:airThreat>airCover?50000:allies.length>=3?40000:Math.min(30000,g.mission.money);
   if(g.money>=budget){if(budget===75000)chosen=10;else if(budget===50000)chosen=9;else if(g.money>=40000)chosen=8;else if(g.money>=30000)chosen=7;else if(g.money>=25000)chosen=6;else if(g.money>=20000)chosen=5;}
   else if(allies.reduce((sum,e)=>sum+e.hp,0)<5000*g.mission.lanes&&g.money>=7500)chosen=g.bestUnit();
   if(chosen>=0&&g.dispatch(chosen))lastDeploy=g.time;
  }
  const structure=enemy&&['base','turret'].includes(enemy.type);
  const slots=g.loadout.map((id,i)=>({w:WEAPON_MAP[id],i})).filter(({w})=>w&&w.kind!=='melee'&&w.kind!=='drill'&&g.ammo[w.id]>0);
  slots.sort((a,b)=>(b.w.damage*b.w.pellets/b.w.rate*(structure?b.w.structure:1))-(a.w.damage*a.w.pellets/a.w.rate*(structure?a.w.structure:1)));g.weaponSlot=slots[0]?.i||1;
  const destination=WORLD_WIDTH-FORT_LAYOUT.hqInset-220;
  const target=enemy||{x:destination,y:g.ground(destination,p.lane),h:50,w:50};
  const distance=g.weapon.range*.8+(target.w||30)*.3;
  let desired=enemy?target.x-(target.x>=p.x?distance:-distance):destination;
  const cover=allies.filter(e=>e.lane===p.lane&&e.x>p.x-180&&e.x<target.x&&e.unitIndex>=5&&!e.air).sort((a,b)=>b.x-a.x)[0];
  // Keep outside the blast radius around armor, and only use that cover when
  // the equipped weapon can still reach the target from behind it.
  if(cover&&target.x-cover.x+180<g.weapon.range)desired=Math.min(desired,cover.x-180);
  const supplies=g.pickups.filter(item=>item.lane===p.lane&&Math.abs(item.x-p.x)<430&&(item.type==='weapon'&&!g.loadout.includes(item.weapon)||item.type==='health'&&p.hp<p.maxHp*.7||item.type==='ammo'&&g.ammo[g.weapon.id]<g.weapon.ammo*.2)).sort((a,b)=>(a.type==='health'&&p.hp<p.maxHp*.5?-600:0)+Math.abs(a.x-p.x)-(b.type==='health'&&p.hp<p.maxHp*.5?-600:0)-Math.abs(b.x-p.x));
  const supply=supplies[0],collecting=!!supply;if(collecting)desired=supply.x;
  if(currentBase)desired=Math.min(desired,currentBase.x-(collecting?240:Math.max(280,g.weapon.range*.7)));
  // Move out of committed mortar markers; the cue is available to a human too.
  const mortar=g.bullets.find(b=>b.team<0&&b.lane===p.lane&&b.impactX!=null&&Math.abs(b.impactX-p.x)<b.splash+25);
  if(evade&&mortar)desired=p.x+(p.x>=mortar.impactX?1:-1)*(mortar.splash+75);
  const rocket=g.bullets.find(b=>{if(b.team>=0||b.lane!==p.lane||!b.splash)return false;const t=(p.x-b.x)/b.vx;return t>0&&t<.65&&Math.abs(b.y+b.vy*t-(p.y-30))<b.splash+30;});
  let jump=false;if(p.grounded&&p.lane<desiredLane)jump=true;if(p.grounded&&p.lane>desiredLane)g.dropDown();
  // A second, separate W press upgrades a normal hop into a front change.
  if(!p.grounded&&p.lane<desiredLane&&!p.climbing&&p.airTime>=.12&&p.airTime<.16)jump=true;
  const danger=evade&&(!!rocket||g.bullets.some(b=>b.team<0&&b.lane===p.lane&&(p.x-b.x)*b.vx>0&&Math.abs(b.x-p.x)<145&&b.y>p.y-70&&b.y<p.y+5));
  if(danger&&p.grounded&&g.time-lastJump>1){jump=true;lastJump=g.time;}
  // Lead ordinary shots toward the visible cap after a human-scale reaction time.
  let aimX=target.x,aimHeight=target.y-target.h*.55;
  const plate=weakPoint(target);
  if(plate){
   aimX=plate.x;
   aimHeight=plate.y+10*Math.sin(frame*.018+seed);
  }
  if(interruptAim!=='body'){
   const siege=living.find(e=>e.lane===p.lane&&launcherOpen(e)&&
    e.attack.timer<=(interruptAim==='precise'?.68:.48)&&
    Math.abs(e.x-p.x)<g.weapon.range+e.w*.5);
   if(siege){
    const port=launcherPort(siege);
    const error=interruptAim==='precise'?3:26;
    aimX=port.x;aimHeight=port.y+error*Math.sin(frame*.031+seed);
   }
  }
  const dx=aimX-p.x,aimY=aimHeight-(g.weapon.gravity||0)*Math.pow(Math.abs(dx)/g.weapon.speed,2)*.5;
  // Select the least useful slot before walking over a replacement pickup.
  const incoming=g.pickups.find(item=>item.type==='weapon'&&item.delay<=dt&&!g.loadout.includes(item.weapon)&&Math.hypot(item.x-p.x,item.y-p.y+24)<60);
  if(incoming&&g.loadout.every(Boolean)){
   const retained=g.loadout.map((id,i)=>({i,w:WEAPON_MAP[id]})).filter(({i})=>i>=2);
   const value=w=>g.ammo[w.id]<=0?0:w.kind==='drill'?1:w.damage*w.pellets/w.rate*(w.structure+.25)*w.range/410;
   retained.sort((a,b)=>value(a.w)-value(b.w));g.weaponSlot=retained[0].i;
  }
  const hp=Math.max(0,p.hp);
  g.update(dt,{right:p.x<desired-10,left:p.x>desired+18,down:(danger||Math.abs(p.x-desired)<25)&&!jump&&!collecting,jump,fire:!!enemy&&Math.hypot(dx,aimY-(p.y-p.h*.68))<g.weapon.range+target.w*.42+25,aimX,aimY});
  healthLost+=Math.max(0,hp-Math.max(0,p.hp))/p.maxHp;
  if(p.alive&&p.hp<p.maxHp*.35)lowHealthSeconds+=dt;
  if(incoming && g.weaponSwapOffer()===incoming)g.acceptWeaponSwap(incoming);
  if(g.samuraiSpawned && !samurai)samurai=g.entities.find(e=>e.duel);
  onStep?.(g,frame);
 }
 const duel=samurai?{arrival:samurai.duel.arrival,secondsToDefeat:samurai.hp<=0?Math.round((samurai.deadAt-samurai.duel.arrival)*10)/10:null,
  completedSweeps:[...samurai.duel.completed]}:null;
 const signature=g.missionBoss;
 const playerShare=e=>(e.playerContribution||0)/e.maxHp;
 const hqShares=headquarters.map(playerShare);
 const bossFight=signature?{name:signature.name,front:signature.lane+1,playerShare:playerShare(signature),defeated:signature.hp<=0,
  seconds:+((signature.deadAt??g.time)-signature.arrivedAt).toFixed(1)}:null;
 return {difficulty,army,duel,bossFight,hqShares,...g.snapshot(),mission:mission+1,lives:g.lives,healthBarsLost:+healthLost.toFixed(2),lowHealthSeconds:Math.round(lowHealthSeconds),reason:g.reason||null,armyDamagePercent:Math.round(100*g.stats.armyDamage/Math.max(1,g.stats.damage))};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const difficulty=process.argv[2]||'regular',army=process.argv[3]!=='solo';
 const missions=process.argv[4]?[Number(process.argv[4])-1]:[0,1,2,3,4];
 for(const mission of missions)console.log(JSON.stringify(playMission(mission,{difficulty,army})));
}
