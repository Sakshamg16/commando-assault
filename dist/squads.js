import {hole,brokenShelf} from './fronts.js';
import {UNITS} from './data.js';
import {gunnerPose} from './helicopter.js';

// Lead element first, then its escort. Boss dispatches keep only the vanguard.
export const SQUAD_SPACING=42;
export const SQUADS=[
 [0,0], [1,1,0], [2,0,0], [3,3,1], [4,3,0],
 [5,1,0,0], [6,2,1,0], [7,5,1,1], [8,5,2,0],
 [9,4,2,1], [10,9,6,1,0]
];
export const ROLES=[
 'Hold the line','Close assault','Anti-armor team','Fast flank','Mobile screen',
 'Infantry escort','Breakthrough','Armored column','Long-range siege','Air cover','Strike wing'
];
export const TEAM_HEALTH=[.94,.90,.92,.82,.74,.69,.66,.62,.65,.67,.63];
export function inCommand(g,unit){
 const p=g.player;
 return unit.team>0&&unit.type==='unit'&&unit.hp>0&&p.alive&&unit.lane===p.lane&&Math.abs(unit.x-p.x)<=325;
}
export function preview(g,index){
 const squad=SQUADS[index]||[],fronts=g.mission.lanes;
 const limited=g.entities.some(e=>e.type==='boss'&&e.hp>0);
 const roster=limited?squad.slice(0,index===0?1:2):squad.slice();
 const cost=UNITS[index]?.cost??0;
 return {tier:roster.length?index:-1,cost,types:new Set(roster).size,fronts,roster,limited,
  unitsPerFront:roster.length,units:roster.length*fronts,affordable:roster.length>0&&g.money>=cost};
}

// Keep the whole group on dry ground at deployment, including the rear
// escort. They still have to navigate any broken shelf on the way in.
export function solidApproach(g,x,lane,soldiers=1){
 if(lane===0||g.front.id!==1)return x;
 for(let i=0;i<soldiers;i++){
  const s=brokenShelf(g,x-SQUAD_SPACING*i,lane);
  if(s)return s.x-s.w/2-18;
 }
 return x;
}

// The commander has to help capture a tower and reach it. An occupied
// approach, an open ice shelf or entering the courtyard cuts that route.
export function forwardPost(g,lane){
 if(g.arenaLeft||g.stage==='entrance'||g.player.lane!==lane)return null;
 const approach=g.entities.reduce((x,e)=>e.hp>0&&e.team<0&&e.lane===lane&&!e.offline&&
  e.type!=='hazard'?Math.min(x,e.x-e.w*.5):x,g.player.x+65);
 let latest=null;
 for(const w of g.battlefield.wrecks){
  if(!w.rallied||w.lane!==lane||w.x>approach||g.time-w.at<1.36||latest&&w.x<=latest.x)continue;
  if(hole(g,w.x,lane))continue;
  latest=w;
 }
 return latest;
}

export function musterPoint(g,lane,soldiers){
 if(g.arenaLeft)return g.arenaLeft+225;
 // Reinforce from behind the last friendly strongpoint the commander passed.
 const rally=g.player.alive?forwardPost(g,lane):null;
 if(rally)return solidApproach(g,Math.min(g.player.x-230,rally.x-120),lane,soldiers);
 let x=210;
 for(const e of g.entities){
  if(e.team>0&&e.lane===lane&&e.type==='turret'&&e.hp>0)
   x=Math.max(x,Math.min(g.player.x-250,e.x-90));
 }
 return solidApproach(g,x,lane,soldiers);
}

// A boss can rake a tight formation with a committed volley. It cannot
// redirect the shots onto a lone commander after showing the marks.
const volleys={0:'rocket',1:'iceShard',2:'cannon',5:'ember',6:'orb'};
export function breakFormation(g,boss,targets,dt){
 if(boss.submerged||boss.hidden||!(boss.bossIndex in volleys))return;
 let sweep=boss.formationStrike;
 if(!sweep){
  if(g.time<(boss.checkFormationAt??boss.enteredAt+2))return;
  boss.checkFormationAt=g.time+.45;
  const troops=targets.filter(t=>t.team>0&&t.hp>0&&t.type==='unit'&&t.lane===boss.lane&&Math.abs(t.x-boss.x)<boss.range+60);
  if(troops.length<4)return;
  let column=[];
  for(const lead of troops){
   const group=troops.filter(t=>Math.abs(t.x-lead.x)<=165);
   if(group.length>column.length)column=group;
  }
  if(column.length<4)return;
  const center=column.reduce((s,t)=>s+t.x+(t.vx||0)*.7,0)/column.length;
  const air=column.filter(t=>t.air).length>column.length/2;
  sweep=boss.formationStrike={age:0,shot:0,marks:[-94,0,94].map(dx=>({x:center+dx,y:g.ground(center+dx,boss.lane)-(air?158:48)}))};
  g.stats.formationStrikes++;
  g.soundAt('missileWarning',boss,{},center);
 }
 sweep.age+=dt;
 if(sweep.age<.95+sweep.shot*.16)return;
 const mark=sweep.marks[sweep.shot],kind=volleys[boss.bossIndex];
 let {x,y}=g.muzzle(boss);
 if(boss.flight){
  const m=gunnerPose(boss,sweep.shot%2);
  x=m.muzzleX;y=m.muzzleY;
 }
 const dx=mark.x-x,dy=mark.y-y;
 g.addBullet({x,y,angle:Math.atan2(dy,dx),speed:620,range:Math.max(10,Math.hypot(dx,dy)),kind,
  shooter:'boss',team:-1,lane:boss.lane,damage:boss.damage*g.difficulty.damage,structure:.25,
  splash:146,formationStrike:true});
 g.soundAt('shot',boss,{kind,player:false});boss.flash=.14;boss.recoil=1;
 if(++sweep.shot===sweep.marks.length){
  boss.formationStrike=null;boss.checkFormationAt=g.time+9;
 }
}
