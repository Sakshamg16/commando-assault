import {pathToFileURL} from 'node:url';
import {createDriver,acceptPickup} from './driver.mjs';
import {Game} from '../dist/simulation.js';

export function playPassiveArmy(mission,{difficulty='regular',seed=91,maxTime=1200}={}){
 const g=new Game(seed).start(mission,difficulty);g.dispatch();const remainingFunds=g.money;
 for(let frame=0;frame<60*maxTime&&g.phase==='playing';frame++)g.update(1/60);
 return {difficulty,army:true,passive:true,remainingFunds,...g.snapshot(),mission:mission+1,lives:g.lives};
}

export function playMission(mission,{difficulty='regular',army=true,seed=91,maxTime=1200,onStep=null,interruptAim='body',evade=true,upperFirst=false}={}){
 const g=new Game(seed).start(mission,difficulty);const decide=createDriver({seed,army,interruptAim,evade,upperFirst});const dt=1/60;let samurai;
 const headquarters=g.entities.filter(e=>e.type==='base'&&e.team<0);
 let healthLost=0,lowHealthSeconds=0;
 for(let frame=0;frame<60*maxTime&&g.phase==='playing';frame++){
  const p=g.player;
  const {input,incoming}=decide(g,frame);
  const hp=Math.max(0,p.hp);
  g.update(dt,input);
  healthLost+=Math.max(0,hp-Math.max(0,p.hp))/p.maxHp;
  if(p.alive&&p.hp<p.maxHp*.35)lowHealthSeconds+=dt;
  acceptPickup(g,incoming);
  if(g.samuraiSpawned && !samurai)samurai=g.entities.find(e=>e.duel);
  onStep?.(g,frame);
 }
 const duel=samurai?{arrival:samurai.duel.arrival,secondsToDefeat:samurai.hp<=0?Math.round((samurai.deadAt-samurai.duel.arrival)*10)/10:null,
  completedSweeps:[...samurai.duel.completed]}:null;
 const signature=g.missionBoss;
 const playerShare=e=>(e.playerContribution||0)/e.maxHp;
 const hqShares=headquarters.map(playerShare);
 const bossFight=signature?{name:signature.name,front:signature.lane+1,playerShare:playerShare(signature),defeated:signature.hp<=0,
  active:+signature.encounter.active.toFixed(1),phases:signature.encounter.split.map(t=>+t.toFixed(1)),actions:signature.encounter.actions,
  seconds:+((signature.deadAt??g.time)-signature.arrivedAt).toFixed(1)}:null;
 return {difficulty,army,duel,bossFight,hqShares,...g.snapshot(),mission:mission+1,lives:g.lives,healthBarsLost:+healthLost.toFixed(2),lowHealthSeconds:Math.round(lowHealthSeconds),reason:g.reason||null,armyDamagePercent:Math.round(100*g.stats.armyDamage/Math.max(1,g.stats.damage))};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const difficulty=process.argv[2]||'regular',army=process.argv[3]!=='solo';
 const missions=process.argv[4]?[Number(process.argv[4])-1]:[0,1,2,3,4];
 for(const mission of missions)console.log(JSON.stringify(playMission(mission,{difficulty,army})));
}
