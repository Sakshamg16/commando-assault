import {WORLD_WIDTH,TOWER_ATTACKS,fortificationStats,DIFFICULTY,ENEMY_FORMATIONS} from './data.js';
import {markCheckpoint} from './checkpoints.js';

// Each pair is distance from home, then battery type. The facing batteries
// share the terrain. The order of engagement changes between routes.
export const LINES=[
 [[[495,3],[1060,1],[1690,0]]],
 [[[520,3],[1130,2],[1710,0]],[[680,1],[1570,0]]],
 [[[510,3],[870,2],[1290,1],[1760,0]],[[555,3],[970,1],[1665,0]],[[630,2],[1360,3]]],
 [[[505,3],[865,2],[1390,1],[1830,0]],[[510,3],[1240,2],[1710,0]],[[540,3],[945,1],[1440,2],[1910,1]]],
 [[[500,3],[850,2],[1195,1],[1540,2],[1880,0]],[[520,3],[980,1],[1550,3]],[[505,3],[980,2],[1335,1],[1790,0]]]
];
export function buildLine(g,team,lane){
 const id=g.mission.id;
 for(const [i,[inset,tier]] of LINES[id][lane].entries()){
  const x=team>0?inset:WORLD_WIDTH-inset;
  const stats=fortificationStats(id,tier);
  const hp=team<0?Math.round(stats.enemyHp*g.difficulty.enemy):stats.hp;
  const battery=TOWER_ATTACKS[tier];
  const cold=id===1&&tier===1,hot=id===3&&tier===2,rapid=id===4&&lane===1;
  g.entities.push({...battery,id:g.nextId++,type:'turret',tier,team,x,y:g.ground(x,lane),lane,
   w:105+tier*7,h:153+tier*7,hp,maxHp:hp,cooldown:i*.23,damage:stats.damage,
   burstCount:battery.burstCount+Math.floor(id/2),facing:team,speed:0,flash:0,recoil:0,attackCycle:0,
   payload:cold?'frost':hot?'cinder':null,rate:rapid?battery.rate*.84:battery.rate,
   name:(cold?'Cryo ':hot?'Cinder ':rapid?'Rapid ':'')+battery.name});
 }
}
export function outerLine(g,lane){
 return WORLD_WIDTH-LINES[g.mission.id][lane].at(-1)[0];
}
export const frontLimit=g=>[9,10,11,12,13][g.mission.id];
export const enemyCount=(g,lane)=>g.entities.filter(e=>e.hp>0&&e.team<0&&e.type==='unit'&&e.lane===lane).length;

export function sendColumn(g,bases){
 const id=g.mission.id,formations=ENEMY_FORMATIONS[id],formation=formations[g.wave%formations.length];
 const escalation=1+Math.min(.36,Math.floor(g.wave/8)*.08);
 const scramble=id===4&&g.difficulty!==DIFFICULTY.recruit&&
  g.entities.filter(e=>e.hp>0&&e.team>0&&e.type==='unit'&&e.air).length>=2;
 // A fixed number of specialists backs up each formation. Vacant lanes
 // never transfer their allocations into an already crowded lane.
 for(const base of bases){
  const lane=base.lane,lead=lane===g.wave%g.mission.lanes;
  const room=frontLimit(g)-enemyCount(g,lane);
  if(room<=0)continue;
  const order=lead?[...formation]:[formation[(g.wave+lane)%formation.length]];
  if(!order.some(type=>type>=5)&&g.wave%2===0)order.push(id<2?5:6);
  if(scramble&&lead)order.unshift(...(g.wave%2?[9,10]:[9]));
  if(lead&&g.wave%2){
   const roster=id===0?[12,8,14,9,10,11]:[12,14,13,8,9,10,11];
   g.spawnEnemyVariant(roster[(Math.floor(g.wave/2)+id)%roster.length],lane,base.x-290);
   if(id>0&&room>1)g.spawnEnemyVariant((Math.floor(g.wave/2)+lane+2)%8,lane,base.x-350);
  }
  const slots=frontLimit(g)-enemyCount(g,lane);
  for(const [i,index] of order.slice(0,slots).entries()){
   let x=base.x-195+i*52;
   if(index===9&&scramble){
    const local=g.entities.filter(e=>e.lane===lane&&e.hp>0);
    const outer=Math.min(...local.filter(e=>e.team<0&&e.type==='turret').map(e=>e.x));
    const vanguard=Math.max(g.player.alive&&g.player.lane===lane?g.player.x:0,...local.filter(e=>e.team>0&&e.type==='unit').map(e=>e.x));
    x=Math.min(WORLD_WIDTH-230,Math.max(outer+180,vanguard+240));
   }
   const unit=g.spawnUnit(index,-1,lane,x);
   if(unit){unit.hp*=escalation;unit.maxHp=unit.hp;}
  }
 }
}

export function objectiveFell(g,e){
 if(e.team>=0)return;
 if(e.type==='turret'){
  g.captured++;
  if(g.captured===1||g.captured===Math.ceil(LINES[g.mission.id].flat().length/2))
   markCheckpoint(g,'Defense line breached');
 }
 if(e.type==='base')markCheckpoint(g,'Front '+(e.lane+1)+' secured');
 if(e.type==='boss')markCheckpoint(g,e.name+' defeated');
}

export function updateBossArrival(g,bases){
 if(g.stage||g.missionBoss)return;
 // The first defense breach brings the fight forward. The clock is only a
 // fallback for a stalled push. A cleared map never leaves a long wait.
 if(!bases.length)g.bossTimer=Math.min(g.bossTimer,6);
 else if(g.captured>=1)g.bossTimer=Math.min(g.bossTimer,7);
 if(g.bossTimer>0)return;
 const front=bases.find(b=>b.lane===g.player.lane)??bases[0];
 const boss=g.spawnBoss(g.mission.bosses[0],front?.lane??g.player.lane);
 // Enter by the outer line, away from the barrage around a live HQ.
 const entry=outerLine(g,boss.lane)-280;
 boss.x=Math.max(entry,Math.min(WORLD_WIDTH-1230,g.player.x+510));
 if(Math.abs(boss.x-g.player.x)<350)boss.x=g.player.x-465;
 if(!boss.flight)boss.facing=g.player.x>=boss.x?1:-1;
 boss.y=g.ground(boss.x,boss.lane)-(boss.air?130:0);
 g.bossTimer=null;
 markCheckpoint(g,boss.name+' approaching');
}
