// Input policy shared by the fixed-step campaign and isolated encounter tests.
// This lives outside the shipped game. It only uses normal player actions.
import {weakPoint} from '../dist/armor.js';
import {launcherOpen,launcherPort} from '../dist/fortification-rig.js';
import {WEAPON_MAP,WORLD_WIDTH,FORT_LAYOUT} from '../dist/data.js';

export function createDriver({seed=91,army=true,interruptAim='body',evade=true,upperFirst=false}={}){
 let lastDeploy=-10,lastJump=-10,lastFront=0,focusLane=0,lastSwap=-1;
 const dt=1/60;
 return function decide(g,frame){
  const p=g.player;
  const living=g.entities.filter(e=>e.hp>0),allies=living.filter(e=>e.team>0&&e.type==='unit');
  const currentBase=living.find(e=>e.type==='base'&&e.team<0&&e.lane===p.lane);
  if(army&&p.grounded&&(g.time-lastFront>30||!currentBase)&&g.time-lastFront>2){
   const fronts=living.filter(e=>e.type==='base'&&e.team<0).map(base=>({lane:base.lane,advance:Math.max(0,...allies.filter(e=>e.lane===base.lane&&!e.air).map(e=>e.x))+allies.filter(e=>e.lane===base.lane).length*60}));
   fronts.sort((a,b)=>b.advance-a.advance);focusLane=fronts[0]?.lane||0;lastFront=g.time;
  }
  // The normal policy follows its escorts. For the last star, commit to
  // the highest surviving HQ from the first jump, even if a lower one
  // is less defended. The driver must still climb and reach it in play.
  const prioritiseUpper=upperFirst&&g.stage==='stronghold';
  const desiredLane=g.missionBoss?.hp>0?g.missionBoss.lane:
   prioritiseUpper?Math.max(0,...living.filter(e=>e.type==='base'&&e.team<0).map(e=>e.lane)):
   !currentBase?(living.find(e=>e.type==='base'&&e.team<0)?.lane||0):
   army&&g.stage!=='stronghold'?focusLane:p.lane;
  let enemy=living.filter(e=>e.team<0&&e.lane===p.lane&&Math.abs((e.y-e.h*.5)-(p.y-35))<260).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
  if(army&&g.time-lastDeploy>3){
   let chosen=-1;
   const airThreat=living.filter(e=>e.team<0&&e.air).length,airCover=allies.filter(e=>e.air).length;
   const budget=g.stats.deployments===0&&g.money>=75000?75000:airThreat>airCover?50000:allies.length>=3?40000:Math.min(30000,g.mission.money);
   if(g.money>=budget){if(budget===75000)chosen=10;else if(budget===50000)chosen=9;else if(g.money>=40000)chosen=8;else if(g.money>=30000)chosen=7;else if(g.money>=25000)chosen=6;else if(g.money>=20000)chosen=5;}
   else if(allies.reduce((sum,e)=>sum+e.hp,0)<5000*g.mission.lanes&&g.money>=7500)chosen=g.bestUnit();
   if(chosen>=0&&g.dispatch(chosen))lastDeploy=g.time;
  }
  if(g.missionBoss?.hp>0&&p.lane===g.missionBoss.lane&&!g.missionBoss.submerged&&Math.abs(p.x-g.missionBoss.x)<780){
   const drone=living.find(e=>e.droneOf===g.missionBoss.id&&Math.abs(e.x-p.x)<520);
   if(drone)enemy=drone;
   else if(!enemy||Math.abs(enemy.x-p.x)>180)enemy=g.missionBoss;
  }
  const grid=g.front.features.find(s=>s.kind==='generator'&&s.hp>0&&s.lane===p.lane&&Math.abs(s.x-p.x)<520);
  if(grid&&(!enemy||Math.abs(enemy.x-p.x)>195&&enemy.type!=='boss'))enemy=grid;
  const structure=enemy&&['base','turret'].includes(enemy.type);
  const slots=g.loadout.map((id,i)=>({w:WEAPON_MAP[id],i})).filter(({w})=>w&&w.kind!=='melee'&&w.kind!=='drill'&&g.ammo[w.id]>0);
  // Spread is valuable against groups but only the central shot of a
  // very wide fan will strike a small core at siege distance.
  const rating=w=>w.damage*w.pellets/w.rate*(structure?w.structure:1)*
   (structure&&w.spread>.4?.57:1);
  slots.sort((a,b)=>rating(b.w)-rating(a.w));
  const slot=slots[0]?.i||1;
  if(slot!==g.weaponSlot&&(g.time-lastSwap>.58||!g.ammo[g.weapon.id])){
   g.selectWeapon(slot);lastSwap=g.time;
  }
  const destination=WORLD_WIDTH-FORT_LAYOUT.hqInset-220;
  const target=enemy||{x:destination,y:g.ground(destination,p.lane),h:50,w:50};
  const distance=target.encounter?Math.min(348,g.weapon.range*.73):g.weapon.range*.8+(target.w||30)*.3;
  let desired=enemy?target.x-(target.x>=p.x?distance:-distance):destination;
  const cover=allies.filter(e=>e.lane===p.lane&&e.x>p.x-180&&e.x<target.x&&e.unitIndex>=5&&!e.air).sort((a,b)=>b.x-a.x)[0];
  // Keep outside the blast radius around armor, and only use that cover when
  // the equipped weapon can still reach the target from behind it.
  if(cover&&target.x-cover.x+180<g.weapon.range)desired=Math.min(desired,cover.x-180);
  // Avoid rummaging through every copy of a weak gun while under fire.
  // Compare a new item with what is already carried using the same rule.
  const value=w=>w.kind==='drill'?1:w.damage*w.pellets/w.rate*(w.structure+.25)*w.range/410;
  const spare=g.loadout.map((id,i)=>({i,id})).filter(s=>s.i>=2&&s.id)
    .map(s=>({i:s.i,rank:g.ammo[s.id]>0?value(WEAPON_MAP[s.id]):0})).sort((a,b)=>a.rank-b.rank)[0];
  const useful=item=>item.lane===p.lane&&item.type==='weapon'&&!item.discarded&&!g.loadout.includes(item.weapon)&&
   (g.loadout.includes(null)||value(WEAPON_MAP[item.weapon])>spare.rank*1.09);
  const supplies=g.pickups.filter(item=>item.lane===p.lane&&Math.abs(item.x-p.x)<430&&
   (useful(item)||item.type==='health'&&p.hp<p.maxHp*.7||
    item.type==='ammo'&&g.ammo[g.weapon.id]<g.weapon.ammo*.2))
   .sort((a,b)=>(a.type==='health'&&p.hp<p.maxHp*.5?-600:0)+Math.abs(a.x-p.x)
    -(b.type==='health'&&p.hp<p.maxHp*.5?-600:0)-Math.abs(b.x-p.x));
  const boss=g.missionBoss;
  const supply=supplies.find(item=>!(boss?.hp>0&&boss.lane===p.lane)||
   (item.x-p.x)*(item.x-boss.x)<0||item.type==='health'&&p.hp<p.maxHp*.45);
  const collecting=!!supply;if(collecting)desired=supply.x;
  if(boss?.hp>0&&boss.lane===p.lane&&boss.bossIndex===2&&p.x>boss.x-125)
   desired=Math.min(desired,boss.x-225);
  if(currentBase)desired=Math.min(desired,currentBase.x-(collecting?240:Math.max(280,g.weapon.range*.7)));
  // Let a low pass come around again instead of chasing the helicopter
  // all the way past the last battery.
  if(!collecting&&boss?.hp>0&&boss.air&&boss.lane===p.lane&&currentBase&&target===boss)
   desired=Math.min(desired,Math.max(currentBase.x-900,boss.x-distance));
  // Move out of committed mortar markers; the cue is available to a human too.
  const mortar=g.bullets.find(b=>b.team<0&&b.lane===p.lane&&b.impactX!=null&&Math.abs(b.impactX-p.x)<b.splash+25);
  if(evade&&mortar)desired=p.x+(p.x>=mortar.impactX?1:-1)*(mortar.splash+75);
  const rocket=g.bullets.find(b=>{if(b.team>=0||b.lane!==p.lane||!b.splash)return false;const t=(p.x-b.x)/b.vx;return t>0&&t<.65&&Math.abs(b.y+b.vy*t-(p.y-30))<b.splash+30;});
  let jump=false;if(p.grounded&&p.lane<desiredLane)jump=true;if(p.grounded&&p.lane>desiredLane)g.dropDown();
  // A second, separate W press upgrades a normal hop into a front change.
  if(!p.grounded&&p.lane<desiredLane&&!p.climbing&&p.airTime>=.12&&p.airTime<.16)jump=true;
  const orb=evade&&g.bullets.find(b=>b.team<0&&b.lane===p.lane&&b.kind==='spiritBall'&&
    (b.x-p.x)*b.vx<0&&Math.abs(b.x-p.x)<250);
  const danger=evade&&(!!rocket||g.bullets.some(b=>b.team<0&&b.lane===p.lane&&b!==orb&&(p.x-b.x)*b.vx>0&&Math.abs(b.x-p.x)<145&&b.y>p.y-70&&b.y<p.y+5));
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
  let roll=0;
  const active=g.missionBoss,action=active?.encounter?.action;
  if(evade&&active?.hp>0&&active.lane===p.lane){
   const s=active.patternFight;
   if(s?.kind==='sling'&&s.stage==='warn'&&s.marks.some(x=>Math.abs(x-p.x)<80)&&s.timer<.38)jump=true;
   if(s?.kind==='doom'&&s.stage==='fire'&&Math.abs(s.waveX-p.x)<132)jump=true;
   if(s?.kind==='hell'&&['warn','fire'].includes(s.stage)){
    if(active.hp>active.maxHp*.5)desired=s.mark;
    else desired=s.mark+(Math.sign(p.x-s.mark)||-active.facing)*185;
   }
   const cue=active.counter;
   if(cue&&['frost','pulse'].includes(cue.kind)&&cue.age>cue.warning-.35)jump=false;
   if(cue&&['gust','quake'].includes(cue.kind)){
    const sign=cue.kind==='gust'?cue.dir:-cue.dir;
    const eta=cue.warning-cue.age+cue.travel*(.5+sign*(p.x-cue.x)/cue.width);
    if(eta>0&&eta<.39)jump=true;
   }
   if(cue?.kind==='icicles')desired=cue.x+Math.sign(p.x-cue.x||1)*74;
   if(cue?.kind==='fissure'&&cue.warning-cue.age<.33)jump=true;
   if(action){
    const t=action.age-action.warn;
    if(action.kind==='tunnel'||action.kind==='eruption'||action.kind==='icefield'){
     if(t>-.48&&t<.25)jump=true;
     if(action.kind==='tunnel')desired=action.endX+(p.x<action.endX?-1:1)*205;
    }
    if(['dive','charge','strafe'].includes(action.kind)&&t>-.15&&t<.45)jump=true;
    if(['swords','breath'].includes(action.kind)&&t>-.02&&t<.26&&p.grounded)roll=Math.sign(active.x-p.x)||1;
    if(action.kind==='pass')jump=false;
   }
   if(rocket&&p.grounded&&Math.abs(rocket.x-p.x)<145)roll=Math.sign(rocket.x-p.x)||1;
  }
  if(evade&&p.grounded&&p.lane===desiredLane){
   const vent=g.front.vents.find(v=>v.lane===p.lane&&v.stage==='warning'&&Math.abs(p.x-v.x)<96);
   if(vent)desired=vent.x+(Math.sign(p.x-vent.x)||1)*148;
   const shelf=g.front.features.find(s=>s.kind==='ice'&&s.lane===p.lane&&(s.cracking||s.broken)&&Math.abs(p.x-s.x)<138);
   if(shelf){
    if(shelf.cracking)desired=shelf.x+(Math.sign(p.x-shelf.x)||1)*153;
    if(shelf.broken&&(shelf.x-p.x)*(desired-p.x)>0)jump=true;
   }
   const wall=g.front.features.find(s=>s.kind==='cover'&&s.hp>0&&Math.abs(s.x-p.x)<215&&(s.x-p.x)*(s.x-target.x)<0);
   if(wall&&g.time-lastJump>.94){jump=true;lastJump=g.time;}
   if(rocket&&!active?.hp&&Math.abs(rocket.x-p.x)<121)roll=Math.sign(rocket.x-p.x)||1;
  }
  if(p.lane===desiredLane&&!p.grounded)jump=false;
  const dx=aimX-p.x,aimY=aimHeight-(g.weapon.gravity||0)*Math.pow(Math.abs(dx)/g.weapon.speed,2)*.5;
  // Select the least useful slot before walking over a replacement pickup.
  const offer=g.weaponSwapOffer(),incoming=offer&&useful(offer)?offer:null;
  if(incoming&&g.selectWeapon(spare.i))lastSwap=g.time;
  // Climbing straight back through a broken shelf drops you into the
  // same pool. Move toward a solid landing before the next jump.
  if(p.lane<desiredLane){
   const gap=g.front.features.find(s=>s.kind==='ice'&&s.lane===p.lane+1&&
     (s.broken||s.cracking)&&Math.abs(s.x-p.x)<135);
   if(gap)desired=gap.x+(p.x>=gap.x?182:-182);
  }
  const input={roll,sprint:!enemy||Math.abs(dx)>g.weapon.range+125,right:p.x<desired-10,left:p.x>desired+18,down:(danger||Math.abs(p.x-desired)<25||evade&&(action?.kind==='pass'||['frost','pulse'].includes(active?.counter?.kind)))&&!jump&&!collecting,jump,fire:!!enemy&&Math.hypot(dx,aimY-(p.y-p.h*.68))<g.weapon.range+target.w*.42+25,aimX,aimY};
  if(orb&&p.alive&&!p.roll&&p.grounded){
   input.aimX=orb.x;input.aimY=orb.y;
   input.fire=input.down=input.jump=false;input.melee=Math.abs(orb.x-p.x)<77;
  }
  if(g.streak.support&&enemy&&!g.sortie&&Math.abs(dx)<680&&
    (!enemy.air||g.entities.some(e=>e.team<0&&e.lane===p.lane&&e.hp>0&&!e.air&&Math.abs(e.x-aimX)<260)))input.support=true;
  return {input,incoming};
 };
}
export function acceptPickup(g,incoming){
 if(incoming && g.weaponSwapOffer()===incoming)g.acceptWeaponSwap(incoming);
}
